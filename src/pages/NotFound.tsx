import TLink from '../components/TLink';
import { PageHero } from '../components/Blocks';
import { PATHS } from '../pageMeta';

/**
 * Shown for addresses that don't exist. (They used to redirect to the home page, which search
 * engines treat as a "soft 404"; the server now also answers these with a real 404 status.)
 */
export default function NotFound() {
  return (
    <>
      <PageHero
        crumb="Page not found"
        eyebrow="404"
        lines={['Page not found.']}
        lead="The page you were looking for has moved or no longer exists. These might help:"
      />
      <section style={{ paddingTop: 0 }}>
        <div className="wrap" style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          <TLink className="btn primary" to={PATHS.home}>
            Home <span className="arr">→</span>
          </TLink>
          <TLink className="btn ghost" to={PATHS.business}>
            Our business
          </TLink>
          <TLink className="btn ghost" to={PATHS.content}>
            News
          </TLink>
          <TLink className="btn ghost" to={PATHS.contact}>
            Contact
          </TLink>
        </div>
      </section>
    </>
  );
}
