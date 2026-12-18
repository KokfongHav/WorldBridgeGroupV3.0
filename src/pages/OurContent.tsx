import { useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { scrollToHash } from '../utils/scroll';
import Reveal from '../components/Reveal';
import { CertCard, CtaBand, Lightbox, NewsArticle, PageHero, StoryCard } from '../components/Blocks';
import Pagination from '../components/Pagination';
import { cx } from '../hooks/useReveal';
import { useSiteContent } from '../data/siteContent';
import { newsPath, PATHS } from '../pageMeta';
import type { NewsKind } from '../data/types';

type Filter = 'all' | NewsKind;

const FILTERS: { f: Filter; label: string }[] = [
  { f: 'all', label: 'All' },
  { f: 'top', label: 'Top stories' },
  { f: 'news', label: 'Recent news' },
  { f: 'cert', label: 'Recognition' },
];

// 1 wide post + 8 in two columns; 4 rows of 3 certificates.
const NEWS_PER_PAGE = 9;
const CERTS_PER_PAGE = 12;

const pageCount = (n: number, per: number) => Math.max(1, Math.ceil(n / per));
const clamp = (p: number, total: number) => Math.min(Math.max(1, p), total);

export default function OurContent() {
  const [filter, setFilter] = useState<Filter>('all');
  const { news, stories, certificates } = useSiteContent();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [certPage, setCertPage] = useState(1);
  // Index (into all certificates) of the one open full-screen.
  const [viewingCert, setViewingCert] = useState<number | null>(null);

  // The news page lives in the address (?page=3) so Back from a post returns to the same page.
  const newsPages = pageCount(news.length, NEWS_PER_PAGE);
  const newsPage = clamp(Number(params.get('page')) || 1, newsPages);
  const newsStart = (newsPage - 1) * NEWS_PER_PAGE;
  const pageNews = news.slice(newsStart, newsStart + NEWS_PER_PAGE);
  const goToNewsPage = (p: number) =>
    navigate(`${PATHS.content}${p > 1 ? `?page=${p}` : ''}#recent-news`);

  const certPages = pageCount(certificates.length, CERTS_PER_PAGE);
  const certPageNow = clamp(certPage, certPages);
  const certStart = (certPageNow - 1) * CERTS_PER_PAGE;
  const pageCerts = certificates.slice(certStart, certStart + CERTS_PER_PAGE);
  const goToCertPage = (p: number) => {
    setCertPage(p);
    window.setTimeout(() => scrollToHash('recognition'), 0);
  };

  // Old links to a post on this page (#news-12) now go to the post's own page.
  const oldLink = hash.match(/^#news-(\d+)$/);
  const linked = oldLink && news.find((p) => p.id === Number(oldLink[1]));
  if (linked) return <Navigate to={newsPath(linked)} replace />;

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
                <StoryCard
                  key={s.id ?? s.title}
                  story={s}
                  to={s.id ? newsPath({ id: s.id, title: s.title }) : undefined}
                />
              ))}
            </div>
          </div>

          <div id="recent-news" className="page-section" style={show('news', news.length)}>
            <Reveal className="eyebrow">Recent news</Reveal>
            <div className="news">
              {pageNews.map((post, i) => (
                <NewsArticle
                  key={post.id ?? post.title}
                  post={post}
                  variant={newsPage === 1 && i === 0 ? 'wide' : undefined}
                  to={post.id ? newsPath(post) : undefined}
                />
              ))}
            </div>
            <Pagination
              page={newsPage}
              total={newsPages}
              label="News pages"
              onChange={goToNewsPage}
              href={(p) => `${PATHS.content}${p > 1 ? `?page=${p}` : ''}`}
            />
            <div style={{ height: 90 }} />
          </div>

          <div id="recognition" className="page-section" style={show('cert', certificates.length)}>
            <Reveal className="eyebrow">Recognition</Reveal>
            <div className="certs">
              {pageCerts.map((c, i) => (
                <CertCard key={c.id ?? c.src} cert={c} onOpen={() => setViewingCert(certStart + i)} />
              ))}
            </div>
            {viewingCert !== null && certificates[viewingCert] && (
              <Lightbox
                images={certificates.map((c) => c.src)}
                index={viewingCert}
                onIndex={setViewingCert}
                onClose={() => setViewingCert(null)}
                title={certificates[viewingCert].alt}
              />
            )}
            <Pagination page={certPageNow} total={certPages} label="Recognition pages" onChange={goToCertPage} />
          </div>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
