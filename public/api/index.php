<?php
/**
 * WorldBridge content API.
 *
 * Public:   GET  /api/public/content
 * Auth:     POST /api/auth/login · POST /api/auth/logout · GET /api/auth/me · POST /api/auth/password
 * Content:  GET|POST /api/{news|certificates|careers} · PUT|DELETE /api/{type}/{id}   (editors and admins)
 * Top:      GET /api/stories · PUT|DELETE /api/stories/{newsId}   (mark/unmark a news post as a top story)
 * Uploads:  POST /api/upload   (multipart, field "file")
 * Users:    GET|POST /api/users · PUT|DELETE /api/users/{id}   (admins only)
 */
declare(strict_types=1);

require __DIR__ . '/lib/core.php';
require __DIR__ . '/lib/schema.php';

set_exception_handler(function (Throwable $e) {
    error_log('[wb-api] ' . $e);
    // Only our own setup messages are shown; database errors (which can name the DB user) stay in the log.
    $msg = get_class($e) === RuntimeException::class ? $e->getMessage() : 'Something went wrong on the server.';
    fail(500, $msg);
});

// Apply any database upgrades that came with a new version of the site (one quick check per request).
ensure_schema();

/* ---------------- content types ---------------- */

/**
 * Each type maps API fields to validators. Every row also has status, created/updated by and at.
 * "order" is how lists are sorted (newest first for dated content).
 */
function entity_types(): array
{
    return [
        'news' => [
            'table' => 'news',
            'order' => 'post_date DESC, id DESC',
            'fields' => function (array $in) {
                $images = v_images($in, 'images', 'Images', 50);
                return [
                    'post_date' => v_date($in, 'postDate', 'Date'),
                    'title' => v_string($in, 'title', 300, true, 'Title'),
                    'summary' => v_string($in, 'summary', 1500, true, 'Summary'),
                    'body' => v_string($in, 'body', 30000, false, 'Full story'),
                    'images' => encode_images($images),
                    'image' => $images[0] ?? '', // the cover
                ];
            },
            'out' => fn(array $r) => [
                'postDate' => $r['post_date'], 'title' => $r['title'], 'summary' => $r['summary'],
                'body' => $r['body'], 'images' => decode_images($r),
                'isTop' => (bool) $r['is_top'], 'topTag' => $r['top_tag'],
            ],
        ],
        'certificates' => [
            'table' => 'certificates',
            'order' => 'sort_order ASC, id ASC',
            'fields' => fn(array $in) => [
                'title' => v_string($in, 'title', 500, true, 'Description'),
                'image' => v_image($in, 'image', true, 'Image'),
                'sort_order' => (int) ($in['sortOrder'] ?? 0),
            ],
            'out' => fn(array $r) => [
                'title' => $r['title'], 'image' => $r['image'], 'sortOrder' => (int) $r['sort_order'],
            ],
        ],
        'careers' => [
            'table' => 'careers',
            'order' => 'post_date DESC, id DESC',
            'fields' => function (array $in) {
                $posted = v_date($in, 'postDate', 'Date posted');
                $closing = v_date_optional($in, 'closingDate', 'Closing date');
                if ($closing !== null && $closing < $posted) {
                    fail(422, 'The closing date can’t be before the date posted.', ['field' => 'closingDate']);
                }
                return [
                    'post_date' => $posted,
                    'title' => v_string($in, 'title', 200, true, 'Job title'),
                    'company' => v_string($in, 'company', 150, false, 'Company'),
                    'location' => v_string($in, 'location', 150, true, 'Location'),
                    'job_type' => v_choice($in, 'jobType', WB_JOB_TYPES, 'job type'),
                    'closing_date' => $closing,
                    'salary' => v_string($in, 'salary', 100, false, 'Salary'),
                    'summary' => v_string($in, 'summary', 600, true, 'Summary'),
                    'description' => v_string($in, 'description', 20000, true, 'About the role'),
                    'requirements' => v_string($in, 'requirements', 20000, false, 'Requirements'),
                    'apply_email' => v_email($in, 'applyEmail', true, 'Application email'),
                ];
            },
            'out' => fn(array $r) => [
                'postDate' => $r['post_date'], 'title' => $r['title'], 'company' => $r['company'],
                'location' => $r['location'], 'jobType' => $r['job_type'], 'closingDate' => $r['closing_date'] ?? '',
                'salary' => $r['salary'], 'summary' => $r['summary'], 'description' => $r['description'],
                'requirements' => $r['requirements'], 'applyEmail' => $r['apply_email'],
            ],
        ],
    ];
}

