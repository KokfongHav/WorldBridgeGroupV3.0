#!/usr/bin/env node
/**
 * Security tests for the WorldBridge site and content dashboard.
 *
 *   npm run test:security                      full test against a throwaway local copy (safe: own temporary database)
 *   npm run test:security -- --live https://www.example.com
 *                                              read-only checks against the real website (no logins, no changes)
 *
 * Local mode needs PHP 8.1+ (PHP_BIN, else `php`, else C:\php\php.exe) and a build (`npm run build`).
 * The browser checks for script injection use Microsoft Edge or Chrome (EDGE_PATH to override); they are
 * skipped if neither is found.
 *
 * Results:  PASS = protected   WARN = hardening advice / depends on the server   FAIL = a vulnerability to fix
 * Exit code is 1 if anything FAILs. See SECURITY-TESTING.md for what each check means.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { connect as netConnect } from 'node:net';
import { connect as tlsConnect } from 'node:tls';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const LIVE = args.includes('--live') ? args[args.indexOf('--live') + 1] : null;
const PORT = 8002;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------- reporting ---------------- */
const results = { PASS: 0, WARN: 0, FAIL: 0 };
const problems = [];
let section = '';
const head = (name) => { section = name; console.log(`\n\x1b[1m${name}\x1b[0m`); };
function report(level, name, detail = '') {
  results[level]++;
  const colour = { PASS: '\x1b[32m', WARN: '\x1b[33m', FAIL: '\x1b[31m' }[level];
  console.log(`  ${colour}${level}\x1b[0m ${name}${detail && level !== 'PASS' ? `\n       ${detail}` : ''}`);
  if (level !== 'PASS') problems.push({ level, section, name, detail });
}
const check = (name, ok, detail = '', level = 'FAIL') => report(ok ? 'PASS' : level, name, detail);

/* ---------------- HTTP helpers ---------------- */
let BASE = LIVE ? LIVE.replace(/\/+$/, '') : `http://127.0.0.1:${PORT}`;

function client() {
  let cookie = '', csrf = '';
  const c = {
    lastSetCookie: '',
    get cookie() { return cookie; },
    set cookie(v) { cookie = v; },
    get csrf() { return csrf; },
    set csrf(v) { csrf = v; },
    async req(method, path, body, { headers = {}, noCsrf = false, raw = false } = {}) {
      const h = { ...headers };
      if (cookie) h.cookie = cookie;
      if (csrf && !noCsrf && method !== 'GET') h['x-csrf-token'] = csrf;
      let payload = body;
      if (body !== undefined && !raw) { h['content-type'] = 'application/json'; payload = JSON.stringify(body); }
      const res = await fetch(BASE + path, { method, headers: h, body: payload, redirect: 'manual' });
      const sc = res.headers.get('set-cookie') ?? '';
      c.lastSetCookie = sc;
      const m = sc.match(/wb_admin=([^;]*)/);
      if (m) cookie = m[1] && m[1] !== 'deleted' ? 'wb_admin=' + m[1] : '';
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch { /* not JSON */ }
      if (json?.csrf) csrf = json.csrf;
      return { status: res.status, json, text, headers: res.headers };
    },
  };
  return c;
}

