import { forwardRef, type AnchorHTMLAttributes } from 'react';
import { Link } from 'react-router';

export type RouterLinkBehaviorProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

// A scheme ("https:", "mailto:") or a protocol-relative URL ("//host").
const EXTERNAL_HREF = /^([a-z][a-z\d+.-]*:|\/\/)/i;

/**
 * MUI's `LinkComponent` for every `ButtonBase` with `href` (set in the app theme, see providers).
 * App paths navigate inside the SPA through React Router, which also adds `VITE_BASE_PATH`;
 * external URLs and `#…` anchors stay plain `<a>` elements.
 */
export const RouterLinkBehavior = forwardRef<HTMLAnchorElement, RouterLinkBehaviorProps>(
  function RouterLinkBehavior({ href, ...other }, ref) {
    if (EXTERNAL_HREF.test(href) || href.startsWith('#')) {
      return <a ref={ref} href={href} {...other} />;
    }
    return <Link ref={ref} to={href} {...other} />;
  },
);
