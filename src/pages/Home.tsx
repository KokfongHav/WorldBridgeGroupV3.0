import TLink from '../components/TLink';
import Reveal from '../components/Reveal';
import { Card, CtaBand, LogoMarquee, NewsArticle, Pillar, Stats } from '../components/Blocks';
import { newsPath, PATHS } from '../pageMeta';
import { MARQUEE } from '../data/divisions';
import { useSiteContent } from '../data/siteContent';
import type { IconName } from '../components/Icon';

const FEATURED: { id: string; icon: IconName; title: string; text: string }[] = [
  { id: 'logistics', icon: 'truck', title: 'Logistics', text: "The Kingdom's largest logistics provider, from bonded warehousing to air and sea freight." },
  { id: 'finance', icon: 'bank', title: 'Banking & Finance', text: 'Bridge Bank and Cash U Up, built on financial inclusion.' },
  { id: 'realestate', icon: 'house', title: 'Real Estate', text: 'Landmark developments including The Bridge and The Peak.' },
  { id: 'community', icon: 'community', title: 'Community Residence', text: 'From WorldBridge Homes to Cambodia’s first sports-centric township.' },
  { id: 'health', icon: 'heart', title: 'Health', text: 'Singapore Medical Center brings world-class care to Phnom Penh.' },
  { id: 'media', icon: 'radio', title: 'Media', text: 'WorldBridge Media and NRG 89FM, connecting with modern Cambodia.' },
];

export default function Home() {
  const { news } = useSiteContent();
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div className="eyebrow">WorldBridge Group · Cambodia</div>
          <h1>
            <span className="line">
              <span>Bridging</span>
            </span>
            <span className="line">
              <span>
                <span className="grad">Cambodia</span>
              </span>
            </span>
            <span className="line">
              <span>to the world.</span>
            </span>
          </h1>
          <p className="lead">
            We keep growing since 1992. Today we are a top choice for international partners in the Cambodian market,
            bringing investment and contributing to economic growth in the Kingdom.
          </p>
          <div className="actions">
            <TLink className="btn primary" to={PATHS.business}>
              Explore our business <span className="arr">→</span>
            </TLink>
            <TLink className="btn ghost" to={PATHS.who}>
              Who we are
            </TLink>
          </div>
        </div>
        <div className="scrollhint">
          SCROLL<i></i>
        </div>
      </section>

      <Stats
        stats={[
          { to: 1992, from: 1900, label: 'Founded in Phnom Penh' },
          { to: 14, label: 'Business divisions' },
          { to: 30, suffix: '+', label: 'Years of partnerships' },
          { to: 500, prefix: '$', suffix: 'M', label: 'Mekong Growth Fund, upper target' },
        ]}
      />

      <section>
        <div className="wrap split">
          <Reveal>
            <div className="eyebrow">Who we are</div>
            <h2>
              We are dedicated to <span className="grad">support you</span>.
            </h2>
            <p className="lead" style={{ marginTop: 28 }}>
              We have developed partnerships with major global brands and companies, bringing investment and
              contributing to economic growth in the Kingdom.
            </p>
            <div style={{ marginTop: 34 }}>
              <TLink className="btn ghost" to={PATHS.who}>
                Our story <span className="arr">→</span>
              </TLink>
            </div>
          </Reveal>
          <div className="pillars">
            <Pillar small="Since 1992" title="Three decades of firsts" text="From embassy logistics to Cambodia’s first sports-centric township." />
            <Pillar small="Global partners" title="Maersk, Kerry, Emirates, Shangri-La" text="Trusted by the world’s leading brands to deliver in Cambodia." />
            <Pillar small="Beyond business" title="Affordable housing, SMEs, green mobility" text="Investing in Cambodia’s inclusive and sustainable development." />
          </div>
        </div>
      </section>

      <section>
        <div className="wrap">
          <Reveal className="sechead">
            <div>
              <div className="eyebrow">Business portfolio</div>
              <h2>
                One <span className="grad">connected</span> group.
              </h2>
            </div>
            <TLink className="btn ghost" to={PATHS.business}>
              All 14 divisions <span className="arr">→</span>
            </TLink>
          </Reveal>
          <div className="cards">
            {FEATURED.map((d, i) => (
              <Card
                key={d.id}
                index={i}
                num={String(i + 1).padStart(2, '0')}
                icon={d.icon}
                title={d.title}
                text={d.text}
                to={`${PATHS.business}#${d.id}`}
              />
            ))}
          </div>
          <div style={{ marginTop: 70 }}>
            <LogoMarquee companies={MARQUEE} />
          </div>
        </div>
      </section>

      <section>
        <div className="wrap">
          <Reveal className="sechead">
            <div>
              <div className="eyebrow">Our content</div>
              <h2>Latest from the group.</h2>
            </div>
            <TLink className="btn ghost" to={PATHS.content}>
              All news <span className="arr">→</span>
            </TLink>
          </Reveal>
          <div className="news home">
            {news.slice(0, 3).map((post, i) => (
              <NewsArticle
                key={post.id ?? post.title}
                post={post}
                variant={i === 0 ? 'big' : undefined}
                to={post.id ? newsPath(post) : undefined}
              />
            ))}
          </div>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
