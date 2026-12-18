import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { postImages } from '../data/siteContent';
import TLink from './TLink';
import Icon, { type IconName } from './Icon';
import Reveal from './Reveal';
import { cx, useReveal } from '../hooks/useReveal';
import { PATHS } from '../pageMeta';
import { formatDate } from '../data/content';
import type { Certificate, NewsPost, TopStory } from '../data/types';
import type { CompanyEntry } from '../data/divisions';

/* ---------- hero for inner pages ---------- */

export function PageHero({ crumb, eyebrow, lines, lead }: { crumb: string; eyebrow: string; lines: ReactNode[]; lead: string }) {
  return (
    <section className="hero short">
      <div className="wrap">
        <div className="crumb">
          <TLink to={PATHS.home}>Home</TLink> / {crumb}
        </div>
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="page">
          {lines.map((l, i) => (
            <span className="line" key={i}>
              <span>{l}</span>
            </span>
          ))}
        </h1>
        <p className="lead">{lead}</p>
      </div>
    </section>
  );
}

/* ---------- call-to-action band ---------- */

export function CtaBand({ title, lead }: { title?: ReactNode; lead?: string }) {
  return (
    <section className="cta-band">
      <Reveal className="wrap">
        <div className="eyebrow">Partner with us</div>
        <h2>
          {title ?? (
            <>
              Let’s build <span className="grad">what’s next</span>.
            </>
          )}
        </h2>
        <p className="lead">
          {lead ??
            'Want to know more about us, or explore an investment or partnership in Cambodia? Our team is ready to talk.'}
        </p>
        <TLink className="btn primary" to={PATHS.contact}>
          Contact us <span className="arr">→</span>
        </TLink>
      </Reveal>
    </section>
  );
}

/* ---------- pillar ---------- */

export function Pillar({ small, title, text }: { small: string; title: string; text: string }) {
  return (
    <Reveal className="pillar">
      <small>{small}</small>
      <h3>{title}</h3>
      <p>{text}</p>
    </Reveal>
  );
}

/* ---------- 3D tilt card ---------- */

interface CardProps {
  index: number;
  icon: IconName;
  title: string;
  text: string;
  num?: string;
  to?: string;
}

export function Card({ index, icon, title, text, num, to }: CardProps) {
  const [revealRef, shown] = useReveal<HTMLElement>();
  const el = useRef<HTMLElement | null>(null);
  const style: CSSProperties = { transitionDelay: (index % 3) * 90 + 'ms' };

  const onMove = (e: MouseEvent<HTMLElement>) => {
    const c = el.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    c.style.transform = `rotateY(${(x - 0.5) * 14}deg) rotateX(${(0.5 - y) * 14}deg) translateZ(10px)`;
    c.style.setProperty('--mx', x * 100 + '%');
    c.style.setProperty('--my', y * 100 + '%');
  };
  const onLeave = () => {
    if (el.current) el.current.style.transform = '';
  };
  const setRef = (node: HTMLElement | null) => {
    el.current = node;
    revealRef(node);
  };

  const body = (
    <>
      {to && <span className="go">→</span>}
      {num && <div className="num">{num}</div>}
      <Icon name={icon} />
      <h3>{title}</h3>
      <p>{text}</p>
    </>
  );
  const props = { className: cx('card rv', shown && 'in'), style, onMouseMove: onMove, onMouseLeave: onLeave };

  return to ? (
    <TLink to={to} ref={setRef} {...props}>
      {body}
    </TLink>
  ) : (
    <div ref={setRef} {...props}>
      {body}
    </div>
  );
}

/* ---------- news card ---------- */

interface NewsArticleProps {
  post: NewsPost;
  variant?: 'big' | 'wide';
  /**
   * The post's own page. With it the photo, headline and "Read more" link there (the public site).
   * Without it "Read more" expands the card in place (the dashboard preview).
   */
  to?: string;
}

