import { useEffect, useLayoutEffect, useRef, type MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  LuArrowLeft,
  LuArrowRight,
  LuArrowUpRight,
  LuPlay,
} from 'react-icons/lu';
import { projects, type Project } from 'data/projects';
import {
  aim,
  camera,
  clamp,
  follow,
  isPhone,
  pose,
  view,
  redraw,
  reducedMotion,
  smooth,
} from 'components/world/camera';
import {
  currentIndex,
  currentSlot,
  hold,
  look,
  release,
  useSlots,
} from './reel';
import { open } from 'components/world/opening';
import Gameplay from './Gameplay';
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

let departure = 0;
/** The site's own games: the camera moves into the picture before the page changes. */
function enter(event: MouseEvent<HTMLAnchorElement>, project: Project) {
  const { href } = project.link;
  if (
    event.defaultPrevented ||
    event.button ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  open(project.slug);
  if (!href.startsWith('/arcade/') || reducedMotion.matches) return;
  event.preventDefault();
  aim('push', 1);
  window.clearTimeout(departure);
  departure = window.setTimeout(() => window.location.assign(href), 520);
}

function ProjectLink({ project }: { project: Project }) {
  const { href, label } = project.link;
  const external = href.startsWith('https://');
  return (
    <Link
      className="play-project"
      to={href}
      reloadDocument={href.startsWith('/arcade/')}
      onClick={external ? undefined : (event) => enter(event, project)}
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

export default function Cinema({ active }: { active: boolean }) {
  const { hash, key, pathname } = useLocation();
  const navigate = useNavigate();
  // The home URL has no fragment. Keep the last project while the camera
  // returns to the pond.
  const last = useRef(hash);
  if (pathname !== '/') last.current = hash;
  const index = selectedProject(last.current);
  const address = useRef(pathname);
  address.current = pathname;
  const way = useRef(0);
  // The last project asked for. Fast steps count from it, not from what is drawn.
  const wanted = useRef(index);
  const root = useRef<HTMLElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const titles = useRef(new Map<number, HTMLElement>());
  const all = useSlots();
  const slots = all.filter(
    ({ slot }) =>
      slot === currentSlot() || Math.abs(slot - camera.reel.value) < 1
  );

  // The letters of a title are there before it is, also when it is only next.
  useEffect(() => {
    if (all.some(({ index: i }) => projects[i].font === 'fredoka'))
      void document.fonts?.load("600 1em 'Fredoka Hoshi'").catch(() => {});
  }, [all]);

  // Going anywhere else takes back a click on Play.
  useEffect(() => () => window.clearTimeout(departure), [active, key]);

  function select(i: number, direction = 0) {
    const next = (i + count) % count;
    if (next === index && hash) return;
    way.current = direction;
    wanted.current = next;
    navigate(
      { pathname, hash: '#' + projects[next].slug },
      { replace: true, preventScrollReset: true }
    );
  }
  const choose = useRef(select);
  choose.current = select;

  useLayoutEffect(() => {
    wanted.current = index;
    look(index, way.current);
    way.current = 0;
    const strip = rail.current;
    if (strip?.contains(document.activeElement))
      (strip.children[index] as HTMLElement).focus({ preventScroll: true });
  }, [index]);

  // Titles, the gold frame and the strip follow the same camera.
  useLayoutEffect(() => {
    let settled = NaN;
    const draw = () => {
      const lift = camera.lift.value;
      const push = camera.push.value;
      const seen = smooth(0.7, 0.98, lift) * (1 - smooth(0, 0.55, push));
      const el = root.current!;
      el.style.setProperty('--seen', String(seen));
      // On a phone the name stands in the sky of the picture. It comes down with it,
      // once the picture is low enough to leave that sky free.
      const { width: across, height: tall } = view();
      if (isPhone(across, tall)) {
        el.style.setProperty('--sky', `${pose(across, tall).drop * 0.3}px`);
        el.style.setProperty('--named', String(smooth(0.945, 0.99, lift)));
      }
      el.style.setProperty('--rise', `${(1 - smooth(0.62, 1, lift)) * 46}px`);
      const { value } = camera.reel;
      const width = window.innerWidth;
      for (const [slot, title] of titles.current) {
        const d = slot - value;
        const shown = 1 - smooth(0.03, 0.38, Math.abs(d));
        title.style.opacity = String(shown);
        title.style.visibility = shown ? 'inherit' : 'hidden';
        title.style.transform = d
          ? `translate3d(${d * width * 0.3}px, 0, 0)`
          : 'none';
      }

      const strip = rail.current!;
      // Leave the strip alone while it is being scrolled by hand.
      if (value === settled && !camera.reel.held) return;
      const low = Math.floor(value);
      const part = value - low;
      const cards = strip.children;
      const at = (slot: number) => {
        const target = currentSlot();
        const i = (((currentIndex() + slot - target) % count) + count) % count;
        const known = slots.find((s) => s.slot === slot)?.index ?? i;
        return cards[known] as HTMLElement;
      };
      const from = at(low);
      const to = at(low + 1);
      const x = from.offsetLeft + (to.offsetLeft - from.offsetLeft) * part;
      marker.current!.style.transform = `translate3d(${x}px, 0, 0)`;
      strip.scrollLeft = x - (strip.clientWidth - from.offsetWidth) / 2;
      if (camera.reel.resting) settled = value;
    };
    const resize = () => {
      settled = NaN;
      draw();
    };
    window.addEventListener('resize', resize);
    const stop = follow(draw);
    return () => {
      stop();
      window.removeEventListener('resize', resize);
    };
  }, [all]);

  useEffect(() => {
    if (!active) return;
    // See Home: the address knows first where the visitor is going.
    const busy = () =>
      !!document.querySelector('dialog[open]') ||
      window.location.pathname !== address.current;
    function key(event: KeyboardEvent) {
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.defaultPrevented ||
        busy()
      )
        return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const step = event.key === 'ArrowLeft' ? -1 : 1;
      choose.current(wanted.current + step, step);
    }

    // A sideways swipe on a trackpad, one project for each.
    let at = -Infinity;
    let distance = 0;
    let used = false;
    function wheel(event: WheelEvent) {
      if (
        event.ctrlKey ||
        busy() ||
        Math.abs(event.deltaX) <= Math.abs(event.deltaY)
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest('.film-strip')
      )
        return;
      event.preventDefault();
      if (event.timeStamp - at > 140) {
        distance = 0;
        used = false;
      }
      at = event.timeStamp;
      distance += event.deltaX;
      if (used || Math.abs(distance) < 40) return;
      used = true;
      const step = Math.sign(distance);
      choose.current(wanted.current + step, step);
    }

    // Drag the shore with a finger or the mouse.
    const el = root.current!;
    let drag: {
      id: number;
      x: number;
      y: number;
      from: number;
      on: boolean;
      last: number;
      at: number;
      speed: number;
    } | null = null;
    function down(event: PointerEvent) {
      if (!event.isPrimary || event.button || busy()) return;
      if (
        event.target instanceof Element &&
        event.target.closest('.film-strip, .film-label button')
      )
        return;
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        from: 0,
        on: false,
        last: event.clientX,
        at: event.timeStamp,
        speed: 0,
      };
    }
    function move(event: PointerEvent) {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      if (!drag.on) {
        const dy = Math.abs(event.clientY - drag.y);
        if (Math.abs(dx) < 8 && dy < 8) return;
        if (dy > Math.abs(dx) || camera.lift.held) {
          drag = null;
          return;
        }
        drag.on = true;
        drag.x = event.clientX;
        drag.from = camera.reel.value;
        el.dataset.drag = '';
        try {
          el.setPointerCapture(event.pointerId);
        } catch {
          // A synthetic pointer cannot be captured.
        }
        return;
      }
      const span =
        window.innerWidth * (event.pointerType === 'touch' ? 0.86 : 0.6);
      const seconds = Math.max(0.001, (event.timeStamp - drag.at) / 1000);
      drag.speed =
        drag.speed * 0.6 + ((drag.last - event.clientX) / span / seconds) * 0.4;
      drag.last = event.clientX;
      drag.at = event.timeStamp;
      hold(drag.from, -dx / span);
    }
    function up(event: PointerEvent) {
      if (!drag || event.pointerId !== drag.id) return;
      const { on, speed } = drag;
      drag = null;
      if (!on) return;
      delete el.dataset.drag;
      const step = release(clamp(speed, -9, 9));
      if (step) choose.current(wanted.current + step, step);
    }
    // The click at the end of a drag is not a click.
    function click(event: globalThis.MouseEvent) {
      if (dragged) event.preventDefault();
      dragged = false;
    }
    let dragged = false;
    const note = () => {
      dragged = !!drag?.on;
    };
    window.addEventListener('keydown', key);
    window.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', note);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('click', click, true);
    return () => {
      if (drag?.on) release(0);
      window.removeEventListener('keydown', key);
      window.removeEventListener('wheel', wheel);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', note);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('click', click, true);
    };
  }, [active]);

  useLayoutEffect(redraw, [all]);

  return (
    <section
      className="cinema"
      ref={root}
      inert={!active}
      aria-label="Projects"
      data-scene={projects[index].slug}
    >
      <div className="programme">
        <div className="titles">
          {slots.map(({ slot, index: i }) => {
            const project = projects[i];
            const now = i === index;
            return (
              <article
                key={slot}
                data-font={project.font}
                inert={!now}
                aria-hidden={!now}
                ref={(el) => {
                  if (el) titles.current.set(slot, el);
                  else titles.current.delete(slot);
                }}
              >
                <h1>{project.name}</h1>
                {project.line && <p>{project.line}</p>}
                <div className="cinema-links">
                  <ProjectLink project={project} />
                  {project.clip && (
                    <Gameplay
                      title={project.name}
                      clip={project.clip}
                      active={active && now}
                    />
                  )}
                </div>
              </article>
            );
          })}
        </div>
        <p className="announce" aria-live="polite">
          {projects[index].name}
        </p>
        <div className="film-label">
          <h2>Projects</h2>
          <span>
            {number(index + 1)} <i>/</i> {number(count)}
          </span>
          <hr />
          <button
            aria-label="Previous project"
            onClick={() => select(wanted.current - 1, -1)}
          >
            <LuArrowLeft aria-hidden />
          </button>
          <button
            aria-label="Next project"
            onClick={() => select(wanted.current + 1, 1)}
          >
            <LuArrowRight aria-hidden />
          </button>
        </div>
        <div className="film-strip" ref={rail}>
          {projects.map((entry, i) => (
            <button
              key={entry.slug}
              data-project={entry.slug}
              onClick={() => select(i)}
              aria-pressed={i === index}
              aria-label={entry.name}
            >
              <img src={entry.scene.thumb} alt="" draggable={false} />
              <strong>{entry.name}</strong>
            </button>
          ))}
          <span className="marker" ref={marker} aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
