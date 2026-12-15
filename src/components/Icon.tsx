import type { ReactNode } from 'react';

const ICONS = {
  truck: (
    <>
      <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
      <circle cx="7" cy="17" r="2" />
      <circle cx="17" cy="17" r="2" />
    </>
  ),
  bank: <path d="M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18" />,
  house: (
    <>
      <path d="M4 21V8l8-5 8 5v13" />
      <path d="M9 21v-6h6v6" />
    </>
  ),
  community: (
    <>
      <path d="M3 21h18M5 21V11l7-6 7 6v10" />
      <circle cx="12" cy="13" r="2" />
    </>
  ),
  heart: (
    <>
      <path d="M11 21s-8-5-8-11a5 5 0 019-3 5 5 0 019 3c0 6-8 11-8 11z" />
      <path d="M11 9v5M8.5 11.5h5" />
    </>
  ),
  radio: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M6 6a8 8 0 000 12M18 6a8 8 0 010 12" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  fork: <path d="M6 3v8a3 3 0 006 0V3M9 11v10M17 3c-2 2-2 6 0 8v10" />,
  plane: <path d="M2 16l20-8-4 10-6-3-3 4v-5" />,
  hotel: <path d="M4 21V5h16v16M9 9h2M13 9h2M9 13h2M13 13h2M10 21v-4h4v4" />,
  briefcase: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M9 7V5h6v2" />
    </>
  ),
  trend: (
    <>
      <path d="M3 17l6-6 4 4 8-8" />
      <path d="M15 7h6v6" />
    </>
  ),
  flight: <path d="M10 14L3 11l1-2 8 1 5-6c1-1 3-1 3 1l-5 6 1 8-2 1-3-7" />,
  dining: (
    <>
      <circle cx="12" cy="13" r="6" />
      <path d="M3 4v6M5 4v6M3 7h2M4 10v11M21 4c-2 0-3 2-3 5h3v12" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

/** The site's line icons, wrapped in the `.ico` badge used throughout the design. */
export default function Icon({ name }: { name: IconName }) {
  return (
    <div className="ico">
      <svg viewBox="0 0 24 24">{ICONS[name]}</svg>
    </div>
  );
}
