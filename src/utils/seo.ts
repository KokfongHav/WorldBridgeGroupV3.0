/**
 * Keeps the page's search and link-preview tags in step while visitors move around the app.
 * The first page load already has them (public/index.php writes them into the HTML); this updates
 * them for every page after that, which is what search engines see when they run the site's JavaScript.
 */
export interface Seo {
  title: string;
  description: string;
  /** Path (and query, if it matters) of the page's preferred address, e.g. /our-content?page=2 */
  path: string;
  /** Picture for link previews (absolute, or a path on this site). */
  image?: string;
  type?: 'website' | 'article';
  noindex?: boolean;
}

/** Shortens text for a meta description (same rule as snippet() in public/index.php). */
export function snippet(text: string, max = 160) {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[ ,.;:]+$/, '') + '…';
}

/** Default link-preview picture (same as SITE_LOGO in public/index.php). */
const SITE_IMAGE = 'https://worldbridge.com.kh/assets/Images/Elements/WBGroupOfCompanies.png';

/** The site's preferred address, from the canonical link the server wrote (falls back to this browser's). */
let origin: string | null = null;
function siteOrigin() {
  if (origin === null) {
    const href = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
    try {
      origin = href ? new URL(href).origin : window.location.origin;
    } catch {
      origin = window.location.origin;
    }
  }
  return origin;
}

function setTag(selector: string, make: () => HTMLElement, attr: string, value: string | null) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (value === null) {
    el?.remove();
    return;
  }
  if (!el) {
    el = make();
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

const meta = (key: 'name' | 'property', name: string, value: string | null) =>
  setTag(
    `meta[${key}="${name}"]`,
    () => {
      const m = document.createElement('meta');
      m.setAttribute(key, name);
      return m;
    },
    'content',
    value,
  );

export function applySeo(s: Seo) {
  const base = siteOrigin();
  const url = base + s.path;
  const img = s.image || SITE_IMAGE;
  const image = /^https?:\/\//.test(img) ? img : base + img;
  const shortTitle = s.title.replace(/ · WorldBridge Group$/, '');

  document.title = s.title;
  meta('name', 'description', s.description);
  meta('name', 'robots', s.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
  setTag(
    'link[rel="canonical"]',
    () => {
      const l = document.createElement('link');
      l.rel = 'canonical';
      return l;
    },
    'href',
    s.noindex ? null : url,
  );
  meta('property', 'og:type', s.type ?? 'website');
  meta('property', 'og:title', shortTitle);
  meta('property', 'og:description', s.description);
  meta('property', 'og:url', url);
  meta('name', 'twitter:title', shortTitle);
  meta('name', 'twitter:description', s.description);
  meta('property', 'og:image', image);
  meta('name', 'twitter:image', image);
  meta('name', 'twitter:card', img === SITE_IMAGE ? 'summary' : 'summary_large_image');

  // Structured data written by the server describes the page it was served for.
  document.querySelectorAll<HTMLScriptElement>('script[data-seo-path]').forEach((el) => {
    if (el.dataset.seoPath !== s.path) el.remove();
  });
}
