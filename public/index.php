<?php
/**
 * Front door for every page of the site (everything except the API and real files).
 *
 * The site itself is a React app, so every page starts from the same index.html. Search engines and
 * link previews (Facebook, Telegram, LinkedIn...) read that HTML before any JavaScript runs, so this
 * script fills in, for the page being asked for:
 *   - <title>, meta description, canonical address and robots rules
 *   - Open Graph / Twitter tags (the title, text and picture of a shared link)
 *   - structured data (JSON-LD): the organisation, NewsArticle for news posts, JobPosting for job
 *     openings (so they can appear in Google's job search), and breadcrumbs
 *   - the right status: 301 for old or untidy addresses, 404 for pages that don't exist
 *     (including jobs past their closing date)
 * It also serves /sitemap.xml (every page, published news post and open job) and /robots.txt.
 *
 * If the database can't be reached, pages are still served, with the general site title.
 * Page titles and descriptions here must match src/pageMeta.ts (used when moving between pages in the browser).
 */
declare(strict_types=1);

require __DIR__ . '/api/lib/core.php';
require __DIR__ . '/api/lib/schema.php';

const SITE_NAME = 'WorldBridge Group';
const SITE_LOGO = 'https://worldbridge.com.kh/assets/Images/Elements/WBGroupOfCompanies.png';
const SITE_SOCIAL = ['https://www.facebook.com/worldbridgegroup', 'https://www.instagram.com/worldbridge_group'];
const NEWS_BASE = '/our-content/news';

const PAGES = [
    '/' => [
        'title' => 'WorldBridge Group · Bridging Cambodia to the world',
        'description' => 'WorldBridge Group is one of Cambodia’s most trusted and diversified business groups. Since 1992 we have partnered with global brands in logistics, banking, real estate, health, media and more.',
        'name' => 'Home',
    ],
    '/who-we-are' => [
        'title' => 'Who we are · WorldBridge Group',
        'description' => 'From embassy logistics in 1992 to one of Cambodia’s most diversified groups: the story, values and partnerships behind WorldBridge Group.',
        'name' => 'Who we are',
    ],
    '/our-business' => [
        'title' => 'Our business · WorldBridge Group',
        'description' => 'Explore WorldBridge Group’s 14 business divisions and 40+ companies in Cambodia, from logistics and banking to real estate, health, hospitality and media.',
        'name' => 'Our business',
    ],
    '/our-content' => [
        'title' => 'Our content · WorldBridge Group',
        'description' => 'News, top stories and recognition from WorldBridge Group and its companies across Cambodia.',
        'name' => 'Our content',
    ],
    '/careers' => [
        'title' => 'Careers · WorldBridge Group',
        'description' => 'Join WorldBridge Group. See open positions across our companies in Cambodia, from logistics and banking to real estate, hospitality and media, and apply by email.',
        'name' => 'Careers',
    ],
    '/contact' => [
        'title' => 'Contact · WorldBridge Group',
        'description' => 'Contact WorldBridge Group in Phnom Penh about partnerships, investment and business opportunities in Cambodia.',
        'name' => 'Contact',
    ],
];

/** Addresses of the previous static site. */
const OLD_PAGES = [
    '/index.html' => '/',
    '/who-we-are.html' => '/who-we-are',
    '/our-business.html' => '/our-business',
    '/our-content.html' => '/our-content',
    '/contact.html' => '/contact',
];

/* ---------------- helpers ---------------- */

