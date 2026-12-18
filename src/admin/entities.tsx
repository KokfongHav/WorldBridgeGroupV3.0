import type { ReactNode } from 'react';
import { CertCard, NewsArticle } from '../components/Blocks';
import JobCard from '../components/JobCard';
import RichText from '../components/RichText';
import { formatDate, JOB_TYPES } from '../data/content';
import { COMPANIES } from '../data/companies';
import { toParagraphs } from '../data/siteContent';
import { list, text, today, type Item, type Values } from './types';

const COMPANY_NAMES = ['WorldBridge Group', ...Object.values(COMPANIES).map((c) => c.name)].sort();
/** The last application email used, offered for the next job so HR doesn't retype it. */
const LAST_EMAIL_KEY = 'wb-last-apply-email';
export const rememberApplyEmail = (email: string) => {
  try {
    if (email) localStorage.setItem(LAST_EMAIL_KEY, email);
  } catch {
    // storage unavailable (private mode): nothing to remember
  }
};
const lastApplyEmail = () => {
  try {
    return localStorage.getItem(LAST_EMAIL_KEY) ?? '';
  } catch {
    return '';
  }
};
const isClosed = (closing: string) => closing !== '' && closing < today();

export interface FieldDef {
  key: string;
  label: string;
  kind: 'text' | 'textarea' | 'date' | 'image' | 'images' | 'url' | 'number' | 'email' | 'select';
  required?: boolean;
  max?: number;
  rows?: number;
  hint?: string;
  /** Choices for a 'select' field. */
  options?: readonly string[];
  /** Suggestions offered while typing in a 'text' field (the editor can still type anything). */
  suggest?: readonly string[];
}

export interface EntityConfig {
  path: 'news' | 'certificates' | 'careers';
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
  /** Called after a successful save. */
  onSaved?: (v: Values) => void;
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
  {
    path: 'careers',
    title: 'Careers',
    singular: 'job opening',
    intro: 'Open positions shown on the Careers page. Candidates apply by email. A job leaves the website by itself after its closing date (it stays here, marked Closed).',
    fields: [
      { key: 'title', label: 'Job title', kind: 'text', required: true, max: 200 },
      { key: 'company', label: 'Company', kind: 'text', max: 150, suggest: COMPANY_NAMES, hint: 'Start typing to pick one of the group’s companies. Leave empty for WorldBridge Group.' },
      { key: 'location', label: 'Location', kind: 'text', required: true, max: 150 },
      { key: 'jobType', label: 'Job type', kind: 'select', required: true, options: JOB_TYPES },
      { key: 'postDate', label: 'Date posted', kind: 'date', required: true, hint: 'Jobs are listed newest first.' },
      { key: 'closingDate', label: 'Closing date', kind: 'date', hint: 'Optional. The job is shown until the end of this day (Cambodia time), then hidden automatically.' },
      { key: 'salary', label: 'Salary', kind: 'text', max: 100, hint: 'Optional, e.g. “Negotiable” or “$800–1,200 per month”.' },
      { key: 'summary', label: 'Summary', kind: 'textarea', required: true, max: 600, rows: 3, hint: 'One or two sentences shown on the job card and in Google.' },
      {
        key: 'description',
        label: 'About the role',
        kind: 'textarea',
        required: true,
        max: 20000,
        rows: 10,
        hint: 'Responsibilities and what the job involves. Leave a blank line between paragraphs; start a line with “- ” for a bullet point.',
      },
      { key: 'requirements', label: 'Requirements', kind: 'textarea', max: 20000, rows: 8, hint: 'Qualifications, experience and skills. Bullet points work well here.' },
      { key: 'applyEmail', label: 'Application email', kind: 'email', required: true, max: 190, hint: 'Where CVs are sent, e.g. the HR inbox. It is shown publicly on the job page.' },
    ],
    blank: () => ({
      title: '',
      company: '',
      location: 'Phnom Penh, Cambodia',
      jobType: 'Full-time',
      postDate: today(),
      closingDate: '',
      salary: '',
      summary: '',
      description: '',
      requirements: '',
      applyEmail: lastApplyEmail(),
    }),
    listTitle: (i) => str(i.title),
    listMeta: (i) =>
      [str(i.company) || 'WorldBridge Group', str(i.location), str(i.jobType), i.closingDate ? `Closes ${formatDate(str(i.closingDate))}` : 'No closing date']
        .filter(Boolean)
        .join(' · '),
    listFlag: (i) => (isClosed(str(i.closingDate)) ? 'Closed' : null),
    preview: (v) => (
      <div className="jobs" style={{ gridTemplateColumns: '1fr', maxWidth: 520 }}>
        <JobCard
          key={JSON.stringify(v)}
          job={{
            id: 0,
            date: text(v, 'postDate') || today(),
            title: text(v, 'title'),
            company: text(v, 'company'),
            location: text(v, 'location'),
            type: text(v, 'jobType'),
            closing: text(v, 'closingDate'),
            salary: text(v, 'salary'),
            summary: text(v, 'summary'),
            description: text(v, 'description'),
            requirements: text(v, 'requirements'),
            email: text(v, 'applyEmail'),
          }}
        />
        {text(v, 'description').trim() && (
          <div className="adm-job-body">
            <h4>About the role</h4>
            <RichText className="news-text" text={text(v, 'description')} />
            {text(v, 'requirements').trim() && (
              <>
                <h4>Requirements</h4>
                <RichText className="news-text" text={text(v, 'requirements')} />
              </>
            )}
          </div>
        )}
      </div>
    ),
    onSaved: (v) => rememberApplyEmail(text(v, 'applyEmail')),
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
