import { useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import { scrollToHash } from '../utils/scroll';
import { metaFor, PATHS } from '../pageMeta';
import { applySeo } from '../utils/seo';
import type { Background } from '../three/background';

export default function Layout() {
  const { pathname, search, hash } = useLocation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<Background | null>(null);
  const meta = metaFor(pathname);

  // 3D background: one renderer for the whole app; the scene changes per page.
  // three.js is loaded separately after the page is showing, so text and pictures appear sooner
  // (page speed counts towards search ranking).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let bg: Background | null = null;
    import('../three/background')
      .then(({ createBackground }) => {
        if (cancelled) return;
        bg = createBackground(canvas);
        bgRef.current = bg;
        bg?.setScene(document.body.dataset.scene as typeof meta.scene);
      })
      .catch((err) => console.warn('3D background unavailable.', err));
    return () => {
      cancelled = true;
      bg?.dispose();
      bgRef.current = null;
    };
  }, []);

  // Curtain fade-in on first load, and recovery from the back/forward cache.
  useEffect(() => {
    const raf = requestAnimationFrame(() => document.body.classList.add('ready'));
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) document.body.classList.remove('leaving');
    };
    window.addEventListener('pageshow', onShow);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pageshow', onShow);
    };
  }, []);

  // Cursor glow.
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const g = glowRef.current;
      if (!g) return;
      g.style.left = e.clientX + 'px';
      g.style.top = e.clientY + 'px';
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  // Page change: swap the scene while the curtain is down, reset scroll, then lift the curtain.
  useLayoutEffect(() => {
    // Pages 2, 3... of the news list are separate pages for search engines.
    const page = pathname === PATHS.content ? Number(new URLSearchParams(search).get('page')) : 0;
    applySeo({
      title: page > 1 ? `Our content, page ${page} · WorldBridge Group` : meta.title,
      description: meta.description,
      path: page > 1 ? `${pathname}?page=${page}` : pathname,
      noindex: meta.noindex,
    });
    document.body.dataset.scene = meta.scene;
    bgRef.current?.setScene(meta.scene);
    if (!hash || hash.startsWith('#co-') || !scrollToHash(hash, 'auto')) window.scrollTo(0, 0);
    document.body.classList.remove('leaving');
    // The hash is only read on arrival; in-page anchor jumps are left to the browser.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, search, meta]);

  return (
    <>
      <div className="curtain" />
      <canvas id="gl" ref={canvasRef} aria-hidden="true" />
      <div className="vignette" />
      <div className="glow" id="glow" ref={glowRef} />
      <div className="concept">Redesign concept · not the live site</div>
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