/** A request sent byte-for-byte (fetch would tidy up odd paths and the Host header). */
function rawGet(path, host) {
  const u = new URL(BASE);
  const secure = u.protocol === 'https:';
  const port = +u.port || (secure ? 443 : 80);
  return new Promise((resolve, reject) => {
    const sock = secure ? tlsConnect({ host: u.hostname, port, servername: u.hostname }) : netConnect({ host: u.hostname, port });
    let data = '';
    sock.setTimeout(15000, () => { sock.destroy(); reject(new Error('timeout')); });
    sock.on(secure ? 'secureConnect' : 'connect', () => sock.write(`GET ${path} HTTP/1.1\r\nHost: ${host ?? u.host}\r\nConnection: close\r\nUser-Agent: wb-security-test\r\n\r\n`));
    sock.on('data', (d) => { data += d.toString('latin1'); });
    sock.on('end', () => {
      const [headText, ...rest] = data.split('\r\n\r\n');
      const lines = headText.split('\r\n');
      const status = +(lines[0].split(' ')[1] ?? 0);
      const headers = {};
      for (const l of lines.slice(1)) { const i = l.indexOf(':'); if (i > 0) headers[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim(); }
      resolve({ status, headers, body: rest.join('\r\n\r\n') });
    });
    sock.on('error', reject);
  });
}

/** Text that should never reach a visitor: PHP errors, stack traces, server paths, secrets. */
const LEAK = /(Fatal error|Warning:|Notice:|Deprecated:|Stack trace|PDOException|SQLSTATE|[A-Z]:\\\\?Users|\/home\/[a-z0-9_]+\/|setup_key|password_hash|<\?php)/i;

/* ---------------- local throwaway server ---------------- */
function findPhp() {
  for (const p of [process.env.PHP_BIN, 'C:\\php\\php.exe', '/usr/bin/php', '/usr/local/bin/php', '/opt/homebrew/bin/php']) if (p && existsSync(p)) return p;
  return 'php';
}
function findBrowser() {
  for (const p of [process.env.EDGE_PATH, 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium']) if (p && existsSync(p)) return p;
  return null;
}

async function startLocal() {
  if (!existsSync(join(ROOT, 'dist', 'index.html'))) throw new Error('No build found. Run `npm run build` first.');
  const data = mkdtempSync(join(tmpdir(), 'wb-sec-'));
  const php = spawn(findPhp(), ['-S', `127.0.0.1:${PORT}`, '-t', 'dist', 'scripts/php-dev-router.php'], { cwd: ROOT, env: { ...process.env, WB_DEV_DATA: data }, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) {
    await sleep(150);
    try { await fetch(BASE + '/robots.txt'); return { php, data }; } catch { /* not up yet */ }
  }
  php.kill();
  throw new Error(`The PHP test server did not start on port ${PORT}. Is PHP installed, and is the port free?`);
}

/* ================================================================== */
/*  LIVE (read-only) checks: safe against the real website            */
/* ================================================================== */
async function liveChecks() {
  const u = new URL(BASE);
  head('Transport security (HTTPS)');
  check('site is served over https', u.protocol === 'https:', 'Pass the https:// address of the site. Without HTTPS, passwords travel unencrypted.');
  if (u.protocol === 'https:') {
    try {
      const r = await fetch(`http://${u.host}/`, { redirect: 'manual' });
      check('http:// redirects to https://', r.status >= 300 && r.status < 400 && (r.headers.get('location') ?? '').startsWith('https://'),
        `got ${r.status} ${r.headers.get('location') ?? ''}. Uncomment the 3 https lines in public_html/.htaccess.`);
    } catch (e) { report('WARN', 'http:// redirects to https://', `could not connect over http (${e.message})`); }
    const r = await fetch(BASE + '/');
    check('Strict-Transport-Security (HSTS) header', !!r.headers.get('strict-transport-security'), 'Add: Header always set Strict-Transport-Security "max-age=31536000" (once https works everywhere).', 'WARN');
  }
  await commonChecks();
}

/* Checks that are read-only and make sense both locally and live. */
async function commonChecks() {
  const home = await fetch(BASE + '/');
  const html = await home.text();
  const isLocal = !LIVE;

  head('Security headers');
  const hv = (n) => home.headers.get(n) ?? '';
  if (isLocal) {
    report('WARN', 'headers come from .htaccess, which the local PHP server ignores', 'Run with --live against the real site to check these.');
  } else {
    check('X-Content-Type-Options: nosniff', /nosniff/i.test(hv('x-content-type-options')), 'Set in public_html/.htaccess.');
    check('Referrer-Policy', !!hv('referrer-policy'), 'Set in public_html/.htaccess.', 'WARN');
    const admin = await fetch(BASE + '/admin');
    const frame = (admin.headers.get('x-frame-options') ?? '') + (admin.headers.get('content-security-policy') ?? '');
    check('dashboard cannot be framed by other sites (clickjacking)', /deny|sameorigin|frame-ancestors/i.test(frame),
      'Add: Header always set X-Frame-Options "SAMEORIGIN" and/or CSP frame-ancestors \'self\'.', 'WARN');
    check('Content-Security-Policy', !!hv('content-security-policy'), 'A CSP limits the damage of any future script-injection bug.', 'WARN');
    check('Permissions-Policy', !!hv('permissions-policy'), 'Optional: Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()".', 'WARN');
  }
  const powered = hv('x-powered-by');
  check('server does not advertise its PHP version (X-Powered-By)', !/php\/\d/i.test(powered), `X-Powered-By: ${powered}. In cPanel → MultiPHP INI Editor set expose_php = Off.`, 'WARN');
  check('public pages set no cookies', !home.headers.get('set-cookie'), home.headers.get('set-cookie') ?? '', 'WARN');

  head('Sensitive files are not downloadable');
  const secretLike = /(setup_key|'pass'\s*=>|"pass"|<\?php|SQLite format 3|\[core\]|DB_PASSWORD|"devDependencies")/;
  for (const p of ['/api/lib/core.php', '/api/lib/schema.php', '/api/config.php', '/api/config.sample.php', '/wb-config.php', '/../wb-config.php',
    '/dev-data/wb.sqlite', '/dev-data/wb-config.php', '/.git/config', '/.env', '/package.json', '/composer.json', '/error_log', '/api/error_log', '/.htaccess', '/api/.htaccess']) {
    const r = await rawGet(p).catch(() => null);
    if (!r) { report('WARN', `${p}`, 'request failed'); continue; }
    check(`${p} → ${r.status}`, !(r.status === 200 && secretLike.test(r.body)), `The file's contents were served (${r.status}). Block it or move it out of public_html.`);
  }
  for (const p of ['/uploads/', '/api/', '/assets/']) {
    const r = await rawGet(p).catch(() => null);
    if (r) check(`no folder listing at ${p}`, !/Index of \//i.test(r.body), 'Directory listing is on. Add "Options -Indexes".');
  }
  const maps = [...html.matchAll(/src="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1]);
  for (const js of maps.slice(0, 2)) {
    const r = await fetch(BASE + js + '.map');
    check(`no source map published for ${js}`, r.status !== 200 || !(await r.text()).includes('"sources"'), 'Source maps expose the original source code. Build without them.', 'WARN');
  }

  head('Setup page');
  const inst = await fetch(BASE + '/api/install.php');
  const instText = await inst.text();
  if (isLocal) {
    check('setup page refuses to run again once an admin exists', /Already set up/i.test(instText) || inst.status === 404, instText.slice(0, 120));
  } else {
    check('setup page is finished or removed', inst.status === 404 || inst.status === 403 || /Already set up/i.test(instText),
      'The setup form is open. Finish setup now (anyone with the setup key could create the first admin), or delete api/install.php.');
  }
  check('setup page cannot be framed', /deny/i.test(inst.headers.get('x-frame-options') ?? '') || inst.status === 404, '', 'WARN');

  head('Redirects and host handling');
  for (const p of ['/\\evil.example/', '/\\/evil.example/', '//evil.example/', '///evil.example/', '////evil.example/', '/%2F%2Fevil.example/', '/our-content/news/1/..%2F..%2F/']) {
    const r = await rawGet(p).catch(() => null);
    if (!r) continue;
    const loc = r.headers.location;
    let target = '';
    try { target = loc ? new URL(loc, BASE).host : ''; } catch { target = '?'; }
    check(`no redirect to another site for ${p}`, !loc || target === new URL(BASE).host,
      `${r.status} Location: ${loc} → a browser would go to ${target}. The trailing-slash redirect in public/index.php should only send same-site paths (e.g. reject paths containing "\\").`, 'WARN');
  }
  const evil = await rawGet('/', 'evil.example').catch(() => null);
  if (evil) {
    const poisoned = /(canonical|og:url)[^>]*evil\.example/i.test(evil.body);
    check('page tags ignore a forged Host header', !poisoned,
      isLocal ? 'Expected locally (no site_url). On the live server set \'site_url\' in wb-config.php so links and the sitemap can\'t be pointed at another domain.' : 'Set \'site_url\' in wb-config.php.',
      'WARN');
  }
  const sm = await rawGet('/sitemap.xml', 'evil.example').catch(() => null);
  if (sm) check('sitemap ignores a forged Host header', !sm.body.includes('evil.example'), 'Set \'site_url\' in wb-config.php.', 'WARN');

  head('Search engines and privacy');
  const robots = await (await fetch(BASE + '/robots.txt')).text();
  check('robots.txt keeps crawlers out of /admin and /api/', /Disallow: \/admin/.test(robots) && /Disallow: \/api\//.test(robots));
  const adminHtml = await (await fetch(BASE + '/admin')).text();
  check('dashboard page is marked noindex', /noindex/i.test(adminHtml));

  head('API answers safely to strangers');
  const anon = client();
  for (const [m, p] of [['GET', '/api/news'], ['GET', '/api/careers'], ['GET', '/api/certificates'], ['GET', '/api/users'], ['GET', '/api/stories'], ['GET', '/api/news/1']]) {
    const r = await anon.req(m, p);
    check(`${m} ${p} needs a login (401)`, r.status === 401, `got ${r.status}`);
  }
  for (const [m, p] of [['POST', '/api/news'], ['PUT', '/api/news/1'], ['DELETE', '/api/news/1'], ['POST', '/api/upload'], ['POST', '/api/users'], ['POST', '/api/auth/password']]) {
    const r = await anon.req(m, p, {});
    check(`${m} ${p} needs a login`, r.status === 401 || r.status === 403, `got ${r.status}`);
  }
  const pub = await anon.req('GET', '/api/public/content');
  check('public content contains no drafts or private fields', pub.status === 200 && !/"status"|password|updatedBy|updatedAt|createdBy/i.test(pub.text), pub.text.slice(0, 200));
  const cors = await fetch(BASE + '/api/auth/me', { headers: { origin: 'https://evil.example' } });
  check('API does not allow other websites to read it (CORS)', !cors.headers.get('access-control-allow-origin'), `Access-Control-Allow-Origin: ${cors.headers.get('access-control-allow-origin')}`);
  const me = await anon.req('GET', '/api/auth/me');
  const sc = anon.lastSetCookie;
  if (sc) {
    check('session cookie is HttpOnly', /httponly/i.test(sc), sc);
    check('session cookie is SameSite', /samesite=(lax|strict)/i.test(sc), sc);
    check('session cookie is Secure', /;\s*secure/i.test(sc) || BASE.startsWith('http://'), sc + ' (over https it must be Secure)');
  }
  check('/api/auth/me answers "not logged in"', me.status === 200 && me.json?.user === null);
  for (const [m, p, b] of [['GET', '/api/does-not-exist'], ['GET', '/api/news/abc'], ['POST', '/api/auth/login', '{not json'], ['GET', "/api/news/1'%20OR%201=1"]]) {
    const r = await fetch(BASE + p, { method: m, body: b, headers: b ? { 'content-type': 'application/json' } : {} });
    const t = await r.text();
    check(`${m} ${p} fails cleanly (${r.status}, no error details)`, r.status >= 400 && r.status < 500 && !LEAK.test(t), t.slice(0, 160));
  }
  const nf = await fetch(BASE + '/no-such-page-xyz');
  check('unknown pages return 404', nf.status === 404, `got ${nf.status}`, 'WARN');
}

/* ================================================================== */
/*  LOCAL (active) checks: attacks against a throwaway copy            */
/* ================================================================== */
async function localChecks() {
  const KEY = 'local-dev-setup-key-2026';
  const form = (o) => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o).toString() });
  const ADMIN = { email: 'admin@example.com', password: 'Admin-pass-2026!' };
  const EDITOR = { email: 'editor@example.com', password: 'Editor-pass-2026!' };

  head('First-time setup');
  let t = await (await fetch(BASE + '/api/install.php', form({ setup_key: 'wrong-key-wrong-key-123', name: 'X', email: 'x@example.com', password: 'whatever-123', password2: 'whatever-123' }))).text();
  check('wrong setup key is refused', /doesn.t match/i.test(t));
  t = await (await fetch(BASE + '/api/install.php', form({ setup_key: KEY, name: '<b>Admin</b>', email: ADMIN.email, password: ADMIN.password, password2: ADMIN.password }))).text();
  check('first admin created with the right key', /Setup complete/i.test(t), t.slice(0, 200));
  check('setup page escapes what was typed', !t.includes('<b>Admin</b>'));
  t = await (await fetch(BASE + '/api/install.php', form({ setup_key: KEY, name: 'Eve', email: 'eve@example.com', password: 'eve-password-1', password2: 'eve-password-1' }))).text();
  check('setup cannot create a second admin', /Already set up/i.test(t));

  const admin = client();
  const login = async (c, who) => c.req('POST', '/api/auth/login', who);
  let r = await login(admin, ADMIN);
  check('admin can log in', r.status === 200, r.text);

  head('Login and passwords');
  const a = client();
  const wrongPw = await login(a, { email: ADMIN.email, password: 'not-the-password' });
  const noUser = await login(a, { email: 'nobody@example.com', password: 'not-the-password' });
  check('wrong password is refused', wrongPw.status === 401);
  check('same message for unknown email and wrong password (no account discovery)', wrongPw.text === noUser.text && wrongPw.status === noUser.status, `${wrongPw.text} vs ${noUser.text}`);
  const timeIt = async (who) => { const s = performance.now(); await login(client(), who); return performance.now() - s; };
  const tk = [], tu = [];
  for (let i = 0; i < 3; i++) { tk.push(await timeIt({ email: ADMIN.email, password: 'wrong-' + i })); tu.push(await timeIt({ email: `nobody${i}@example.com`, password: 'wrong' })); }
  const med = (x) => x.sort((p, q) => p - q)[1];
  check('response time does not reveal which emails have accounts', Math.abs(med(tk) - med(tu)) < 150, `known ${med(tk).toFixed(0)} ms vs unknown ${med(tu).toFixed(0)} ms`, 'WARN');
  await login(client(), ADMIN); // a successful login clears this computer's failed-attempt count
  for (const [label, body] of [
    ['SQL injection in email', { email: "' OR '1'='1' -- ", password: "' OR '1'='1" }],
    ['SQL injection in password', { email: ADMIN.email, password: "' OR 1=1 -- " }],
    ['email sent as a list', { email: [ADMIN.email], password: ADMIN.password }],
    ['password sent as a list', { email: ADMIN.email, password: [ADMIN.password] }],
    ['password sent as true', { email: ADMIN.email, password: true }],
    ['fields sent as objects', { email: { $ne: '' }, password: { $ne: '' } }],
  ]) {
    r = await login(client(), body);
    check(`${label} is refused cleanly`, r.status >= 400 && r.status < 500 && !LEAK.test(r.text) && !r.json?.user, `${r.status} ${r.text.slice(0, 150)}`);
  }
  await login(client(), ADMIN);
  r = await admin.req('POST', '/api/auth/password', { current: ADMIN.password, new: 'short' });
  check('new passwords must be at least 10 characters', r.status === 422);
  r = await admin.req('POST', '/api/auth/password', { current: 'wrong-current-pw', new: 'a-long-new-password' });
  check('changing password needs the current password', r.status === 422);

  head('Sessions');
  const fx = client();
  fx.cookie = 'wb_admin=attackerchosensessionid123';
  r = await login(fx, ADMIN);
  check('a new session id is issued at login (session fixation)', r.status === 200 && fx.cookie && !fx.cookie.includes('attackerchosensessionid123'), fx.cookie);
  const stolen = fx.cookie;
  const fx2 = client();
  fx2.cookie = 'wb_admin=attackerchosensessionid123';
  r = await fx2.req('GET', '/api/news');
  check('the pre-login session id gives no access', r.status === 401);
  r = await fx.req('POST', '/api/auth/logout', {});
  const after = client();
  after.cookie = stolen;
  r = await after.req('GET', '/api/news');
  check('logging out ends the session on the server', r.status === 401, `old cookie still works: ${r.status}`);
  const sc = (await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(ADMIN) })).headers.get('set-cookie') ?? '';
  check('login cookie is HttpOnly', /httponly/i.test(sc), sc);
  check('login cookie is SameSite=Lax/Strict', /samesite=(lax|strict)/i.test(sc), sc);

  head('Cross-site request forgery (CSRF)');
  const news = { status: 'draft', postDate: '2026-12-01', title: 'CSRF test', summary: 's', body: 'b', images: [] };
  r = await admin.req('POST', '/api/news', news, { noCsrf: true });
  check('change without the CSRF token is refused', r.status === 403, `got ${r.status}`);
  r = await admin.req('POST', '/api/news', news, { noCsrf: true, headers: { 'x-csrf-token': 'f'.repeat(64) } });
  check('change with a wrong CSRF token is refused', r.status === 403);
  const other = client();
  await login(other, ADMIN);
  r = await admin.req('POST', '/api/news', news, { noCsrf: true, headers: { 'x-csrf-token': other.csrf } });
  check('a token from another session is refused', r.status === 403 || other.csrf === admin.csrf, `got ${r.status}`);
  r = await admin.req('POST', '/api/news', news, { raw: true, noCsrf: true, headers: { 'content-type': 'text/plain' } });
  check('a plain HTML-form style post is refused', r.status === 403 || r.status === 400);
  r = await admin.req('POST', '/api/news', { ...news, title: 'kept' });
  const keptId = r.json?.id;
  check('the same change with the token works', r.status === 201, r.text);
  await admin.req('GET', `/api/news/${keptId}?_method=DELETE`);
  r = await admin.req('GET', `/api/news/${keptId}`);
  check('GET requests cannot delete anything', r.status === 200);

  head('Roles and permissions');
  r = await admin.req('POST', '/api/users', { email: EDITOR.email, name: 'Ed', role: 'editor', password: EDITOR.password });
  const editorId = r.json?.id;
  check('admin can add an editor', r.status === 201, r.text);
  r = await admin.req('POST', '/api/users', { email: 'x2@example.com', name: 'X', role: 'superadmin', password: 'long-enough-pw' });
  check('unknown role falls back to editor', r.json?.role === 'editor', r.text);
  const ed = client();
  r = await login(ed, EDITOR);
  check('editor can log in', r.status === 200);
  for (const [m, p, b] of [['GET', '/api/users'], ['POST', '/api/users', { email: 'e3@example.com', name: 'E', role: 'admin', password: 'long-enough-pw' }],
    ['PUT', `/api/users/${editorId}`, { name: 'Ed', role: 'admin', active: true }], ['DELETE', '/api/users/1']]) {
    r = await ed.req(m, p, b);
    check(`editor cannot ${m} ${p} (403)`, r.status === 403, `got ${r.status}`);
  }
  r = await ed.req('POST', '/api/news', { ...news, title: 'Editor post' });
  check('editor can still manage content', r.status === 201);
  r = await admin.req('PUT', '/api/users/1', { name: 'Admin', role: 'editor', active: true });
  check('admin cannot remove their own admin rights', r.status === 422);
  r = await admin.req('DELETE', '/api/users/1');
  check('admin cannot delete themselves', r.status === 422);
  r = await admin.req('PUT', `/api/users/${editorId}`, { name: 'Ed', role: 'editor', active: false });
  r = await ed.req('GET', '/api/news');
  check('a deactivated user is locked out immediately', r.status === 401, `got ${r.status}`);
  await admin.req('PUT', `/api/users/${editorId}`, { name: 'Ed', role: 'editor', active: true });

  head('Mass assignment and tampering');
  r = await admin.req('POST', '/api/news', { ...news, id: 9999, created_by: 42, updated_by: 42, created_at: '2000-01-01', is_top: 1, title: 'Tamper' });
  check('extra fields (id, author, dates, top story) are ignored', r.status === 201 && r.json.id !== 9999 && r.json.isTop === false, r.text.slice(0, 200));
  r = await admin.req('POST', '/api/news', { ...news, status: 'archived' });
  check('unknown status is refused', r.status === 422);
  r = await admin.req('GET', '/api/news/1%20OR%201=1');
  check('SQL in an id is not accepted', r.status === 404, `got ${r.status}`);
  r = await admin.req('POST', '/api/news', { ...news, title: "x'); DROP TABLE news; --" });
  const list = await admin.req('GET', '/api/news');
  check('SQL in text is stored as plain text', r.status === 201 && list.json?.items?.some((n) => n.title.startsWith("x'); DROP")), list.text.slice(0, 120));
  r = await admin.req('POST', '/api/news', { ...news, title: 'x'.repeat(301) });
  check('over-long text is refused', r.status === 422);

  head('Links and images');
  for (const [label, body, path] of [
    ['javascript: image link', { ...news, images: ['javascript:alert(1)'] }, '/api/news'],
    ['data: image link', { ...news, images: ['data:text/html,<script>alert(1)</script>'] }, '/api/news'],
    ['image link with quotes (attribute breakout)', { ...news, images: ['https://x.example/a.jpg" onerror="alert(1)'] }, '/api/news'],
    ['plain http image link', { ...news, images: ['http://x.example/a.jpg'] }, '/api/news'],
    ['path traversal in image', { ...news, images: ['/uploads/../api/lib/core.php'] }, '/api/news'],
    ['javascript: certificate image', { status: 'draft', title: 'c', image: 'javascript:alert(1)', sortOrder: 1 }, '/api/certificates'],
  ]) {
    r = await admin.req('POST', path, body);
    check(`${label} is refused`, r.status === 422, `got ${r.status} ${r.text.slice(0, 120)}`);
  }
  const job = { status: 'published', postDate: '2026-12-01', closingDate: '', title: 'Sec job', company: '', location: 'PP', jobType: 'Full-time', salary: '', summary: 's', description: 'd', requirements: '', applyEmail: 'hr@example.com' };
  r = await admin.req('POST', '/api/careers', { ...job, applyEmail: 'evil?bcc=spy@example.com' });
  check('application email cannot carry extra mail headers (?bcc=…)', r.status === 422,
    `accepted: the Apply button would open mailto:evil?bcc=spy@example.com… Only a dashboard user can set this, but rejecting "?" and "&" (or encoding the address) is safer.`, 'WARN');

  head('Image uploads');
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
  const up = async (buf, name, type, c = admin) => {
    const fd = new FormData();
    fd.append('file', new Blob([buf], { type }), name);
    return c.req('POST', '/api/upload', fd, { raw: true });
  };
  r = await up(PNG, 'ok.png', 'image/png');
  check('a real PNG uploads', r.status === 201, r.text);
  check('uploaded file gets a random name', /^\/uploads\/\d{4}\/\d{2}\/[a-f0-9]{20}\.png$/.test(r.json?.url ?? ''), r.json?.url);
  for (const [label, buf, name, type] of [
    ['PHP script', Buffer.from('<?php system($_GET["c"]); ?>'), 'shell.php', 'application/x-php'],
    ['PHP script renamed .jpg', Buffer.from('<?php system($_GET["c"]); ?>'), 'shell.jpg', 'image/jpeg'],
    ['HTML page', Buffer.from('<html><script>alert(1)</script></html>'), 'x.html', 'text/html'],
    ['SVG with script', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'x.svg', 'image/svg+xml'],
    ['text file', Buffer.from('hello'), 'x.png', 'image/png'],
  ]) {
    r = await up(buf, name, type);
    check(`${label} is refused`, r.status === 415, `got ${r.status} ${r.text.slice(0, 100)}`);
  }
  r = await up(Buffer.concat([GIF, Buffer.from('<?php echo "PWNED"; ?>')]), 'poly.php', 'image/gif');
  if (r.status === 201) {
    const url = r.json.url;
    check('an image with hidden PHP is saved as an image (.gif), never .php', /\.gif$/.test(url), url);
    const g = await fetch(BASE + url);
    const body = Buffer.from(await g.arrayBuffer()).toString('latin1');
    check('…and served as an image, not run', /image\/gif/.test(g.headers.get('content-type') ?? '') && body.includes('<?php'), `content-type ${g.headers.get('content-type')}`);
  } else check('image with hidden PHP is refused or neutralised', r.status === 415, `got ${r.status}`);
  r = await up(PNG, '../../../../public/evil.php', 'image/png');
  check('file names with ../ are ignored', r.status === 201 && /^\/uploads\/\d{4}\/\d{2}\/[a-f0-9]+\.png$/.test(r.json?.url ?? ''), r.json?.url);
  r = await up(Buffer.alloc(6 * 1024 * 1024, 1), 'big.png', 'image/png');
  check('files over the size limit are refused', r.status === 413 || r.status === 400, `got ${r.status}`);
  r = await up(PNG, 'anon.png', 'image/png', client());
  check('uploading needs a login', r.status === 401);

  head('Script injection (XSS) through content');
  const X = '<img src=x onerror="window.__xss=1">"><svg onload=window.__xss=1></script><script>window.__xss=1</script>';
  r = await admin.req('POST', '/api/news', { status: 'published', postDate: '2026-12-02', title: 'XSS ' + X, summary: X, body: X + '\n\n' + X, images: [] });
  const xssNews = r.json;
  check('content with HTML/script is stored (as text)', r.status === 201, r.text.slice(0, 120));
  r = await admin.req('POST', '/api/careers', { ...job, title: 'XSS job ' + X.slice(0, 150), company: X.slice(0, 150), summary: X, description: '- ' + X + '\n\n' + X, requirements: X });
  const xssJob = r.json;
  check('job with HTML/script is stored (as text)', r.status === 201, r.text.slice(0, 120));
  await admin.req('PUT', `/api/stories/${xssNews.id}`, { tag: X.slice(0, 60) });
  for (const [label, path] of [['news page', `/our-content/news/${xssNews.id}`], ['job page', `/careers/${xssJob.id}`], ['sitemap', '/sitemap.xml']]) {
    const res = await fetch(BASE + path);
    const h = await res.text();
    check(`server-made HTML of the ${label} escapes it`, !h.includes('<img src=x') && !h.includes('<script>window.__xss') && !/<svg onload/i.test(h), (h.match(/.{60}(<img src=x|<script>window|<svg onload).{40}/) ?? [''])[0]);
  }
  await browserXss([
    ['home page (top stories)', '/'],
    ['Our content (news list)', '/our-content'],
    ['news page', `/our-content/news/${xssNews.id}`],
    ['Careers page', '/careers'],
    ['job page', `/careers/${xssJob.id}`],
  ], ADMIN);

  await commonChecks();

  head('Brute-force protection (runs last: it locks this computer out for 15 minutes)');
  const bf = client();
  let last;
  for (let i = 0; i < 10; i++) last = await login(bf, { email: ADMIN.email, password: 'guess-' + i });
  check('10 wrong passwords are counted', last.status === 401);
  r = await login(bf, ADMIN);
  check('after 10 failures even the right password is blocked (429)', r.status === 429, `got ${r.status}`);
  r = await login(client(), { email: EDITOR.email, password: EDITOR.password });
  check('the block applies to every account from that address', r.status === 429, `got ${r.status}`);
}

/* ---------------- browser check: does any injected script run? ---------------- */
async function browserXss(pages, ADMIN) {
  const exe = findBrowser();
  if (!exe) { report('WARN', 'browser XSS checks skipped', 'Edge/Chrome not found (set EDGE_PATH).'); return; }
  const dir = mkdtempSync(join(tmpdir(), 'wb-sec-browser-'));
  const port = 9350;
  const proc = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, '--no-first-run', `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  try {
    let wsUrl;
    for (let i = 0; i < 40 && !wsUrl; i++) { await sleep(250); try { wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page')?.webSocketDebuggerUrl; } catch { /* starting */ } }
    const ws = new WebSocket(wsUrl);
    await new Promise((res) => ws.addEventListener('open', res));
    let id = 0, dialogs = 0;
    const pending = new Map();
    ws.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
      if (m.method === 'Page.javascriptDialogOpening') { dialogs++; send('Page.handleJavaScriptDialog', { accept: true }); }
    });
    const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
    const ev = async (x) => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.result?.value;
    await send('Page.enable');
    await send('Runtime.enable');
    for (const [label, path] of pages) {
      await send('Page.navigate', { url: BASE + path });
      await sleep(2500);
      await ev(`(async()=>{for(let y=0;y<document.body.scrollHeight;y+=700){scrollTo(0,y);await new Promise(r=>setTimeout(r,80))}})()`);
      await sleep(400);
      const ran = await ev('window.__xss === 1');
      const injected = await ev(`!!document.querySelector('img[src="x"], svg[onload], script:not([src]):not([type="application/ld+json"]):not([type="module"])')`);
      check(`no injected script runs on the ${label}`, !ran && !injected && dialogs === 0, `script ran: ${ran}, injected element: ${injected}`);
    }
    // the dashboard shows the same content to logged-in users
    await send('Page.navigate', { url: BASE + '/admin' });
    for (let i = 0; i < 30 && !(await ev(`!!document.querySelector('input[type=password]')`)); i++) await sleep(200);
    await ev(`(()=>{const set=(el,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}))};
      set(document.querySelector('input[type=email]'),${JSON.stringify(ADMIN.email)});set(document.querySelector('input[type=password]'),${JSON.stringify(ADMIN.password)});document.querySelector('form').requestSubmit()})()`);
    for (let i = 0; i < 30 && !(await ev(`!!document.querySelector('a[href="/admin/careers"]')`)); i++) await sleep(200);
    for (const p of ['/admin/news', '/admin/stories', '/admin/careers']) {
      await ev(`document.querySelector('a[href="${p}"]')?.click()`);
      await sleep(1500);
      const ran = await ev('window.__xss === 1');
      check(`no injected script runs in the dashboard (${p})`, !ran && dialogs === 0);
    }
    ws.close();
  } finally {
    proc.kill();
    await sleep(500);
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* browser still closing */ }
  }
}

/* ---------------- dependencies ---------------- */
async function dependencyAudit() {
  head('Known vulnerabilities in libraries (npm audit, website code only)');
  const out = await new Promise((res) => {
    const p = spawn('npm audit --omit=dev --json', { cwd: ROOT, shell: true });
    let s = '';
    p.stdout.on('data', (d) => { s += d; });
    p.on('close', () => res(s));
    p.on('error', () => res(''));
  });
  try {
    const v = JSON.parse(out).metadata.vulnerabilities;
    const serious = v.high + v.critical;
    check(`npm audit: ${v.critical} critical, ${v.high} high, ${v.moderate} moderate, ${v.low} low`, serious === 0, 'Run `npm audit` for details and `npm audit fix` to update.', v.moderate + v.low && !serious ? 'WARN' : 'FAIL');
  } catch { report('WARN', 'npm audit could not run', 'Needs internet access.'); }
}

/* ---------------- main ---------------- */
let server;
try {
  console.log(LIVE ? `Read-only security checks against ${BASE}` : 'Full security test against a throwaway local copy (your own data is not touched)');
  if (LIVE) {
    await liveChecks();
  } else {
    server = await startLocal();
    await localChecks();
    await dependencyAudit();
  }
} catch (e) {
  report('FAIL', 'the test run stopped early', e.stack ?? String(e));
} finally {
  if (server) {
    server.php.kill();
    await sleep(300);
    try { rmSync(server.data, { recursive: true, force: true }); } catch { /* file still in use */ }
  }
}
console.log(`\n\x1b[1mSummary:\x1b[0m ${results.PASS} passed, ${results.WARN} warnings, ${results.FAIL} failed`);
for (const p of problems) console.log(`  ${p.level}  [${p.section}] ${p.name}`);
process.exit(results.FAIL ? 1 : 0);
