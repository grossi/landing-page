import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { FaGithub } from 'react-icons/fa';
import { LuArrowLeft, LuArrowRight, LuArrowUpRight, LuSmartphone } from 'react-icons/lu';
import { navItems, socialLinks } from 'config/site';
import { projects, projectGroups, hoppingHome, type Project } from 'data/projects';
import cover from './art/cover.webp';

export const ordinal = (n: number) => String(n + 1).padStart(2, '0');
export const groupOf = (p: Project) => projectGroups.find((group) => group.projects.includes(p))!;
export const label = (p: Project) =>
  p === hoppingHome
    ? 'Play demo'
    : {
        PLAY: 'Play',
        GET: 'Google Play',
        SOURCE: 'View source',
        VISIT: 'Visit site',
      }[p.link.label];

export function Nav({ children }: { children: ReactNode }) {
  const { search } = useLocation();
  return (
    <header className="mock-nav">
      <Link to="/" className="mock-brand" aria-label="Gabriel Rossi home">
        {children}
      </Link>
      <nav aria-label="Main">
        {navItems.map(({ name, path }) => {
          const here = path === '/projects';
          return (
            <Link to={here ? path + search : path} key={path} aria-current={here ? 'page' : undefined}>
              {name[0] + name.slice(1).toLowerCase()}
            </Link>
          );
        })}
      </nav>
      <a
        className="mock-gh"
        href={socialLinks.github}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="GitHub"
      >
        <FaGithub />
      </a>
    </header>
  );
}

export function Open({
  p,
  children,
  className,
}: {
  p: Project;
  children?: ReactNode;
  className?: string;
}) {
  const { href } = p.link;
  const external = href.startsWith('https:');
  return (
    <Link
      to={href}
      reloadDocument={href.startsWith('/arcade/')}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      className={className}
      aria-label={label(p) + ' — ' + p.name + (external ? ' (new tab)' : '')}
    >
      {children ?? (
        <>
          {label(p)} <LuArrowUpRight />
        </>
      )}
    </Link>
  );
}

export function Art({
  p,
  first = cover,
  small = false,
}: {
  p: Project;
  first?: string;
  small?: boolean;
}) {
  if (!p.image)
    return (
      <div className="mock-fold" aria-hidden="true">
        <LuSmartphone />
        <b>FoldFix</b>
      </div>
    );
  return (
    <img
      draggable="false"
      src={p === hoppingHome ? first : small ? p.image.small.src : p.image.large.src}
      alt={p.name}
    />
  );
}

export function useDeck() {
  const { hash } = useLocation();
  const [index, select] = useState(() => {
    let id;
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch {
      return 0;
    }
    return Math.max(
      0,
      projects.findIndex((p) => p.slug === id || groupOf(p).id === id)
    );
  });
  const count = projects.length;
  function turn(step: number) {
    select((i) => (i + step + count) % count);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        select((i) => (i + (e.key === 'ArrowLeft' ? -1 : 1) + count) % count);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [count]);
  return { index, select, turn, p: projects[index] };
}

export function Arrows({ turn }: { turn: (step: number) => void }) {
  return (
    <div className="mock-arrows">
      <button aria-label="Previous project" onClick={() => turn(-1)}>
        <LuArrowLeft />
      </button>
      <button aria-label="Next project" onClick={() => turn(1)}>
        <LuArrowRight />
      </button>
    </div>
  );
}
