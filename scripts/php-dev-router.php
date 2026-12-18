<?php
/**
 * Local development server for the PHP API (optional; needs PHP 8.1+ installed).
 *
 *   npm run build      (once, so dist/ exists)
 *   npm run api        (starts this router on http://127.0.0.1:8000)
 *   npm run dev        (Vite forwards /api and /uploads to it)
 *
 * It uses a SQLite file in dev-data/ instead of MySQL, so no database server is needed.
 * Open http://127.0.0.1:8000/api/install.php once to create a local admin (setup key: local-dev-setup-key-2026).
 */
declare(strict_types=1);

$root = dirname(__DIR__);
// WB_DEV_DATA lets tests use a throwaway folder instead of your local data.
$data = getenv('WB_DEV_DATA') ?: $root . '/dev-data';
if (!is_dir($data)) {
    mkdir($data, 0777, true);
}
$config = $data . '/wb-config.php';
if (!is_file($config)) {
    file_put_contents($config, <<<'PHP'
    <?php
    // Local development config (created automatically by scripts/php-dev-router.php).
    return [
        'db' => ['driver' => 'sqlite', 'path' => __DIR__ . '/wb.sqlite'],
        'setup_key' => 'local-dev-setup-key-2026',
        'uploads_dir' => __DIR__ . '/uploads',
        'uploads_url' => '/uploads',
        'max_upload_mb' => 5,
    ];
    PHP);
}
define('WB_CONFIG_FILE', $config);

$path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);

// Uploaded images (stored in dev-data/uploads so they never end up in the build).
if (preg_match('#^/uploads/([0-9]{4}/[0-9]{2}/[a-f0-9]+\.(jpg|png|webp|gif))$#', $path, $m)) {
    $file = "$data/uploads/{$m[1]}";
    if (!is_file($file)) {
        http_response_code(404);
        return true;
    }
    header('Content-Type: ' . ['jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'gif' => 'image/gif'][$m[2]]);
    readfile($file);
    return true;
}

if ($path === '/api/install.php') {
    require "$root/public/api/install.php";
    return true;
}
if (str_starts_with($path, '/api/')) {
    require "$root/public/api/index.php";
    return true;
}

// Anything else: a built file from dist/, or a site page (through the same index.php as on cPanel,
// which adds each page's title and search-engine tags, and serves /sitemap.xml and /robots.txt).
if ($path !== '/' && !str_ends_with($path, '.php') && is_file("$root/dist$path")) {
    return false;
}
define('WB_INDEX_HTML', "$root/dist/index.html");
require "$root/public/index.php";
return true;
