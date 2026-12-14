import React from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigationType } from 'react-router';
import Experience from 'pages/Experience';

// Blog and the three.js pages are lazy so their chunks (markdown/syntax
// highlighting, three.js) load only on their routes. Home is the landing
// route but still lazy — it needs the three.js chunk either way, and its
// Suspense fallback below is a plain black screen so the swap is invisible.
const Home = React.lazy(() => import('pages/Home'));
const Blog = React.lazy(() => import('pages/Blog'));
// The projects page; its file keeps the name of its old address, /arcade.
const Projects = React.lazy(() => import('pages/Arcade'));
const Ephemeris = React.lazy(() => import('pages/Ephemeris'));

interface ErrorBoundaryState {
  hasError: boolean;
}

// A lazy chunk can fail to load (e.g. a stale tab navigating after a
// redeploy changed asset hashes) — show a reload prompt instead of a
// blank page.
class ChunkErrorBoundary extends React.Component<React.PropsWithChildren, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <p style={{ padding: '2rem', textAlign: 'center' }}>
          Something went wrong loading this page —{' '}
          <a href="" style={{ textDecoration: 'underline' }}>reload</a>.
        </p>
      );
    }
    return this.props.children;
  }
}

// A link from a long gallery should open its destination at the top.
// Leave history restoration and links to named sections alone.
function ScrollToTop() {
  const location = useLocation();
  const action = useNavigationType();
  React.useLayoutEffect(() => {
    if (action !== 'POP' && !location.hash) window.scrollTo(0, 0);
  }, [action, location]);
  return null;
}

function App() {
  return (
    <BrowserRouter>
      <ChunkErrorBoundary>
        <React.Suspense fallback={null}>
          <ScrollToTop />
          <Routes>
            <Route path="/blog" element={<Blog />} />
            <Route path="/projects" element={<Projects />} />
            {/* The page's old address: existing links point here, and the
                static demos are served from under it (public/arcade/). */}
            <Route path="/arcade" element={<Projects />} />
            <Route path="/ephemeris" element={<Ephemeris />} />
            <Route
              path="/"
              element={
                <React.Suspense fallback={<div style={{ height: '100vh', background: '#000' }} />}>
                  <Home />
                </React.Suspense>
              }
            />
            <Route path="/experience" element={<Experience />} />
          </Routes>
        </React.Suspense>
      </ChunkErrorBoundary>
    </BrowserRouter>
  );
}

export default App;
