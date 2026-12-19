# Changelog

All changes to the WorldBridge site project, newest first.
Paths are relative to the `worldbridge2027` folder unless stated otherwise.

---

## 2026-12-18 — Security test suite

- **New `security-tests/security-test.mjs`** (run with `npm run test:security`). It attacks a throwaway local copy of the site with its own temporary database, so real data is never touched. It covers setup, login, sessions, CSRF, roles, tampering, links, uploads, script injection (checked in a real browser), sensitive files, redirects, brute-force lockout and `npm audit`.
- **`--live https://…` mode:** read-only checks for the real website (HTTPS, security headers, blocked files, setup page closed). It makes no logins and no changes.
- **New `SECURITY-TESTING.md`:** how to run the tests, what each one does, the first results, and a checklist for the cPanel server.
- **First run:** 125 passed, 7 warnings, 3 failed. The failures are all one low-risk bug: sending the login email or password as a list makes PHP print a warning containing the server's folder path. The warnings are hardening items: a backslash redirect quirk, the Host header (set `site_url`), `?` allowed in application emails, the PHP version header, and missing security headers. Fixes are listed in SECURITY-TESTING.md; none have been applied yet.
- `package.json`: added the `test:security` script.
- Outside the project folder: `How-to-security-test-the-site.pdf` (in `WorldBridge2027`, added 19 December), a step-by-step guide to running the tests, reading the results, the first findings and the cPanel checklist.

---

## 2026-12-18 — Careers: calmer background, filter order, more sample jobs

- **New 3D background for the Careers and job pages.** The rotating helix behind the text was replaced by a new, calm "drift" scene (`makeDrift()` in `src/three/background.ts`): a few dim lights rising slowly, kept to the right of the page. The helix scene still exists but no page uses it now.
- **Job type filters always appear in the same order** (Full-time, Part-time, Contract, Internship, Temporary) instead of the order jobs were posted. `JOB_TYPES` moved to `src/data/content.ts`, so the public site and the dashboard share one list without loading dashboard code.
- **Local test data only:** 7 more sample jobs were added to `dev-data/wb.sqlite`, covering every job type and 5 companies. One has already closed and one is a draft; both should be hidden on the site. All have "(sample job)" in the title; delete them from the dashboard when finished.
- **Checked:** build and lint are clean, and the careers suite still passes 59/59. With the sample data, the type filter, company filter, combined filters and "no match" message all work. There were no console errors.

---

## 2026-12-18 — Careers page and job openings

**What it does:** HR posts open positions from the dashboard, and they appear on a new **Careers** page. Candidates apply by email; no CVs are stored on the server.

