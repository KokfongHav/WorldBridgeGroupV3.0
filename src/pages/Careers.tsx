import { useMemo, useState } from 'react';
import Reveal from '../components/Reveal';
import TLink from '../components/TLink';
import JobCard from '../components/JobCard';
import { JOB_TYPES, jobCompany } from '../data/content';
import { CtaBand, PageHero, Pillar } from '../components/Blocks';
import { cx } from '../hooks/useReveal';
import { useSiteContent } from '../data/siteContent';
import { jobPath, PATHS } from '../pageMeta';

const ALL = '';

export default function Careers() {
  const { status, careers } = useSiteContent();
  const [company, setCompany] = useState(ALL);
  const [type, setType] = useState(ALL);

  // Only offer filters that would actually narrow the list.
  const companies = useMemo(() => [...new Set(careers.map(jobCompany))].sort(), [careers]);
  // Always in the dashboard's order (Full-time, Part-time, Contract, Internship, Temporary).
  const types = useMemo(() => {
    const used = new Set(careers.map((j) => j.type));
    return [...JOB_TYPES.filter((t) => used.has(t)), ...[...used].filter((t) => !(JOB_TYPES as readonly string[]).includes(t))];
  }, [careers]);
  const shown = careers.filter((j) => (company === ALL || jobCompany(j) === company) && (type === ALL || j.type === type));
  const count = (n: number) => `${n} open position${n === 1 ? '' : 's'}`;

  return (
    <>
      <PageHero
        crumb="Careers"
        eyebrow="Careers"
        lines={[
          'Build what’s next',
          <>
            <span className="grad">with us</span>.
          </>,
        ]}
        lead="Since 1992 our people have delivered Cambodia’s firsts, from logistics to banking, real estate and media. Explore open positions across WorldBridge Group and its companies."
      />

      <section id="positions" className="page-section" style={{ paddingTop: 10 }}>
        <div className="wrap">
          <Reveal className="sechead" style={{ marginBottom: 30 }}>
            <div>
              <div className="eyebrow">Open positions</div>
              <h2>{status === 'loading' ? 'Loading…' : careers.length ? count(careers.length) : 'No openings right now.'}</h2>
            </div>
          </Reveal>

          {(companies.length > 1 || types.length > 1) && (
            <div className="job-filters">
              {types.length > 1 && (
                <div className="chips" role="group" aria-label="Job type">
                  {[ALL, ...types].map((t) => (
                    <button key={t || 'all'} className={cx('chip', type === t && 'on')} onClick={() => setType(t)}>
                      {t || 'All types'}
                    </button>
                  ))}
                </div>
              )}
              {companies.length > 1 && (
                <label className="job-select">
                  <span>Company</span>
                  <select value={company} onChange={(e) => setCompany(e.target.value)}>
                    <option value={ALL}>All companies</option>
                    {companies.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}

          {shown.length > 0 && (
            <div className="jobs">
              {shown.map((j) => (
                <JobCard key={j.id} job={j} to={jobPath(j)} />
              ))}
            </div>
          )}

          {status !== 'loading' && careers.length > 0 && shown.length === 0 && (
            <div className="job-empty glass">
              <p>No positions match these filters.</p>
              <button
                className="btn ghost"
                onClick={() => {
                  setCompany(ALL);
                  setType(ALL);
                }}
              >
                Show all positions
              </button>
            </div>
          )}

          {status !== 'loading' && careers.length === 0 && (
            <Reveal className="job-empty glass">
              <h3>There are no open positions at the moment.</h3>
              <p>New roles are posted here first, so please check back soon. You’re also welcome to introduce yourself through our contact page.</p>
              <TLink className="btn ghost" to={PATHS.contact}>
                Get in touch <span className="arr">→</span>
              </TLink>
            </Reveal>
          )}
        </div>
      </section>

      <section style={{ paddingTop: 0 }}>
        <div className="wrap split">
          <Reveal>
            <div className="eyebrow">Why WorldBridge</div>
            <h2>
              One group, <span className="grad">many paths</span>.
            </h2>
            <p className="lead" style={{ marginTop: 28 }}>
              With 14 business divisions under one group, there’s room to learn from global partners and grow across
              industries.
            </p>
          </Reveal>
          <div className="pillars">
            <Pillar small="Since 1992" title="Three decades of firsts" text="Join the team behind some of Cambodia’s pioneering projects." />
            <Pillar small="14 divisions" title="Room to grow" text="Logistics, banking, real estate, health, hospitality, media and more." />
            <Pillar small="Global partners" title="World-class standards" text="Work alongside the international brands we bring to Cambodia." />
          </div>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
