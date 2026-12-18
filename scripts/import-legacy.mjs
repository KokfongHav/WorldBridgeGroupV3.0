// Imports the old site's news, top stories and certificates into the dashboard, through its API,
// so the same command works for your local copy and for the live cPanel site.
//
//   1. Make web-sized images first (once):
//        php -d extension=gd -d extension=exif scripts/prepare-legacy-images.php "<old-site-folder>"
//   2. Import (you'll be asked for the password, or set WB_PASSWORD):
//        node scripts/import-legacy.mjs --source "<old-site-folder>" --site http://127.0.0.1:8000 --email you@example.com --replace
//
// Options:
//   --source <folder>   the old project (contains src/Utility/news.json and public/assets/Images)
//   --site <url>        the site to import into, e.g. http://127.0.0.1:8000 or https://worldbridge.com.kh
//   --email <email>     an admin or editor account on that site
//   --replace           first delete ALL news and certificates already on that site
//   --status <s>        published (default) or draft
//   --dry-run           show what would be imported without changing anything
//
// Without --replace it is safe to run again: posts are matched by title + date and updated in place,
// certificates by description, and images already uploaded to that site are reused.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';

const here = dirname(fileURLToPath(import.meta.url));
const IMG_DIR = join(here, '..', 'legacy-import', 'images');

// Tags for the old site's top stories (its data had none). Others fall back to "News".
const TOP_TAGS = { wbg060: 'Logistics', wbg043: 'Banking', wbg035: 'Hospitality' };

