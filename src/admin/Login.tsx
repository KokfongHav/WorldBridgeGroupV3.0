import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import type { User } from './types';

export default function Login({ onLogin, notice }: { onLogin: (u: User) => void; notice?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api<{ user: User }>('POST', 'auth/login', { email, password });
      onLogin(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not log in.');
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-login">
      <form className="adm-card" onSubmit={submit}>
        <div className="adm-brand">
          WORLDBRIDGE <span>Content dashboard</span>
        </div>
        <h1>Log in</h1>
        {notice && !error && <div className="adm-alert">{notice}</div>}
        {error && <div className="adm-alert error">{error}</div>}
        <div className="adm-field">
          <label htmlFor="l-email">Email</label>
          <input id="l-email" type="email" required autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="adm-field">
          <label htmlFor="l-pass">Password</label>
          <input id="l-pass" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button className="adm-btn primary wide" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
        <p className="adm-hint">Forgotten your password? Ask an admin to set a new one for you from the Users page.</p>
      </form>
    </div>
  );
}