function e(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** The site's public address, e.g. https://www.worldbridge.com.kh (set 'site_url' in wb-config.php). */
function site_base(): string
{
    try {
        $url = (string) (cfg()['site_url'] ?? '');
    } catch (Throwable) {
        $url = '';
    }
    // Ignore the placeholder from config.sample.php, so a forgotten edit can't point Google elsewhere.
    if ($url !== '' && !str_contains($url, 'example.com')) {
        return rtrim($url, '/');
    }
    $host = preg_replace('/[^A-Za-z0-9.:\-]/', '', (string) ($_SERVER['HTTP_HOST'] ?? 'localhost'));
    return (is_https() ? 'https' : 'http') . '://' . $host;
}

function absolute(string $pathOrUrl): string
{
    return preg_match('#^https?://#i', $pathOrUrl) ? $pathOrUrl : site_base() . $pathOrUrl;
}

/** Same rule as slugify() in src/pageMeta.ts: lower-case Latin letters and digits joined by hyphens. */
function slugify(string $title): string
{
    $s = trim((string) preg_replace('/[^a-z0-9]+/', '-', strtolower($title)), '-');
    return strlen($s) <= 70 ? $s : (string) preg_replace('/-[^-]*$/', '', substr($s, 0, 71));
}

/** e.g. /our-content/news/12-post-title (same as newsPath() / jobPath() in src/pageMeta.ts) */
function item_path(string $base, int $id, string $title): string
{
    $slug = slugify($title);
    return $base . '/' . $id . ($slug !== '' ? '-' . $slug : '');
}

function news_path(int $id, string $title): string
{
    return item_path(NEWS_BASE, $id, $title);
}

/** Published jobs whose closing date hasn't passed (same rule as the public API). */
function open_jobs(?int $id = null): array
{
    ensure_schema();
    $sql = "SELECT * FROM careers WHERE status = 'published' AND (closing_date IS NULL OR closing_date >= ?)";
    $args = [site_today()];
    if ($id !== null) {
        $sql .= ' AND id = ?';
        $args[] = $id;
    }
    $st = db()->prepare($sql . ' ORDER BY post_date DESC, id DESC');
    $st->execute($args);
    return $st->fetchAll();
}

/** Job text as simple HTML for JobPosting (same rules as src/components/RichText.tsx). */
function rich_html(string $text): string
{
    $out = '';
    foreach (preg_split('/\n\s*\n/', trim(str_replace("\r", '', $text))) ?: [] as $block) {
        $para = [];
        $items = [];
        $flush = function () use (&$out, &$para, &$items): void {
            if ($para) {
                $out .= '<p>' . e(implode(' ', $para)) . '</p>';
                $para = [];
            }
            if ($items) {
                $out .= '<ul><li>' . implode('</li><li>', array_map('e', $items)) . '</li></ul>';
                $items = [];
            }
        };
        foreach (explode("\n", $block) as $line) {
            $line = trim($line);
            if ($line === '') {
                continue;
            }
            if (preg_match('/^[-*•]\s+(.*)$/u', $line, $m)) {
                if ($para) {
                    $flush();
                }
                $items[] = $m[1];
            } else {
                if ($items) {
                    $flush();
                }
                $para[] = $line;
            }
        }
        $flush();
    }
    return $out;
}

/** Shortens text for a meta description (about 160 characters, cut at a word). */
function snippet(string $text, int $max = 160): string
{
    $text = trim((string) preg_replace('/\s+/u', ' ', $text));
    if (mb_strlen($text) <= $max) {
        return $text;
    }
    $cut = mb_substr($text, 0, $max - 1);
    $space = mb_strrpos($cut, ' ');
    return rtrim($space > $max * 0.6 ? mb_substr($cut, 0, $space) : $cut, ' ,.;:') . '…';
}

/** @return never */
function redirect(string $to): void
{
    header('Location: ' . $to, true, 301);
    exit;
}

function published_news(?int $id = null): array
{
    ensure_schema();
    if ($id !== null) {
        $st = db()->prepare("SELECT * FROM news WHERE id = ? AND status = 'published'");
        $st->execute([$id]);
        return $st->fetchAll();
    }
    return db()->query("SELECT id, title, image, images, post_date, updated_at FROM news WHERE status = 'published' ORDER BY post_date DESC, id DESC")->fetchAll();
}

function organization(): array
{
    return [
        '@type' => 'Organization',
        '@id' => site_base() . '/#organization',
        'name' => SITE_NAME,
        'url' => site_base() . '/',
        'logo' => SITE_LOGO,
        'foundingDate' => '1992',
        'address' => ['@type' => 'PostalAddress', 'addressLocality' => 'Phnom Penh', 'addressCountry' => 'KH'],
        'sameAs' => SITE_SOCIAL,
    ];
}

/* ---------------- request ---------------- */

$uri = (string) ($_SERVER['REQUEST_URI'] ?? '/');
$path = (string) (parse_url($uri, PHP_URL_PATH) ?: '/');
$query = (string) (parse_url($uri, PHP_URL_QUERY) ?? '');

if ($path === '/robots.txt') {
    header('Content-Type: text/plain; charset=utf-8');
    header('Cache-Control: public, max-age=3600');
    echo "User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: " . site_base() . "/sitemap.xml\n";
    exit;
}

if ($path === '/sitemap.xml') {
    $urls = [];
    foreach (array_keys(PAGES) as $p) {
        $urls[] = ['loc' => site_base() . $p];
    }
    try {
        foreach (published_news() as $n) {
            $cover = decode_images($n)[0] ?? '';
            $urls[] = [
                'loc' => site_base() . news_path((int) $n['id'], (string) $n['title']),
                'lastmod' => substr((string) ($n['updated_at'] ?: $n['post_date']), 0, 10),
                'image' => $cover !== '' ? absolute($cover) : null,
            ];
        }
        foreach (open_jobs() as $j) {
            $urls[] = [
                'loc' => site_base() . item_path('/careers', (int) $j['id'], (string) $j['title']),
                'lastmod' => substr((string) ($j['updated_at'] ?: $j['post_date']), 0, 10),
            ];
        }
    } catch (Throwable $err) {
        error_log('sitemap: ' . $err->getMessage()); // still list the main pages
    }
    header('Content-Type: application/xml; charset=utf-8');
    header('Cache-Control: public, max-age=3600');
    echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
    echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' . "\n";
    foreach ($urls as $u) {
        echo '  <url><loc>' . e($u['loc']) . '</loc>';
        if (!empty($u['lastmod'])) {
            echo '<lastmod>' . e($u['lastmod']) . '</lastmod>';
        }
        if (!empty($u['image'])) {
            echo '<image:image><image:loc>' . e($u['image']) . '</image:loc></image:image>';
        }
        echo "</url>\n";
    }
    echo "</urlset>\n";
    exit;
}

// Tidy addresses: old .html pages and trailing slashes get a permanent redirect.
if (isset(OLD_PAGES[$path])) {
    redirect(OLD_PAGES[$path]);
}
if ($path !== '/' && str_ends_with($path, '/') && !str_starts_with($path, '/admin')) {
    redirect(rtrim($path, '/') . ($query !== '' ? '?' . $query : ''));
}

/* ---------------- what this page is ---------------- */

$status = 200;
$page = [
    'title' => PAGES['/']['title'],
    'description' => PAGES['/']['description'],
    'path' => $path,
    'type' => 'website',
    'image' => SITE_LOGO,
    'noindex' => false,
    'jsonld' => [],
    'article' => null,
];
$graph = [organization()];

if (isset(PAGES[$path])) {
    $page = array_merge($page, PAGES[$path]);
    if ($path === '/') {
        $graph[] = ['@type' => 'WebSite', '@id' => site_base() . '/#website', 'url' => site_base() . '/', 'name' => SITE_NAME, 'publisher' => ['@id' => site_base() . '/#organization']];
    }
    // Pages 2, 3... of the news list are their own pages.
    if ($path === '/our-content' && preg_match('/(?:^|&)page=(\d+)/', $query, $m) && (int) $m[1] > 1) {
        $page['path'] = '/our-content?page=' . (int) $m[1];
        $page['title'] = 'Our content, page ' . (int) $m[1] . ' · WorldBridge Group';
    }
} elseif (preg_match('#^' . NEWS_BASE . '/(\d+)(?:-[^/]*)?$#', $path, $m)) {
    try {
        $post = published_news((int) $m[1])[0] ?? null;
    } catch (Throwable $err) {
        error_log('news page: ' . $err->getMessage());
        $post = false; // database trouble: serve the page anyway, the app will try again
    }
    if ($post) {
        $canonical = news_path((int) $post['id'], (string) $post['title']);
        if ($path !== $canonical) {
            redirect($canonical);
        }
        $images = array_map('absolute', decode_images($post));
        $url = site_base() . $canonical;
        $modified = substr((string) $post['updated_at'], 0, 10);
        $page = array_merge($page, [
            'title' => $post['title'] . ' · WorldBridge Group',
            'description' => snippet((string) ($post['summary'] ?: $post['body'])),
            'path' => $canonical,
            'type' => 'article',
            'image' => $images[0] ?? SITE_LOGO,
            'article' => ['published' => $post['post_date'], 'modified' => $modified],
        ]);
        $graph[] = [
            '@type' => 'NewsArticle',
            '@id' => $url . '#article',
            'headline' => mb_substr((string) $post['title'], 0, 110),
            'description' => $page['description'],
            'image' => $images ?: [SITE_LOGO],
            'datePublished' => $post['post_date'],
            'dateModified' => $modified ?: $post['post_date'],
            'mainEntityOfPage' => $url,
            'author' => ['@id' => site_base() . '/#organization'],
            'publisher' => ['@id' => site_base() . '/#organization'],
        ];
        $graph[] = [
            '@type' => 'BreadcrumbList',
            'itemListElement' => [
                ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => site_base() . '/'],
                ['@type' => 'ListItem', 'position' => 2, 'name' => 'Our content', 'item' => site_base() . '/our-content'],
                ['@type' => 'ListItem', 'position' => 3, 'name' => (string) $post['title'], 'item' => $url],
            ],
        ];
    } elseif ($post === null) {
        $status = 404;
        $page = array_merge($page, ['title' => 'News post not found · WorldBridge Group', 'noindex' => true]);
    }
} elseif (preg_match('#^/careers/(\d+)(?:-[^/]*)?$#', $path, $m)) {
    try {
        $job = open_jobs((int) $m[1])[0] ?? null;
    } catch (Throwable $err) {
        error_log('job page: ' . $err->getMessage());
        $job = false; // database trouble: serve the page anyway, the app will try again
    }
    if ($job) {
        $canonical = item_path('/careers', (int) $job['id'], (string) $job['title']);
        if ($path !== $canonical) {
            redirect($canonical);
        }
        $url = site_base() . $canonical;
        $company = trim((string) $job['company']) ?: SITE_NAME;
        $page = array_merge($page, [
            'title' => $job['title'] . ' · Careers · WorldBridge Group',
            'description' => snippet((string) ($job['summary'] ?: $job['description'])),
            'path' => $canonical,
        ]);
        $description = rich_html((string) $job['summary']) . rich_html((string) $job['description']);
        if (trim((string) $job['requirements']) !== '') {
            $description .= '<h3>Requirements</h3>' . rich_html((string) $job['requirements']);
        }
        $posting = [
            '@type' => 'JobPosting',
            '@id' => $url . '#job',
            'title' => (string) $job['title'],
            'description' => $description,
            'datePosted' => $job['post_date'],
            'employmentType' => [
                'Full-time' => 'FULL_TIME',
                'Part-time' => 'PART_TIME',
                'Contract' => 'CONTRACTOR',
                'Internship' => 'INTERN',
                'Temporary' => 'TEMPORARY',
            ][$job['job_type']] ?? 'OTHER',
            'hiringOrganization' => $company === SITE_NAME
                ? ['@type' => 'Organization', 'name' => SITE_NAME, 'sameAs' => site_base() . '/', 'logo' => SITE_LOGO]
                : ['@type' => 'Organization', 'name' => $company, 'parentOrganization' => ['@id' => site_base() . '/#organization']],
            'jobLocation' => [
                '@type' => 'Place',
                'address' => ['@type' => 'PostalAddress', 'addressLocality' => (string) $job['location'], 'addressCountry' => 'KH'],
            ],
            'identifier' => ['@type' => 'PropertyValue', 'name' => SITE_NAME, 'value' => 'WB-JOB-' . $job['id']],
            'directApply' => false,
            'url' => $url,
        ];
        if (!empty($job['closing_date'])) {
            $posting['validThrough'] = $job['closing_date'] . 'T23:59:59+07:00';
        }
        $graph[] = $posting;
        $graph[] = [
            '@type' => 'BreadcrumbList',
            'itemListElement' => [
                ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => site_base() . '/'],
                ['@type' => 'ListItem', 'position' => 2, 'name' => 'Careers', 'item' => site_base() . '/careers'],
                ['@type' => 'ListItem', 'position' => 3, 'name' => (string) $job['title'], 'item' => $url],
            ],
        ];
    } elseif ($job === null) {
        // Closed, withdrawn or never existed: tell search engines to drop it.
        $status = 404;
        $page = array_merge($page, ['title' => 'Position no longer open · WorldBridge Group', 'noindex' => true]);
    }
} elseif ($path === '/admin' || str_starts_with($path, '/admin/')) {
    $page = array_merge($page, ['title' => 'Dashboard · WorldBridge Group', 'noindex' => true]);
} else {
    $status = 404;
    $page = array_merge($page, ['title' => 'Page not found · WorldBridge Group', 'noindex' => true]);
}

