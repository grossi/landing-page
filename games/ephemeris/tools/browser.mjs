// The browser that the tools and checks look through, on whatever machine they run.
// It has to draw with the graphics card: drawn by the processor the game takes seconds
// for a frame, and proves nothing. `CHROMIUM_PATH` picks another browser, `ANGLE`
// another way to the card (metal, vulkan, d3d11, gl). And how the game is served to it,
// and opened.
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// (On Linux not with `--enable-features=Vulkan --disable-vulkan-surface` as well: with both, any page that asks for
// WebGL within a second or so of the browser's start loses it again at once, an empty one too.)
const WAYS = { darwin: 'metal', linux: 'vulkan', win32: 'd3d11' };

/** `more` are further arguments of Chromium's; `shown` puts its window on the screen. */
export function launch(more = [], shown = false) {
  const way = process.env.ANGLE || WAYS[process.platform] || 'gl';
  return chromium.launch({ headless: !shown, executablePath: process.env.CHROMIUM_PATH || undefined, args: [`--use-angle=${way}`, '--enable-gpu', '--ignore-gpu-blocklist', ...more] });
}

/** Serves the copy of the game in the folder `root` for as long as this process runs. Gives its address. */
export async function serve(root = fileURLToPath(new URL('..', import.meta.url))) {
  const server = spawn(process.execPath, [join(root, 'serve.mjs'), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
  process.on('exit', () => server.kill());
  const url = await new Promise((done, fail) => {
    server.stdout.once('data', (d) => done(String(d).trim()));
    server.once('exit', () => fail(new Error(`no server in ${root}`)));
  });
  // (who is done need not wait for it)
  server.unref();
  server.stdout.unref();
  return url;
}

/** Until there is a picture; and until every skin and shader is there, or those of some worlds. */
export const drawn = (page) => page.waitForSelector('.eph-page[data-drawn=true]', { timeout: 60000 });
export const settled = (page, kinds = null) => page.waitForFunction((kinds) => window.__EPHEMERIS_BLOOD?.settled(kinds), kinds, { timeout: 90000, polling: 100 });

/** Opens the game in a context of its own, and waits until it is `ready` (null: not at all). `trouble(text, where)`
 *  is told what the page throws, and what its console has as an error or among the `warnings`: usually that ends
 *  it all. `before(page)` comes before the page loads. The rest is for Playwright's context. */
export async function openGame(browser, url, { size: [width, height] = [1280, 720], density = 1, seed = '20261127', query = '', ready = settled, trouble = quit, warnings = /GL_INVALID/, before, ...context } = {}) {
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: density, ...context })).newPage();
  page.on('pageerror', (e) => trouble?.(String(e.stack ?? e), 'page'));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && warnings.test(m.text()))) trouble?.(m.text(), 'console'); });
  await before?.(page);
  await page.goto(`${url}?seed=${seed}${query && `&${query}`}`);
  await ready?.(page);
  return page;
}
const quit = (text) => { console.log(text.slice(0, 1500)); process.exit(1); };
