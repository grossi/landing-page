import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { LuArrowLeft, LuArrowRight, LuArrowUpRight, LuCirclePlay, LuPlay, LuX } from 'react-icons/lu';
import { projects, type Project } from 'data/projects';
import './cinema.css';

const number = (i: number) => String(i).padStart(2, '0');
const count = projects.length;

function selectedProject(hash: string) {
  let id: string;
  try {
    id = decodeURIComponent(hash.slice(1));
  } catch {
    return 0;
  }
  return Math.max(
    0,
    projects.findIndex((p) => p.slug === id || p.aliases?.includes(id))
  );
}

function ProjectLink({ project }: { project: Project }) {
  const { href, label } = project.link;
  const external = href.startsWith('https://');
  return (
    <Link
      className="play-project"
      to={href}
      reloadDocument={href.startsWith('/arcade/')}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      aria-label={label + ' — ' + project.name + (external ? ' (new tab)' : '')}
    >
      {label.startsWith('Play ') ? (
        <LuPlay fill="currentColor" aria-hidden />
      ) : (
        <LuArrowUpRight aria-hidden />
      )}
      {label}
    </Link>
  );
}

function Gameplay({ title, src, active }: { title: string; src: string; active: boolean }) {
  const [open, setOpen] = useState(false);
  const movie = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!active) movie.current?.close();
  }, [active]);
  return (
    <>
      <button
        className="watch"
        onClick={() => {
          setOpen(true);
          movie.current?.showModal();
        }}
      >
        <LuCirclePlay aria-hidden /> Watch gameplay
      </button>
      <dialog
        ref={movie}
        className="gameplay"
        aria-label={title + ' gameplay'}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) movie.current?.close();
        }}
      >
        <button aria-label="Close gameplay" onClick={() => movie.current?.close()}>
          <LuX aria-hidden />
        </button>
        {active && open && (
          <video controls playsInline autoPlay muted src={src} aria-label={title + ' gameplay video'} />
        )}
      </dialog>
    </>
  );
}

function Thumbnail({ image }: { image: Project['image'] }) {
  return (
    <>
      <img loading="lazy" src={image.thumbnail ?? image.src} alt="" />
      {image.cutout && <img loading="lazy" className="cutout" src={image.cutout} alt="" />}
    </>
  );
}

export default function Cinema({ active }: { active: boolean }) {
  const { hash, pathname } = useLocation();
  const navigate = useNavigate();
  // The home URL loses its fragment before the return scroll begins.
  // Hold the last frame until the pond has covered it.
  const last = useRef('');
  useLayoutEffect(() => {
    if (pathname !== '/') last.current = hash;
  }, [hash, pathname]);
  const index = selectedProject(pathname === '/' ? last.current : hash);
  const project = projects[index];
  const { image, featured = false } = project;
  const [wide, tall] = image.focus ?? [50, 50];
  const rail = useRef<HTMLDivElement>(null);
  const previous = useRef<number | undefined>(undefined);
  const swipe = useRef<number | null>(null);

  function select(i: number) {
    const next = projects[(i + count) % count];
    navigate({ pathname, hash: '#' + next.slug }, { replace: true, preventScrollReset: true });
  }

  useLayoutEffect(() => {
    const strip = rail.current;
    if (!active || !strip) return;
    const card = strip.children[index] as HTMLButtonElement;
    if (strip.contains(document.activeElement)) card.focus({ preventScroll: true });
    const center = (animate: boolean) => {
      strip.scrollTo({
        left: card.offsetLeft - (strip.clientWidth - card.offsetWidth) / 2,
        behavior: animate ? 'smooth' : 'instant',
      });
    };
    center(
      previous.current !== undefined &&
        previous.current !== index &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
    previous.current = index;
    const resize = () => center(false);
    window.addEventListener('resize', resize);
    function key(event: KeyboardEvent) {
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.defaultPrevented ||
        document.querySelector('dialog[open]')
      )
        return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      select(index + (event.key === 'ArrowLeft' ? -1 : 1));
    }
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', key);
    };
  }, [active, index, pathname, navigate]);

  return (
    <section
      className="cinema"
      inert={!active}
      aria-label="Projects"
      data-featured={featured}
      data-scene={project.slug}
    >
      <div className="projection">
        <div
          className="screen"
          key={project.slug}
          onPointerDown={(e) => {
            if (e.isPrimary) swipe.current = e.clientX;
          }}
          onPointerCancel={() => {
            swipe.current = null;
          }}
          onPointerUp={(e) => {
            const start = swipe.current;
            swipe.current = null;
            if (start !== null && Math.abs(e.clientX - start) > 48) {
              select(index + (e.clientX < start ? 1 : -1));
            }
          }}
        >
          {featured ? (
            <div
              className="panorama"
              style={{ '--focus': wide + '%', '--portrait': tall + '%' } as CSSProperties}
            >
              {/* Keep the reel's small painting behind the full one as it loads. */}
              {image.thumbnail && <img src={image.thumbnail} alt="" />}
              <img draggable={false} src={image.src} alt={image.alt} />
              {!active && <img className="mirror" src={image.src} alt="" />}
            </div>
          ) : (
            <>
              <div className="backdrop" aria-hidden>
                <img src={image.thumbnail ?? image.src} alt="" />
              </div>
              <div className="still">
                <img src={image.src} width={image.width} height={image.height} alt={image.alt} />
              </div>
            </>
          )}
        </div>
      </div>
      <div className="programme">
        <div aria-live="polite" aria-atomic="true">
          <article key={project.slug}>
            <h1>{project.name}</h1>
            <p>{project.line}</p>
            <div className="cinema-links">
              <ProjectLink project={project} />
              {project.clip && <Gameplay title={project.name} src={project.clip} active={active} />}
            </div>
          </article>
        </div>
        <div className="film-label">
          <h2>Projects</h2>
          <span>
            {number(index + 1)} <i>/</i> {number(count)}
          </span>
          <hr />
          <button aria-label="Previous project" onClick={() => select(index - 1)}>
            <LuArrowLeft aria-hidden />
          </button>
          <button aria-label="Next project" onClick={() => select(index + 1)}>
            <LuArrowRight aria-hidden />
          </button>
        </div>
        <div className="film-strip" ref={rail}>
          {projects.map((entry, i) => (
            <button
              key={entry.slug}
              data-project={entry.slug}
              onClick={() => select(i)}
              aria-pressed={entry === project}
              aria-label={entry.name}
            >
              <Thumbnail image={entry.image} />
              <span>{number(i + 1)}</span>
              <strong>{entry.name}</strong>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
