import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import Header from 'components/layout/Header';
import Pond from 'components/pond/Pond';
import Cinema from 'components/projects/Cinema';
import { projects } from 'data/projects';
import './home.css';

function smooth(a: number, b: number, t: number) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

// Two native snap positions share one sticky view. Touch keeps its native
// momentum and only commits a URL at the end of a swipe.
export default function Home() {
  const location = useLocation();
  const projectsOpen = location.pathname !== '/';
  const navigate = useNavigate();
  const scroller = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const moving = useRef(false);
  const gesture = useRef({ at: -Infinity, distance: 0, consumed: false });
  const [position, setPosition] = useState<'pond' | 'rising' | 'landing' | 'projects'>(
    projectsOpen ? 'projects' : 'pond'
  );
  const [primed, setPrimed] = useState(projectsOpen);

  useLayoutEffect(() => {
    const el = scroller.current!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let target = projectsOpen ? 1 : 0;
    let correction = 0;
    function paint(t: number) {
      const p = reduced.matches ? Math.round(t) : t;
      const { style } = el;
      style.setProperty('--lift', String(p));
      style.setProperty('--reflection', String(smooth(0.01, 0.21, p) * (1 - smooth(0.72, 0.96, p))));
      style.setProperty('--name-opacity', String(1 - smooth(0.01, 0.26, p)));
      style.setProperty('--nav-opacity', String(smooth(0, 0.34, Math.abs(p - 0.5) - 0.16)));
      style.setProperty('--content-opacity', String(smooth(0.5, 0.95, p)));
      setPosition(p <= 0 ? 'pond' : p >= 1 ? 'projects' : p < 0.5 ? 'rising' : 'landing');
    }
    function scroll() {
      const { scrollTop, clientHeight } = el;
      if (!clientHeight) return;
      // The browser rounds clientHeight but keeps subpixels in scrollTop.
      // A snapped screen must be interactive at fractional display scales too.
      const p = scrollTop <= 1 ? 0 : scrollTop >= clientHeight - 1 ? 1 : scrollTop / clientHeight;
      paint(p);
      if (p !== 0 && p !== 1) return;
      if (moving.current && p !== target) return;
      moving.current = false;
      if (p !== target) {
        target = p;
        navigate(p ? '/projects' : '/');
      }
    }
    function settle() {
      moving.current = false;
      scroll();
    }
    function jump() {
      moving.current = false;
      el.scrollTop = el.clientHeight * target;
      paint(target);
    }
    if (first.current || reduced.matches || !el.clientHeight) {
      jump();
      first.current = false;
    } else if (Math.abs(el.scrollTop - el.clientHeight * target) > 1) {
      moving.current = true;
      el.scrollTo({ top: el.clientHeight * target, behavior: 'smooth' });
    } else if (moving.current) {
      // Back then Forward before the first scroll event. Cancel the queued
      // animation and re-align after any frame already on the compositor.
      jump();
      correction = requestAnimationFrame(jump);
    } else {
      paint(target);
    }
    function key(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        document.querySelector('dialog[open]')
      )
        return;
      if (event.target instanceof Element && event.target.closest('a, button, video, input')) return;
      if (!projectsOpen && ['ArrowDown', 'PageDown', 'End', ' '].includes(event.key)) {
        event.preventDefault();
        navigate('/projects');
      } else if (projectsOpen && ['ArrowUp', 'PageUp', 'Home'].includes(event.key)) {
        if (el.querySelector('.cinema')?.scrollTop) return;
        event.preventDefault();
        navigate('/');
      }
    }
    function wheel(event: WheelEvent) {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
        document.querySelector('dialog[open]')
      )
        return;

      // A mouse notch is often much shorter than half a screen. Accumulate
      // small trackpad deltas, then turn just once until the gesture ends.
      const g = gesture.current;
      if (event.timeStamp - g.at > 160) {
        g.distance = 0;
        g.consumed = false;
      }
      g.at = event.timeStamp;
      const down = event.deltaY > 0;
      const page = el.querySelector('.cinema');
      if (
        !moving.current &&
        projectsOpen &&
        page &&
        (down ? page.scrollTop + page.clientHeight < page.scrollHeight : page.scrollTop > 0)
      ) {
        g.consumed = true;
        return;
      }
      event.preventDefault();
      if (moving.current || g.consumed || down === projectsOpen) return;
      g.distance += event.deltaY * (event.deltaMode === 0 ? 1 : 40);
      if (Math.abs(g.distance) < 18) return;
      g.consumed = true;
      navigate(down ? '/projects' : '/');
    }
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('scroll', scroll, { passive: true });
    el.addEventListener('scrollend', settle);
    window.addEventListener('resize', jump);
    window.addEventListener('keydown', key);
    reduced.addEventListener('change', jump);
    return () => {
      if (correction) cancelAnimationFrame(correction);
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('scroll', scroll);
      el.removeEventListener('scrollend', settle);
      window.removeEventListener('resize', jump);
      window.removeEventListener('keydown', key);
      reduced.removeEventListener('change', jump);
    };
  }, [projectsOpen, navigate]);

  useEffect(() => {
    if (primed) return;
    // Let the painting and type load first. Only warm up the bridge, never
    // the film strip, other scenes or gameplay until the visitor moves.
    const timer = window.setTimeout(() => setPrimed(true), 1300);
    return () => window.clearTimeout(timer);
  }, [primed]);

  const atHome = position === 'pond';
  const atProjects = position === 'projects';
  const onPond = atHome || position === 'rising';
  return (
    <div ref={scroller} className={`journey${onPond ? ' on-pond' : ''}`} data-position={position}>
      <link rel="canonical" href={projectsOpen ? 'https://grossi.tech/projects' : 'https://grossi.tech/'} />
      <title>
        {projectsOpen ? 'Projects · Gabriel Rossi' : 'Gabriel Rossi · Software Engineer & Game Developer'}
      </title>
      {primed && atHome && <link rel="preload" as="image" fetchPriority="low" href={projects[0].image.src} />}
      <div className="chapter" aria-hidden="true" />
      <div className="stage">
        <Header />
        <main>
          {(!atHome || projectsOpen) && <Cinema active={atProjects && projectsOpen} />}
          {(!atProjects || !projectsOpen) && (
            <>
              <Pond active={!atProjects} />
              <div className="signature" aria-hidden={projectsOpen}>
                <h1>Gabriel Rossi</h1>
                <p>
                  Software Engineer <span>&amp;</span> Game Developer
                </p>
              </div>
            </>
          )}
        </main>
      </div>
      <div className="chapter" aria-hidden="true" />
    </div>
  );
}
