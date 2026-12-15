import { useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import { scrollToHash } from '../utils/scroll';
import { PAGE_META, PATHS } from '../pageMeta';
import { createBackground, type Background } from '../three/background';

export default function Layout() {
  const { pathname, search, hash } = useLocation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<Background | null>(null);
  const meta = PAGE_META[pathname] ?? PAGE_META[PATHS.home];

  // 3D background: one renderer for the whole app; the scene changes per page.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const bg = createBackground(canvas);
    bgRef.current = bg;
    bg?.setScene(document.body.dataset.scene as typeof meta.scene);
    return () => {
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
    document.title = meta.title;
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
