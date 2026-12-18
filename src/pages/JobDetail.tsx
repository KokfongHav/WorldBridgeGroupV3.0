import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import TLink from '../components/TLink';
import Reveal from '../components/Reveal';
import RichText from '../components/RichText';
import ShareButton from '../components/ShareButton';
import JobCard, { JobFacts } from '../components/JobCard';
import { useSiteContent } from '../data/siteContent';
import { formatDate, jobCompany } from '../data/content';
import { jobPath, NOT_FOUND_META, PATHS } from '../pageMeta';
import { applySeo, snippet } from '../utils/seo';
import type { Job } from '../data/types';

/** Opens the visitor's email app with the job filled in. They attach their CV themselves. */
const applyLink = (job: Job) => {
  const subject = `Application: ${job.title} (Ref. WB-JOB-${job.id})`;
  const body = [
    'Dear Hiring Team,',
    '',
    `I would like to apply for the position of ${job.title} at ${jobCompany(job)} (Ref. WB-JOB-${job.id}).`,
    '',
    'Please find my CV attached.',
    '',
    'Full name:',
    'Phone number:',
    '',
    'Kind regards,',
  ].join('\n');
  return `mailto:${job.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};

/** One job opening on its own page: /careers/7-senior-accountant */
export default function JobDetail() {
  const { ref = '' } = useParams();
  const { status, careers } = useSiteContent();
  const id = Number.parseInt(ref, 10);
  const job = careers.find((j) => j.id === id);

  useEffect(() => {
    if (!job) {
      if (status !== 'loading') applySeo({ ...NOT_FOUND_META, title: 'Position no longer open · WorldBridge Group', path: '' });
      return;
    }
    applySeo({
      title: `${job.title} · Careers · WorldBridge Group`,
      description: snippet(job.summary || job.description),
      path: jobPath(job),
    });
  }, [job, status]);

  if (!job) {
    const loading = status === 'loading';
    return (
      <section className="news-hero">
        <div className="wrap">
          <Crumb />
          <h1 className="news-title">{loading ? 'Loading…' : 'This position is no longer open'}</h1>
          {!loading && (
            <>
              <p className="lead">It may have been filled or its closing date has passed. Take a look at our other openings.</p>
              <TLink className="btn ghost" to={PATHS.careers}>
                ← All open positions
              </TLink>
              <div style={{ height: 100 }} />
            </>
          )}
        </div>
      </section>
    );
  }

  // Keep the address in step with the title (e.g. after the title was edited, or a bare /careers/7 link).
  const canonical = jobPath(job);
  if (`${PATHS.careers}/${ref}` !== canonical) return <Navigate to={canonical} replace />;

  const others = careers.filter((j) => j.id !== job.id).slice(0, 2);
  return (
    <>
      <JobView key={job.id} job={job} />
      {others.length > 0 && (
        <section style={{ paddingTop: 30 }}>
          <div className="wrap">
            <Reveal className="sechead">
              <div>
                <div className="eyebrow">Careers</div>
                <h2>Other open positions.</h2>
              </div>
              <TLink className="btn ghost" to={PATHS.careers}>
                All positions <span className="arr">→</span>
              </TLink>
            </Reveal>
            <div className="jobs">
              {others.map((j) => (
                <JobCard key={j.id} job={j} to={jobPath(j)} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}

function Crumb() {
  return (
    <div className="crumb">
      <TLink to={PATHS.home}>Home</TLink> / <TLink to={PATHS.careers}>Careers</TLink> / Position
    </div>
  );
}

function JobView({ job }: { job: Job }) {
  const [copied, setCopied] = useState(false);
  const shareUrl = window.location.origin + jobPath(job);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(job.email);
      setCopied(true);
    } catch {
      window.prompt('Copy this email address:', job.email);
    }
  };

  return (
    <article className="job-detail">
      <section className="news-hero">
        <div className="wrap">
          <Crumb />
          <div className="eyebrow">{jobCompany(job)}</div>
          <h1 className="news-title">{job.title}</h1>
          <div className="news-actions">
            <JobFacts job={job} />
          </div>
          {job.summary && <p className="lead">{job.summary}</p>}
        </div>
      </section>

      <section className="news-main">
        <div className="wrap job-layout">
          <div className="job-body">
            <Reveal>
              <h2 className="job-h">About the role</h2>
              <RichText className="news-text" text={job.description} />
            </Reveal>
            {job.requirements.trim() && (
              <Reveal>
                <h2 className="job-h">What we’re looking for</h2>
                <RichText className="news-text" text={job.requirements} />
              </Reveal>
            )}
            <Reveal>
              <h2 className="job-h">How to apply</h2>
              <div className="news-text">
                <p>
                  Email your CV (PDF preferred) and a short cover letter to{' '}
                  <a href={applyLink(job)}>{job.email}</a>, with <b>“{job.title}”</b> in the subject line.
                  {job.closing && <> Applications close on {formatDate(job.closing)}.</>}
                </p>
                <p>Only shortlisted candidates will be contacted.</p>
              </div>
            </Reveal>
            <div className="news-back">
              <TLink className="btn ghost" to={PATHS.careers}>
                ← All open positions
              </TLink>
              <ShareButton url={shareUrl} title={`${job.title} · ${jobCompany(job)}`} />
            </div>
          </div>

          <aside className="apply-card glass" aria-label="Apply for this position">
            <div className="eyebrow">Interested?</div>
            <p>Send your CV and a short cover letter by email.</p>
            <a className="btn primary" href={applyLink(job)}>
              Apply by email <span className="arr">→</span>
            </a>
            <div className="apply-email">
              <span>{job.email}</span>
              <button type="button" className="apply-copy" onClick={() => void copyEmail()}>
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <dl>
              <dt>Posted</dt>
              <dd>{formatDate(job.date)}</dd>
              {job.closing && (
                <>
                  <dt>Apply by</dt>
                  <dd>{formatDate(job.closing)}</dd>
                </>
              )}
              <dt>Reference</dt>
              <dd>WB-JOB-{job.id}</dd>
            </dl>
          </aside>
        </div>
      </section>
    </article>
  );
}
