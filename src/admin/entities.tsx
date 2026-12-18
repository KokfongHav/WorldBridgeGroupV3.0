import type { ReactNode } from 'react';
import { CertCard, NewsArticle } from '../components/Blocks';
import { formatDate } from '../data/content';
import { toParagraphs } from '../data/siteContent';
import { list, text, today, type Item, type Values } from './types';

export interface FieldDef {
  key: string;
  label: string;
  kind: 'text' | 'textarea' | 'date' | 'image' | 'images' | 'url' | 'number';
  required?: boolean;
  max?: number;
  rows?: number;
  hint?: string;
}

export interface EntityConfig {
  path: 'news' | 'certificates';
  title: string;
  singular: string;
  intro: string;
  fields: FieldDef[];
  /** Starting values for a new item. */
  blank: () => Values;
  /** Main line and secondary line shown in the list. */
  listTitle: (i: Item) => string;
  listMeta: (i: Item) => string;
  /** Extra label shown in the list, e.g. "Top story · Logistics". */
  listFlag?: (i: Item) => string | null;
  /** Thumbnail shown in the list, if any. */
  thumb?: (i: Item) => string;
  /** How the item will look on the website. */
  preview: (v: Values) => ReactNode;
}

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const arr = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);

export const ENTITIES: EntityConfig[] = [
  {
    path: 'news',
    title: 'News',
    singular: 'news post',
    intro: 'Articles shown on the Our content page. The three newest published posts also appear on the home page. To feature a post at the top of the page, use Top stories.',
    fields: [
      { key: 'title', label: 'Title', kind: 'text', required: true, max: 300 },
      { key: 'postDate', label: 'Date', kind: 'date', required: true, hint: 'Posts are sorted by this date, newest first.' },
      {
        key: 'images',
        label: 'Images',
        kind: 'images',
        hint: 'The first image is the cover shown on the card; the others appear as a gallery under “Read more”. Landscape photos work best. JPG, PNG or WebP, up to 5 MB each, 50 images at most.',
      },
      { key: 'summary', label: 'Summary', kind: 'textarea', required: true, max: 1500, rows: 4, hint: 'Shown on the card before “Read more”.' },
      { key: 'body', label: 'Full story', kind: 'textarea', max: 30000, rows: 12, hint: 'Shown after “Read more”. Leave a blank line between paragraphs.' },
    ],
    blank: () => ({ title: '', postDate: today(), images: [], summary: '', body: '' }),
    listTitle: (i) => str(i.title),
    listMeta: (i) => {
      const n = arr(i.images).length;
      return `${formatDate(str(i.postDate))}${n > 1 ? ` · ${n} photos` : ''}`;
    },
    listFlag: (i) => (i.isTop ? `Top story · ${str(i.topTag)}` : null),
    thumb: (i) => arr(i.images)[0] ?? '',
    preview: (v) => {
      const images = list(v, 'images');
      return (
        <div className="news" style={{ gridTemplateColumns: '1fr', maxWidth: 520 }}>
          <NewsArticle
            key={JSON.stringify(v)}
            post={{
              date: text(v, 'postDate') || today(),
              title: text(v, 'title') || 'Untitled',
              image: images[0] ?? '',
              images,
              summary: text(v, 'summary'),
              full: toParagraphs(text(v, 'body')),
            }}
          />
        </div>
      );
    },
  },
  {
    path: 'certificates',
    title: 'Recognition',
    singular: 'certificate',
    intro: 'Certificates and awards shown in the Recognition section of the Our content page.',
    fields: [
      { key: 'title', label: 'Description', kind: 'textarea', rows: 3, required: true, max: 500, hint: 'Describes the image for screen readers, e.g. “Red Cross recognition, K-WorldBridge 2026”.' },
      { key: 'image', label: 'Image', kind: 'image', required: true },
      { key: 'sortOrder', label: 'Order', kind: 'number', hint: 'Lower numbers are shown first.' },
    ],
    blank: () => ({ title: '', image: '', sortOrder: '100' }),
    listTitle: (i) => str(i.title),
    listMeta: (i) => `Order ${str(i.sortOrder)}`,
    thumb: (i) => str(i.image),
    preview: (v) => (
      <div className="certs" style={{ gridTemplateColumns: '1fr', maxWidth: 320 }}>
        {text(v, 'image') ? (
          <CertCard key={text(v, 'image')} cert={{ src: text(v, 'image'), alt: text(v, 'title') }} />
        ) : (
          <p className="adm-muted">Add an image to see the preview.</p>
        )}
      </div>
    ),
  },
];

/** Converts a list item into editable form values. */
export const toValues = (cfg: EntityConfig, item: Item): Values =>
  Object.fromEntries(cfg.fields.map((f) => [f.key, f.kind === 'images' ? [...arr(item[f.key])] : str(item[f.key])]));

/** Converts form values into the JSON the API expects. */
export const toPayload = (cfg: EntityConfig, v: Values, status: string) => ({
  ...Object.fromEntries(
    cfg.fields.map((f) => [f.key, f.kind === 'number' ? Number(text(v, f.key) || 0) : f.kind === 'images' ? list(v, f.key) : text(v, f.key)]),
  ),
  status,
});

/** True when a required field has nothing in it. */
export const isEmpty = (f: FieldDef, v: Values) => (f.kind === 'images' ? list(v, f.key).length === 0 : !text(v, f.key).trim());
