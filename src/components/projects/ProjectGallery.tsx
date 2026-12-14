import { useState } from 'react';
import type { IconType } from 'react-icons';
import { Link } from 'react-router';
import {
  LuArrowRight,
  LuArrowUpRight,
  LuChevronDown,
  LuGamepad2,
  LuGlobe,
  LuLayoutGrid,
  LuJoystick,
  LuSparkles,
} from 'react-icons/lu';
import { galleryGroups, type Project } from 'data/projects';
import styles from './Projects.module.css';

const icons: Record<string, IconType> = {
  'hoshi-labs': LuSparkles,
  prototypes: LuGamepad2,
  'web-and-apps': LuGlobe,
  arcade: LuJoystick,
};
const filters = [
  { id: 'all', title: 'All', Icon: LuLayoutGrid },
  ...galleryGroups.map(({ id, title }) => ({ id, title, Icon: icons[id] ?? LuLayoutGrid })),
];

function ProjectCard({ project }: { project: Project }) {
  const { image, link, name, slug, kind, line } = project;
  const external = link.href.startsWith('https://');
  const label = `${link.label} ${name}${external ? ' (opens in a new tab)' : ''}`;
  return (
    <article className={styles.card} data-project={slug}>
      <div className={styles.frame}>
        {image ? (
          <img
            src={image.small.src}
            srcSet={`${image.small.src} 640w, ${image.large.src} 1280w`}
            sizes="auto, (max-width: 680px) 92vw, 400px"
            alt={image.alt}
            width={image.small.width}
            height={image.small.height}
            loading="lazy"
          />
        ) : slug === 'fold-fix' ? (
          <div className={styles.fold} aria-hidden="true">
            <span />
            <span />
          </div>
        ) : null}
      </div>
      <div className={styles.caption}>
        <div>
          <h3>{name}</h3>
          <span className={styles.kind}>{kind}</span>
        </div>
        <p>{line}</p>
        <Link
          to={link.href}
          reloadDocument={link.href.startsWith('/arcade/')}
          target={external ? '_blank' : undefined}
          rel={external ? 'noopener noreferrer' : undefined}
          aria-label={label}
          className={styles.go}
        >
          <span className={styles.srOnly}>{link.label}</span>
          {external ? <LuArrowUpRight aria-hidden="true" /> : <LuArrowRight aria-hidden="true" />}
        </Link>
      </div>
    </article>
  );
}

export default function ProjectGallery() {
  const [filter, setFilter] = useState('all');
  const groups = galleryGroups.filter((group) => filter === 'all' || group.id === filter);
  return (
    <>
      <div className={styles.toolbar}>
        <h1>
          Projects
          <svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
            <path d="M10 5h3v6h3v3h6v3h-6v3h-3v6h-3v-6H7v-3H1v-3h6v-3h3zM24 0h3v4h4v3h-4v4h-3V7h-4V4h4z" />
          </svg>
        </h1>
        <div className={styles.filters} role="group" aria-label="Filter projects">
          {filters.map(({ id, title, Icon }) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
              <Icon aria-hidden="true" /> {title}
            </button>
          ))}
        </div>
        <label className={styles.dropdown}>
          <select
            value={filter}
            aria-label="Filter projects"
            onChange={(event) => setFilter(event.target.value)}
          >
            {filters.map(({ id, title }) => (
              <option key={id} value={id}>
                {id === 'all' ? 'All projects' : title}
              </option>
            ))}
          </select>
          <LuChevronDown aria-hidden="true" />
        </label>
      </div>
      <div className={styles.gallery}>
        {groups.map((group) => (
          <section key={group.id} id={group.id} aria-labelledby={`heading-${group.id}`}>
            <h2 id={`heading-${group.id}`} className={styles.srOnly}>
              {group.title}
            </h2>
            {group.projects.map((project) => (
              <ProjectCard key={project.slug} project={project} />
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
