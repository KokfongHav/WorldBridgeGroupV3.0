# Putting the WorldBridge site and content dashboard on cPanel

The site is a React app plus a small PHP API for the content dashboard. On cPanel it needs **PHP 8.1 or newer** and a **MySQL database**. Both are standard on cPanel hosting.

Once it's live:

- **The website** is at `https://your-domain/`.
- **The dashboard** is at `https://your-domain/admin`. Editors use it to manage news, top stories and recognition.
- **Uploaded images** are stored in `public_html/uploads/`.

---

## One-time setup

### 1. Create the database

In cPanel, open **MySQL Database Wizard**:

1. Create a database, for example `worldbridge`. cPanel adds your account prefix, so the full name looks like `cpaneluser_worldbridge`.
2. Create a database user, for example `wbadmin`. Use the password generator and **copy the password somewhere safe**.
3. On the privileges screen, tick **ALL PRIVILEGES** and finish.

Note the full database name, user name and password.

### 2. Create the config file (outside `public_html`)

1. Open cPanel **File Manager** and go to your **home folder**. This is the folder that *contains* `public_html`, usually `/home/cpaneluser`.
2. Create a new file there called **`wb-config.php`**.
3. Paste in the contents of `dist/api/config.sample.php` (after you build, see step 4), then fill in:
   - `name`, `user` and `pass`: the database details from step 1, including the prefix.
   - `setup_key`: any long random text you choose (20+ characters). You'll type it once in step 5.
   - `site_url`: the site's main address exactly as you want it in Google, e.g. `https://www.worldbridge.com.kh` (no slash at the end). Used for the sitemap, canonical links and link previews.

Keeping this file outside `public_html` means it can never be downloaded from the web.

> If your host doesn't let you create files outside `public_html`, put it at `public_html/api/config.php` instead. The included `.htaccess` blocks it from the web.

### 3. Check the PHP settings

- **MultiPHP Manager:** set the domain to **PHP 8.1 or newer** (8.2 or 8.3 is ideal).
- **Select PHP Version → Extensions**, if your cPanel has it: make sure `pdo_mysql`, `fileinfo` and `mbstring` are ticked. They usually are by default.
- **MultiPHP INI Editor:** set `upload_max_filesize` to at least `6M` and `post_max_size` to at least `8M`, so 5 MB images can be uploaded.

### 4. Build and upload the site

On your computer, in the `worldbridge2027` folder:

```
npm run build
```

This creates the `dist/` folder. Upload **everything inside `dist/`** into `public_html`:

1. Zip the *contents* of `dist/`, not the `dist` folder itself.
2. In File Manager, open `public_html`, upload the zip, then right-click it and choose **Extract**. Delete the zip afterwards.
3. In File Manager **Settings**, tick **Show Hidden Files**, then check that these exist:
   - `public_html/.htaccess`
   - `public_html/api/.htaccess`
   - `public_html/api/lib/.htaccess`
   - `public_html/uploads/.htaccess`

   The site and its security rules depend on them.

### 5. Run the setup page

Visit **`https://your-domain/api/install.php`**:

1. Enter the **setup key** from `wb-config.php`, then your name, email and a password (10+ characters).
2. Click **Create admin account**.

This creates the database tables and your admin account. It also copies the site's current news, top stories and certificates into the database, so nothing disappears. After this, the setup page only says "Already set up" and can't be used again.

### 6. Log in

Go to **`https://your-domain/admin`** and log in. Use **Users** to add accounts for other editors.

> Make sure the site uses **https** (cPanel **SSL/TLS Status → Run AutoSSL**), so passwords are never sent unencrypted.

### 7. Search engines

