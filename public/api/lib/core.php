<?php
/**
 * Shared helpers for the WorldBridge content API: config, database, JSON I/O,
 * sessions, authentication and CSRF protection. Targets PHP 8.1+.
 */
declare(strict_types=1);

const WB_ROLES = ['admin', 'editor'];
const WB_STATUSES = ['draft', 'published'];
const WB_SESSION_IDLE = 8 * 3600; // log out after 8 hours of inactivity
const WB_JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary'];

/* ---------------- config ---------------- */

/**
 * Looks for the config file, in order:
 *  1. WB_CONFIG_FILE constant or WB_CONFIG environment variable (local development)
 *  2. wb-config.php in the account's home folder, one level above public_html (recommended)
 *  3. api/config.php next to this API (fallback; blocked from the web by .htaccess)
 */
function wb_config_path(): ?string
{
    $candidates = [
        defined('WB_CONFIG_FILE') ? WB_CONFIG_FILE : null,
        getenv('WB_CONFIG') ?: null,
        dirname(__DIR__, 3) . '/wb-config.php',
        dirname(__DIR__) . '/config.php',
    ];
    foreach ($candidates as $path) {
        if ($path && is_file($path)) {
            return $path;
        }
    }
    return null;
}

function cfg(): array
{
    static $cfg = null;
    if ($cfg === null) {
        $path = wb_config_path();
        if ($path === null) {
            throw new RuntimeException('Configuration file not found. See DEPLOY.md, step 2.');
        }
        $cfg = require $path;
        $cfg['uploads_dir'] = rtrim($cfg['uploads_dir'] ?? dirname(__DIR__, 2) . '/uploads', '/\\');
        $cfg['uploads_url'] = rtrim($cfg['uploads_url'] ?? '/uploads', '/');
    }
    return $cfg;
}

/* ---------------- database ---------------- */

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $c = cfg()['db'];
        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];
        if (($c['driver'] ?? 'mysql') === 'sqlite') {
            $pdo = new PDO('sqlite:' . $c['path'], null, null, $options);
            $pdo->exec('PRAGMA foreign_keys = ON');
        } else {
            $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['host'] ?? 'localhost', $c['port'] ?? 3306, $c['name']);
            $pdo = new PDO($dsn, $c['user'], $c['pass'], $options);
        }
    }
    return $pdo;
}

function db_driver(): string
{
    return cfg()['db']['driver'] ?? 'mysql';
}

function now(): string
{
    return gmdate('Y-m-d H:i:s');
}

/* ---------------- HTTP helpers ---------------- */

/** @return never */
function json_out(mixed $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** @return never */
function fail(int $status, string $message, array $extra = []): void
{
    json_out(['error' => $message] + $extra, $status);
}

/** Decoded JSON request body (empty array when there is none). */
function body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) {
        return [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        fail(400, 'The request body must be JSON.');
    }
    return $data;
}

function is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https')
        || (($_SERVER['SERVER_PORT'] ?? '') === '443');
}

