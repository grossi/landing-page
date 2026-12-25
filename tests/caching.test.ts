import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Rule { source: string; headers: { key: string; value: string }[] }
const config: { headers: Rule[]; rewrites: { source: string }[] } =
  JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));

/** Response headers vercel.json adds for a path (its sources here are plain regular expressions). */
const headersFor = (path: string) =>
  Object.fromEntries(
    config.headers
      .filter((rule) => new RegExp(`^${rule.source}$`).test(path))
      .flatMap((rule) => rule.headers.map((h) => [h.key.toLowerCase(), h.value])),
  );

describe('browser caching', () => {
  it('lets a returning visitor use the hashed build files without waiting for the server', () => {
    const cache = headersFor('/assets/index-BzwJw520.js')['cache-control'];
    expect(cache).toMatch(/stale-while-revalidate=\d{6,}/);
  });

  // The catch-all rewrite answers a missing /assets file (an old tab after a deploy) with the
  // HTML page. A fixed lifetime would keep that page in the browser under the script's name,
  // and the site would stay broken for this visitor even after a rollback brings the file back.
  it('always checks again, so a wrong copy cannot outlive one page load', () => {
    expect(config.rewrites.some((rule) => new RegExp(`^${rule.source}$`).test('/assets/gone.js'))).toBe(true);
    const cache = headersFor('/assets/gone.js')['cache-control'];
    expect(cache).toContain('max-age=0');
    expect(cache).not.toContain('immutable');
  });

  // Vercel removes stale-while-revalidate from Cache-Control unless its own CDN has a header to read.
  it('gives the CDN its own header, so the browser receives the full rule', () => {
    expect(headersFor('/assets/index-BzwJw520.js')['vercel-cdn-cache-control']).toBe(
      'public, max-age=0, must-revalidate',
    );
  });

  // These keep their name when their content changes: an old copy next to a new page could break it.
  it.each([
    '/', '/blog', '/experience', '/arcade/drift/index.html', '/arcade/shared/runtime.js',
    '/arcade/vendor/three.module.min.js', '/manifest.json', '/robots.txt', '/logo98.png',
  ])('leaves %s as it was', (path) => {
    expect(headersFor(path)).toEqual({});
  });
});
