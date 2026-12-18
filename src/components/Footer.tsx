import TLink from './TLink';
import { PATHS } from '../pageMeta';
import { SOCIAL } from '../data/content';

export default function Footer() {
  return (
    <footer>
      <div className="foot">
        <div>
          <TLink className="brand" to={PATHS.home}>
            WORLDBRIDGE GROUP
          </TLink>
          <p className="tag">
            To be the number one diverse solution supplier, launching pioneer projects in Cambodia that reflect on
            both the group and the country.
          </p>
        </div>
        <div>
          <h4>Explore</h4>
          <ul>
            <li>
              <TLink to={PATHS.who}>Who we are</TLink>
            </li>
            <li>
              <TLink to={PATHS.business}>Our business</TLink>
            </li>
            <li>
              <TLink to={PATHS.content}>Our content</TLink>
            </li>
            <li>
              <TLink to={PATHS.careers}>Careers</TLink>
            </li>
            <li>
              <TLink to={PATHS.contact}>Contact</TLink>
            </li>
          </ul>
        </div>
        <div>
          <h4>Follow us</h4>
          <ul>
            <li>
              <a href={SOCIAL.facebook} target="_blank" rel="noopener">
                Facebook
              </a>
            </li>
            <li>
              <a href={SOCIAL.instagram} target="_blank" rel="noopener">
                Instagram
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="copy">© 2026 WorldBridge Group. All rights reserved.</div>
    </footer>
  );
}