function entity_row_out(array $type, array $r): array
{
    return ['id' => (int) $r['id'], 'status' => $r['status']] + ($type['out'])($r) + [
        'updatedAt' => $r['updated_at'],
        'updatedBy' => $r['updated_by_name'] ?? null,
    ];
}

function entity_get(array $type, int $id): array
{
    $st = db()->prepare("SELECT t.*, u.name AS updated_by_name FROM {$type['table']} t LEFT JOIN users u ON u.id = t.updated_by WHERE t.id = ?");
    $st->execute([$id]);
    $row = $st->fetch();
    if (!$row) {
        fail(404, 'That item no longer exists.');
    }
    return $row;
}

function entity_routes(string $name, ?int $id, string $method): void
{
    $type = entity_types()[$name];
    $table = $type['table'];
    $user = require_user();

    if ($method === 'GET' && $id === null) {
        $rows = db()->query("SELECT t.*, u.name AS updated_by_name FROM $table t LEFT JOIN users u ON u.id = t.updated_by ORDER BY {$type['order']}")->fetchAll();
        json_out(['items' => array_map(fn($r) => entity_row_out($type, $r), $rows)]);
    }
    if ($method === 'GET') {
        json_out(entity_row_out($type, entity_get($type, $id)));
    }
    if ($method === 'POST' && $id === null) {
        $in = body();
        $data = ($type['fields'])($in) + ['status' => v_status($in)];
        $t = now();
        $data += ['created_by' => $user['id'], 'updated_by' => $user['id'], 'created_at' => $t, 'updated_at' => $t];
        $cols = array_keys($data);
        $sql = sprintf('INSERT INTO %s (%s) VALUES (%s)', $table, implode(', ', $cols), implode(', ', array_fill(0, count($cols), '?')));
        db()->prepare($sql)->execute(array_values($data));
        json_out(entity_row_out($type, entity_get($type, (int) db()->lastInsertId())), 201);
    }
    if ($method === 'PUT' && $id !== null) {
        entity_get($type, $id);
        $in = body();
        $data = ($type['fields'])($in) + ['status' => v_status($in), 'updated_by' => $user['id'], 'updated_at' => now()];
        $sets = implode(', ', array_map(fn($c) => "$c = ?", array_keys($data)));
        db()->prepare("UPDATE $table SET $sets WHERE id = ?")->execute([...array_values($data), $id]);
        json_out(entity_row_out($type, entity_get($type, $id)));
    }
    if ($method === 'DELETE' && $id !== null) {
        entity_get($type, $id);
        db()->prepare("DELETE FROM $table WHERE id = ?")->execute([$id]);
        json_out(['ok' => true]);
    }
    fail(405, 'Method not allowed.');
}

/* ---------------- public content for the website ---------------- */

function public_content(): void
{
    $types = entity_types();
    $out = [];
    foreach ($types as $name => $type) {
        $rows = db()->query("SELECT * FROM {$type['table']} WHERE status = 'published' ORDER BY {$type['order']}")->fetchAll();
        $out[$name] = array_map(fn($r) => ['id' => (int) $r['id']] + ($type['out'])($r), $rows);
    }
    // Jobs past their closing date leave the website by themselves (they stay in the dashboard).
    $today = site_today();
    $out['careers'] = array_values(array_filter($out['careers'], fn($j) => $j['closingDate'] === '' || $j['closingDate'] >= $today));
    // Top stories are published news posts that editors have marked as top stories.
    $out['stories'] = array_map(fn($n) => ['id' => $n['id'], 'postDate' => $n['postDate'], 'tag' => $n['topTag'], 'title' => $n['title']],
        array_values(array_filter($out['news'], fn($n) => $n['isTop'])));
    header('Cache-Control: public, max-age=60');
    json_out($out);
}

