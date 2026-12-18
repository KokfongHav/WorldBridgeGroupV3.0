import { useSyncExternalStore } from 'react';
import { CERTIFICATES, NEWS, TOP_STORIES } from './content';
import type { Certificate, Job, NewsPost, TopStory } from './types';

/**
 * News, top stories and certificates for the public site.
 * They come from the dashboard's database through /api/public/content. If the API can't be
 * reached (for example during local development without PHP), the copy bundled in
 * content.ts is shown instead.
 */
export interface SiteContent {
  status: 'loading' | 'live' | 'fallback';
  news: NewsPost[];
  stories: TopStory[];
  certificates: Certificate[];
  /** Open positions (the server leaves out drafts and jobs past their closing date). */
  careers: Job[];
}

interface ApiContent {
  news: { id: number; postDate: string; title: string; summary: string; body: string; images: string[]; isTop: boolean; topTag: string }[];
  stories: { id: number; postDate: string; tag: string; title: string }[];
  certificates: { id: number; title: string; image: string }[];
  careers?: {
    id: number; postDate: string; title: string; company: string; location: string; jobType: string; closingDate: string;
    salary: string; summary: string; description: string; requirements: string; applyEmail: string;
  }[];
}

/** Splits the dashboard's plain-text body into paragraphs at blank lines. */
export const toParagraphs = (body: string) =>
  body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

/** All images of a post, falling back to the single cover for older data. */
export const postImages = (p: NewsPost) => p.images ?? (p.image ? [p.image] : []);

export const fromApi = (d: ApiContent): Omit<SiteContent, 'status'> => ({
  news: d.news.map((n) => ({
    id: n.id,
    date: n.postDate,
    title: n.title,
    image: n.images[0] ?? '',
    images: n.images,
    summary: n.summary,
    full: toParagraphs(n.body),
    topTag: n.isTop ? n.topTag : undefined,
  })),
  stories: d.stories.map((s) => ({ id: s.id, date: s.postDate, tag: s.tag, title: s.title })),
  certificates: d.certificates.map((c) => ({ id: c.id, src: c.image, alt: c.title })),
  careers: (d.careers ?? []).map((j) => ({
    id: j.id,
    date: j.postDate,
    title: j.title,
    company: j.company,
    location: j.location,
    type: j.jobType,
    closing: j.closingDate ?? '',
    salary: j.salary,
    summary: j.summary,
    description: j.description,
    requirements: j.requirements,
    email: j.applyEmail,
  })),
});

// Without the API there are no jobs to show (the Careers page then says so).
const FALLBACK: Omit<SiteContent, 'status'> = { news: NEWS, stories: TOP_STORIES, certificates: CERTIFICATES, careers: [] };

let state: SiteContent = { status: 'loading', news: [], stories: [], certificates: [], careers: [] };
let started = false;
const listeners = new Set<() => void>();

function load() {
  if (started) return;
  started = true;
  fetch('/api/public/content', { headers: { Accept: 'application/json' } })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<ApiContent>;
    })
    .then((d) => {
      state = { status: 'live', ...fromApi(d) };
    })
    .catch((err) => {
      console.warn('News API unavailable, showing bundled content.', err);
      state = { status: 'fallback', ...FALLBACK };
    })
    .finally(() => listeners.forEach((l) => l()));
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSiteContent(): SiteContent {
  return useSyncExternalStore(subscribe, () => state);
}
