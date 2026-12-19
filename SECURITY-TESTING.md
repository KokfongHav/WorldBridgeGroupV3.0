# Security testing

How to check the WorldBridge site and content dashboard for security problems, what the automated tests cover, the results of the first run, and a checklist for the live server.

---

## 1. Running the tests

### Full test on your own computer (safe, run it after every change)

```
npm run build
npm run test:security
```

- It starts a **throwaway copy** of the site on port 8002 with its own temporary database, attacks it, then deletes it. Your local data (`dev-data/`) and the live site are never touched.
- It needs PHP 8.1+ (`C:\php\php.exe`, or set `PHP_BIN`). Microsoft Edge or Chrome is used for the browser checks (set `EDGE_PATH` if it isn't found).
- It takes about a minute.
- It also runs `npm audit`, which needs internet access.

### Read-only check of the live website

```
npm run test:security -- --live https://www.your-domain.com
```

- No logins and no changes are made. It only reads pages, headers and a few addresses that should be blocked.
- Run it **after every upload to cPanel**. The security headers in `.htaccess` only exist on the real server, so this is the only way to check them.

### Reading the results

| Result | Meaning |
|---|---|
| **PASS** | Protected. |
| **WARN** | Not a hole on its own, but hardening is recommended, or the result depends on the server's settings. |
| **FAIL** | A real problem to fix. The command ends with exit code 1 when there are any. |

A summary listing every WARN and FAIL is printed at the end.

---

## 2. What is tested

| Area | What the test tries |
|---|---|
| **First-time setup** | Wrong setup key. Running setup a second time. HTML typed into the form. |
| **Login** | Wrong passwords. Whether the error message or the response time reveals which emails have accounts. SQL injection. Sending lists or objects instead of text. Password rules. |
| **Sessions** | Logging in with a session id chosen by an attacker (session fixation). The old id must stop working. Logging out must end the session on the server. Cookies must be `HttpOnly` and `SameSite`. |
| **CSRF (forged requests from other sites)** | Changes sent with a missing token, a wrong token, a token from another session, or as a plain HTML form post. A GET must never change anything. |
| **Roles** | An editor tries to list, add, promote or delete users. An admin tries to remove their own rights or delete themselves. A deactivated user's open session must stop working immediately. |
| **Tampering** | Extra fields (id, author, dates, top-story flag) slipped into a request. Unknown status values. SQL in ids and in text. Over-long text. |
| **Links and images** | `javascript:`, `data:` and `http:` links. Quotes that could break out of HTML. `../` paths. Extra mail headers in the application email. |
| **Uploads** | PHP scripts (also renamed `.jpg`), HTML and SVG files containing scripts, a text file posing as an image, and an image with PHP code hidden inside. File names containing `../`. Files over the size limit. Uploading without logging in. |
| **Script injection (XSS)** | Posts a news item, a top story and a job full of `<script>`, `<img onerror>` and `</script>` tricks. Then it opens the home page, the news list, the news page, the Careers page, the job page and the dashboard in a real browser. It checks that nothing ran and that the server-made HTML, the structured data and the sitemap are escaped. |
| **Sensitive files** | `wb-config.php`, the API's `lib/` code, `config.php`, the database file, `.git`, `.env`, `package.json`, error logs, `.htaccess`, folder listings and source maps. |
| **Redirects and host** | Addresses that might trick the site into redirecting visitors to another domain. A forged `Host` header that could poison links and the sitemap. |
| **Brute force** | After 10 wrong passwords, even the right one is blocked for 15 minutes, for every account from that address. This runs last because it locks the test computer out. |
| **Libraries** | `npm audit` on the website's own libraries (React, three.js, …). |
| **Live only** | HTTPS and the http→https redirect. HSTS, `nosniff`, Referrer-Policy, clickjacking protection on the dashboard, Content-Security-Policy, Permissions-Policy. Whether the PHP version is advertised. Whether the setup page is closed. |

---

## 3. Results of the first run (18 December 2026, local)

**125 passed, 7 warnings, 3 failed.** Nothing found allows someone to log in, change content, upload a script or run code in visitors' browsers.

### Must fix

| # | Finding | Risk | Fix |
|---|---|---|---|
| 1 | **Login reveals the server's folder path.** Sending the email or password as a list instead of text makes PHP print a warning that includes the full file path. This accounts for all 3 failures. | Low. It only reveals information, but it helps an attacker. It happens wherever PHP shows warnings (`display_errors` on). | In `auth_routes()` in `public/api/index.php`, only accept text: `is_string($in['email'] ?? null) ? … : ''`, and the same for `password`. On cPanel, also set `display_errors = Off` (MultiPHP INI Editor). |

### Recommended hardening

| # | Finding | Fix |
|---|---|---|
| 2 | **Odd redirect with a backslash.** `/\evil.example/` is answered with a redirect to `/\evil.example`, which browsers read as `//evil.example`. Normal browsers turn `\` into `/` before sending, so a link can't easily trigger it, but it shouldn't exist. | In `public/index.php`, only do the trailing-slash redirect for paths without `\` and not starting with `//`. |
| 3 | **Forged Host header.** Without `site_url`, page links and the sitemap use whatever host name the request claims. | Set `'site_url' => 'https://www.your-domain.com'` in `wb-config.php` on the server (DEPLOY.md step 2). The live check confirms it. |
| 4 | **Application email accepts `?`.** `evil?bcc=spy@example.com` is a technically valid address. The Apply button would then add a hidden BCC. Only logged-in dashboard users can set it. | Reject `?` and `&` in `v_email()`, or encode the address in `applyLink()` (`src/pages/JobDetail.tsx`). |
| 5 | **PHP version is advertised** (`X-Powered-By: PHP/8.3…`). | cPanel → MultiPHP INI Editor → `expose_php = Off`. |
| 6 | **Missing security headers** in `public/.htaccess`: no clickjacking protection for the dashboard, no Content-Security-Policy, no HSTS, no Permissions-Policy. The dashboard's `SameSite` cookie already limits clickjacking. | Add `X-Frame-Options "SAMEORIGIN"`, `Permissions-Policy`, and HSTS once HTTPS works. A CSP needs care: it must allow Google Fonts and the inline JSON-LD. |

---

## 4. Checklist for the live server (cPanel)

These can't be tested from this project; check them by hand when the site goes live, then every few months.

- [ ] SSL certificate active (cPanel → SSL/TLS Status), and the 3 https lines in `public_html/.htaccess` uncommented.
- [ ] `npm run test:security -- --live https://…` shows no FAIL.
- [ ] `wb-config.php` is in the home folder, **not** in `public_html`, and its permissions are `600` or `640`.
- [ ] `site_url` set in `wb-config.php`.
- [ ] `setup_key` is long and random. After setup, delete `public_html/api/install.php` (optional; it refuses to run once an admin exists).
- [ ] PHP 8.1 or newer, with `display_errors = Off` and `expose_php = Off` (MultiPHP INI Editor).
- [ ] cPanel account: strong password and **two-factor authentication** (cPanel → Security → Two-Factor Authentication).
- [ ] Every dashboard user has their own account. Remove or deactivate people who leave. Only trusted people are admins.
- [ ] Change any password that was ever shared in chat or email.
- [ ] Backups: cPanel → Backup (or JetBackup) includes the database **and** `public_html/uploads`. Try a restore once.
- [ ] Database user has privileges on the site's database only.
- [ ] After each update, run `npm audit` and rebuild if it reports anything.

---

## 5. When to run what

| When | Run |
|---|---|
| After changing the code | `npm run build`, then `npm run test:security` |
| After uploading to cPanel | `npm run test:security -- --live https://…` |
| Every few months | Both of the above, plus the checklist in section 4 |
