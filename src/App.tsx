import React from 'react';
import {
  BrowserRouter,
  Route,
  Routes,
  useLocation,
  useNavigationType,
  type Location,
} from 'react-router';
import Home from 'pages/Home';
import Header from 'components/layout/Header';
import World from 'components/world/World';
import { aim, camera, reducedMotion } from 'components/world/camera';
import { cameFrom, open } from 'components/world/opening';
import { NotFound } from 'components/layout/PageLayout';

const pages = {
  experience: () => import('pages/Experience'),
  blog: () => import('pages/Blog'),
};
const Experience = React.lazy(pages.experience);
const Blog = React.lazy(pages.blog);

class ChunkErrorBoundary extends React.Component<
  React.PropsWithChildren,
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <p className="load-error">
          This page failed to load. <a href="">Reload</a>
        </p>
      );
    }
    return this.props.children;
  }
}

type Place = 'home' | 'experience' | 'blog' | 'lost';
function placeOf(pathname: string): Place {
  const path = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  if (path === '/' || path === '/projects' || path === '/arcade') return 'home';
  if (path === '/experience' || path === '/blog') return path.slice(1) as Place;
  return 'lost';
}

/** Point the camera at a place. */
function lookAt(place: Place, pathname: string, first: boolean) {
  const reading = place === 'experience' || place === 'blog';
  const game = first ? cameFrom() : null;
  if (game && place === 'home') {
    // Back out of the picture the visitor went into.
    open(game);
    camera.lift.set(pathname === '/' ? 0 : 1);
    camera.push.set(1);
    aim('push', 0);
    return;
  }
  const go = (part: keyof typeof camera, value: number) =>
    first ? camera[part].set(value) : aim(part, value);
  go('push', 0);
  go('lift', place === 'home' && pathname !== '/' ? 1 : 0);
  // Between two pages at the same depth the camera only drifts sideways.
  const side = place === 'experience' ? 0 : 1;
  if (reading || place === 'lost') {
    if (camera.dive.value < 0.05) camera.drift.set(side);
    else go('drift', side);
  }
  go('read', reading ? 1 : 0);
  go('dive', reading ? 1 : place === 'lost' ? 0.55 : 0);
}

const EXIT = 260;

interface Visit {
  place: Place;
  location: Location;
  state: 'in' | 'out';
  /** How far down the page was when it was left. */
  scroll?: number;
}

/** Pages overlap for a moment: the old one leaves while the new one arrives. */
function Places() {
  const location = useLocation();
  const action = useNavigationType();
  const place = placeOf(location.pathname);
  const first = React.useRef(true);
  const scrolls = React.useRef(new Map<string, number>());
  const shownKey = React.useRef(location.key);
  const [visits, setVisits] = React.useState<Visit[]>([
    { place, location, state: 'in' },
  ]);
  const [opening, setOpening] = React.useState(true);

  // Where the reader was, for the way back.
  React.useEffect(() => {
    history.scrollRestoration = 'manual';
    const remember = () =>
      scrolls.current.set(shownKey.current, window.scrollY);
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, []);

  React.useLayoutEffect(() => {
    lookAt(place, location.pathname, first.current);
    if (!first.current) setOpening(false);
    first.current = false;
    const wait = reducedMotion.matches ? 0 : EXIT;
    shownKey.current = location.key;
    setVisits((old) => {
      const leaving = old
        .filter((v) => v.place !== place)
        .map((v): Visit =>
          v.state === 'out' ? v : { ...v, state: 'out', scroll: window.scrollY }
        );
      return [...(wait ? leaving : []), { place, location, state: 'in' }];
    });
    const timer = window.setTimeout(
      () => setVisits((old) => old.filter((v) => v.state === 'in')),
      wait
    );
    return () => window.clearTimeout(timer);
  }, [place, location]);

  const latest = visits.at(-1)!;
  React.useLayoutEffect(() => {
    if (latest.state !== 'in') return;
    window.scrollTo(
      0,
      action === 'POP' ? (scrolls.current.get(latest.location.key) ?? 0) : 0
    );
  }, [latest.place]);

  // A page kept by the browser comes back exactly as it was left: inside
  // the game's picture.
  React.useEffect(() => {
    const show = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      cameFrom();
      aim('push', 0);
    };
    window.addEventListener('pageshow', show);
    return () => window.removeEventListener('pageshow', show);
  }, []);

  // Reading pages are small: fetch them before anyone asks.
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void pages.experience();
      void pages.blog();
    }, 2200);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      <World projects={place === 'home' && location.pathname !== '/'} />
      <Header />
      {visits.map(({ place: name, location: at, state, scroll }) => (
        <div
          className="place"
          key={name}
          data-place={name}
          data-state={opening ? 'still' : state}
          inert={state === 'out'}
          style={scroll ? { top: -scroll } : undefined}
        >
          <React.Suspense fallback={null}>
            <Routes location={at}>
              <Route path="/" element={<Home current={state === 'in'} />} />
              <Route
                path="/projects"
                element={<Home current={state === 'in'} />}
              />
              <Route
                path="/arcade"
                element={<Home current={state === 'in'} />}
              />
              <Route path="/experience" element={<Experience />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </React.Suspense>
        </div>
      ))}
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ChunkErrorBoundary>
        <Places />
      </ChunkErrorBoundary>
    </BrowserRouter>
  );
}
