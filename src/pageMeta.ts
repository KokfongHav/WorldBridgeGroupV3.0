import type { SceneType } from './data/types';

export interface PageMeta {
  title: string;
  scene: SceneType;
}

export const PATHS = {
  home: '/',
  who: '/who-we-are',
  business: '/our-business',
  content: '/our-content',
  contact: '/contact',
} as const;

/** Browser title and 3D background scene for each route. */
export const PAGE_META: Record<string, PageMeta> = {
  [PATHS.home]: { title: 'WorldBridge Group · Bridging Cambodia to the world', scene: 'city' },
  [PATHS.who]: { title: 'Who we are · WorldBridge Group', scene: 'logo' },
  [PATHS.business]: { title: 'Our business · WorldBridge Group', scene: 'constellation' },
  [PATHS.content]: { title: 'Our content · WorldBridge Group', scene: 'wave' },
  [PATHS.contact]: { title: 'Contact · WorldBridge Group', scene: 'focus' },
};