1. **Use one address.** Once https works, open `public_html/.htaccess` and remove the `#` from the three lines under "Optional: one address for the whole site". This sends `http://` visitors to `https://`. Make sure `site_url` in `wb-config.php` uses the same address (with or without `www`) that people actually reach.
2. **Check it.** Visit `https://your-domain/robots.txt` and `https://your-domain/sitemap.xml`. The sitemap should list the 5 pages plus every published news post, all on your real domain.
3. **Tell Google.** Go to [Google Search Console](https://search.google.com/search-console):
   - Add the domain and verify it. The **DNS record** method is easiest from cPanel **Zone Editor**.
   - Open **Sitemaps** and submit `sitemap.xml`.
4. **Tell Bing.** Optionally, do the same in [Bing Webmaster Tools](https://www.bing.com/webmasters), which can import the settings from Google Search Console.
5. **Test a post.** Paste a news post's address into Google's [Rich Results Test](https://search.google.com/test/rich-results); it should find **Article** and **Breadcrumbs**. Then paste the same address into the [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) to see the link preview.

New news posts are added to the sitemap automatically when they're published. Google usually picks them up within days.

---

## Day to day

| To… | Do this in the dashboard |
|---|---|
| Add a news post | **News → + New news post**, fill it in, then **Publish** (or **Save draft** to finish later) |
| Add photos to a post | In the post's **Images** box, click **Add images** (you can pick several at once). The first image is the cover; use the arrows and ★ to reorder. |
| Feature a post as a top story | **Top stories → + Add top story**, pick the news post, give it a tag (e.g. Logistics). **Remove** takes it off the top stories but keeps the post. |
| Post a job opening | **Job openings → + New job opening**, fill it in, then **Publish**. Candidates press **Apply by email** and send their CV to the application email you enter. With a closing date, the job leaves the site by itself after that day. |
| Take something off the site without deleting it | Click **Unpublish**. It moves back to drafts. |
| Add an editor | **Users → + Add user**. A password is generated; send it to them securely and ask them to change it under **My account**. |
| Reset someone's forgotten password | **Users → Edit**, type a new password, **Save** |
| Remove someone's access | **Users → Edit**, untick **Account active**. They're logged out immediately. |

Only **published** items appear on the website. The three newest published news posts also appear on the home page. Changes show on the site within about a minute.

**Roles:**

- **Editors** can create, edit, publish and delete content.
- **Admins** can also manage user accounts.

There must always be at least one active admin.

---

## Updating the site later

When the site's code changes:

1. Run `npm run build` again.
2. Upload the contents of `dist/` to `public_html` again, overwriting the old files.

**Never delete `public_html/uploads/`.** It holds every image editors have uploaded. The database and `wb-config.php` aren't affected by re-uploading.

## Backups

The content lives in two places, so back up both:

- **The MySQL database:** cPanel **Backup → Download a MySQL Database Backup**.
- **The `public_html/uploads/` folder:** compress and download it in File Manager.

---

## If something goes wrong

| Problem | Likely cause |
|---|---|
| `/our-business` or `/admin` shows "Not Found" | `public_html/.htaccess` is missing. Re-upload with hidden files included. |
| Setup page says "Configuration file not found" | `wb-config.php` isn't in the home folder (step 2), or its name is misspelt |
| Setup page says it can't connect to the database | Wrong database name, user or password in `wb-config.php` (remember the prefix), or the user wasn't given privileges in step 1 |
| Dashboard says it "can't reach the server" | The `api` folder or its `.htaccess` wasn't uploaded |
| Image upload says the file is too large | Raise `upload_max_filesize` and `post_max_size` (step 3), or resize the image |
| "Too many failed attempts" at login | 10 wrong passwords from the same network in 15 minutes. Wait 15 minutes. |
| Any other server error | cPanel **Errors** (or `public_html/error_log`) shows the details |

If the API is down for any reason, the public site still works. It shows the news that was bundled into the last build.

---

## Local development (optional)

To work on the dashboard on your own computer you need PHP 8.1+ installed. No MySQL is needed, because a local SQLite file is used instead:

```
npm run build      # once, so dist/ exists
npm run api        # PHP API on http://127.0.0.1:8000 (data in dev-data/, git-ignored)
npm run dev        # the site; /api and /uploads are forwarded to the PHP server
```

Open `http://127.0.0.1:8000/api/install.php` once and use setup key `local-dev-setup-key-2026`.

Without PHP, `npm run dev` still works. The site shows the bundled news, and the dashboard says it can't reach the server.