/* ---------------- top stories (chosen from news) ---------------- */

/**
 * GET    /api/stories        news posts currently marked as top stories
 * PUT    /api/stories/{id}   mark news post {id} as a top story, with a tag  { "tag": "Logistics" }
 * DELETE /api/stories/{id}   stop showing news post {id} as a top story (the post itself stays)
 */
function story_routes(?int $id, string $method): void
{
    $user = require_user();
    $type = entity_types()['news'];
    $out = fn(array $r) => [
        'id' => (int) $r['id'], 'status' => $r['status'], 'postDate' => $r['post_date'], 'title' => $r['title'],
        'tag' => $r['top_tag'], 'image' => decode_images($r)[0] ?? '',
        'updatedAt' => $r['updated_at'], 'updatedBy' => $r['updated_by_name'] ?? null,
    ];

    if ($method === 'GET' && $id === null) {
        $rows = db()->query('SELECT t.*, u.name AS updated_by_name FROM news t LEFT JOIN users u ON u.id = t.updated_by WHERE t.is_top = 1 ORDER BY ' . $type['order'])->fetchAll();
        json_out(['items' => array_map($out, $rows)]);
    }
    if ($id === null) {
        fail(405, 'Method not allowed.');
    }
    entity_get($type, $id); // 404 if the news post doesn't exist

    if ($method === 'PUT') {
        $tag = v_string(body(), 'tag', 60, true, 'Tag');
        db()->prepare('UPDATE news SET is_top = 1, top_tag = ?, updated_by = ?, updated_at = ? WHERE id = ?')->execute([$tag, $user['id'], now(), $id]);
        json_out($out(entity_get($type, $id)));
    }
    if ($method === 'DELETE') {
        db()->prepare("UPDATE news SET is_top = 0, top_tag = '', updated_by = ?, updated_at = ? WHERE id = ?")->execute([$user['id'], now(), $id]);
        json_out(['ok' => true]);
    }
    fail(405, 'Method not allowed.');
}

/* ---------------- authentication ---------------- */

function auth_routes(string $action, string $method): void
{
    if ($action === 'me' && $method === 'GET') {
        $user = current_user();
        header('Cache-Control: no-store');
        json_out(['user' => $user ? user_public($user) : null, 'csrf' => $user ? csrf_token() : null]);
    }

    if ($action === 'login' && $method === 'POST') {
        start_session();
        $ip = client_ip();
        $since = gmdate('Y-m-d H:i:s', time() - 15 * 60);
        $st = db()->prepare('SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND attempted_at > ?');
        $st->execute([$ip, $since]);
        if ((int) $st->fetchColumn() >= 10) {
            fail(429, 'Too many failed attempts. Please wait 15 minutes and try again.');
        }

        $in = body();
        $email = strtolower(trim((string) ($in['email'] ?? '')));
        $password = (string) ($in['password'] ?? '');
        $st = db()->prepare('SELECT * FROM users WHERE email = ?');
        $st->execute([$email]);
        $user = $st->fetch();

        // Verify against a dummy hash when the user doesn't exist, so timing doesn't reveal valid emails.
        $hash = $user['password_hash'] ?? password_hash('no-such-user', PASSWORD_DEFAULT);
        $ok = password_verify($password, $hash) && $user && (int) $user['active'] === 1;
        if (!$ok) {
            db()->prepare('INSERT INTO login_attempts (ip, attempted_at) VALUES (?, ?)')->execute([$ip, now()]);
            fail(401, 'Email or password is incorrect.');
        }

        db()->prepare('DELETE FROM login_attempts WHERE ip = ? OR attempted_at < ?')->execute([$ip, $since]);
        if (password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT)) {
            db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([password_hash($password, PASSWORD_DEFAULT), $user['id']]);
        }
        db()->prepare('UPDATE users SET last_login_at = ? WHERE id = ?')->execute([now(), $user['id']]);

        session_regenerate_id(true);
        $_SESSION = ['uid' => (int) $user['id'], 'seen' => time()];
        json_out(['user' => user_public($user), 'csrf' => csrf_token()]);
    }

    if ($action === 'logout' && $method === 'POST') {
        start_session();
        $_SESSION = [];
        session_regenerate_id(true);
        session_destroy();
        json_out(['ok' => true]);
    }

    if ($action === 'password' && $method === 'POST') {
        $user = require_user();
        $in = body();
        if (!password_verify((string) ($in['current'] ?? ''), $user['password_hash'])) {
            fail(422, 'Your current password is incorrect.', ['field' => 'current']);
        }
        $new = v_password($in, 'new');
        db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([password_hash($new, PASSWORD_DEFAULT), $user['id']]);
        json_out(['ok' => true]);
    }

    fail(404, 'Not found.');
}

