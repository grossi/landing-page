import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { build, preview, type Plugin } from 'vite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { composePage, prerender, SHELL } from '../scripts/prerender';

// The build only warns when a route cannot be prerendered, so this is where it fails.
const text: Record<string, string[]> = {
  '/': ['GABRIEL', 'SOFTWARE ENGINEER', '▶ PLAY'],
  '/experience': ['Professional Journey'],
  '/blog': ['Published on', 'Connect'],
  '/arcade': ['PROJECTS', 'MONOSTACK'],
  '/ephemeris': ['EPHEMERIS', 'HOLD / SPACE = BURN'],
};
let outDir: string;

beforeAll(async () => {
  outDir = await fs.mkdtemp(path.join(os.tmpdir(), 'prerender-build-'));
  // The site's own config, so this also covers that the plugin is in it.
  await build({
    configLoader: 'runner',
    logLevel: 'warn',
    build: { outDir, emptyOutDir: true, copyPublicDir: false },
  });
}, 240_000);
afterAll(() => fs.rm(outDir, { recursive: true, force: true }));

it.each(Object.keys(text))('builds %s with its text visible', async (route) => {
  const html = await fs.readFile(
    path.join(outDir, route, 'index.html'),
    'utf8'
  );
  expect(html).toContain(`data-route="${route}"`);
  for (const phrase of text[route]) expect(html).toContain(phrase);
  // Animations that start hidden, and content React would reveal with a script.
  expect(html).not.toMatch(/style="[^"]*opacity:\s*0[;"]/);
  expect(html).not.toMatch(/<template|<div hidden/);
  // Styles in the page itself: index.css and Emotion's.
  expect(html).not.toContain('<link rel="stylesheet"');
  expect(html).toContain('scrollbar-gutter:stable');
  expect(html).toContain('<style data-emotion="css-global');
});

it('serves each canonical URL with its own HTML before JavaScript runs', async () => {
  const server = await preview({
    configLoader: 'runner',
    build: { outDir },
    preview: { host: '127.0.0.1', port: 0 },
  });
  try {
    for (const route of Object.keys(text)) {
      const response = await fetch(new URL(route, server.resolvedUrls!.local[0]));
      const html = await fs.readFile(path.join(outDir, route, 'index.html'), 'utf8');
      expect(response.status, route).toBe(200);
      expect(await response.text(), route).toBe(html);
    }
  } finally {
    await server.close();
  }
}, 30_000);

it('composes a page from the real index.html without touching its scripts', async () => {
  const link = '<link rel="stylesheet" crossorigin href="/assets/index.css">';
  const shell = (await fs.readFile('index.html', 'utf8')).replace(
    '</head>',
    `${link}</head>`
  );
  const html = composePage(shell, 'body{margin:0}', '<p>$& text</p>', '/');
  expect(html).toContain('<p>$& text</p></div>');
  expect(html).toContain('<style>body{margin:0}</style>');
  expect(html).not.toContain(link);
  expect(html.match(/<script.*/g)).toEqual(shell.match(/<script.*/g));
  expect(() => composePage('<html></html>', '', '', '/')).toThrow(
    'index.html has no'
  );
});

it('falls back to the empty page for unknown URLs and for a failed prerender', async () => {
  const { rewrites } = JSON.parse(await fs.readFile('vercel.json', 'utf8'));
  expect(rewrites).toEqual([
    { source: '/:page(blog|experience|arcade|ephemeris)', destination: '/:page/index.html' },
    { source: '/(.*)', destination: `/${SHELL}` },
  ]);

  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'prerender-test-'));
  try {
    const shell =
      '<link rel="stylesheet" href="/index.css"><div id="root"></div>';
    await fs.mkdir(path.join(root, 'dist'));
    await fs.writeFile(path.join(root, 'dist/index.html'), shell);
    await fs.writeFile(path.join(root, 'dist/index.css'), '');
    const warn = vi.fn();
    const plugin = prerender() as Plugin & {
      writeBundle: { handler(): Promise<void> };
      configResolved(config: object): void;
    };
    // There is no src/prerender.tsx under this root, so the bundling step throws.
    plugin.configResolved({
      root,
      build: { outDir: 'dist' },
      logger: { warn },
      inlineConfig: { root, configFile: false },
    });
    await plugin.writeBundle.handler();
    expect(warn).toHaveBeenCalledOnce();
    expect((await fs.readdir(path.join(root, 'dist'))).sort()).toEqual([
      'index.css',
      'index.html',
      SHELL,
    ]);
    for (const file of ['index.html', SHELL]) {
      expect(await fs.readFile(path.join(root, 'dist', file), 'utf8')).toBe(
        shell
      );
    }
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
}, 30_000);
