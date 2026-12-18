import { useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { api, setUnauthorizedHandler } from '../api/client';
import EntityManager from './EntityManager';
import Users from './Users';
import TopStories from './TopStories';
import Account from './Account';
import Login from './Login';
import { ENTITIES } from './entities';
import type { User } from './types';
import './admin.css';

type Auth = { state: 'checking' } | { state: 'out'; notice?: string } | { state: 'in'; user: User } | { state: 'error'; message: string };

export default function AdminApp() {
  const [auth, setAuth] = useState<Auth>({ state: 'checking' });

  useEffect(() => {
    document.title = 'Content dashboard · WorldBridge Group';
    document.body.classList.add('ready');
    delete document.body.dataset.scene;
    setUnauthorizedHandler(() => setAuth({ state: 'out', notice: 'Your session has ended. Please log in again.' }));
    api<{ user: User | null }>('GET', 'auth/me')
      .then((r) => setAuth(r.user ? { state: 'in', user: r.user } : { state: 'out' }))
      .catch((e: Error) => setAuth({ state: 'error', message: e.message }));
    return () => setUnauthorizedHandler(null);
  }, []);

  const logout = async () => {
    try {
      await api('POST', 'auth/logout', {});
    } finally {
      setAuth({ state: 'out' });
    }
  };

  if (auth.state === 'checking') return <div className="adm adm-center">Loading…</div>;
  if (auth.state === 'error')
    return (
      <div className="adm adm-center">
        <div className="adm-card">
          <h1>The dashboard can’t reach the server</h1>
          <p className="adm-muted">{auth.message}</p>
          <p className="adm-hint">If this is a new installation, check that the api folder was uploaded and that setup has been run (see DEPLOY.md).</p>
        </div>
      </div>
    );
  if (auth.state === 'out')
    return (
      <div className="adm">
        <Login notice={auth.notice} onLogin={(user) => setAuth({ state: 'in', user })} />
      </div>
    );

  const me = auth.user;
  return (
    <div className="adm adm-shell">
      <div className="adm-side">
        <div className="adm-brand">
          WORLDBRIDGE <span>Content dashboard</span>
        </div>
        <div className="adm-nav">
          <div className="adm-nav-label">Our content page</div>
          <NavLink to="/admin/news">News</NavLink>
          <NavLink to="/admin/stories">Top stories</NavLink>
          <NavLink to="/admin/certificates">Recognition</NavLink>
          <div className="adm-nav-label">Careers page</div>
          <NavLink to="/admin/careers">Job openings</NavLink>
          <div className="adm-nav-label">Settings</div>
          {me.role === 'admin' && <NavLink to="/admin/users">Users</NavLink>}
          <NavLink to="/admin/account">My account</NavLink>
        </div>
        <div className="adm-side-foot">
          <div className="adm-me">
            {me.name}
            <span>{me.role === 'admin' ? 'Admin' : 'Editor'}</span>
          </div>
          <a className="adm-link" href="/our-content" target="_blank" rel="noopener">
            View website ↗
          </a>
          <button className="adm-link" onClick={() => void logout()}>
            Log out
          </button>
        </div>
      </div>
      <div className="adm-main">
        <Routes>
          <Route index element={<Navigate to="news" replace />} />
          {ENTITIES.map((e) => (
            <Route key={e.path} path={e.path} element={<EntityManager key={e.path} cfg={e} />} />
          ))}
          <Route path="stories" element={<TopStories />} />
          <Route path="users" element={me.role === 'admin' ? <Users me={me} /> : <Navigate to="/admin/news" replace />} />
          <Route path="account" element={<Account me={me} />} />
          <Route path="*" element={<Navigate to="/admin/news" replace />} />
        </Routes>
      </div>
    </div>
  );
}
