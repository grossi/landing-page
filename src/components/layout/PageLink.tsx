import type { MouseEvent } from 'react';
import { Link, type LinkProps } from 'react-router';
import { preloadFailed, preloadPage } from 'pages/loaders';

interface PageLinkProps extends LinkProps {
  to: string;
}

/** A link to one of our own pages that starts loading it on hover, focus or touch. */
const PageLink = ({ to, onClick, ...props }: PageLinkProps) => {
  const preload = () => preloadPage(to);
  const open = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    const plainClick =
      e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
    if (plainClick && !e.defaultPrevented && preloadFailed(to)) {
      e.preventDefault();
      window.location.assign(to);
    }
  };
  return (
    <Link
      to={to}
      onPointerEnter={preload}
      onFocus={preload}
      onTouchStart={preload}
      onClick={open}
      {...props}
    />
  );
};

export default PageLink;
