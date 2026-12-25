/**
 * Code for the pages that load on demand, keyed by route. import() hands back
 * the same module every time, so loading a page early makes the later click
 * free, and never downloads it twice.
 */
export const pageLoaders = {
  '/': () => import('pages/Home'),
  '/blog': () => import('pages/Blog'),
  '/arcade': () => import('pages/Arcade'),
  '/ephemeris': () => import('pages/Ephemeris'),
};

/** Small text pages. The two 3D pages also need three.js, about 120 kB. */
const LIGHT_PAGES = ['/arcade', '/blog'] as const;

interface ConnectionInfo {
  saveData?: boolean;
  effectiveType?: string;
}

/** Whether the visitor asked for, or can only afford, what they open themselves. */
const isMetered = () => {
  const connection = (navigator as Navigator & { connection?: ConnectionInfo })
    .connection;
  return Boolean(
    connection?.saveData || connection?.effectiveType?.includes('2g')
  );
};

const failed = new Set<string>();

/** Loads a page's code ahead of the click. */
export function preloadPage(path: string): void {
  if (path in pageLoaders)
    pageLoaders[path as keyof typeof pageLoaders]().catch(() =>
      failed.add(path)
    );
}

/**
 * Whether an early load failed. Some browsers remember a failed import() until
 * the document is replaced, so the click has to open the page from the server.
 */
export const preloadFailed = (path: string): boolean => failed.has(path);

/** Loads the light pages once the current one has finished and the browser is idle. */
export function preloadLightPagesWhenIdle(): () => void {
  if (isMetered()) return () => {};
  let cancelled = false;
  const load = () => {
    if (!cancelled) LIGHT_PAGES.forEach(preloadPage);
  };
  const whenIdle = () => {
    // Safari has no requestIdleCallback
    if ('requestIdleCallback' in window)
      window.requestIdleCallback(load, { timeout: 3000 });
    else setTimeout(load, 500);
  };
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load', whenIdle, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener('load', whenIdle);
  };
}
