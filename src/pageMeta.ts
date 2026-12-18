import type { SceneType } from './data/types';

export interface PageMeta {
  title: string;
  /** Shown under the title in search results (about 150–160 characters). */
  description: string;
  scene: SceneType;
  /** Keep the page out of search results (dashboard, "not found"). */
  noindex?: boolean;
}

export const PATHS = {
  home: '/',
  who: '/who-we-are',
  business: '/our-business',
  content: '/our-content',
  careers: '/careers',
  contact: '/contact',
} as const;

/**
 * Title, description and 3D background scene for each page.
 * The same titles and descriptions are in public/index.php, which puts them in the HTML for search
 * engines and link previews: change both together.
 */
export const PAGE_META: Record<string, PageMeta> = {
  [PATHS.home]: {
    title: 'WorldBridge Group · Bridging Cambodia to the world',
    description:
      'WorldBridge Group is one of Cambodia’s most trusted and diversified business groups. Since 1992 we have partnered with global brands in logistics, banking, real estate, health, media and more.',
    scene: 'city',
  },
  [PATHS.who]: {
    title: 'Who we are · WorldBridge Group',
    description:
      'From embassy logistics in 1992 to one of Cambodia’s most diversified groups: the story, values and partnerships behind WorldBridge Group.',
    scene: 'logo',
  },
  [PATHS.business]: {
    title: 'Our business · WorldBridge Group',
    description:
      'Explore WorldBridge Group’s 14 business divisions and 40+ companies in Cambodia, from logistics and banking to real estate, health, hospitality and media.',
    scene: 'constellation',
  },
  [PATHS.content]: {
    title: 'Our content · WorldBridge Group',
    description: 'News, top stories and recognition from WorldBridge Group and its companies across Cambodia.',
    scene: 'wave',
  },
  [PATHS.careers]: {
    title: 'Careers · WorldBridge Group',
    description:
      'Join WorldBridge Group. See open positions across our companies in Cambodia, from logistics and banking to real estate, hospitality and media, and apply by email.',
    scene: 'drift',
  },
  [PATHS.contact]: {
    title: 'Contact · WorldBridge Group',
    description:
      'Contact WorldBridge Group in Phnom Penh about partnerships, investment and business opportunities in Cambodia.',
    scene: 'focus',
  },
};

export const NOT_FOUND_META: PageMeta = {
  title: 'Page not found · WorldBridge Group',
  description: PAGE_META[PATHS.home].description,
  scene: 'focus',
  noindex: true,
};

/** Base of the news detail pages: /our-content/news/12-post-title-words */
export const NEWS_BASE = `${PATHS.content}/news`;

/**
 * Lower-case words from the title for a readable URL (empty for titles with no Latin letters, e.g. Khmer).
 * Must give exactly the same result as slugify() in public/index.php, which redirects to this address.
 */
export const slugify = (title: string) => {
  const s = title
    .replace(/[^A-Za-z0-9]+/g, '-')
    .toLowerCase()
    .replace(/^-+|-+$/g, '');
  // Keep URLs short: cut at a word boundary.
  return s.length <= 70 ? s : s.slice(0, 71).replace(/-[^-]*$/, '');
};

/** Address of a news post's own page. */
export const newsPath = (post: { id?: number; title: string }) => {
  const slug = slugify(post.title);
  return `${NEWS_BASE}/${post.id}${slug ? `-${slug}` : ''}`;
};

/** Address of a job opening's own page: /careers/7-senior-accountant */
export const jobPath = (job: { id: number; title: string }) => {
  const slug = slugify(job.title);
  return `${PATHS.careers}/${job.id}${slug ? `-${slug}` : ''}`;
};

/** Placeholders for news posts and jobs; their pages fill in their own title and description. */
const NEWS_META: PageMeta = { title: 'News · WorldBridge Group', description: PAGE_META[PATHS.content].description, scene: 'wave' };
const JOB_META: PageMeta = { title: 'Careers · WorldBridge Group', description: PAGE_META[PATHS.careers].description, scene: 'drift' };

/** Meta for any path (always the same object for the same kind of page). */
export const metaFor = (pathname: string): PageMeta =>
  PAGE_META[pathname] ??
  (pathname.startsWith(NEWS_BASE + '/') ? NEWS_META : pathname.startsWith(PATHS.careers + '/') ? JOB_META : NOT_FOUND_META);
