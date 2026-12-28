import React from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigationType } from 'react-router';
import Home from 'pages/Home';
import Header from 'components/layout/Header';

const Experience = React.lazy(() => import('pages/Experience'));
const Blog = React.lazy(() => import('pages/Blog'));
const Ephemeris = React.lazy(() => import('pages/Ephemeris'));

class ChunkErrorBoundary extends React.Component<React.PropsWithChildren, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <p style={{ padding: '2rem', textAlign: 'center' }}>
          Something went wrong loading this page. <a href="">Reload</a>
        </p>
      );
    }
    return this.props.children;
  }
}

function ScrollToTop() {
  const location = useLocation();
  const action = useNavigationType();
  React.useLayoutEffect(() => {
    if (action !== 'POP' && !location.hash) window.scrollTo(0, 0);
  }, [action, location]);
  return null;
}

function NotFound() {
  return (
    <div className="journal">
      <title>Page not found · Gabriel Rossi</title>
      <Header />
      <main><h1>Page not found</h1></main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ChunkErrorBoundary>
        <React.Suspense fallback={null}>
          <ScrollToTop />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/projects" element={<Home />} />
            <Route path="/arcade" element={<Home />} />
            <Route path="/experience" element={<Experience />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/ephemeris" element={<Ephemeris />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </React.Suspense>
      </ChunkErrorBoundary>
    </BrowserRouter>
  );
}