/* ---------------- image upload ---------------- */

function upload_route(string $method): void
{
    if ($method !== 'POST') {
        fail(405, 'Method not allowed.');
    }
    require_user();
    $f = $_FILES['file'] ?? null;
    if (!$f || !is_array($f) || is_array($f['error'])) {
        fail(400, 'No file was received. The file may be larger than the server allows.');
    }
    if ($f['error'] === UPLOAD_ERR_INI_SIZE || $f['error'] === UPLOAD_ERR_FORM_SIZE) {
        fail(413, 'That file is too large for the server. Ask your host to raise upload_max_filesize, or resize the image.');
    }
    if ($f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) {
        fail(400, 'The upload failed. Please try again.');
    }
    $max = (int) (cfg()['max_upload_mb'] ?? 5) * 1024 * 1024;
    if ($f['size'] > $max) {
        fail(413, 'Images must be ' . ($max / 1048576) . ' MB or smaller.');
    }

    $types = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    if (!isset($types[$mime]) || @getimagesize($f['tmp_name']) === false) {
        fail(415, 'Only JPG, PNG, WebP or GIF images can be uploaded.');
    }

    $sub = gmdate('Y/m');
    $dir = cfg()['uploads_dir'] . '/' . $sub;
    if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
        throw new RuntimeException('The uploads folder could not be created. Check its permissions.');
    }
    $name = bin2hex(random_bytes(10)) . '.' . $types[$mime];
    if (!move_uploaded_file($f['tmp_name'], "$dir/$name")) {
        throw new RuntimeException('The image could not be saved. Check the uploads folder permissions.');
    }
    @chmod("$dir/$name", 0644);
    json_out(['url' => cfg()['uploads_url'] . "/$sub/$name"], 201);
}

/* ---------------- users (admins only) ---------------- */

function active_admin_count(?int $excluding = null): int
{
    $st = db()->prepare("SELECT COUNT(*) FROM users WHERE role = 'admin' AND active = 1 AND id <> ?");
    $st->execute([$excluding ?? 0]);
    return (int) $st->fetchColumn();
}

