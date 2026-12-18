import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import TLink from './TLink';
import { PATHS } from '../pageMeta';
import { cx } from '../hooks/useReveal';

const NAV = [
  { to: PATHS.home, label: 'Home' },
  { to: PATHS.who, label: 'Who we are' },
  { to: PATHS.business, label: 'Our business' },
  { to: PATHS.content, label: 'Our content' },
  { to: PATHS.careers, label: 'Careers' },
];

const LOGO = 'https://worldbridge.com.kh/assets/Images/Elements/WBGroupOfCompanies.png';

export default function Header() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header id="hdr" className={cx(scrolled && 'scrolled')}>
      <TLink className="brand" to={PATHS.home}>
        {!logoFailed && <img src={LOGO} alt="WorldBridge Group of Companies" onError={() => setLogoFailed(true)} />}
        <span className="fallback" style={logoFailed ? { display: 'inline' } : undefined}>
          WORLDBRIDGE
        </span>
      </TLink>
      {/* Any link click inside the menu closes it on mobile. */}
      <nav id="nav" className={cx(open && 'open')} onClick={() => setOpen(false)}>
        {NAV.map((n) => (
          <TLink key={n.to} to={n.to} className={cx((pathname === n.to || (n.to !== '/' && pathname.startsWith(n.to + '/'))) && 'active')}>
            {n.label}
          </TLink>
        ))}
        <TLink className="cta" to={PATHS.contact}>
          Contact now
        </TLink>
      </nav>
      <button className="burger" id="burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        ☰
      </button>
    </header>
  );
}
