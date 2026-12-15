import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import TLink from './TLink';
import { cx } from '../hooks/useReveal';
import { PATHS } from '../pageMeta';
import type { Company } from '../data/types';

/** "+855 17 225 322 / 69 225 322" -> two tel: links, adding the country code where it was left off. */
function phoneLinks(phone: string): ReactNode {
  const parts = phone.split('/').map((p, i) => {
    const n = p.trim();
    return i > 0 && !n.startsWith('+') ? '+855 ' + n : n;
  });
  return parts.map((p, i) => (
    <Fragment key={p}>
      {i > 0 && ' · '}
      <a href={'tel:' + p.replace(/[^+\d]/g, '')}>{p}</a>
    </Fragment>
  ));
}

function CompanyLogo({ company }: { company: Company }) {
  const [failed, setFailed] = useState(!company.logo);
  return (
    <div className={cx('co-logo', failed && 'txt')}>
      {failed ? company.name : <img alt={company.name} src={company.logo} onError={() => setFailed(true)} />}
    </div>
  );
}

function CompanyPhoto({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  return <img alt="" src={src} style={failed ? { display: 'none' } : undefined} onError={() => setFailed(true)} />;
}

interface Props {
  company: Company | null;
  visible: boolean;
  onClose: () => void;
  onViewDivision: (divId: string) => void;
}

export default function CompanyModal({ company, visible, onClose, onViewDivision }: Props) {
  const closeBtn = useRef<HTMLButtonElement>(null);

  const active = !!company && visible;

  useEffect(() => {
    if (!active) return;
    const last = document.activeElement as HTMLElement | null;
    document.documentElement.style.overflow = 'hidden';
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
      last?.focus?.();
    };
  }, [active, onClose]);

  return (
    <div className={cx('comodal', visible && 'on')} id="comodal" hidden={!company}>
      <div className="co-back" onClick={onClose} />
      {company && (
        <div className="co-card glass" role="dialog" aria-modal="true" aria-labelledby="coName">
          <button type="button" className="co-x" aria-label="Close" ref={closeBtn} onClick={onClose}>
            ×
          </button>
          <div className="co-photo" key={company.name}>
            <CompanyPhoto src={company.photo} />
            <CompanyLogo company={company} />
          </div>
          <div className="co-body">
            <div className="eyebrow">{company.div}</div>
            <h3 id="coName">{company.name}</h3>
            <p>{company.desc}</p>
            <ul>
              {company.facts.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <dl className="co-contact">
              {company.phone && (
                <>
                  <dt>Phone</dt>
                  <dd>{phoneLinks(company.phone)}</dd>
                </>
              )}
              {company.email && (
                <>
                  <dt>Email</dt>
                  <dd>
                    <a href={'mailto:' + company.email}>{company.email}</a>
                  </dd>
                </>
              )}
              {company.address && (
                <>
                  <dt>Address</dt>
                  <dd>{company.address}</dd>
                </>
              )}
            </dl>
            <div className="co-actions">
              <TLink className="btn primary" to={`${PATHS.contact}?company=${encodeURIComponent(company.name)}`}>
                Enquire <span className="arr">→</span>
              </TLink>
              {company.web && (
                <a className="btn ghost" href={company.web} target="_blank" rel="noopener">
                  Visit website <span className="arr">↗</span>
                </a>
              )}
              <a
                className="btn ghost"
                href={'#' + company.divId}
                onClick={(e) => {
                  e.preventDefault();
                  onViewDivision(company.divId);
                }}
              >
                View division
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
