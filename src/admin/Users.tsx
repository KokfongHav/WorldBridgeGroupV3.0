import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import { cx } from '../hooks/useReveal';
import { formatStamp, type Role, type User } from './types';

interface Form {
  id: number | null;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  password: string;
}

const blank: Form = { id: null, name: '', email: '', role: 'editor', active: true, password: '' };

/** A readable random password for new accounts (the person should change it after logging in). */
function generatePassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export default function Users({ me }: { me: User }) {
  const [users, setUsers] = useState<User[] | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setUsers((await api<{ items: User[] }>('GET', 'users')).items);
    } catch (e) {
      setError({ message: e instanceof ApiError ? e.message : 'Could not load users.' });
    }
  }, []);

  useEffect(() => {
    let alive = true;
    api<{ items: User[] }>('GET', 'users')
      .then((r) => alive && setUsers(r.items))
      .catch((e) => alive && setError({ message: e instanceof ApiError ? e.message : 'Could not load users.' }));
    return () => {
      alive = false;
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    setError(null);
    try {
      if (form.id === null) {
        await api('POST', 'users', { name: form.name, email: form.email, role: form.role, password: form.password });
        setToast(`Account created for ${form.name}. Send them the password securely and ask them to change it after logging in.`);
      } else {
        await api('PUT', `users/${form.id}`, { name: form.name, role: form.role, active: form.active, password: form.password });
        setToast('Saved.');
      }
      setForm(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? { message: err.message, field: err.field } : { message: 'Could not save.' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (u: User) => {
    if (!window.confirm(`Delete ${u.name}’s account? Their posts stay on the site.`)) return;
    try {
      await api('DELETE', `users/${u.id}`);
      setToast('Account deleted.');
      await load();
    } catch (e) {
      setError({ message: e instanceof ApiError ? e.message : 'Could not delete.' });
    }
  };

  const isSelf = form?.id === me.id;
  const set = (patch: Partial<Form>) => setForm((f) => f && { ...f, ...patch });

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <h1>Users</h1>
          <p className="adm-muted">
            <b>Editors</b> can create, edit, publish and delete news, top stories and recognition. <b>Admins</b> can also
            manage accounts.
          </p>
        </div>
        {!form && (
          <button className="adm-btn primary" onClick={() => setForm({ ...blank, password: generatePassword() })}>
            + Add user
          </button>
        )}
      </div>

      {toast && <div className="adm-alert ok">{toast}</div>}
      {error && <div className="adm-alert error">{error.message}</div>}

      {form && (
        <form className="adm-card adm-form narrow" onSubmit={submit}>
          <h2>{form.id === null ? 'New account' : `Edit ${form.name}`}</h2>
          <div className="adm-field">
            <label htmlFor="u-name">Name</label>
            <input id="u-name" required maxLength={120} value={form.name} className={cx(error?.field === 'name' && 'adm-invalid')} onChange={(e) => set({ name: e.target.value })} />
          </div>
          <div className="adm-field">
            <label htmlFor="u-email">Email (used to log in)</label>
            <input
              id="u-email"
              type="email"
              required
              disabled={form.id !== null}
              value={form.email}
              className={cx(error?.field === 'email' && 'adm-invalid')}
              onChange={(e) => set({ email: e.target.value })}
            />
          </div>
          <div className="adm-field">
            <label htmlFor="u-role">Role</label>
            <select id="u-role" value={form.role} disabled={isSelf} onChange={(e) => set({ role: e.target.value as Role })}>
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
            </select>
            {isSelf && <p className="adm-hint">You can’t change your own role.</p>}
          </div>
          {form.id !== null && (
            <label className="adm-check">
              <input type="checkbox" checked={form.active} disabled={isSelf} onChange={(e) => set({ active: e.target.checked })} />
              Account active (inactive accounts can’t log in)
            </label>
          )}
          <div className="adm-field">
            <label htmlFor="u-pass">{form.id === null ? 'Password' : 'New password (leave empty to keep the current one)'}</label>
            <div className="adm-inline">
              <input
                id="u-pass"
                value={form.password}
                minLength={form.id === null || form.password ? 10 : undefined}
                required={form.id === null}
                autoComplete="new-password"
                className={cx(error?.field === 'password' && 'adm-invalid')}
                onChange={(e) => set({ password: e.target.value })}
              />
              <button type="button" className="adm-btn" onClick={() => set({ password: generatePassword() })}>
                Generate
              </button>
            </div>
            <p className="adm-hint">At least 10 characters.</p>
          </div>
          <div className="adm-form-actions">
            <button className="adm-btn primary" disabled={busy}>
              {form.id === null ? 'Create account' : 'Save'}
            </button>
            <button type="button" className="adm-btn ghost" onClick={() => (setForm(null), setError(null))}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {users === null && !error && <p className="adm-muted">Loading…</p>}
      {users && !form && (
        <div className="adm-list">
          {users.map((u) => (
            <div className="adm-row" key={u.id}>
              <div className="adm-row-main static">
                <span className="adm-row-title">
                  {u.name}
                  {u.id === me.id && <span className="adm-muted"> (you)</span>}
                </span>
                <span className="adm-row-meta">
                  <span className={cx('adm-badge', u.role === 'admin' ? 'published' : 'neutral')}>{u.role === 'admin' ? 'Admin' : 'Editor'}</span>
                  {!u.active && <span className="adm-badge draft">Inactive</span>} {u.email} · Last login {formatStamp(u.lastLoginAt)}
                </span>
              </div>
              <div className="adm-row-actions">
                <button className="adm-btn small" onClick={() => (setError(null), setToast(''), setForm({ id: u.id, name: u.name, email: u.email, role: u.role, active: u.active, password: '' }))}>
                  Edit
                </button>
                {u.id !== me.id && (
                  <button className="adm-btn small danger" onClick={() => void remove(u)}>
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
