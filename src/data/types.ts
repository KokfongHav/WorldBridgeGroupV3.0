import type { IconName } from '../components/Icon';

export interface Company {
  name: string;
  div: string;
  divId: string;
  desc: string;
  facts: string[];
  logo: string;
  photo: string;
  phone: string;
  email: string;
  address: string;
  web: string;
}

export interface Division {
  id: string;
  name: string;
  icon: IconName;
  photo: string;
  text: string;
}

export type NewsKind = 'top' | 'news' | 'cert';

export interface NewsPost {
  id?: number;
  date: string; // ISO yyyy-mm-dd
  title: string;
  /** Cover image (the first of `images`). */
  image: string;
  /** All images in order; the first is the cover, the rest form the gallery. */
  images?: string[];
  summary: string;
  full: string[];
  /** Set when the post is featured as a top story: the tag shown on its card. */
  topTag?: string;
}

/** A top story is a news post featured at the top of the Our content page. */
export interface TopStory {
  /** The news post's id. */
  id?: number;
  tag: string;
  title: string;
  date: string; // ISO yyyy-mm-dd
}

export interface Certificate {
  id?: number;
  src: string;
  alt: string;
}

/** An open position on the Careers page. Text fields are plain text: blank lines split paragraphs, "- " starts a bullet. */
export interface Job {
  id: number;
  date: string; // ISO yyyy-mm-dd, date posted
  title: string;
  company: string;
  location: string;
  type: string; // Full-time, Part-time, Contract, Internship, Temporary
  closing: string; // ISO date, or '' when there's no closing date
  salary: string;
  summary: string;
  description: string;
  requirements: string;
  email: string;
}

export interface Milestone {
  year: string;
  items: string[];
}

export type SceneType = 'city' | 'logo' | 'constellation' | 'wave' | 'focus' | 'globe' | 'helix' | 'drift';
