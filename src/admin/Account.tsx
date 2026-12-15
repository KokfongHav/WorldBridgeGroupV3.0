import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import { cx } from '../hooks/useReveal';
import type { User } from './types';

export default function Account({ me }: { me: User }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setDone(false);
    if (next !== repeat) return setError({ message: 'The new passwords don’t match.', field: 'repeat' });
    setBusy(true);
    setError(null);
    try {
      await api('POST', 'auth/password', { current, new: next });
      setDone(true);
      setCurrent('');
      setNext('');
      setRepeat('');
    } catch (err) {
      setError(err instanceof ApiError ? { message: err.message, field: err.field } : { message: 'Could not change the password.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-page">
      <div className="adm-page-head">
        <div>
          <h1>My account</h1>
          <p className="adm-muted">
            {me.name} · {me.email} · {me.role === 'admin' ? 'Admin' : 'Editor'}
          </p>
        </div>
      </div>
      <form className="adm-card adm-form narrow" onSubmit={submit}>
        <h2>Change password</h2>
        {done && <div className="adm-alert ok">Your password has been changed.</div>}
        {error && <div className="adm-alert error">{error.message}</div>}
        <div className="adm-field">
          <label htmlFor="p-cur">Current password</label>
          <input id="p-cur" type="password" required autoComplete="current-password" value={current} className={cx(error?.field === 'current' && 'adm-invalid')} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div className="adm-field">
          <label htmlFor="p-new">New password</label>
          <input id="p-new" type="password" required minLength={10} autoComplete="new-password" value={next} className={cx(error?.field === 'new' && 'adm-invalid')} onChange={(e) => setNext(e.target.value)} />
          <p className="adm-hint">At least 10 characters.</p>
        </div>
        <div className="adm-field">
          <label htmlFor="p-rep">Repeat new password</label>
          <input id="p-rep" type="password" required minLength={10} autoComplete="new-password" value={repeat} className={cx(error?.field === 'repeat' && 'adm-invalid')} onChange={(e) => setRepeat(e.target.value)} />
        </div>
        <div className="adm-form-actions">
          <button className="adm-btn primary" disabled={busy}>
            Change password
          </button>
        </div>
      </form>
    </div>
  );
}