export function NewsArticle({ post, variant, to }: NewsArticleProps) {
  const [ref, shown] = useReveal<HTMLElement>();
  const [open, setOpen] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);

  const images = postImages(post);
  const cover = images[0];
  const gallery = images.slice(1);
  const hasMore = post.full.length > 0 || gallery.length > 0;
  const coverImg = cover && !coverFailed && <img loading="lazy" src={cover} alt="" onError={() => setCoverFailed(true)} />;

  return (
    <article ref={ref} id={post.id ? `news-${post.id}` : undefined} className={cx('post rv', variant, open && 'open', shown && 'in')}>
      <div className="img">
        {coverImg &&
          (to ? (
            <TLink className="cover" to={to} tabIndex={-1} aria-hidden="true">
              {coverImg}
            </TLink>
          ) : (
            <button type="button" className="cover" aria-label="View photos" onClick={() => setViewing(0)}>
              {coverImg}
            </button>
          ))}
        {images.length > 1 && <span className="count">{images.length} photos</span>}
      </div>
      <div className="body">
        <time dateTime={post.date}>{formatDate(post.date)}</time>
        <h3>{to ? <TLink to={to}>{post.title}</TLink> : post.title}</h3>
        {post.summary && <p>{post.summary}</p>}
        {to ? (
          <TLink className="more" to={to}>
            Read more →
          </TLink>
        ) : (
          <>
            <div className="full">
              {post.full.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
              {gallery.length > 0 && (
                <div className="gallery">
                  {gallery.map((src, i) => (
                    <button type="button" key={src} aria-label={`View photo ${i + 2} of ${images.length}`} onClick={() => setViewing(i + 1)}>
                      <img loading="lazy" src={src} alt="" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            {hasMore && (
              <button className="more" onClick={() => setOpen((o) => !o)}>
                {open ? 'Show less ↑' : 'Read more →'}
              </button>
            )}
          </>
        )}
      </div>
      {viewing !== null && <Lightbox images={images} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} title={post.title} />}
    </article>
  );
}

/* ---------- full-screen photo viewer ---------- */

interface LightboxProps {
  images: string[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  title?: string;
}

export function Lightbox({ images, index, onIndex, onClose, title }: LightboxProps) {
  const n = images.length;
  const go = (d: number) => onIndex((index + d + n) % n);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onIndex((index + 1) % n);
      if (e.key === 'ArrowLeft') onIndex((index - 1 + n) % n);
    };
    window.addEventListener('keydown', onKey);
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = prev;
    };
  }, [index, n, onIndex, onClose]);

  // Rendered into <body> so it isn't clipped or offset by the card's own transforms.
  return createPortal(
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={title ? `Photos: ${title}` : 'Photos'} onClick={onClose}>
      <img src={images[index]} alt="" onClick={(e) => e.stopPropagation()} />
      <button type="button" className="lb-close" aria-label="Close" onClick={onClose}>
        ×
      </button>
      {n > 1 && (
        <>
          <button type="button" className="lb-prev" aria-label="Previous photo" onClick={(e) => (e.stopPropagation(), go(-1))}>
            ‹
          </button>
          <button type="button" className="lb-next" aria-label="Next photo" onClick={(e) => (e.stopPropagation(), go(1))}>
            ›
          </button>
          <div className="lb-count">
            {index + 1} / {n}
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}

/* ---------- top story card ---------- */

/** A top story card. With `to`, its headline links to the news post's page. */
export function StoryCard({ story, to }: { story: TopStory; to?: string }) {
  const [ref, shown] = useReveal<HTMLElement>();
  return (
    <article ref={ref} className={cx('story glass rv', shown && 'in')}>
      <div>
        <div className="tag">{story.tag}</div>
        <h3>{to ? <TLink to={to}>{story.title}</TLink> : story.title}</h3>
      </div>
      <time dateTime={story.date}>{formatDate(story.date)}</time>
    </article>
  );
}

/* ---------- certificate ---------- */

export function CertCard({ cert, onOpen }: { cert: Certificate; onOpen?: () => void }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Reveal className="cert empty">{cert.alt}</Reveal>;
  const img = <img loading="lazy" src={cert.src} alt={cert.alt} onError={() => setFailed(true)} />;
  return (
    <Reveal className="cert">
      {onOpen ? (
        <button type="button" className="cert-open" onClick={onOpen} aria-label={`View certificate: ${cert.alt}`}>
          {img}
        </button>
      ) : (
        img
      )}
    </Reveal>
  );
}

/* ---------- scrolling logo marquee ---------- */

function MarqueeLogo({ k, name, logo, onSelect }: { k: string; name: string; logo: string; onSelect?: (key: string) => void }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const img = <img loading="lazy" alt={name} src={logo} onError={() => setFailed(true)} />;
  return onSelect ? (
    <button type="button" className="logo co-open" aria-label={`${name} details`} onClick={() => onSelect(k)}>
      {img}
    </button>
  ) : (
    <TLink className="logo" to={`${PATHS.business}#co-${k}`}>
      {img}
    </TLink>
  );
}

/** Logos run twice so the CSS animation can loop seamlessly. */
export function LogoMarquee({ companies, onSelect }: { companies: CompanyEntry[]; onSelect?: (key: string) => void }) {
  return (
    <Reveal className="marquee">
      <div className="track">
        {[0, 1].map((round) =>
          companies.map(([k, c]) => (
            <MarqueeLogo key={`${round}-${k}`} k={k} name={c.name} logo={c.logo} onSelect={onSelect} />
          )),
        )}
      </div>
    </Reveal>
  );
}

/* ---------- animated stat counters ---------- */

interface StatDef {
  to: number;
  from?: number;
  prefix?: string;
  suffix?: string;
  label: string;
}

function CountUp({ to, from = 0, prefix = '', suffix = '', run }: Omit<StatDef, 'label'> & { run: boolean }) {
  const [value, setValue] = useState(to);
  useEffect(() => {
    if (!run) return;
    const t0 = performance.now();
    const dur = 1800;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - k, 4);
      setValue(Math.round(from + (to - from) * e));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [run, from, to]);
  return (
    <b>
      {prefix}
      {value}
      {suffix}
    </b>
  );
}

export function Stats({ stats }: { stats: StatDef[] }) {
  const [ref, shown] = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className={cx('stats rv', shown && 'in')}>
      {stats.map((s) => (
        <div className="stat" key={s.label}>
          <CountUp {...s} run={shown} />
          <span>{s.label}</span>
        </div>
      ))}
    </div>
  );
}
