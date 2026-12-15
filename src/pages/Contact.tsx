import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import Reveal from '../components/Reveal';
import { PageHero } from '../components/Blocks';
import { cx, useReveal } from '../hooks/useReveal';
import { COMPANIES } from '../data/companies';
import { ENQUIRY_OPTIONS } from '../data/divisions';
import { SOCIAL } from '../data/content';

export default function Contact() {
  const [params] = useSearchParams();
  const [formRef, formShown] = useReveal<HTMLFormElement>();
  const [sent, setSent] = useState(false);

  // Arriving from a company panel ("Enquire") preselects that company's division.
  const companyName = params.get('company') ?? '';
  const company = Object.values(COMPANIES).find((c) => c.name === companyName);
  const defaultDivision = company && ENQUIRY_OPTIONS.includes(company.div) ? company.div : ENQUIRY_OPTIONS[0];

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <>
      <PageHero
        crumb="Contact"
        eyebrow="Contact now"
        lines={[
          'Let’s talk',
          <>
            <span className="grad">partnership</span>.
          </>,
        ]}
        lead="Whether you are an international investor, a brand entering Cambodia or a business looking for a trusted partner, we would like to hear from you."
      />

      <section style={{ paddingTop: 10 }}>
        <div className="wrap contact-grid">
          <div className="info">
            <Reveal className="item glass">
              <Icon name="house" />
              <div>
                <small>Head office</small>
                <p>
                  Phnom Penh, Cambodia <span className="todo">add full address</span>
                </p>
              </div>
            </Reveal>
            <Reveal className="item glass">
              <Icon name="radio" />
              <div>
                <small>Phone &amp; email</small>
                <p>
                  <span className="todo">add phone</span>
                  <br />
                  <span className="todo">add email</span>
                </p>
              </div>
            </Reveal>
            <Reveal className="item glass">
              <Icon name="briefcase" />
              <div>
                <small>Follow us</small>
                <p>
                  <a href={SOCIAL.facebook} target="_blank" rel="noopener">
                    Facebook
                  </a>{' '}
                  ·{' '}
                  <a href={SOCIAL.instagram} target="_blank" rel="noopener">
                    Instagram
                  </a>
                </p>
              </div>
            </Reveal>
          </div>

          <form ref={formRef} className={cx('glass rv', formShown && 'in')} id="contactForm" onSubmit={onSubmit}>
            <div className="row">
              <label>
                Full name
                <input required name="name" autoComplete="name" />
              </label>
              <label>
                Company
                <input name="company" autoComplete="organization" />
              </label>
            </div>
            <div className="row">
              <label>
                Email
                <input required type="email" name="email" autoComplete="email" />
              </label>
              <label>
                Phone
                <input name="phone" autoComplete="tel" />
              </label>
            </div>
            <label>
              I’m interested in
              <select name="division" defaultValue={defaultDivision} key={defaultDivision}>
                {ENQUIRY_OPTIONS.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
            <label>
              Message
              <textarea
                required
                name="message"
                defaultValue={company ? `I'd like to know more about ${company.name}.` : undefined}
                key={companyName}
              />
            </label>
            <button className="btn primary" type="submit">
              Send message <span className="arr">→</span>
            </button>
            <p className={cx('formnote', sent && 'show')}>
              This is a design concept, so the form isn’t connected yet. On the live site it would send to your team’s
              inbox.
            </p>
          </form>
        </div>
      </section>
    </>
  );
}
