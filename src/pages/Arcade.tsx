import { lazy, useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { FaGithub } from 'react-icons/fa';
import { LuArrowUp } from 'react-icons/lu';
import { isCurrentPage, navItems, socialLinks } from 'config/site';
import HoppingHome from 'components/projects/HoppingHome';
import ProjectGallery from 'components/projects/ProjectGallery';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/space-grotesk';
import styles from 'components/projects/Projects.module.css';

const ProjectMocks = lazy(() => import('components/projects/mocks/ProjectMocks'));

/** The element a URL fragment names, as written or percent-decoded. */
function fragmentTarget(hash: string): HTMLElement | null {
  const fragment = hash.slice(1);
  if (!fragment) return null;
  const exact = document.getElementById(fragment);
  if (exact) return exact;
  try {
    return document.getElementById(decodeURIComponent(fragment));
  } catch {
    return null;
  }
}

const Projects = () => {
  const { hash, key, pathname, search } = useLocation();
  const mock = new URLSearchParams(search).get('mock');

  // The page is a lazy chunk, so the browser's own jump to /projects#arcade
  // happens before the section exists: do it once the page has rendered.
  useEffect(() => {
    fragmentTarget(hash)?.scrollIntoView();
  }, [hash, key]);

  if (mock && ['print', 'cinema', 'studio', 'atlas', 'cartridge'].includes(mock)) {
    return <ProjectMocks key={key} mock={mock} />;
  }

  return (
    <div id="top" className={styles.page}>
      <link rel="canonical" href="https://grossi.tech/projects" />
      <title>Projects · Gabriel Rossi</title>
      <header className={styles.header}>
        <nav aria-label="Main">
          <Link to="/" className={styles.brand} aria-label="grossi.tech home">
            <svg width="32" height="26" viewBox="0 0 32 26" fill="currentColor" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M6 0h3v3H6zm17 0h3v3h-3zM9 3h3v3h8V3h3v3h3v3h3v3h3v9h-3v-6h-3v7h-4v-3H10v3H6v-7H3v6H0v-9h3V9h3V6h3zm0 8v5h4v-5zm10 0v5h4v-5zM6 22v3H2v-3zm20 0h4v3h-4z"
              />
            </svg>
            <span>grossi.tech</span>
          </Link>
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              aria-current={isCurrentPage(item, pathname) ? 'page' : undefined}
            >
              <span>{item.name}</span>
            </Link>
          ))}
          <a
            className={styles.github}
            href={socialLinks.github}
            aria-label="Gabriel Rossi on GitHub (opens in a new tab)"
            target="_blank"
            rel="noopener noreferrer"
          >
            <FaGithub />
          </a>
        </nav>
      </header>
      <main className={styles.content}>
        <HoppingHome />
        <ProjectGallery key={key} />
      </main>
      <footer className={styles.footer}>
        <span>Gabriel Rossi</span>
        <a href="#top">
          Back to top <LuArrowUp aria-hidden="true" />
        </a>
      </footer>
    </div>
  );
};

export default Projects;
