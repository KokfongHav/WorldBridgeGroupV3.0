import TLink from './TLink';
import { cx, useReveal } from '../hooks/useReveal';
import { formatDate, jobCompany } from '../data/content';
import type { Job } from '../data/types';

/** Location, job type and salary as small labels. */
export function JobFacts({ job }: { job: Pick<Job, 'location' | 'type' | 'salary'> }) {
  return (
    <ul className="job-facts">
      {job.location && <li>{job.location}</li>}
      {job.type && <li>{job.type}</li>}
      {job.salary && <li>{job.salary}</li>}
    </ul>
  );
}

/**
 * One open position in the Careers list. With `to`, the title and "View & apply" link to the job's page
 * (the website); without it the card is static (the dashboard preview).
 */
export default function JobCard({ job, to }: { job: Job; to?: string }) {
  const [ref, shown] = useReveal<HTMLElement>();
  return (
    <article ref={ref} className={cx('job glass rv', shown && 'in')}>
      <div className="job-company">{jobCompany(job)}</div>
      <h3>{to ? <TLink to={to}>{job.title || 'Untitled position'}</TLink> : job.title || 'Untitled position'}</h3>
      <JobFacts job={job} />
      {job.summary && <p className="job-summary">{job.summary}</p>}
      <div className="job-foot">
        <span className="job-dates">
          {job.closing ? <>Apply by {formatDate(job.closing)}</> : job.date ? <>Posted {formatDate(job.date)}</> : null}
        </span>
        {to && (
          <TLink className="more" to={to}>
            View &amp; apply →
          </TLink>
        )}
      </div>
    </article>
  );
}
