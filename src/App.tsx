import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import Home from 'pages/Home';
import Experience from 'pages/Experience';

// Keep Three.js and the markdown renderer off the homepage.
const DeepField = React.lazy(() => import('pages/DeepField'));
const Blog = React.lazy(() => import('pages/Blog'));
const Arcade = React.lazy(() => import('pages/Arcade'));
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

function App() {
  return (
    <BrowserRouter>
      <ChunkErrorBoundary>
        <React.Suspense fallback={null}>
          <Routes>
            <Route path="/blog" element={<Blog />} />
            <Route path="/arcade" element={<Arcade />} />
            <Route path="/ephemeris" element={<Ephemeris />} />
            <Route path="/" element={<Home />} />
            <Route path="/deep-field" element={<DeepField />} />
            <Route path="/experience" element={<Experience />} />
          </Routes>
        </React.Suspense>
      </ChunkErrorBoundary>
    </BrowserRouter>
  );
}

export default App;
