import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import { StoryCard } from '../components/Blocks';
import { formatDate } from '../data/content';
import { cx } from '../hooks/useReveal';
import { StatusBadge } from './EntityManager';
import { type Item, type Status } from './types';

interface Story {
  id: number;
  status: Status;
  postDate: string;
  title: string;
  tag: string;
  image: string;
}

/** Picking a news post (and its tag) to feature, or editing the tag of one already featured. */
interface Picking {
  newsId: number | null;
  tag: string;
  isNew: boolean;
}

const TAG_SUGGESTIONS = ['Logistics', 'Banking', 'Hospitality', 'Real Estate', 'Health', 'Media', 'Investment', 'Community'];

export default function TopStories() {
  const [stories, setStories] = useState<Story[] | null>(null);
  const [news, setNews] = useState<Item[] | null>(null);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [picking, setPicking] = useState<Picking | null>(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  const reload = async () => {
    const [s, n] = await Promise.all([api<{ items: Story[] }>('GET', 'stories'), api<{ items: Item[] }>('GET', 'news')]);
    setStories(s.items);
    setNews(n.items);
  };

  useEffect(() => {
    let alive = true;
    Promise.all([api<{ items: Story[] }>('GET', 'stories'), api<{ items: Item[] }>('GET', 'news')])
      .then(([s, n]) => {
        if (!alive) return;
        setStories(s.items);
        setNews(n.items);
      })
      .catch((e) => alive && setError(e instanceof ApiError ? e.message : 'Could not load top stories.'));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  // News posts that aren't featured yet, filtered by the search box.
  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (news ?? []).filter((n) => !n.isTop && (!q || String(n.title).toLowerCase().includes(q)));
  }, [news, search]);

  const chosen = picking?.newsId != null ? news?.find((n) => n.id === picking.newsId) : undefined;

  const save = async () => {
    if (!picking || picking.newsId === null) return;
    if (!picking.tag.trim()) return setError('Enter a tag, for example Logistics.');
    setBusy(true);
    setError('');
    try {
      await api('PUT', `stories/${picking.newsId}`, { tag: picking.tag.trim() });
      setToast(picking.isNew ? 'Added to top stories.' : 'Tag updated.');
      setPicking(null);
      setSearch('');
      await reload();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (s: Story) => {
    if (!window.confirm(`Stop showing “${s.title}” as a top story? The news post itself stays.`)) return;
    try {
      await api('DELETE', `stories/${s.id}`);
      setToast('Removed from top stories. The news post is unchanged.');
      await reload();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not remove.');
    }
  };

  /* ---------- picker ---------- */
  if (picking) {
    return (
      <div className="adm-page">
        <div className="adm-page-head">
          <div>
            <button className="adm-link" onClick={() => (setPicking(null), setError(''))}>
              ← Back to top stories
            </button>
            <h1>{picking.isNew ? 'Add a top story' : 'Edit top story'}</h1>
            <p className="adm-muted">Top stories are news posts featured at the top of the Our content page. Clicking one on the website opens the full post.</p>
          </div>
        </div>
        {error && <div className="adm-alert error">{error}</div>}

        <div className="adm-editor">
          <div className="adm-form">
            {picking.isNew && (
              <div className="adm-field">
                <label htmlFor="pick-search">1. Choose a news post</label>
                <input id="pick-search" placeholder="Search news titles…" value={search} onChange={(e) => setSearch(e.target.value)} />
                <div className="adm-pick-list" role="listbox" aria-label="News posts">
                  {news === null && <p className="adm-muted">Loading…</p>}
                  {news !== null && candidates.length === 0 && (
                    <p className="adm-muted">{search ? 'No news posts match.' : 'Every news post is already a top story.'}</p>
                  )}
                  {candidates.map((n) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected={picking.newsId === n.id}
                      key={n.id}
                      className={cx('adm-pick', picking.newsId === n.id && 'on')}
                      onClick={() => setPicking((p) => p && { ...p, newsId: n.id })}
                    >
                      <span className="adm-thumb">{Array.isArray(n.images) && n.images[0] ? <img src={n.images[0]} alt="" /> : null}</span>
                      <span>
                        <span className="adm-row-title">{String(n.title)}</span>
                        <span className="adm-row-meta">
                          <StatusBadge status={n.status} /> {formatDate(String(n.postDate))}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
                <p className="adm-hint">
                  Can’t find it? <Link to="/admin/news">Create the news post first</Link>, then come back.
                </p>
              </div>
            )}

            <div className="adm-field">
              <label htmlFor="pick-tag">{picking.isNew ? '2. Tag' : 'Tag'}</label>
              <input id="pick-tag" maxLength={60} list="tag-suggestions" placeholder="e.g. Logistics" value={picking.tag} onChange={(e) => {
                const tag = e.target.value;
                setPicking((p) => p && { ...p, tag });
              }} />
              <datalist id="tag-suggestions">
                {[...new Set([...(stories ?? []).map((s) => s.tag), ...TAG_SUGGESTIONS])].map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
              <p className="adm-hint">One or two words shown above the headline.</p>
            </div>

            {chosen && chosen.status !== 'published' && (
              <div className="adm-alert">This news post is a draft, so it won’t appear as a top story until it’s published.</div>
            )}

            <div className="adm-form-actions">
              <button className="adm-btn primary" disabled={busy || picking.newsId === null} onClick={() => void save()}>
                {picking.isNew ? 'Add to top stories' : 'Save'}
              </button>
              <button className="adm-btn ghost" onClick={() => (setPicking(null), setError(''))}>
                Cancel
              </button>
            </div>
          </div>
          <aside className="adm-preview">
            <div className="adm-preview-label">Preview: how it will look on the website</div>
            {chosen ? (
              <div className="stories" style={{ gridTemplateColumns: '1fr', maxWidth: 420 }}>
                <StoryCard story={{ tag: picking.tag || 'Tag', title: String(chosen.title), date: String(chosen.postDate) }} />
              </div>
            ) : (
              <p className="adm-muted">Choose a news post to see the preview.</p>
            )}
          </aside>
        </div>
      </div>
    );
  }

  /* ---------- list ---------- */
  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <h1>Top stories</h1>
          <p className="adm-muted">
            News posts featured at the top of the Our content page, newest first. Only published posts are shown on the website.
          </p>
        </div>
        <button className="adm-btn primary" onClick={() => (setError(''), setSearch(''), setPicking({ newsId: null, tag: '', isNew: true }))}>
          + Add top story
        </button>
      </div>

      {toast && <div className="adm-alert ok">{toast}</div>}
      {error && <div className="adm-alert error">{error}</div>}
      {stories === null && !error && <p className="adm-muted">Loading…</p>}
      {stories !== null && stories.length === 0 && <div className="adm-empty">No top stories yet. Click “+ Add top story” to feature a news post.</div>}

      {stories && stories.length > 0 && (
        <div className="adm-list">
          {stories.map((s) => (
            <div className="adm-row" key={s.id}>
              <div className="adm-thumb">{s.image ? <img src={s.image} alt="" loading="lazy" /> : null}</div>
              <div className="adm-row-main static">
                <span className="adm-row-title">{s.title}</span>
                <span className="adm-row-meta">
                  <span className="adm-badge top">{s.tag}</span>
                  {s.status !== 'published' && <span className="adm-badge draft">Draft: not shown</span>} {formatDate(s.postDate)}
                </span>
              </div>
              <div className="adm-row-actions">
                <button className="adm-btn small" onClick={() => (setError(''), setPicking({ newsId: s.id, tag: s.tag, isNew: false }))}>
                  Edit tag
                </button>
                <button className="adm-btn small danger" onClick={() => void remove(s)}>
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
