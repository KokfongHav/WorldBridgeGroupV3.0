<?php
/**
 * One-time setup: creates the database tables, the first admin account, and copies the
 * site's existing news/top stories/certificates into the database.
 * Once any account exists this page does nothing, so it is safe to leave in place.
 */
declare(strict_types=1);

require __DIR__ . '/lib/core.php';
require __DIR__ . '/lib/schema.php';

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Frame-Options: DENY');

$h = fn(string $s) => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
$error = '';
$done = false;
$installed = false;
$values = ['name' => '', 'email' => ''];

try {
    cfg();
    ensure_schema();
    $installed = (int) db()->query('SELECT COUNT(*) FROM users')->fetchColumn() > 0;

    if (!$installed && $_SERVER['REQUEST_METHOD'] === 'POST') {
        $values = ['name' => trim((string) ($_POST['name'] ?? '')), 'email' => strtolower(trim((string) ($_POST['email'] ?? '')))];
        $password = (string) ($_POST['password'] ?? '');
        $key = (string) (cfg()['setup_key'] ?? '');
        if (mb_strlen($key) < 20 || $key === 'replace-with-a-long-random-secret') {
            $error = 'Set a setup_key of at least 20 characters in wb-config.php first.';
        } elseif (!hash_equals($key, (string) ($_POST['setup_key'] ?? ''))) {
            $error = 'The setup key doesn’t match the one in wb-config.php.';
        } elseif ($values['name'] === '' || mb_strlen($values['name']) > 120) {
            $error = 'Enter your name.';
        } elseif (!filter_var($values['email'], FILTER_VALIDATE_EMAIL)) {
            $error = 'Enter a valid email address.';
        } elseif (mb_strlen($password) < 10) {
            $error = 'The password must be at least 10 characters.';
        } elseif ($password !== (string) ($_POST['password2'] ?? '')) {
            $error = 'The two passwords don’t match.';
        } else {
            db()->beginTransaction();
            // Re-check inside the transaction so two people can't both create the first admin.
            if ((int) db()->query('SELECT COUNT(*) FROM users')->fetchColumn() === 0) {
                db()->prepare("INSERT INTO users (email, name, password_hash, role, active, created_at) VALUES (?, ?, ?, 'admin', 1, ?)")
                    ->execute([$values['email'], $values['name'], password_hash($password, PASSWORD_DEFAULT), now()]);
                seed_content((int) db()->lastInsertId());
                $done = true;
            }
            db()->commit();
            $installed = !$done;
        }
    }
} catch (Throwable $e) {
    error_log('[wb-install] ' . $e);
    $error = get_class($e) === RuntimeException::class
        ? $e->getMessage()
        : 'Could not connect to the database. Check the details in wb-config.php (see DEPLOY.md, step 2). Technical details are in the server error log.';
}
?><!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>WorldBridge content dashboard · Setup</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#040b1c;color:#eaf2ff;font:15px/1.6 system-ui,"Segoe UI",sans-serif;padding:24px}
  .box{width:min(440px,100%);background:#0a1a3a;border:1px solid rgba(140,180,255,.2);border-radius:18px;padding:32px}
  h1{font-size:22px;margin:0 0 6px} p{color:#9db0cf;margin:0 0 18px}
  label{display:grid;gap:6px;font-size:13px;color:#9db0cf;margin-bottom:14px}
  input{font:inherit;color:#fff;background:#040b1c;border:1px solid rgba(140,180,255,.25);border-radius:10px;padding:11px 13px}
  button,.btn{display:inline-block;font:inherit;font-weight:600;color:#fff;background:#1f6fd1;border:0;border-radius:999px;padding:11px 22px;cursor:pointer;text-decoration:none}
  .err{background:rgba(255,90,90,.12);border:1px solid rgba(255,90,90,.4);color:#ffb3b3;padding:10px 14px;border-radius:10px;margin-bottom:16px}
  .ok{background:rgba(80,200,120,.12);border:1px solid rgba(80,200,120,.4);color:#b6f0c8;padding:10px 14px;border-radius:10px;margin-bottom:16px}
</style>
</head>
<body>
<div class="box">
<?php if ($done): ?>
  <h1>Setup complete</h1>
  <div class="ok">Your admin account is ready, and the site’s existing news, top stories and certificates have been copied into the database.</div>
  <a class="btn" href="/admin">Go to the dashboard →</a>
<?php elseif ($installed): ?>
  <h1>Already set up</h1>
  <p>The dashboard is already installed. New accounts are added from the Users page inside the dashboard.</p>
  <a class="btn" href="/admin">Go to the dashboard →</a>
<?php else: ?>
  <h1>Set up the content dashboard</h1>
  <p>Create the first admin account. You can add other editors from the dashboard afterwards.</p>
  <?php if ($error): ?><div class="err"><?= $h($error) ?></div><?php endif; ?>
  <?php if (wb_config_path() !== null): ?>
  <form method="post" autocomplete="off">
    <label>Setup key (the setup_key from wb-config.php)<input name="setup_key" type="password" required></label>
    <label>Your name<input name="name" required maxlength="120" value="<?= $h($values['name']) ?>"></label>
    <label>Email<input name="email" type="email" required value="<?= $h($values['email']) ?>"></label>
    <label>Password (at least 10 characters)<input name="password" type="password" required minlength="10" autocomplete="new-password"></label>
    <label>Repeat password<input name="password2" type="password" required minlength="10" autocomplete="new-password"></label>
    <button type="submit">Create admin account</button>
  </form>
  <?php endif; ?>
<?php endif; ?>
</div>
</body>
</html>
