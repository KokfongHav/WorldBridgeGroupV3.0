export type Role = 'admin' | 'editor';
export type Status = 'draft' | 'published';

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

/** A row from /api/news or /api/certificates. */
export interface Item {
  id: number;
  status: Status;
  updatedAt: string;
  updatedBy: string | null;
  [field: string]: string | number | boolean | string[] | null;
}

/** Form values: text fields are strings, image lists are arrays of URLs. */
export type Values = Record<string, string | string[]>;

/** Reads a text form value (empty string if missing or a list). */
export const text = (v: Values, key: string) => {
  const x = v[key];
  return typeof x === 'string' ? x : '';
};

/** Reads an image-list form value. */
export const list = (v: Values, key: string) => {
  const x = v[key];
  return Array.isArray(x) ? x : [];
};

/** Server timestamps are UTC "YYYY-MM-DD HH:MM:SS"; show them in the editor's local time. */
export const formatStamp = (s: string | null) =>
  s
    ? new Date(s.replace(' ', 'T') + 'Z').toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : 'Never';

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
