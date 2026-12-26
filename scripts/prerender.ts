import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import {
  build,
  type InlineConfig,
  type Plugin,
  type ResolvedConfig,
} from 'vite';

/** The page without prerendered text. vercel.json falls back to it for every URL without a file of its own. */
export const SHELL = 'shell.html';

type Page = { path: string; markup?: string; error?: string };

const RENDER = `
  import { writeFileSync } from 'node:fs';
  const [, entry, output] = process.argv;
  const { pages, renderPage } = await import(entry);
  const results = pages.map((path) => renderPage(path).then(
    (markup) => ({ path, markup }),
    (error) => ({ path, error: String(error?.stack ?? error) }),
  ));
  writeFileSync(output, JSON.stringify(await Promise.all(results)));
  process.exit();
`;

/** Bundles src/prerender.tsx for Node and renders every route it lists. */
async function renderPages(config: InlineConfig): Promise<Page[]> {
  const outDir = await fs.mkdtemp(path.join(os.tmpdir(), 'prerender-'));
  try {
    await build({
      ...config,
      logLevel: 'warn',
      build: {
        ssr: 'src/prerender.tsx',
        outDir,
        emptyOutDir: true,
        copyPublicDir: false,
        // .mjs, because there is no package.json next to the output to mark it as ESM.
        rollupOptions: {
          output: {
            entryFileNames: '[name].mjs',
            chunkFileNames: '[name]-[hash].mjs',
          },
        },
      },
      // Bundle the dependencies too, so the output runs from any folder.
      ssr: { noExternal: true },
    });
    // In a process of its own, so a page that hangs or crashes cannot take the build with it.
    const entry = pathToFileURL(path.join(outDir, 'prerender.mjs')).href;
    const output = path.join(outDir, 'pages.json');
    await promisify(execFile)(
      process.execPath,
      ['--input-type=module', '--eval', RENDER, entry, output],
      {
        timeout: 60_000,
      }
    );
    return JSON.parse(await fs.readFile(output, 'utf8'));
  } finally {
    await fs.rm(outDir, { recursive: true, force: true });
  }
}

function replaceOnce(html: string, find: string | RegExp, replacement: string) {
  const result = html.replace(find, () => replacement);
  if (result === html) throw new Error(`index.html has no ${find}`);
  return result;
}

/** Puts a route's markup and the stylesheet into the built index.html. */
export function composePage(shell: string, css: string, markup: string, route: string) {
  let html = shell;
  // next-themes sets these at runtime; the static page needs the dark tokens without it.
  html = replaceOnce(
    html,
    '<html lang="en">',
    '<html lang="en" class="dark" style="color-scheme: dark">'
  );
  // Inline, so the text does not wait for a second round trip.
  html = replaceOnce(
    html,
    /<link rel="stylesheet"[^>]*>/,
    `<style>${css}</style>`
  );
  // Notes buttons pressed before the app is running; mount.tsx presses them again once it is.
  const onclick =
    "event.target.closest('button')?.setAttribute('data-pressed', '')";
  return replaceOnce(
    html,
    '<div id="root"></div>',
    `<div id="root" data-route="${route}" onclick="${onclick}">${markup}</div>`
  );
}

/**
 * After a production build, writes one static HTML file per route so its text is readable before
 * any JavaScript arrives. Anything that goes wrong is a warning, never a failed build: the affected
 * routes keep the empty page. tests/prerender.test.ts turns such a warning into a CI failure.
 */
export function prerender(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'prerender-pages',
    apply: (userConfig, { command, isPreview }) =>
      isPreview || (command === 'build' && !userConfig.build?.ssr),
    configurePreviewServer(server) {
      // Vite only looks for a directory index when the URL ends in a slash.
      const outDir = path.resolve(config.root, config.build.outDir);
      server.middlewares.use((req, _res, next) => {
        const page = req.url?.split('?')[0];
        if (page && /^\/[\w-]+$/.test(page)) {
          const file = `${page}/index.html`;
          req.url = existsSync(path.join(outDir, file)) ? file : `/${SHELL}`;
        }
        next();
      });
    },
    configResolved(resolved) {
      config = resolved;
    },
    writeBundle: {
      order: 'post',
      sequential: true,
      async handler() {
        const outDir = path.resolve(config.root, config.build.outDir);
        const shell = await fs.readFile(
          path.join(outDir, 'index.html'),
          'utf8'
        );
        // First, and outside the try: without this file the SPA fallback would be a 404.
        await fs.writeFile(path.join(outDir, SHELL), shell);
        const skipped = (what: string, error: unknown) =>
          config.logger.warn(
            `prerender: ${what} keeps the empty page: ${(error as Error)?.stack ?? error}`
          );
        try {
          const href =
            shell.match(/<link rel="stylesheet"[^>]*href="([^"]+)"/)?.[1] ?? '';
          const css = await fs.readFile(path.join(outDir, href), 'utf8');
          for (const { path: page, markup, error } of await renderPages(
            config.inlineConfig
          )) {
            if (markup === undefined) {
              skipped(page, error);
              continue;
            }
            const file = path.join(outDir, page, 'index.html');
            await fs.mkdir(path.dirname(file), { recursive: true });
            await fs.writeFile(file, composePage(shell, css.trim(), markup, page));
          }
        } catch (error) {
          skipped('every remaining route', error);
        }
      },
    },
  };
}
