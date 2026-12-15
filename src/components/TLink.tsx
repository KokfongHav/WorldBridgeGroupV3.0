import type { ComponentProps, MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { LEAVE_MS, scrollToHash } from '../utils/scroll';

type TLinkProps = Omit<ComponentProps<'a'>, 'href'> & { to: string };

/**
 * Internal link with the site's curtain transition: the page fades to navy,
 * then the route changes and the curtain fades out again (see Layout).
 */
export default function TLink({ to, onClick, children, ...rest }: TLinkProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();

    const url = new URL(to, window.location.origin);
    const samePage = url.pathname === location.pathname && url.search === location.search;
    if (samePage) {
      if (url.hash) {
        scrollToHash(url.hash);
        navigate(to, { replace: true });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    document.body.classList.add('leaving');
    window.setTimeout(() => navigate(to), LEAVE_MS);
  };

  return (
    <a href={to} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
