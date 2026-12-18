import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api/client';
import { cx } from '../hooks/useReveal';
import ImageField from './ImageField';
import GalleryField from './GalleryField';
import { isEmpty, toPayload, toValues, type EntityConfig, type FieldDef } from './entities';
import { formatStamp, type Item, type Status, type Values } from './types';

type Filter = 'all' | Status;
interface Editing {
  id: number | null;
  values: Values;
  original: string;
  status: Status;
}

function Field({ f, raw, onChange, invalid }: { f: FieldDef; raw: string | string[] | undefined; onChange: (v: string | string[]) => void; invalid: boolean }) {
  const id = `f-${f.key}`;
  const value = typeof raw === 'string' ? raw : '';
  const count = f.max && (f.kind === 'textarea' || f.kind === 'text') ? `${value.length.toLocaleString()} / ${f.max.toLocaleString()}` : null;
  let control;
  if (f.kind === 'images') control = <GalleryField id={id} value={Array.isArray(raw) ? raw : []} onChange={onChange} invalid={invalid} />;
  else if (f.kind === 'image') control = <ImageField id={id} value={value} onChange={onChange} invalid={invalid} />;
  else if (f.kind === 'textarea')
    control = <textarea id={id} rows={f.rows ?? 4} maxLength={f.max} value={value} className={cx(invalid && 'adm-invalid')} onChange={(e) => onChange(e.target.value)} />;
  else if (f.kind === 'select')
    control = (
      <select id={id} value={value} className={cx(invalid && 'adm-invalid')} onChange={(e) => onChange(e.target.value)}>
        {(f.options ?? []).map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    );
  else
    control = (
      <>
        <input
          id={id}
          type={f.kind === 'url' ? 'url' : f.kind}
          maxLength={f.max}
          value={value}
          className={cx(invalid && 'adm-invalid')}
          placeholder={f.kind === 'url' ? 'https://' : f.kind === 'email' ? 'name@company.com' : undefined}
          list={f.suggest ? `${id}-list` : undefined}
          autoComplete={f.suggest ? 'off' : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        {f.suggest && (
          <datalist id={`${id}-list`}>
            {f.suggest.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        )}
      </>
    );
  return (
    <div className="adm-field">
      <div className="adm-field-head">
        <label htmlFor={id}>
          {f.label}
          {f.required && <span className="adm-req"> *</span>}
        </label>
        {count && <span className="adm-count">{count}</span>}
      </div>
      {control}
      {f.hint && <p className="adm-hint">{f.hint}</p>}
    </div>
  );
}

export default function EntityManager({ cfg }: { cfg: EntityConfig }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<{ message: string; field?: string } | null>(null);
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const res = await api<{ items: Item[] }>('GET', cfg.path);
      setItems(res.items);
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : 'Could not load the list.');
    }
  }, [cfg.path]);

  // First load. (The parent gives each content type its own instance, so state starts fresh.)
  useEffect(() => {
    let alive = true;
    api<{ items: Item[] }>('GET', cfg.path)
      .then((res) => alive && setItems(res.items))
      .catch((e) => alive && setLoadError(e instanceof ApiError ? e.message : 'Could not load the list.'));
    return () => {
      alive = false;
    };
  }, [cfg.path]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const dirty = editing !== null && JSON.stringify(editing.values) !== editing.original;

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const open = (item: Item | null) => {
    const values = item ? toValues(cfg, item) : cfg.blank();
    setEditing({ id: item?.id ?? null, values, original: JSON.stringify(values), status: item?.status ?? 'draft' });
    setFormError(null);
    window.scrollTo({ top: 0 });
  };

  const close = () => {
    if (dirty && !window.confirm('Discard your unsaved changes?')) return;
    setEditing(null);
    setFormError(null);
  };

  const save = async (status: Status) => {
    if (!editing) return;
    const missing = cfg.fields.find((f) => f.required && isEmpty(f, editing.values));
    if (missing) {
      setFormError({ message: `${missing.label} is required.`, field: missing.key });
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const payload = toPayload(cfg, editing.values, status);
      if (editing.id === null) await api('POST', cfg.path, payload);
      else await api('PUT', `${cfg.path}/${editing.id}`, payload);
      cfg.onSaved?.(editing.values);
      setEditing(null);
      setToast(status === 'published' ? 'Published. It’s now live on the website.' : 'Saved as a draft. It isn’t on the website yet.');
      await load();
    } catch (e) {
      setFormError(e instanceof ApiError ? { message: e.message, field: e.field } : { message: 'Could not save.' });
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (item: Item, status: Status) => {
    try {
      await api('PUT', `${cfg.path}/${item.id}`, toPayload(cfg, toValues(cfg, item), status));
      setToast(status === 'published' ? 'Published.' : 'Moved back to drafts. It’s no longer on the website.');
      await load();
    } catch (e) {
      setToast(e instanceof ApiError ? e.message : 'Could not update.');
    }
  };

  const remove = async (item: Item) => {
    if (!window.confirm(`Delete “${cfg.listTitle(item)}”? This can’t be undone.`)) return;
    try {
      await api('DELETE', `${cfg.path}/${item.id}`);
      setToast('Deleted.');
      if (editing?.id === item.id) setEditing(null);
      await load();
    } catch (e) {
      setToast(e instanceof ApiError ? e.message : 'Could not delete.');
    }
  };

  const shown = useMemo(() => (items ?? []).filter((i) => filter === 'all' || i.status === filter), [items, filter]);
  const counts = useMemo(
    () => ({ all: items?.length ?? 0, published: items?.filter((i) => i.status === 'published').length ?? 0, draft: items?.filter((i) => i.status === 'draft').length ?? 0 }),
    [items],
  );

  /* ---------- editor ---------- */
  if (editing) {
    const isNew = editing.id === null;
    return (
      <div className="adm-page">
        <div className="adm-page-head">
          <div>
            <button className="adm-link" onClick={close}>
              ← Back to {cfg.title.toLowerCase()}
            </button>
            <h1>{isNew ? `New ${cfg.singular}` : `Edit ${cfg.singular}`}</h1>
            {!isNew && (
              <p className="adm-muted">
                Currently <StatusBadge status={editing.status} />
              </p>
            )}
          </div>
        </div>

        {formError && <div className="adm-alert error">{formError.message}</div>}

        <div className="adm-editor">
          <div className="adm-form">
            {cfg.fields.map((f) => (
              <Field
                key={f.key}
                f={f}
                raw={editing.values[f.key]}
                invalid={formError?.field === f.key}
                onChange={(v) => {
                  setEditing((ed) => ed && { ...ed, values: { ...ed.values, [f.key]: v } });
                  if (formError?.field === f.key) setFormError(null);
                }}
              />
            ))}
            <div className="adm-form-actions">
              <button className="adm-btn primary" disabled={saving} onClick={() => save('published')}>
                {editing.status === 'published' ? 'Save and keep published' : 'Publish'}
              </button>
              <button className="adm-btn" disabled={saving} onClick={() => save('draft')}>
                {editing.status === 'published' ? 'Unpublish and save as draft' : 'Save draft'}
              </button>
              <button className="adm-btn ghost" disabled={saving} onClick={close}>
                Cancel
              </button>
            </div>
          </div>
          <aside className="adm-preview">
            <div className="adm-preview-label">Preview: how it will look on the website</div>
            {cfg.preview(editing.values)}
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
          <h1>{cfg.title}</h1>
          <p className="adm-muted">{cfg.intro}</p>
        </div>
        <button className="adm-btn primary" onClick={() => open(null)}>
          + New {cfg.singular}
        </button>
      </div>

      {toast && <div className="adm-alert ok">{toast}</div>}
      {loadError && (
        <div className="adm-alert error">
          {loadError}{' '}
          <button className="adm-link" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      <div className="adm-tabs" role="tablist">
        {(['all', 'published', 'draft'] as Filter[]).map((f) => (
          <button key={f} role="tab" aria-selected={filter === f} className={cx(filter === f && 'on')} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : f === 'published' ? 'Published' : 'Drafts'} <span>{counts[f]}</span>
          </button>
        ))}
      </div>

      {items === null && !loadError && <p className="adm-muted">Loading…</p>}
      {items !== null && shown.length === 0 && (
        <div className="adm-empty">
          {filter === 'draft' ? 'No drafts.' : filter === 'published' ? 'Nothing is published yet.' : `No ${cfg.title.toLowerCase()} yet.`}
        </div>
      )}

      {shown.length > 0 && (
        <div className="adm-list">
          {shown.map((item) => (
            <div className="adm-row" key={item.id}>
              {cfg.thumb && (
                <div className="adm-thumb">{cfg.thumb(item) ? <img src={cfg.thumb(item)} alt="" loading="lazy" /> : null}</div>
              )}
              <button className="adm-row-main" onClick={() => open(item)}>
                <span className="adm-row-title">{cfg.listTitle(item)}</span>
                <span className="adm-row-meta">
                  <StatusBadge status={item.status} />
                  {cfg.listFlag?.(item) && <span className="adm-badge top">{cfg.listFlag(item)}</span>} {cfg.listMeta(item)} · Edited {formatStamp(item.updatedAt)}
                  {item.updatedBy ? ` by ${item.updatedBy}` : ''}
                </span>
              </button>
              <div className="adm-row-actions">
                <button className="adm-btn small" onClick={() => open(item)}>
                  Edit
                </button>
                {item.status === 'published' ? (
                  <button className="adm-btn small" onClick={() => void setStatus(item, 'draft')}>
                    Unpublish
                  </button>
                ) : (
                  <button className="adm-btn small" onClick={() => void setStatus(item, 'published')}>
                    Publish
                  </button>
                )}
                <button className="adm-btn small danger" onClick={() => void remove(item)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return <span className={cx('adm-badge', status)}>{status === 'published' ? 'Published' : 'Draft'}</span>;
}
