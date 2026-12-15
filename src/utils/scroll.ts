/** How long the curtain takes to cover the page before a route change. */
export const LEAVE_MS = 320;

/** Scrolls to the element whose id matches `hash` (with or without the leading #). */
export function scrollToHash(hash: string, behavior: ScrollBehavior = 'smooth') {
  const id = decodeURIComponent(hash.replace(/^#/, ''));
  if (!id) return false;
  const el = document.getElementById(id);
  el?.scrollIntoView({ behavior, block: 'start' });
  return !!el;
}