function user_routes(?int $id, string $method): void
{
    $me = require_user(true);

    if ($method === 'GET' && $id === null) {
        $rows = db()->query('SELECT * FROM users ORDER BY name')->fetchAll();
        json_out(['items' => array_map('user_public', $rows)]);
    }

    if ($method === 'POST' && $id === null) {
        $in = body();
        $email = strtolower(v_string($in, 'email', 190, true, 'Email'));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            fail(422, 'Enter a valid email address.', ['field' => 'email']);
        }
        $name = v_string($in, 'name', 120, true, 'Name');
        $role = in_array($in['role'] ?? '', WB_ROLES, true) ? $in['role'] : 'editor';
        $password = v_password($in, 'password');
        $st = db()->prepare('SELECT 1 FROM users WHERE email = ?');
        $st->execute([$email]);
        if ($st->fetch()) {
            fail(422, 'Someone with that email already has an account.', ['field' => 'email']);
        }
        db()->prepare('INSERT INTO users (email, name, password_hash, role, active, created_at) VALUES (?,?,?,?,1,?)')
            ->execute([$email, $name, password_hash($password, PASSWORD_DEFAULT), $role, now()]);
        $st = db()->prepare('SELECT * FROM users WHERE id = ?');
        $st->execute([(int) db()->lastInsertId()]);
        json_out(user_public($st->fetch()), 201);
    }

    if ($id === null) {
        fail(405, 'Method not allowed.');
    }
    $st = db()->prepare('SELECT * FROM users WHERE id = ?');
    $st->execute([$id]);
    $target = $st->fetch();
    if (!$target) {
        fail(404, 'That user no longer exists.');
    }
    $isSelf = (int) $target['id'] === (int) $me['id'];

    if ($method === 'PUT') {
        $in = body();
        $name = v_string($in, 'name', 120, true, 'Name');
        $role = in_array($in['role'] ?? '', WB_ROLES, true) ? $in['role'] : $target['role'];
        $active = array_key_exists('active', $in) ? (bool) $in['active'] : (bool) $target['active'];
        if ($isSelf && ($role !== 'admin' || !$active)) {
            fail(422, 'You can’t remove your own admin access or deactivate yourself.');
        }
        if ($target['role'] === 'admin' && ($role !== 'admin' || !$active) && active_admin_count($id) === 0) {
            fail(422, 'There must always be at least one active admin.');
        }
        $sets = 'name = ?, role = ?, active = ?';
        $args = [$name, $role, $active ? 1 : 0];
        if (($in['password'] ?? '') !== '') {
            $sets .= ', password_hash = ?';
            $args[] = password_hash(v_password($in, 'password'), PASSWORD_DEFAULT);
        }
        db()->prepare("UPDATE users SET $sets WHERE id = ?")->execute([...$args, $id]);
        $st = db()->prepare('SELECT * FROM users WHERE id = ?');
        $st->execute([$id]);
        json_out(user_public($st->fetch()));
    }

    if ($method === 'DELETE') {
        if ($isSelf) {
            fail(422, 'You can’t delete your own account.');
        }
        if ($target['role'] === 'admin' && active_admin_count($id) === 0) {
            fail(422, 'There must always be at least one active admin.');
        }
        db()->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);
        json_out(['ok' => true]);
    }

    fail(405, 'Method not allowed.');
}

/* ---------------- router ---------------- */

$route = $_GET['route'] ?? null;
if ($route === null) {
    $path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
    $route = preg_replace('#^.*?/api/#', '', $path);
}
$parts = array_values(array_filter(explode('/', trim((string) $route, '/')), 'strlen'));
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($parts[1]) && ctype_digit($parts[1]) ? (int) $parts[1] : null;

header('Cache-Control: no-store');

match (true) {
    ($parts[0] ?? '') === 'public' && ($parts[1] ?? '') === 'content' && $method === 'GET' => public_content(),
    ($parts[0] ?? '') === 'auth' && isset($parts[1]) => auth_routes($parts[1], $method),
    ($parts[0] ?? '') === 'upload' => upload_route($method),
    ($parts[0] ?? '') === 'users' => user_routes($id, $method),
    ($parts[0] ?? '') === 'stories' && (count($parts) === 1 || $id !== null) => story_routes($id, $method),
    isset(entity_types()[$parts[0] ?? '']) && (count($parts) === 1 || $id !== null) => entity_routes($parts[0], $id, $method),
    default => fail(404, 'Not found.'),
};
