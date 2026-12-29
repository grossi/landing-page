// Shared by the browser tests, which run against the production build.
import assert from 'node:assert/strict';
import { before, after } from 'node:test';
import { chromium } from 'playwright';
import { preview } from 'vite';

/** Call once per test file. `args` choose the graphics of the browser. */
export function site(args) {
  const shared = {};
  before(async () => {
    shared.browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH,
      args,
    });
    shared.server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
    shared.base = shared.server.resolvedUrls.local[0];
  });
  after(async () => {
    await shared.browser?.close();
    await shared.server?.close();
  });

  shared.visit = async (
    t,
    path,
    width,
    height,
    reducedMotion = 'reduce',
    options = {}
  ) => {
    // `started: false` does not wait for a page that is not going to start.
    const { prepare, started = true, ...context } = options;
    const page = await shared.browser.newPage({
      baseURL: shared.base,
      viewport: { width, height },
      reducedMotion,
      ...context,
    });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    t.after(async () => {
      await page.close();
      assert.deepEqual(errors, []);
    });
    await prepare?.(page);
    await page.goto(path);
    if (!started) return page;
    await page
      .locator('main')
      .first()
      .waitFor({ state: 'attached', timeout: 25000 });
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  return shared;
}

export async function arrived(page, chapter) {
  await page
    .locator('[data-position="' + chapter + '"]')
    // The camera needs this many frames, however slowly a busy machine draws them.
    .waitFor({ timeout: 25000 });
  assert.equal(
    new URL(page.url()).pathname,
    chapter === 'pond' ? '/' : '/projects'
  );
}

/** A finger that moves from one point to another, and may rest there before it lifts. */
export async function finger(page, from, to, { rest = 0, lift = true } = {}) {
  const touch = await page.context().newCDPSession(page);
  const send = (type, points) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  await send('touchStart', [{ x: from[0], y: from[1] }]);
  for (let i = 1; i <= 12; i++) {
    const at = (k) => from[k] + ((to[k] - from[k]) * i) / 12;
    await send('touchMove', [{ x: at(0), y: at(1) }]);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(rest);
  const release = () => send('touchEnd', []);
  if (lift) await release();
  return release;
}

/** The site leaves slow, software-drawn WebGL alone. Take it anyway, to test the live water. */
export const live = (page) =>
  page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, options) {
      return get.call(
        this,
        kind,
        kind === 'webgl2'
          ? { ...options, failIfMajorPerformanceCaveat: false }
          : options
      );
    };
  });
