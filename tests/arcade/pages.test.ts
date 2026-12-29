import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const games = new URL('../../public/arcade/', import.meta.url);
const pages = readdirSync(games, { recursive: true, encoding: 'utf8' }).filter(
  (path) => path.endsWith('.html')
);

describe('the pages of the games', () => {
  // Firefox before 162, Chrome before 133 and Safari before 18.4 ignore an
  // import map that comes after a module. The game then never starts.
  it.each(pages)('%s has its import map before any module', (path) => {
    const html = readFileSync(new URL(path, games), 'utf8');
    const map = html.search(/<script[^>]*type="importmap"/);
    const module = html.search(
      /<script[^>]*type="module"|<link[^>]*rel="modulepreload"/
    );
    if (map < 0 || module < 0) return;
    expect(map).toBeLessThan(module);
  });
});