/* ---------------- send index.html with the page's tags ---------------- */

$html = @file_get_contents(defined('WB_INDEX_HTML') ? WB_INDEX_HTML : __DIR__ . '/index.html');
if ($html === false) {
    http_response_code(500);
    exit('The site files are missing (index.html).');
}

$url = site_base() . $page['path'];
$tags = [
    '<meta name="description" content="' . e($page['description']) . '" />',
    '<meta name="robots" content="' . ($page['noindex'] ? 'noindex, nofollow' : 'index, follow, max-image-preview:large') . '" />',
];
if (!$page['noindex']) {
    $tags[] = '<link rel="canonical" href="' . e($url) . '" />';
}
$og = [
    'og:site_name' => SITE_NAME,
    'og:locale' => 'en_US',
    'og:type' => $page['type'],
    'og:title' => preg_replace('/ · WorldBridge Group$/', '', $page['title']),
    'og:description' => $page['description'],
    'og:url' => $url,
    'og:image' => $page['image'],
];
$article = $page['article'];
if (is_array($article)) {
    $og['article:published_time'] = $article['published'];
    if ($article['modified'] !== '') {
        $og['article:modified_time'] = $article['modified'];
    }
}
foreach ($og as $k => $v) {
    $tags[] = '<meta property="' . $k . '" content="' . e((string) $v) . '" />';
}
$tags[] = '<meta name="twitter:card" content="' . ($page['image'] !== SITE_LOGO ? 'summary_large_image' : 'summary') . '" />';
$tags[] = '<meta name="twitter:title" content="' . e($og['og:title']) . '" />';
$tags[] = '<meta name="twitter:description" content="' . e($page['description']) . '" />';
$tags[] = '<meta name="twitter:image" content="' . e($page['image']) . '" />';
if (!$page['noindex']) {
    // data-seo-path lets the app remove this when the visitor moves to another page.
    $json = json_encode(['@context' => 'https://schema.org', '@graph' => $graph], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP);
    $tags[] = '<script type="application/ld+json" data-seo-path="' . e($page['path']) . '">' . $json . '</script>';
}

$html = (string) preg_replace('#<title>.*?</title>#s', '<title>' . e($page['title']) . '</title>', $html, 1);
$html = (string) preg_replace('#\s*<meta\s+name="description"[^>]*>#', '', $html, 1);
$html = str_replace('</head>', '    ' . implode("\n    ", $tags) . "\n  </head>", $html);

http_response_code($status);
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
if ($page['noindex']) {
    header('X-Robots-Tag: noindex, nofollow');
}
echo $html;
