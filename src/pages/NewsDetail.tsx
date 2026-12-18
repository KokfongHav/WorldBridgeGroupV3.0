import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import TLink from '../components/TLink';
import Reveal from '../components/Reveal';
import ShareButton from '../components/ShareButton';
import { CtaBand, Lightbox, NewsArticle } from '../components/Blocks';
import { postImages, useSiteContent } from '../data/siteContent';
import { formatDate } from '../data/content';
import { newsPath, NOT_FOUND_META, PATHS } from '../pageMeta';
import { applySeo } from '../utils/seo';

/** Shortens text for the meta description (same rule as snippet() in public/index.php). */
function snippet(text: string, max = 160) {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[ ,.;:]+$/, '') + '…';
}
import type { NewsPost } from '../data/types';

/** One news post on its own page: /our-content/news/12-post-title */
export default function NewsDetail() {
  const { ref = '' } = useParams();
  const { status, news } = useSiteContent();
  const id = Number.parseInt(ref, 10);
  const index = news.findIndex((p) => p.id === id);
  const post: NewsPost | undefined = news[index];

  useEffect(() => {
    if (!post) {
      if (status !== 'loading') applySeo({ ...NOT_FOUND_META, title: 'News post not found · WorldBridge Group', path: '' });
      return;
    }
    applySeo({
      title: `${post.title} · WorldBridge Group`,
      description: snippet(post.summary || post.full.join(' ')),
      path: newsPath(post),
      image: postImages(post)[0],
      type: 'article',
    });
  }, [post, status]);

  if (!post) {
    const loading = status === 'loading';
    return (
      <>
        <section className="news-hero">
          <div className="wrap">
            <Crumb />
            <h1 className="news-title">{loading ? 'Loading…' : 'News post not found'}</h1>
            {!loading && (
              <>
                <p className="lead">It may have been removed or the link may be wrong.</p>
                <TLink className="btn ghost" to={PATHS.content}>
                  ← All news
                </TLink>
              </>
            )}
          </div>
        </section>
        {!loading && <div style={{ height: 120 }} />}
      </>
    );
  }

  // Keep the address in step with the title (e.g. after the title was edited, or a bare /news/12 link).
  const canonical = newsPath(post);
  if (`${PATHS.content}/news/${ref}` !== canonical) return <Navigate to={canonical} replace />;

  const newer = index > 0 ? news[index - 1] : undefined;
  const older = news[index + 1];
  // The next three older posts, wrapping round to the newest.
  const more = [1, 2, 3].map((k) => news[(index + k) % news.length]).filter((p) => p && p !== post);

  return (
    <>
      <PostView key={post.id} post={post} />

      {(newer || older) && (
        <section className="news-adjacent-wrap">
          <div className="wrap news-adjacent">
            {older ? (
              <TLink className="adj prev" to={newsPath(older)}>
                <small>← Older</small>
                <span>{older.title}</span>
              </TLink>
            ) : (
              <span />
            )}
            {newer && (
              <TLink className="adj next" to={newsPath(newer)}>
                <small>Newer →</small>
                <span>{newer.title}</span>
              </TLink>
            )}
          </div>
        </section>
      )}

      {more.length > 0 && (
        <section>
          <div className="wrap">
            <Reveal className="sechead">
              <div>
                <div className="eyebrow">Keep reading</div>
                <h2>More news.</h2>
              </div>
              <TLink className="btn ghost" to={PATHS.content}>
                All news <span className="arr">→</span>
              </TLink>
            </Reveal>
            <div className="news three">
              {more.map((p) => (
                <NewsArticle key={p.id} post={p} to={newsPath(p)} />
              ))}
            </div>
          </div>
        </section>
      )}

      <CtaBand />
    </>
  );
}

function Crumb() {
  return (
    <div className="crumb">
      <TLink to={PATHS.home}>Home</TLink> / <TLink to={PATHS.content}>Our content</TLink> / News
    </div>
  );
}

/** Headline, cover photo, story and photo gallery. Keyed by post so the viewer resets between posts. */
function PostView({ post }: { post: NewsPost }) {
  const [viewing, setViewing] = useState<number | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);
  const images = postImages(post);
  const cover = images[0];
  const gallery = images.slice(1);
  const shareUrl = window.location.origin + newsPath(post);

  return (
    <article className="news-detail">
      <section className="news-hero">
        <div className="wrap">
          <Crumb />
          <div className="eyebrow">
            <time dateTime={post.date}>{formatDate(post.date)}</time>
            {post.topTag && <span className="news-tag">Top story · {post.topTag}</span>}
          </div>
          <h1 className="news-title">{post.title}</h1>
          {post.summary && <p className="lead">{post.summary}</p>}
          <div className="news-actions">
            <ShareButton url={shareUrl} title={post.title} />
          </div>
        </div>
      </section>

      <section className="news-main">
        <div className="wrap">
          {cover && !coverFailed && (
            <Reveal className="news-cover">
              <button type="button" aria-label="View photo full screen" onClick={() => setViewing(0)}>
                <img src={cover} alt={post.title} onError={() => setCoverFailed(true)} />
              </button>
              {images.length > 1 && <span className="count">{images.length} photos</span>}
            </Reveal>
          )}

          {post.full.length > 0 && (
            <Reveal className="news-text">
              {post.full.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </Reveal>
          )}

          {gallery.length > 0 && (
            <div className="news-photos">
              <div className="eyebrow">Photos</div>
              <div className="news-gallery">
                {gallery.map((src, i) => (
                  <button
                    type="button"
                    key={src}
                    aria-label={`View photo ${i + 2} of ${images.length}`}
                    onClick={() => setViewing(i + 1)}
                  >
                    <img loading="lazy" src={src} alt={`${post.title}, photo ${i + 2}`} />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="news-back">
            <TLink className="btn ghost" to={PATHS.content}>
              ← All news
            </TLink>
            <ShareButton url={shareUrl} title={post.title} />
          </div>
        </div>
      </section>

      {viewing !== null && (
        <Lightbox images={images} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} title={post.title} />
      )}
    </article>
  );
}
