import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Reveal from '../components/Reveal';
import { Card, CtaBand, PageHero, Pillar } from '../components/Blocks';
import { MILESTONES } from '../data/content';
import { cx } from '../hooks/useReveal';

const N = MILESTONES.length;

/** "Built floor by floor": a sticky tower that adds a floor per milestone as you scroll. */
function MilestoneTower() {
  const outer = useRef<HTMLElement>(null);
  const [floor, setFloor] = useState(0);

  useEffect(() => {
    const update = () => {
      const el = outer.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / span));
      const idx = Math.min(N - 1, Math.floor(p * N * 0.999 + (r.top < window.innerHeight * 0.5 ? 0 : -1)));
      setFloor(Math.max(0, idx));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  const jumpTo = (k: number) => {
    const el = outer.current;
    if (!el) return;
    const top = el.offsetTop + (el.offsetHeight - window.innerHeight) * ((k + 0.5) / N);
    window.scrollTo({ top, behavior: 'smooth' });
  };

  return (
    <section className="tw-outer" ref={outer} style={{ '--n': N } as CSSProperties}>
      <div className="tw-sticky">
        <div className="tw-head">
          <div className="eyebrow">Our achievements</div>
          <h2>
            Built <span className="grad">floor by floor</span>.
          </h2>
          <p className="lead">Every milestone adds a floor. Scroll to build three decades of WorldBridge.</p>
        </div>
        <div className="tw-stage">
          <div className="iso" id="iso">
            {MILESTONES.map((m, i) => (
              <div
                key={m.year}
                className={cx('slab', i <= floor && 'built', i === floor && 'cur')}
                style={{ '--i': i } as CSSProperties}
              >
                <span>{m.year}</span>
              </div>
            ))}
          </div>
          <div className="tw-count">
            <b id="twFloor">{String(floor + 1).padStart(2, '0')}</b>
            <span>/ {N} floors</span>
          </div>
        </div>
        <div className="tw-detail">
          {MILESTONES.map((m, i) => (
            <div key={m.year} className={cx('tdet', i === floor && 'on')}>
              <div className="tyear grad">{m.year}</div>
              <ul>
                {m.items.map((it) => (
                  <li key={it}>{it}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <nav className="tw-dots">
          {MILESTONES.map((m, i) => (
            <button
              key={m.year}
              className={cx('tdot', i === floor && 'on', i < floor && 'done')}
              aria-label={m.year}
              onClick={() => jumpTo(i)}
            >
              <i></i>
              <b>{m.year}</b>
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}

export default function WhoWeAre() {
  return (
    <>
      <PageHero
        crumb="Who we are"
        eyebrow="Who we are"
        lines={[
          'Purpose-driven',
          <>
            <span className="grad">since 1992</span>.
          </>,
        ]}
        lead="At WorldBridge, our commitment goes beyond profit: we build purpose-driven enterprises that shape the future of Cambodia."
      />

      <section>
        <div className="wrap split">
          <Reveal>
            <div className="eyebrow">About us</div>
            <h2>
              One of Cambodia’s most <span className="grad">trusted</span> groups.
            </h2>
            <p className="lead" style={{ marginTop: 28 }}>
              Established in 1992, WorldBridge Group has grown into one of Cambodia’s most trusted and diversified
              business groups. Through long-standing partnerships with global partners, we have brought meaningful
              investment, innovation and long-term value to the Kingdom.
            </p>
            <p className="lead" style={{ marginTop: 18 }}>
              Our reputation is built on trust, transparency and a consistent track record across Logistics, Property
              and Hospitality, Facility Management, Business Services, Banking and Finance, Trading, Food and
              Beverages, Health and Media.
            </p>
          </Reveal>
          <div className="pillars">
            <Pillar small="Vision" title="Number one diverse solution supplier" text="Launching pioneer projects in Cambodia that reflect on both the group and the country." />
            <Pillar
              small="Mission"
              title="A trusted partner, locally and globally"
              text="Delivering excellence for local and international stakeholders, strengthening communities and driving sustainable national progress."
            />
            <Pillar small="Values" title="Trust, transparency, track record" text="Operational excellence and social responsibility in every sector we serve." />
          </div>
        </div>
      </section>

      <section>
        <div className="wrap">
          <Reveal className="quote">
            <div className="eyebrow">Chairman’s message</div>
            <blockquote>
              “At WorldBridge, business is measured not only by growth, but by the lasting impact we create for
              Cambodia. Our focus is to remain a trusted partner for local and international stakeholders, delivering
              excellence, strengthening communities, and driving sustainable national progress. We are not simply
              building companies but we are shaping a future that supports Cambodia’s next chapter of development.”
            </blockquote>
            <cite>
              Neak Oknha SEAR Rithy<span>Founder &amp; Chairman of the Board, WorldBridge Group</span>
            </cite>
          </Reveal>
        </div>
      </section>

      <MilestoneTower />

      <section>
        <div className="wrap">
          <Reveal className="sechead">
            <div>
              <div className="eyebrow">Beyond business</div>
              <h2>
                Investing in Cambodia’s <span className="grad">future</span>.
              </h2>
            </div>
            <p className="lead" style={{ maxWidth: 440 }}>
              Strategic social initiatives that contribute to inclusive and sustainable national development.
            </p>
          </Reveal>
          <div className="cards">
            <Card index={0} icon="community" title="Affordable housing" text="WorldBridge Homes and an affordable housing MOU with the Ministry since 2015." />
            <Card index={1} icon="briefcase" title="SME development" text="Finance, training and business services that help small businesses grow." />
            <Card index={2} icon="trend" title="Green mobility" text="Supporting cleaner, more sustainable ways to move people and goods." />
          </div>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
