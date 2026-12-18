import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import Reveal from '../components/Reveal';
import CompanyModal from '../components/CompanyModal';
import { CtaBand, LogoMarquee, PageHero } from '../components/Blocks';
import { scrollToHash } from '../utils/scroll';
import { cx, useReveal } from '../hooks/useReveal';
import { COMPANIES } from '../data/companies';
import { DIVISIONS, MARQUEE, companiesIn } from '../data/divisions';
import type { Company, Division } from '../data/types';
import { sceneState } from '../three/sceneState';

const TOTAL = String(DIVISIONS.length).padStart(2, '0');

function BrandButton({ k, company, onSelect }: { k: string; company: Company; onSelect: (k: string) => void }) {
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      className={cx(failed ? 'bname' : 'blogo', 'co-open')}
      title={company.name}
      aria-label={`${company.name} details`}
      onClick={() => onSelect(k)}
    >
      {failed ? company.name : <img loading="lazy" src={company.logo} alt={company.name} onError={() => setFailed(true)} />}
    </button>
  );
}

function DivisionCard({ d, index, onSelect }: { d: Division; index: number; onSelect: (k: string) => void }) {
  const [ref, shown] = useReveal<HTMLElement>();
  const [photoFailed, setPhotoFailed] = useState(false);
  return (
    <article ref={ref} className={cx('div glass rv', shown && 'in')} id={d.id}>
      <div className="photo">
        {!photoFailed && <img loading="lazy" src={d.photo} alt={d.name} onError={() => setPhotoFailed(true)} />}
        <Icon name={d.icon} />
      </div>
      <div className="inner">
        <div className="no">
          {String(index + 1).padStart(2, '0')} / {TOTAL}
        </div>
        <h3>{d.name}</h3>
        <p>{d.text}</p>
        <div className="brands">
          {companiesIn(d.id).map(([k, c]) => (
            <BrandButton key={k} k={k} company={c} onSelect={onSelect} />
          ))}
        </div>
      </div>
    </article>
  );
}

export default function OurBusiness() {
  const navigate = useNavigate();
  const location = useLocation();
  const [current, setCurrent] = useState(DIVISIONS[0].id);
  const [coKey, setCoKey] = useState<string | null>(null);
  const [coVisible, setCoVisible] = useState(false);
  const closeTimer = useRef(0);

  // Scrollspy: highlight the division nearest the top and light up its node in the 3D constellation.
  useEffect(() => {
    const onScroll = () => {
      let cur = DIVISIONS[0].id;
      for (const d of DIVISIONS) {
        const el = document.getElementById(d.id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.4) cur = d.id;
      }
      setCurrent(cur);
      sceneState.bizIndex = DIVISIONS.findIndex((d) => d.id === cur);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      sceneState.bizIndex = -1;
    };
  }, []);

  const openCompany = useCallback(
    (k: string) => {
      if (!COMPANIES[k]) return;
      window.clearTimeout(closeTimer.current);
      setCoKey(k);
      requestAnimationFrame(() => requestAnimationFrame(() => setCoVisible(true)));
      navigate({ hash: 'co-' + k }, { replace: true });
    },
    [navigate],
  );

  const closeCompany = useCallback(() => {
    setCoVisible(false);
    closeTimer.current = window.setTimeout(() => setCoKey(null), 400);
    navigate({ hash: '' }, { replace: true });
  }, [navigate]);

  const viewDivision = (divId: string) => {
    closeCompany();
    window.setTimeout(() => scrollToHash(divId), 300);
  };

  // Deep link: /our-business#co-<company> opens that company's panel.
  useEffect(() => {
    const m = location.hash.match(/^#co-(.+)/);
    if (!m) return;
    const t = window.setTimeout(() => openCompany(m[1]), 500);
    return () => window.clearTimeout(t);
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  return (
    <>
      <PageHero
        crumb="Our business"
        eyebrow="Business portfolio"
        lines={[
          '14 divisions.',
          <>
            One <span className="grad">network</span>.
          </>,
        ]}
        lead="From logistics and banking to hospitality, health and media, our companies serve Cambodia’s growth from every angle. Scroll to light up each division."
      />

      <section style={{ paddingTop: 20 }}>
        <div className="wrap biz-layout">
          <aside className="biz-nav">
            {DIVISIONS.map((d, i) => (
              <a key={d.id} href={'#' + d.id} className={cx(current === d.id && 'on')}>
                <i>{String(i + 1).padStart(2, '0')}</i>
                {d.name}
              </a>
            ))}
          </aside>
          <div className="divs">
            {DIVISIONS.map((d, i) => (
              <DivisionCard key={d.id} d={d} index={i} onSelect={openCompany} />
            ))}
          </div>
        </div>
      </section>

      <section>
        <div className="wrap">
          <Reveal className="sechead">
            <div>
              <div className="eyebrow">Our companies &amp; partners</div>
              <h2>Trusted names.</h2>
            </div>
          </Reveal>
          <LogoMarquee companies={MARQUEE} onSelect={openCompany} />
        </div>
      </section>

      <CompanyModal
        company={coKey ? COMPANIES[coKey] : null}
        visible={coVisible}
        onClose={closeCompany}
        onViewDivision={viewDivision}
      />

      <CtaBand
        title={
          <>
            Grow with <span className="grad">WorldBridge</span>.
          </>
        }
        lead="Looking for a logistics partner, a site for your factory or an investment in Cambodia? Talk to the right division."
      />
    </>
  );
}
