import React from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App, { LoadError, preloadPage } from './App';

const app = (
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);

const partsIn = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>('a, button, pre'),
];

/**
 * Starts the app. A prerendered page (scripts/prerender.ts) is already readable, so it stays up
 * until the route's chunk is here and is then replaced by the same content in a single commit.
 * If the chunk cannot be loaded, the static page stays, with a reload prompt below it.
 */
export async function mountApp(container: HTMLElement) {
  if (!container.hasChildNodes()) {
    createRoot(container).render(app);
    return;
  }

  const route = container.dataset.route;
  const { pathname, search, hash } = window.location;
  if (route && pathname === (route === '/' ? '' : route) + '/index.html') {
    window.history.replaceState(window.history.state, '', route + search + hash);
  }

  try {
    await preloadPage(window.location.pathname);
  } catch (error) {
    // The text and its links still work, but buttons and 3D scenes need another attempt. Sticky, so
    // the prompt is in view on every page without covering the end of the text.
    const prompt = document.createElement('div');
    prompt.style.cssText =
      'position: sticky; bottom: 0; z-index: 1200; background: #080808';
    container.append(prompt);
    createRoot(prompt).render(<LoadError />);
    container.addEventListener('click', (event) => {
      if ((event.target as Element).closest('button')) window.location.reload();
    });
    console.error(error);
    return;
  }

  // Both trees list the same parts in the same order, so an index carries over what the visitor did
  // in the meantime: where the focus is, code scrolled sideways, and buttons pressed before they
  // had a handler.
  const before = partsIn(container);
  const scrolled = before.map((part) => part.scrollLeft);
  const focused = before.findIndex((part) => part === document.activeElement);
  container.removeAttribute('onclick');

  flushSync(() => createRoot(container).render(app));

  // A fallback document can belong to another route. Never replay its buttons on this page.
  if (route && route !== (window.location.pathname.replace(/\/$/, '') || '/')) return;
  const after = partsIn(container);
  after[focused]?.focus({ preventScroll: true });
  before.forEach((part, i) => {
    if (scrolled[i] && after[i]) after[i].scrollLeft = scrolled[i];
    if ('pressed' in part.dataset) after[i]?.click();
  });
}
