import React from 'react';
import { ChakraProvider } from '@chakra-ui/react';
import { matchPath, Route, Routes } from 'react-router';
import { ColorModeProvider } from 'components/ui/color-mode';
import Experience from 'pages/Experience';
import theme from './theme';

/** React.lazy, except that a page preloaded before its first render never shows the fallback. */
function lazyPage(load: () => Promise<{ default: React.ComponentType }>) {
  const Lazy = React.lazy(load);
  let Loaded: React.ComponentType | undefined;
  const Page = () => (Loaded ? <Loaded /> : <Lazy />);
  const preload = async () => {
    Loaded = (await load()).default;
  };
  return Object.assign(Page, { preload });
}

// Blog and the three.js pages are lazy so their chunks (markdown/syntax
// highlighting, three.js) load only on their routes. Home is the landing
// route but still lazy — it needs the three.js chunk either way, and its
// Suspense fallback below is a plain black screen so the swap is invisible.
const Home = lazyPage(() => import('pages/Home'));
const Blog = lazyPage(() => import('pages/Blog'));
const Arcade = lazyPage(() => import('pages/Arcade'));
const Ephemeris = lazyPage(() => import('pages/Ephemeris'));

const lazyPages = { '/': Home, '/blog': Blog, '/arcade': Arcade, '/ephemeris': Ephemeris };

/** Loads the chunk behind a URL, if it has one. */
export async function preloadPage(pathname: string) {
  for (const [path, page] of Object.entries(lazyPages)) {
    if (matchPath(path, pathname)) await page.preload();
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export const LoadError = () => (
  <p style={{ padding: '2rem', textAlign: 'center' }}>
    Something went wrong loading this page —{' '}
    <a href="" style={{ textDecoration: 'underline' }}>reload</a>.
  </p>
);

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
      return <LoadError />;
    }
    return this.props.children;
  }
}

// The router is supplied by the caller: BrowserRouter in mount.tsx, StaticRouter in prerender.tsx.
function App() {
  return (
    <ChakraProvider value={theme}>
      <ColorModeProvider>
        <ChunkErrorBoundary>
          <React.Suspense fallback={null}>
            <Routes>
              <Route path="/blog" element={<Blog />} />
              <Route path="/arcade" element={<Arcade />} />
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
      </ColorModeProvider>
    </ChakraProvider>
  );
}

export default App;
