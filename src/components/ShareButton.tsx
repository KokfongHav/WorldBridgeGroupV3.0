import { useEffect, useRef, useState } from 'react';

interface Props {
  url: string;
  title: string;
  /** Which way the menu opens from the button. */
  align?: 'left' | 'right';
}

const enc = encodeURIComponent;

/** Where each network takes the link (all open in a new tab; nothing is sent until the visitor confirms there). */
const targets = (url: string, title: string) => [
  { label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
  { label: 'Telegram', href: `https://t.me/share/url?url=${enc(url)}&text=${enc(title)}` },
  { label: 'WhatsApp', href: `https://wa.me/?text=${enc(`${title} ${url}`)}` },
  { label: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` },
  { label: 'X', href: `https://x.com/intent/post?url=${enc(url)}&text=${enc(title)}` },
  { label: 'Email', href: `mailto:?subject=${enc(title)}&body=${enc(`${title}\n\n${url}`)}` },
];

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, or a page not served over https.
    const t = document.createElement('textarea');
    t.value = text;
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  }
}

/**
 * "Share" button. On phones it opens the device's own share sheet; elsewhere a small menu
 * with the common networks and "Copy link".
 */
export default function ShareButton({ url, title, align = 'left' }: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const onShare = async () => {
    const touch = window.matchMedia('(pointer: coarse)').matches;
    if (touch && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) {
        if ((err as DOMException).name === 'AbortError') return; // the visitor closed the sheet
      }
    }
    setOpen((o) => !o);
  };

  const onCopy = async () => {
    if (await copyText(url)) setCopied(true);
    setOpen(false);
  };

  return (
    <div className="share" ref={box}>
      <button type="button" className="btn ghost share-btn" aria-haspopup="menu" aria-expanded={open} onClick={onShare}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
        </svg>
        {copied ? 'Link copied' : 'Share'}
      </button>
      {open && (
        <div className={`share-menu ${align}`} role="menu" aria-label="Share this post">
          {targets(url, title).map((t) => (
            <a
              key={t.label}
              role="menuitem"
              href={t.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
            >
              {t.label}
            </a>
          ))}
          <button type="button" role="menuitem" className="share-copy" onClick={onCopy}>
            Copy link
          </button>
        </div>
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? 'Link copied to clipboard' : ''}
      </span>
    </div>
  );
}
