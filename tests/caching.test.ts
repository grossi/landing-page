import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Rule {
  handle?: string;
  src?: string;
  headers?: Record<string, string>;
  status?: number;
  dest?: string;
}
const { routes = [] }: { routes: Rule[] } =
  JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));

// Vercel checks files before the SPA fallback. Only successful lookups enter the hit phase.
const hit = routes.findIndex(rule => rule.handle === 'hit');
const fallback = routes.slice(1, hit);
const matches = (path: string) => (rule: Rule) => rule.src && new RegExp(rule.src).test(path);

describe('browser caching', () => {
  it('limits background revalidation to build files found on disk', () => {
    expect(routes[0]).toEqual({ handle: 'filesystem' });
    expect(hit).toBeGreaterThan(0);
    expect(routes.slice(hit + 1).find(matches('/assets/index-BzwJw520.js'))).toMatchObject({
      continue: true,
      headers: {
        'Cache-Control': 'public, max-age=0, stale-while-revalidate=31536000',
        'Vercel-CDN-Cache-Control': 'public, max-age=0, must-revalidate',
      },
    });
  });

  it('never saves an error under a missing chunk URL, even across a rollback', () => {
    const missing = fallback.find(matches('/assets/index-BzwJw520.js'));
    expect(missing).toEqual({
      src: '^/assets/(.*)$', status: 404, headers: { 'Cache-Control': 'no-store' },
    });
    expect(fallback.find(matches('/unknown'))?.dest).toBe('/index.html');
  });

  it.each([
    '/', '/blog', '/experience', '/arcade/murmur/index.html', '/arcade/shared/runtime.js',
    '/arcade/assets/runtime.js', '/arcade/vendor/three.module.min.js', '/manifest.json', '/robots.txt', '/favicon.svg',
  ])('leaves %s as it was', (path) => {
    expect(routes.slice(hit + 1).some(matches(path))).toBe(false);
  });
});
