import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import Cinema from 'components/projects/Cinema';
import {
  camera,
  follow,
  onWater,
  pose,
  smooth,
  aim,
  clamp,
  redraw,
  view,
} from 'components/world/camera';
import './home.css';

type Position = 'pond' | 'rising' | 'landing' | 'projects';

// The pond and the projects are two ends of one camera move. `camera.lift`
// says how far along it is; the address says which end it is going to.
export default function Home({ current }: { current: boolean }) {
  const { pathname } = useLocation();
  const projectsOpen = pathname !== '/';
  const navigate = useNavigate();
  const signature = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<Position>(
    projectsOpen ? 'projects' : 'pond'
  );
  const open = useRef(projectsOpen);
  open.current = projectsOpen;
  const address = useRef(pathname);
  address.current = pathname;
  // The router hands out a new function for every address. One gesture spans two.
  const travel = useRef(navigate);
  travel.current = navigate;

  useLayoutEffect(
    () =>
      follow(() => {
        const lift = camera.lift.value;
        const { width, height } = view();
        document.documentElement.style.setProperty(
          '--foot',
          String(1 - smooth(0.004, 0.036, lift))
        );
        const el = signature.current;
        if (el) {
          // Between the projects and a reading page the camera only passes by.
          const seen =
            (1 - smooth(0.12, 0.46, lift)) *
            (1 - smooth(0.02, 0.34, camera.dive.value));
          el.style.opacity = String(seen);
          el.style.visibility = seen ? 'visible' : 'hidden';
          // The name floats on the water and turns away with it.
          el.style.transform = seen ? onWater(pose(width, height)) : 'none';
        }
        setPosition(
          lift <= 0.002
            ? 'pond'
            : lift >= 0.998
              ? 'projects'
              : lift < 0.5
                ? 'rising'
                : 'landing'
        );
      }),
    []
  );
  useLayoutEffect(redraw, []);

  useEffect(() => {
    // While this page leaves, input belongs to the one that arrives.
    if (!current) return;
    const go = (toProjects: boolean) => {
      if (window.location.pathname !== address.current) return;
      if (toProjects !== open.current)
        travel.current(toProjects ? '/projects' : '/');
    };
    // The address changes before React shows its page. From then on, input is
    // not for this one.
    const busy = () =>
      !!document.querySelector('dialog[open]') ||
      window.location.pathname !== address.current;
    const page = () => root.current?.querySelector('.cinema');

    function key(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        busy()
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest('a, button, video, input')
      )
        return;
      if (
        !open.current &&
        ['ArrowDown', 'PageDown', 'End', ' '].includes(event.key)
      ) {
        event.preventDefault();
        go(true);
      } else if (
        open.current &&
        ['ArrowUp', 'PageUp', 'Home'].includes(event.key)
      ) {
        if (page()?.scrollTop) return;
        event.preventDefault();
        go(false);
      }
    }

    const gesture = { at: -Infinity, distance: 0, consumed: false };
    function wheel(event: WheelEvent) {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
        busy()
      )
        return;
      // A mouse notch is often much shorter than half a screen. Accumulate
      // small trackpad deltas, then turn just once until the gesture ends.
      const pause = event.timeStamp - gesture.at;
      if (pause > 160) {
        gesture.distance = 0;
        gesture.consumed = false;
      }
      gesture.at = event.timeStamp;
      const down = event.deltaY > 0;
      const el = page();
      if (
        open.current &&
        el &&
        (down
          ? el.scrollTop + el.clientHeight < el.scrollHeight - 1
          : el.scrollTop > 0)
      ) {
        gesture.consumed = true;
        return;
      }
      event.preventDefault();
      // A full notch the other way is a change of mind, not the rebound of a trackpad.
      const size = Math.abs(event.deltaY) * (event.deltaMode === 0 ? 1 : 40);
      if (
        size >= 60 &&
        Math.sign(gesture.distance) === -Math.sign(event.deltaY)
      ) {
        gesture.distance = 0;
        gesture.consumed = false;
      }
      if (gesture.consumed) {
        gesture.distance = event.deltaY;
        return;
      }
      gesture.distance += event.deltaY * (event.deltaMode === 0 ? 1 : 40);
      if (Math.abs(gesture.distance) < 18 || down === open.current) return;
      gesture.consumed = true;
      go(down);
    }

    // A finger moves the camera itself. Letting go sends it on or back.
    let drag: {
      id: number;
      y: number;
      x: number;
      from: number;
      on: boolean;
      last: number;
      at: number;
      speed: number;
    } | null = null;
    function down(event: TouchEvent) {
      // A second finger lets go of the camera.
      end();
      if (event.touches.length !== 1 || busy()) return;
      const [touch] = event.touches;
      if (
        event.target instanceof Element &&
        event.target.closest('.film-strip')
      )
        return;
      drag = {
        id: touch.identifier,
        x: touch.clientX,
        y: touch.clientY,
        from: camera.lift.value,
        on: false,
        last: touch.clientY,
        at: event.timeStamp,
        speed: 0,
      };
    }
    function move(event: TouchEvent) {
      if (!drag) return;
      const [touch] = event.touches;
      if (event.touches.length !== 1 || touch.identifier !== drag.id)
        return end();
      const dy = drag.y - touch.clientY;
      if (!drag.on) {
        const dx = Math.abs(drag.x - touch.clientX);
        if (Math.abs(dy) < 7 && dx < 7) return;
        const el = page();
        const scrolls =
          open.current &&
          el &&
          (dy > 0
            ? el.scrollTop + el.clientHeight < el.scrollHeight - 1
            : el.scrollTop > 0);
        if (dx > Math.abs(dy) || scrolls) {
          drag = null;
          return;
        }
        drag.on = true;
        drag.y = touch.clientY;
        drag.from = camera.lift.value;
        camera.lift.held = true;
        aim('lean', 0);
        return;
      }
      if (event.cancelable) event.preventDefault();
      const span = window.innerHeight * 0.62;
      const seconds = Math.max(0.001, (event.timeStamp - drag.at) / 1000);
      drag.speed =
        drag.speed * 0.6 + ((drag.last - touch.clientY) / span / seconds) * 0.4;
      drag.last = touch.clientY;
      drag.at = event.timeStamp;
      camera.lift.value = clamp(drag.from + (drag.y - touch.clientY) / span);
      redraw();
    }
    function end() {
      if (!drag) return;
      const { on, speed, from } = drag;
      drag = null;
      if (!on) return;
      const { lift } = camera;
      lift.held = false;
      lift.velocity = clamp(speed, -5, 5);
      const moved = lift.value - from;
      const up =
        Math.abs(speed) > 0.35
          ? speed > 0
          : Math.abs(moved) > 0.16
            ? moved > 0
            : open.current;
      aim('lift', up ? 1 : 0);
      go(up);
    }
    window.addEventListener('keydown', key);
    window.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('touchstart', down, { passive: true });
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', end);
    return () => {
      camera.lift.held = false;
      window.removeEventListener('keydown', key);
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('touchstart', down);
      window.removeEventListener('touchmove', move);
      window.removeEventListener('touchend', end);
      window.removeEventListener('touchcancel', end);
    };
  }, [current]);

  const title = projectsOpen
    ? 'Projects · Gabriel Rossi'
    : 'Gabriel Rossi · Software Engineer & Game Developer';
  return (
    <div className="journey" ref={root} data-position={position}>
      <link
        rel="canonical"
        href={
          projectsOpen ? 'https://grossi.tech/projects' : 'https://grossi.tech/'
        }
      />
      <title>{title}</title>
      <main>
        {(position !== 'pond' || projectsOpen) && (
          <Cinema active={projectsOpen && current} />
        )}
        {(position !== 'projects' || !projectsOpen) && (
          <div className="signature" ref={signature} aria-hidden={projectsOpen}>
            <h1>Gabriel Rossi</h1>
            <p>
              Software Engineer <span>&amp;</span> Game Developer
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