**What changed**
1. **Careers page** (`/careers`, in the main menu and footer):
   - Lists open positions newest first, with filters by job type and by company (each filter appears only when there's more than one choice).
   - Shows friendly messages when nothing matches a filter, or when there are no openings (with a link to Contact).
   - Ends with a short "Why WorldBridge" section.
2. **Job page** (`/careers/7-senior-accountant`):
   - Sections: About the role, What we're looking for, and How to apply.
   - An **Apply by email** card opens the candidate's email app addressed to that job's application email. The subject is pre-filled with the job title and a reference (WB-JOB-7). The address can also be copied.
   - A Share button, and other open positions.
   - In the dashboard text, a blank line starts a new paragraph and lines starting with "- " become bullet points.
3. **Closing dates:**
   - A job stays on the site until the end of its closing day (Cambodia time), then disappears by itself. It stays in the dashboard, marked **Closed**.
   - Jobs without a closing date stay until unpublished.
   - A closed job's address shows "This position is no longer open" and returns a 404, so Google drops it.
4. **Dashboard:**
   - A new **Careers page → Job openings** section with a live preview.
   - Job type is a dropdown (Full-time, Part-time, Contract, Internship, Temporary).
   - The company field suggests the group's companies (empty means WorldBridge Group).
   - Location defaults to Phnom Penh, and the last application email used is filled in for the next job.
   - Two new field kinds, `select` and `email`, plus `suggest` lists.
5. **Server checks:**
   - The application email must be valid.
   - The closing date can't be before the date posted.
   - The job type must be one of the five.
   - Title, location, summary and "About the role" are required.
6. **SEO:**
   - `/careers` and every open job are in the sitemap.
   - Job pages get their own title and description, plus **JobPosting** structured data so they can appear in Google's job search: employment type, dates, hiring company, location in Cambodia, and description with bullets.
7. **Database:** schema version 4 adds the `careers` table. It's created automatically on the first request after upload; nothing to run by hand.

**Files**
- New:
  - `src/pages/Careers.tsx`
  - `src/pages/JobDetail.tsx`
  - `src/components/JobCard.tsx`
  - `src/components/RichText.tsx`
- Changed:
  - API: `public/api/lib/schema.php`, `public/api/lib/core.php`, `public/api/index.php`
  - SEO front door: `public/index.php`
  - App: `src/App.tsx`, `src/pageMeta.ts`, `src/data/types.ts`, `src/data/siteContent.ts`, `src/data/content.ts`
  - Navigation: `src/components/Header.tsx`, `src/components/Footer.tsx`
  - Dashboard: `src/admin/entities.tsx`, `src/admin/EntityManager.tsx`, `src/admin/AdminApp.tsx`, `src/admin/admin.css`
  - Other: `src/styles/site.css`, `src/utils/seo.ts` (shared `snippet()`), `DEPLOY.md`
- Small fix: the main menu now stays highlighted on a page's sub-pages (a news post keeps "Our content" lit, a job keeps "Careers" lit).

**Checked**
- 59 new automated checks on a separate test database: API validation, closing-date and draft filtering, redirects, 404s, JobPosting data, sitemap, Careers page filters, job page and email link, mobile layout, and the dashboard editor.
- Existing suites still pass: pagination 19/19, news page 25/25, share 13/13, SEO 20/20.

**Outside the project folder**
- `How-the-Careers-feature-works.pdf` (in `WorldBridge2027`): a step-by-step explanation of the feature for the site owner and HR.
- A sample job, "Senior Accountant (sample job)", was added to the local test database (`dev-data/wb.sqlite`) only, to preview the pages. Delete it from the dashboard when done.

---

## 2026-12-15 — Search engine optimisation (SEO)

**The problem:** the site is a React app, so every address returned the same HTML with the same title and description. Search engines and link previews read that HTML first, so every page looked identical to them.

**What changed**
1. **Server front door.** The new `public/index.php` answers every page request on cPanel. It sends the app's `index.html` with that page's own tags:
   - title, meta description, canonical address and robots rules
   - Open Graph and Twitter tags, so shared links show the post's headline, text and cover photo (this fixes the known limitation from the share-button entry)
   - structured data (JSON-LD): Organization on every page, WebSite on the home page, and NewsArticle plus BreadcrumbList on each news post
2. **Correct status codes.**
   - 301 permanent redirects: old `.html` addresses, trailing slashes, `/index.html`, `/index.php`, and news addresses with an outdated or missing title part.
   - Real 404s: unknown pages and unpublished or deleted posts. Those used to redirect to the home page, which Google treats as a "soft 404".
3. **`/sitemap.xml`** is generated live: the 5 pages plus every published news post, with last-modified dates and cover images.
4. **`/robots.txt`** allows everything except `/admin` and `/api/`, and points to the sitemap.
5. **Page changes in the browser:**
   - New `src/utils/seo.ts` updates the title, description, canonical and preview tags each time the visitor moves to another page.
   - It also removes the server's structured data once it no longer matches the page.
   - News pages use the post's own details, and pages 2+ of the news list get their own title and canonical address.
6. **Crawlable links:** the news page numbers are now real `<a href="/our-content?page=2">` links, not buttons, so search engines can follow them.
7. **"Page not found" page** (`src/pages/NotFound.tsx`) instead of silently sending visitors home. The dashboard and not-found pages are marked `noindex`.
8. **Faster first load:**
   - three.js (the 3D background) now loads as a separate file after the page appears, so the main JavaScript dropped from 907 KB to 343 KB (106 KB compressed). The shared `sceneState` moved to `src/three/sceneState.ts` to make that possible.
   - `.htaccess` adds compression and long caching for photos and all hashed files.
9. **Smaller details:**
   - Descriptions for every page.
   - The post title as alt text on news photos.
   - `theme-color`.
   - The slug rule is now ASCII-only, so PHP and the app always produce the same address. All 65 posts were checked.
10. **Config:** `site_url` added to `config.sample.php`. The placeholder `example.com` is ignored, so a forgotten edit can't point Google elsewhere.

**Files**
- New:
  - `public/index.php`
  - `src/utils/seo.ts`
  - `src/pages/NotFound.tsx`
  - `src/three/sceneState.ts`
- Changed:
  - `public/.htaccess`
  - `public/api/config.sample.php`
  - `scripts/php-dev-router.php`, which now uses `index.php` locally too
  - `src/pageMeta.ts`
  - `src/components/Layout.tsx`
  - `src/components/Pagination.tsx`
  - `src/pages/NewsDetail.tsx`
  - `src/pages/OurContent.tsx`
  - `src/pages/OurBusiness.tsx`
  - `src/three/background.ts`
  - `src/App.tsx`
  - `index.html`
  - `src/styles/site.css`
- `DEPLOY.md`: new step 7, "Search engines" (site_url, the https redirect, Google Search Console, the sitemap, and testing).

**Checked**
- Build, lint and `php -l` clean.
- Raw HTTP checks of status codes, redirects, robots.txt, the sitemap (70 addresses) and the server-written `<head>` of a news post.
- SEO browser test 20/20 covering:
  - identical app and server addresses for all 65 posts
  - crawlable pager links
  - correct tags after in-app navigation
  - stale structured data removed
  - 404 page with `noindex`
  - three.js loaded as its own file with the background still drawing
  - no console errors
- Earlier suites still pass: pagination and certificates 19/19, news detail 25/25, share 13/13. The two old pagination checks for in-page `#news-N` opening were removed, because those links now redirect to the post page (covered by the detail test).

**To do at go-live:** set `site_url`, turn on the https redirect, and submit the sitemap in Google Search Console (see DEPLOY.md step 7).

---

## 2026-12-15 — Share button on news posts

**What it does**
- A **Share** button sits under the intro of each news post, and a second one next to "← All news" at the bottom.
- **On phones and tablets** it opens the device's own share sheet (Messenger, Telegram, WhatsApp, and so on).
- **On computers** it opens a small menu: Facebook, Telegram, WhatsApp, LinkedIn, X, Email, and **Copy link**. Copy link changes the button to "Link copied" for 2 seconds.
- The networks open in a new tab with the post's address (and its title, where the network accepts one). Nothing is posted until the visitor confirms there.
- The menu closes on Esc, on a click outside, or after a choice. The bottom button's menu opens upward.

**Files**
- New `src/components/ShareButton.tsx`.
- `src/pages/NewsDetail.tsx`: the two buttons, both sharing the post's address.
- `src/styles/site.css`: the `.share`, `.share-menu`, `.news-actions` and `.sr-only` styles, plus `z-index` on `.news-hero` so the menu sits above the cover photo.

**Known limitation**
- On the live site, Facebook, Telegram and LinkedIn link previews will show the site's general title rather than the post's headline and photo. Those services read the page's HTML without running the app, and the HTML is the same for every page. Fixing this needs a small PHP step that adds the post's title, summary and cover image to the HTML for `/our-content/news/...` addresses. Not done yet.

**Checked**
- Build and lint clean.
- Share test 13/13 covering:
  - the menu contents and its addresses
  - new-tab safety (`noopener`)
  - Esc and click-outside
  - Copy link puts the post address on the clipboard
  - the upward menu at the bottom
  - no console errors
- News detail test still 25/25.

---

## 2026-12-15 — News detail page

Each news post now has its own page, e.g. `/our-content/news/71-mekong-growth-fund-launched-to-boost-regional-infrastructure`.

**The page**
- Breadcrumb, date, a "Top story · Tag" badge when featured, the headline, and the summary as the intro.
- A large cover photo; click it to view full-screen.
- The full story, followed by a "Photos" grid of the post's other images. Each photo opens the full-screen viewer, with the arrow keys and Esc.
- "← All news", then Older/Newer links to the neighbouring posts, then "More news" with the next 3 posts and the contact band.
- The browser tab shows the post title.
- An unknown or removed post shows "News post not found" with a link back.

**How visitors get there**
- **News cards** on the home page and on Our content: the photo, the headline and "Read more →" now open the post's page instead of expanding the card in place. The dashboard preview still expands in place.
- **Top stories:** the headline links to the post's page.
- **Old links** to `/our-content#news-12` redirect to the new page.
- **Short or outdated addresses:** a bare `/our-content/news/12`, or an address with an old title, is corrected to the current address. The number is what identifies the post, so editing a title never breaks old links.
- **Pages of news:** the page number now appears in the address (`/our-content?page=3`). The browser's Back button from a post returns to the same page of news.

**Files**
- New `src/pages/NewsDetail.tsx`.
- `src/App.tsx`: the route `/our-content/news/:ref`.
- `src/pageMeta.ts`: `NEWS_BASE`, `slugify`, `newsPath` and `metaFor`; detail pages use the wave scene.
- `src/components/Layout.tsx`: uses `metaFor`.
- `src/components/Blocks.tsx`: `NewsArticle` takes `to` and no longer has `open`/`onToggle`; `StoryCard` takes `to` instead of `onOpen`.
- `src/pages/OurContent.tsx`: the open-in-place logic is removed; the news page comes from `?page=`; old `#news-N` links redirect.
- `src/pages/Home.tsx`: the cards link to the posts.
- `src/styles/site.css`: the `.news-hero`, `.news-cover`, `.news-text`, `.news-gallery`, `.news-adjacent` and `.news.three` styles.
- No server change is needed: the existing `.htaccess` already sends any unknown address to the app.

**Checked**
- Build and lint clean.
- Browser test 25/25 covering:
  - the card, headline, top-story and home-page links
  - the content and gallery
  - the viewer
  - Older/Newer navigation
  - correcting a bare address
  - the old `#news-N` redirect
  - `?page=3`, plus returning to page 3 with Back
  - the not-found page
  - no console errors

---

## 2026-12-15 — Certificates shown as a masonry layout

**What changed**
- The Recognition section no longer forces every certificate into an equal 4:3 white box.
- Each certificate now shows at its real shape (portrait or landscape) in staggered columns: 3 on desktop, 2 on tablets and 1 on phones.
- Clicking a certificate opens it full-screen in the same viewer as news photos. The arrow keys move through all 48 certificates and Esc closes it.
- The order now runs down each column (1, 2, 3, 4 down the first column, then the next column). Pagination still shows 12 per page.

**Files**
- `src/components/Blocks.tsx`: `CertCard` takes an optional `onOpen`, and the image is a button when it's set.
- `src/pages/OurContent.tsx`: certificate viewer state, using the existing `Lightbox`.
- `src/styles/site.css`: `.certs` uses CSS columns instead of a grid; `.cert` now has auto height; added `.cert-open`.

**Checked**
- Build and lint clean.
- Browser test 22/22: all the pagination checks, plus opening a certificate on page 2, moving with the arrow key, closing with Esc, and no console errors.

---

## 2026-12-15 — Pagination on Our content

**What it does**
- Recent news shows 9 posts per page. Page 1 starts with the newest post as the wide card; later pages show a plain two-column grid.
- Recognition shows 12 certificates per page.
- Under each section: Prev, the page numbers (shortened with … when there are many), and Next. The current page is highlighted, and Prev/Next are disabled at either end.
- Changing page scrolls back to the top of that section.
- A link to a post (`/our-content#news-N`) and a click on a top story both open the page that holds the post, then open and scroll to it.
- Top stories aren't paginated (there are only ever a few).

**Files**
- `src/components/Pagination.tsx`: new reusable page-number bar.
- `src/pages/OurContent.tsx`: page state for news and certificates, page sizes (`NEWS_PER_PAGE`, `CERTS_PER_PAGE`), and section ids `recent-news` and `recognition`.
- `src/styles/site.css`: `.pager` styles (built on the existing `.chip` buttons) and `.page-section` scroll margin.

**Checked**
- Build and lint clean.
- Headless browser test: 19/19 against the local data (65 news = 8 pages, 48 certificates = 4 pages). It covered page sizes, the wide card only on page 1, Prev/Next, scrolling, the filters, a deep link to a post on page 4, a top-story click, and no console errors.

---

## 2026-12-15 — Imported the old site's news and certificates

Imported the content of the previous site (`Documents\GitHub\WorldbridgeGroup2.0`) into the dashboard.

**Imported into the local site**
- 65 news posts (July 2017 – September 2026), all published
- 3 top stories: wbg060 → Logistics, wbg043 → Banking, wbg035 → Hospitality
- 48 certificates, in their original order
- 514 images, as web-sized copies

**How the old data was mapped**
- First paragraph of each post → **Summary**. Very long first paragraphs are split at a sentence. The remaining paragraphs → **Full story**.
- Cover (`thumbnail`) → first image, followed by the post's `images` list (duplicates removed). Applies to the 14 posts with an empty list and the 20 whose cover wasn't in their list.
- Dates like "September 23, 2026" → `2026-09-23`.
- 7 certificates had no description, so one was made from the file name. **To do:** edit these under Recognition.
- The starter content (6 posts, 3 certificates) was replaced.

**Added**
- `scripts/prepare-legacy-images.php`: makes web-sized copies of the old images. News is limited to 2000px and certificates to 2400px. Phone-photo rotation is fixed, and small images are copied unchanged. Total size went from 739 MB to 166 MB; the largest copy is 2.0 MB. Output goes to `legacy-import/images/` with a `manifest.json`. Originals are never changed.
- `scripts/import-legacy.mjs`: imports through the dashboard API, so it works for both local and live:
  - Options: `--source`, `--site`, `--email`, `--replace` (delete existing news and certificates first), `--status`, `--dry-run`.
  - Safe to re-run: posts are matched by title and date, certificates by description.
  - Uploaded images are remembered per site in `legacy-import/images/uploaded-<host>.json`, so a re-run resumes without uploading anything twice.

**Changed**
- Database **schema version 3**, applied automatically: news title column widened to 300 characters, certificate description to 500 (MySQL only; SQLite doesn't enforce lengths). See `public/api/lib/schema.php`.
- Limits raised in the API (`public/api/index.php`, `public/api/lib/core.php`) and the dashboard (`src/admin/GalleryField.tsx`, `src/admin/entities.tsx`):
  - Images per news post: 20 → 50, because one post has 38.
  - News title: 200 → 300 characters.
  - Certificate description: 200 → 500 characters, now a multi-line box.
- `.gitignore`: added `legacy-import`.

**Checked**
- A dry run before importing.
- After importing: counts match and sample images load.
- A second run created no duplicates and uploaded no images again.

**Notes**
- **Possible duplicate in the old data:** wbg021 (21 Jun 2021) and wbg022 (9 Jul 2021) have nearly the same title. Check whether both should stay.
- **Live site:** run the import once with `--replace` right after setup, and never again with `--replace`. See "Moving it to the live site" in DEPLOY.md and the command in the script header.
- **Backup:** the local database from before the import was saved to the session scratchpad (temporary folder).

---

## 2026-12-15 — Multiple images per news post; top stories chosen from news

**News: several images per post**
- A post now has an ordered image list. The first image is the cover on the card, which shows an "N photos" badge when there's more than one. The rest appear as a gallery under "Read more".
- Clicking any photo opens a full-screen viewer, with previous/next, arrow keys and Esc. It's the `Lightbox` component in `src/components/Blocks.tsx`.
- New dashboard field `src/admin/GalleryField.tsx`:
  - Upload or drop several images at once.
  - Reorder with ← →, make one the cover with ★, remove with ×.
  - Paste an `https://` image link.

**Top stories are now news posts**
- Top stories are no longer separate entries. An editor picks an existing news post and gives it a tag.
- New dashboard screen `src/admin/TopStories.tsx`:
  - A list of featured posts, with **Edit tag** and **Remove** (remove keeps the news post).
  - A searchable picker with a live preview.
- A top story shows on the site only while its news post is published.
- On the site, clicking a top story opens and scrolls to its news post. Links like `/our-content#news-12` work too.
- The News list in the dashboard shows a "Top story · Tag" badge.

**API** (`public/api/index.php`)
- News saves `images` (a list, max 50) plus the cover in `image`, and returns `isTop` / `topTag`.
- New: `GET /api/stories`, `PUT /api/stories/{newsId}` (`{ "tag": "…" }`), `DELETE /api/stories/{newsId}`.
- `/api/public/content` builds top stories from published news.
- Every request now checks the database version and upgrades it if needed (`ensure_schema()`).

**Database: schema version 2** (`public/api/lib/schema.php`, applied automatically)
- New `meta` table that stores the schema version.
- `news` gains `images` (a JSON list), `is_top` and `top_tag`.
- Each existing cover image becomes the first item in its post's list.
- Old `top_stories` rows become news posts with `is_top = 1`, and that table is dropped. The old optional link field was dropped; it was empty.
- The setup page now uses `ensure_schema()`. Starter content now creates top stories as news posts.

**Website**
- Updated `src/data/types.ts`, `src/data/content.ts` (fallback data), `src/data/siteContent.ts` and `src/pages/OurContent.tsx`.
- Added gallery, viewer and photo-badge styles to `src/styles/site.css`.
- News posts got a `scroll-margin-top`, so links don't land under the fixed header.

**Dev tooling**
- `scripts/php-dev-router.php`: the `WB_DEV_DATA` environment variable can point tests at a throwaway data folder.

**Fixed during testing**
- Top-story picker: choosing a post and typing a tag quickly could lose one of the two.
- A link straight to a post left its top hidden under the menu bar.

**Tests:** API suite 66/66, browser test 23/23. The upgrade was also run on a copy of the old database.

---

## 2026-12-14 — Home page hero text moved left

- `src/styles/site.css`: added `.hero:not(.short) .wrap{max-width:1480px}`. This moves the home page headline block about 120px left on wide screens (narrower screens are unchanged).
- A temporary change to the 3D city position was undone; `src/three/background.ts` is back to its original offset (`-0.24`).

---

## 2026-12-14 — Content dashboard (`/admin`) with PHP API for cPanel

Editors can log in to manage news, top stories and recognition certificates, and upload images. Built for cPanel hosting (PHP 8.1+ and MySQL).

**PHP API** (`public/api/`, copied to `dist/api` on build)
- `index.php`: the router.
  - Public content (`/api/public/content`).
  - Login, logout and session check (`/api/auth/...`), and password change.
  - Content create/read/update/delete, image upload, and user management (admins only).
- `lib/core.php`: config loading, database (MySQL, or SQLite for local), JSON helpers, sessions, CSRF tokens, validation.
- `lib/schema.php`: tables and starter content.
- `install.php`: one-time setup page that creates the tables and first admin. It requires the `setup_key` from the config, and locks itself once an account exists.
- `config.sample.php`: config template. The real file is `wb-config.php` in the cPanel home folder, outside `public_html`.

**Security**
- Passwords are hashed.
- Login is locked for 15 minutes after 10 failed attempts.
- CSRF tokens are required on all changes.
- Uploads must be real images (checked by content), up to 5 MB, with random file names.
- `.htaccess` rules block the API's `lib/` folder and config, and stop anything in `uploads/` from running.
- Database errors are never shown to the browser.

**Hosting files**
- `public/.htaccess`: sends every address to the React app; security headers; caching.
- `public/api/.htaccess`, `public/api/lib/.htaccess`, `public/uploads/.htaccess`.

**Dashboard** (`src/admin/`, loaded only when `/admin` is opened)
- `AdminApp.tsx` (shell and navigation), `Login.tsx`, `EntityManager.tsx` (list, editor, drafts, publish/unpublish, live preview).
- `ImageField.tsx`, `Users.tsx` (admins: add, edit, deactivate, delete, reset password), `Account.tsx` (change password), `entities.tsx`, `types.ts`, `admin.css`.
- Roles: editors manage content; admins also manage accounts. There's always at least one active admin.

**Website**
- `src/api/client.ts`: API helper.
- `src/data/siteContent.ts`: the site loads news from the API, falling back to the bundled `content.ts` if the API can't be reached.
- `Home.tsx` and `OurContent.tsx` use live content. Story and certificate cards moved into `Blocks.tsx`.

**Local development**
- `scripts/php-dev-router.php`: local PHP server using SQLite in `dev-data/`. Setup key `local-dev-setup-key-2026`.
- `package.json`: added `npm run api`.
- `vite.config.ts`: forwards `/api` and `/uploads` to the local PHP server during `npm run dev`.
- `.gitignore`: added `dev-data`, `wb-config.php` and `public/api/config.php`.

**Docs**
- `DEPLOY.md`: cPanel setup, day-to-day use, updating, backups and troubleshooting.

**Fixed during testing**
- A stale validation message stayed on screen after the field was corrected.
- The dashboard's first data load was refactored to satisfy the linter.

**Tests:** API suite 53/53 and browser test 25/25 at release.

---

## 2026-12-14 — Converted the static site to React + TypeScript

Rebuilt the static HTML redesign concept (`Documents\WBG\worldbridge-site`, left unchanged) as a single React app.

**Structure**
- `src/App.tsx`: routes `/`, `/who-we-are`, `/our-business`, `/our-content`, `/contact`. Old `*.html` addresses redirect to these.
- `src/pageMeta.ts`: title and 3D scene per page.
- `src/components/`: `Layout` (curtain, canvas, header, footer), `Header`, `Footer`, `TLink` (page-fade links), `Reveal`, `Blocks`, `CompanyModal`, `Icon`.
- `src/pages/`: Home, WhoWeAre, OurBusiness, OurContent, Contact.
- `src/data/`:
  - `companies.ts`: 41 companies, extracted from the old page by script.
  - `divisions.ts`, `content.ts`, `types.ts`.
- `src/three/background.ts` and `landmarks.ts`: the 3D scenes ported to TypeScript, with one renderer that swaps scenes between pages. Colour management is turned off to match the original Three.js r144 look.
- `src/styles/site.css`: the original stylesheet, copied unchanged.
- `src/hooks/useReveal.ts`, `src/utils/scroll.ts`.

**Small improvements over the original**
- "Enquire" on a company pre-fills the contact form.
- With reduced motion turned on, the logo appears assembled.
- Old `.html` links redirect.

**Dependencies added:** `react-router-dom`, `three`, `@types/three`.
**Removed:** the Vite template's demo files and icons.

---

## 2026-12-14 — Project created

- Created with `npm create vite@latest worldbridge2027 -- --template react-ts`.

---

## Outside the project folder

These aren't tracked by git but are part of the setup:

- **PHP 8.3** installed to `C:\php` (official build, checksum verified). `C:\php\php.ini` was created with `fileinfo`, `mbstring`, `openssl` and `pdo_sqlite` enabled, and the upload limit raised to 8 MB. `C:\php` was added to the user PATH.
- **Local admin account** created in `dev-data/` (email: havkokfong@outlook.com). Change its password under My account.
- **Documents created** in `Documents\WorldBridge2027\`:
  - `How-the-WorldBridge-site-was-built.pdf`: how the conversion was done.
  - `Deploying-to-cPanel-Guide.pdf`: step-by-step deployment. Its day-to-day table predates the multi-image and top-story features; `DEPLOY.md` is current.
  - `How-the-site-was-made-SEO-friendly.pdf` (2026-12-15, 10 pages): explains the SEO work step by step, with before/after examples, test results, the go-live checklist, tips for writing news posts and possible next steps.
