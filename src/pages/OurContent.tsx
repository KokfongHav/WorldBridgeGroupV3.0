import { useEffect, useState } from 'react';
import { scrollToHash } from '../utils/scroll';
import Reveal from '../components/Reveal';
import { CertCard, CtaBand, NewsArticle, PageHero, StoryCard } from '../components/Blocks';
import { cx } from '../hooks/useReveal';
import { useSiteContent } from '../data/siteContent';
import type { NewsKind } from '../data/types';

type Filter = 'all' | NewsKind;

const FILTERS: { f: Filter; label: string }[] = [
  { f: 'all', label: 'All' },
  { f: 'top', label: 'Top stories' },
  { f: 'news', label: 'Recent news' },
  { f: 'cert', label: 'Recognition' },
];

const hashNewsId = () => {
  const m = window.location.hash.match(/^#news-(\d+)$/);
  return m ? Number(m[1]) : null;
};

export default function OurContent() {
  const [filter, setFilter] = useState<Filter>('all');
  const { status, news, stories, certificates } = useSiteContent();
  // The news post that's expanded because someone followed a link to it (#news-12) or clicked a top story.
  const [openId, setOpenId] = useState<number | null>(hashNewsId);
  const [openCount, setOpenCount] = useState(0);

  const openPost = (id: number) => {
    setFilter((f) => (f === 'all' || f === 'news' ? f : 'all'));
    setOpenId(id);
    setOpenCount((c) => c + 1);
    window.history.replaceState(window.history.state, '', `#news-${id}`);
  };

  // Scroll to the opened post once it's on the page (content may still be loading on arrival).
  useEffect(() => {
    if (openId === null || status === 'loading') return;
    const t = window.setTimeout(() => scrollToHash(`news-${openId}`), 60);
    return () => window.clearTimeout(t);
  }, [openId, openCount, status]);
  const show = (kind: NewsKind, count: number) =>
    count > 0 && (filter === 'all' || filter === kind) ? undefined : { display: 'none' };

  return (
    <>
      <PageHero
        crumb="Our content"
        eyebrow="Newsroom"
        lines={[
          'Stories that',
          <>
            <span className="grad">move</span> Cambodia.
          </>,
        ]}
        lead="News, top stories and recognition from across WorldBridge Group and its companies."
      />

      <section style={{ paddingTop: 10 }}>
        <div className="wrap">
          <Reveal className="chips filters" style={{ marginBottom: 50 }}>
            {FILTERS.map(({ f, label }) => (
              <button key={f} className={cx('chip', filter === f && 'on')} onClick={() => setFilter(f)}>
                {label}
              </button>
            ))}
          </Reveal>

          <div style={show('top', stories.length)}>
            <Reveal className="eyebrow">Top stories</Reveal>
            <div className="stories" style={{ marginBottom: 90 }}>
              {stories.map((s) => (
                <StoryCard key={s.id ?? s.title} story={s} onOpen={s.id ? () => openPost(s.id!) : undefined} />
              ))}
            </div>
          </div>

          <div style={show('news', news.length)}>
            <Reveal className="eyebrow">Recent news</Reveal>
            <div className="news" style={{ marginBottom: 90 }}>
              {news.map((post, i) => (
                <NewsArticle
                  key={post.id ?? post.title}
                  post={post}
                  variant={i === 0 ? 'wide' : undefined}
                  open={post.id !== undefined && post.id === openId ? true : undefined}
                  onToggle={post.id !== undefined && post.id === openId ? () => setOpenId(null) : undefined}
                />
              ))}
            </div>
          </div>

          <div style={show('cert', certificates.length)}>
            <Reveal className="eyebrow">Recognition</Reveal>
            <div className="certs">
              {certificates.map((c) => (
                <CertCard key={c.id ?? c.src} cert={c} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