/* ---------- arguments ---------- */
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const flag = (name) => args.includes(`--${name}`);
const source = opt('source');
const site = (opt('site') ?? '').replace(/\/$/, '');
const email = opt('email');
const status = opt('status') ?? 'published';
const replace = flag('replace');
const dryRun = flag('dry-run');
if (!source || !site || !email || !['published', 'draft'].includes(status)) {
  console.error('Usage: node scripts/import-legacy.mjs --source "<old-site-folder>" --site <url> --email <email> [--replace] [--status published|draft] [--dry-run]');
  process.exit(1);
}
const manifestPath = join(IMG_DIR, 'manifest.json');
if (!existsSync(manifestPath)) {
  console.error('Web-sized images not found. Run scripts/prepare-legacy-images.php first.');
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

/* ---------- read the old data ---------- */
const util = join(source, 'src', 'Utility');
const oldNews = JSON.parse(readFileSync(join(util, 'news.json'), 'utf8'));
const oldTop = JSON.parse(readFileSync(join(util, 'topStories.json'), 'utf8'));
const oldCerts = JSON.parse(readFileSync(join(util, 'Certificates.json'), 'utf8'));

const isoDate = (s) => {
  const d = new Date(s);
  if (isNaN(d)) throw new Error(`Unreadable date: ${s}`);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** First paragraph becomes the card summary, the rest the full story. Very long first paragraphs are split at a sentence. */
function splitText(des) {
  const paras = des.map((p) => p.trim()).filter(Boolean);
  let summary = paras[0] ?? '';
  let rest = paras.slice(1);
  if (summary.length > 1000) {
    const sentences = summary.match(/[^.!?]+[.!?]+["”’)]*\s*|[^.!?]+$/g) ?? [summary];
    let s = '';
    let k = 0;
    while (k < sentences.length && (s.length < 300 || s.length + sentences[k].length <= 700)) s += sentences[k++];
    const remainder = sentences.slice(k).join('').trim();
    summary = s.trim();
    if (remainder) rest = [remainder, ...rest];
  }
  if (summary.length > 1500) {
    rest = [summary, ...rest];
    summary = summary.slice(0, 1400).replace(/\s+\S*$/, '') + '…';
  }
  return { summary, body: rest.join('\n\n') };
}

/** Description from a file name, for certificates that had none, e.g. "Red Cross K WorldBridge 2026". */
const nameToText = (file) =>
  basename(file)
    .replace(/\.[a-z]+$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\bFrame\b/i, '')
    .replace(/\s+/g, ' ')
    .trim();

const newsItems = oldNews
  .map((n) => {
    const files = [...new Set([basename(n.thumbnail ?? ''), ...(n.images ?? []).map((f) => basename(f))].filter(Boolean))];
    return { legacyId: n.titleId, title: n.title.trim(), postDate: isoDate(n.date), files: files.map((f) => `News/${f}`), ...splitText(n.des ?? []) };
  })
  .sort((a, b) => a.postDate.localeCompare(b.postDate) || a.legacyId.localeCompare(b.legacyId)); // oldest first → ids follow dates

const certItems = oldCerts.map((c, i) => {
  const desc = (c.description ?? '').trim();
  return { title: desc || nameToText(c.certificate), fromFileName: !desc, file: `Certificates/${basename(c.certificate)}`, sortOrder: (i + 1) * 10 };
});

const imageCount = new Set([...newsItems.flatMap((n) => n.files), ...certItems.map((c) => c.file)]).size;
console.log(`Old data: ${newsItems.length} news posts, ${oldTop.length} top stories, ${certItems.length} certificates, ${imageCount} images.`);
const missing = [...newsItems.flatMap((n) => n.files), ...certItems.map((c) => c.file)].filter((f) => !manifest[f]);
if (missing.length) {
  console.error(`These images have no web-sized copy; run prepare-legacy-images.php again:\n  ${missing.join('\n  ')}`);
  process.exit(1);
}
if (dryRun) {
  for (const n of newsItems) console.log(`  ${n.postDate}  ${n.legacyId}  ${n.files.length} img  summary ${n.summary.length}ch  ${n.title.slice(0, 70)}`);
  console.log(`  certificates with a description made from the file name: ${certItems.filter((c) => c.fromFileName).map((c) => `"${c.title}"`).join(', ')}`);
  console.log('Dry run: nothing was changed.');
  process.exit(0);
}

/* ---------- API client ---------- */
let cookie = '';
let csrf = '';
async function api(method, path, body) {
  const headers = { Accept: 'application/json' };
  if (cookie) headers.cookie = cookie;
  if (method !== 'GET' && csrf) headers['X-CSRF-Token'] = csrf;
  let payload;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${site}/api/${path}`, { method, headers, body: payload });
      const set = res.headers.get('set-cookie');
      const m = set?.match(/wb_admin=([^;]*)/);
      if (m) cookie = `wb_admin=${m[1]}`;
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = { error: text.slice(0, 200) };
      }
      if (data?.csrf) csrf = data.csrf;
      if (!res.ok) throw Object.assign(new Error(`${method} ${path}: ${data?.error ?? res.status}`), { status: res.status, retry: res.status >= 500 });
      return data;
    } catch (e) {
      // Retry network hiccups and server errors a few times (shared hosting can be flaky).
      if (attempt < 4 && (e.retry || !e.status)) {
        await new Promise((r) => setTimeout(r, 1000 * attempt));
        continue;
      }
      throw e;
    }
  }
}

async function askPassword() {
  if (process.env.WB_PASSWORD) return process.env.WB_PASSWORD;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(`Password for ${email} on ${site}: `, (a) => (rl.close(), resolve(a))));
}

/* ---------- import ---------- */
const host = new URL(site).host.replace(/[^a-z0-9.-]/gi, '_');
const uploadedPath = join(IMG_DIR, `uploaded-${host}.json`);
const uploaded = existsSync(uploadedPath) ? JSON.parse(readFileSync(uploadedPath, 'utf8')) : {};

async function urlFor(key) {
  if (uploaded[key]) return uploaded[key];
  const file = manifest[key].file;
  const bytes = readFileSync(join(IMG_DIR, file));
  const type = /\.png$/i.test(file) ? 'image/png' : 'image/jpeg';
  const fd = new FormData();
  fd.append('file', new Blob([bytes], { type }), basename(file));
  const { url } = await api('POST', 'upload', fd);
  uploaded[key] = url;
  writeFileSync(uploadedPath, JSON.stringify(uploaded, null, 2)); // saved after each upload, so a re-run resumes
  return url;
}

const me = await api('POST', 'auth/login', { email, password: await askPassword() }).catch((e) => {
  console.error(e.status === 401 ? 'Login failed: wrong email or password.' : e.message);
  process.exit(1);
});
console.log(`Logged in to ${site} as ${me.user.name} (${me.user.role}).`);

if (replace) {
  const news = (await api('GET', 'news')).items;
  const certs = (await api('GET', 'certificates')).items;
  console.log(`--replace: deleting ${news.length} news posts and ${certs.length} certificates already on the site…`);
  for (const n of news) await api('DELETE', `news/${n.id}`);
  for (const c of certs) await api('DELETE', `certificates/${c.id}`);
}

const existingNews = (await api('GET', 'news')).items;
const byKey = new Map(existingNews.map((n) => [`${norm(n.title)}|${n.postDate}`, n.id]));
const idFor = {};
let created = 0, updated = 0;
const totalImgs = Object.keys(uploaded).length;
for (const [i, n] of newsItems.entries()) {
  const images = [];
  for (const f of n.files) images.push(await urlFor(f));
  const payload = { title: n.title, postDate: n.postDate, summary: n.summary, body: n.body, images, status };
  const existing = byKey.get(`${norm(n.title)}|${n.postDate}`);
  let saved;
  if (existing) {
    saved = await api('PUT', `news/${existing}`, payload);
    updated++;
  } else {
    saved = await api('POST', 'news', payload);
    created++;
  }
  idFor[n.legacyId] = saved.id;
  process.stdout.write(`\rNews ${i + 1}/${newsItems.length} (${Object.keys(uploaded).length - totalImgs} new images uploaded)   `);
}
console.log(`\nNews: ${created} created, ${updated} updated.`);

for (const t of oldTop) {
  const id = idFor[t.titleId];
  if (!id) {
    console.warn(`  Top story ${t.titleId} has no matching news post; skipped.`);
    continue;
  }
  await api('PUT', `stories/${id}`, { tag: TOP_TAGS[t.titleId] ?? 'News' });
}
console.log(`Top stories: ${oldTop.length} set (${oldTop.map((t) => `${t.titleId} → ${TOP_TAGS[t.titleId] ?? 'News'}`).join(', ')}).`);

const existingCerts = (await api('GET', 'certificates')).items;
const certByTitle = new Map(existingCerts.map((c) => [norm(c.title), c.id]));
let cCreated = 0, cUpdated = 0;
for (const [i, c] of certItems.entries()) {
  const payload = { title: c.title, image: await urlFor(c.file), sortOrder: c.sortOrder, status };
  const existing = certByTitle.get(norm(c.title));
  if (existing) {
    await api('PUT', `certificates/${existing}`, payload);
    cUpdated++;
  } else {
    await api('POST', 'certificates', payload);
    cCreated++;
  }
  process.stdout.write(`\rCertificates ${i + 1}/${certItems.length}   `);
}
console.log(`\nCertificates: ${cCreated} created, ${cUpdated} updated.`);
const named = certItems.filter((c) => c.fromFileName);
if (named.length) console.log(`  ${named.length} had no description, so one was made from the file name (edit them in the dashboard):\n    ${named.map((c) => c.title).join('\n    ')}`);
console.log(`Done. ${Object.keys(uploaded).length} images on ${site} (record kept in legacy-import/images/uploaded-${host}.json).`);