function client_ip(): string
{
    return substr((string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown'), 0, 45);
}

/* ---------------- sessions & auth ---------------- */

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    session_name('wb_admin');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => is_https(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    ini_set('session.use_strict_mode', '1');
    session_start();

    if (isset($_SESSION['uid'], $_SESSION['seen']) && time() - (int) $_SESSION['seen'] > WB_SESSION_IDLE) {
        $_SESSION = [];
        session_regenerate_id(true);
    }
    if (isset($_SESSION['uid'])) {
        $_SESSION['seen'] = time();
    }
}

/** Public fields of a user row. */
function user_public(array $u): array
{
    return [
        'id' => (int) $u['id'],
        'email' => $u['email'],
        'name' => $u['name'],
        'role' => $u['role'],
        'active' => (bool) $u['active'],
        'createdAt' => $u['created_at'],
        'lastLoginAt' => $u['last_login_at'],
    ];
}

function current_user(): ?array
{
    start_session();
    if (!isset($_SESSION['uid'])) {
        return null;
    }
    $st = db()->prepare('SELECT * FROM users WHERE id = ? AND active = 1');
    $st->execute([$_SESSION['uid']]);
    $user = $st->fetch();
    if (!$user) {
        $_SESSION = [];
        return null;
    }
    return $user;
}

/** Requires a logged-in user (optionally an admin). Mutating requests also need a valid CSRF token. */
function require_user(bool $adminOnly = false): array
{
    $user = current_user();
    if (!$user) {
        fail(401, 'Please log in.');
    }
    if ($adminOnly && $user['role'] !== 'admin') {
        fail(403, 'Only admins can do this.');
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
        require_csrf();
    }
    return $user;
}

function csrf_token(): string
{
    start_session();
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function require_csrf(): void
{
    $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($sent) || empty($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], $sent)) {
        fail(403, 'Your session has expired. Please reload the page.');
    }
}

/* ---------------- validation ---------------- */

function v_string(array $in, string $key, int $max, bool $required, string $label): string
{
    $v = $in[$key] ?? '';
    if (!is_string($v)) {
        fail(422, "$label must be text.", ['field' => $key]);
    }
    $v = trim(str_replace("\r\n", "\n", $v));
    if ($required && $v === '') {
        fail(422, "$label is required.", ['field' => $key]);
    }
    if (mb_strlen($v) > $max) {
        fail(422, "$label must be at most $max characters.", ['field' => $key]);
    }
    return $v;
}

function v_date(array $in, string $key, string $label): string
{
    $v = $in[$key] ?? '';
    $d = is_string($v) ? DateTime::createFromFormat('!Y-m-d', $v) : false;
    if (!$d || $d->format('Y-m-d') !== $v) {
        fail(422, "$label must be a valid date.", ['field' => $key]);
    }
    return $v;
}

/** An optional date: '' (or missing) gives null. */
function v_date_optional(array $in, string $key, string $label): ?string
{
    $v = $in[$key] ?? '';
    return ($v === '' || $v === null) ? null : v_date($in, $key, $label);
}

function v_email(array $in, string $key, bool $required, string $label): string
{
    $v = strtolower(v_string($in, $key, 190, $required, $label));
    if ($v !== '' && !filter_var($v, FILTER_VALIDATE_EMAIL)) {
        fail(422, "$label must be a valid email address.", ['field' => $key]);
    }
    return $v;
}

/** One of a fixed list of values. */
function v_choice(array $in, string $key, array $choices, string $label): string
{
    $v = $in[$key] ?? '';
    if (!is_string($v) || !in_array($v, $choices, true)) {
        fail(422, "Choose a $label.", ['field' => $key]);
    }
    return $v;
}

/** Today's date in Cambodia (closing dates count to the end of that day there). */
function site_today(): string
{
    return (new DateTimeImmutable('now', new DateTimeZone('Asia/Phnom_Penh')))->format('Y-m-d');
}

/** An uploaded image path (/uploads/...) or an https:// URL. */
function v_image(array $in, string $key, bool $required, string $label): string
{
    $v = v_string($in, $key, 500, $required, $label);
    if ($v === '') {
        return '';
    }
    $local = str_starts_with($v, cfg()['uploads_url'] . '/') && !str_contains($v, '..');
    $remote = (bool) preg_match('#^https://[^\s"\'<>]+$#i', $v);
    if (!$local && !$remote) {
        fail(422, "$label must be an uploaded image or an https:// link.", ['field' => $key]);
    }
    return $v;
}

/** A list of images (uploaded paths or https:// links), in display order. */
function v_images(array $in, string $key, string $label, int $max = 50): array
{
    $v = $in[$key] ?? [];
    if (!is_array($v) || !array_is_list($v)) {
        fail(422, "$label must be a list of images.", ['field' => $key]);
    }
    if (count($v) > $max) {
        fail(422, "A post can have at most $max images.", ['field' => $key]);
    }
    $out = [];
    foreach ($v as $i => $url) {
        $out[] = v_image([$key => $url], $key, true, 'Image ' . ($i + 1));
    }
    return array_values(array_unique($out));
}

function v_url(array $in, string $key, string $label): string
{
    $v = v_string($in, $key, 500, false, $label);
    if ($v !== '' && !preg_match('#^https?://[^\s"\'<>]+$#i', $v)) {
        fail(422, "$label must start with http:// or https://.", ['field' => $key]);
    }
    return $v;
}

function v_status(array $in): string
{
    $v = $in['status'] ?? 'draft';
    if (!in_array($v, WB_STATUSES, true)) {
        fail(422, 'Status must be draft or published.', ['field' => 'status']);
    }
    return $v;
}

function v_password(array $in, string $key): string
{
    $v = $in[$key] ?? '';
    if (!is_string($v) || mb_strlen($v) < 10) {
        fail(422, 'Passwords must be at least 10 characters.', ['field' => $key]);
    }
    if (mb_strlen($v) > 200) {
        fail(422, 'That password is too long.', ['field' => $key]);
    }
    return $v;
}
