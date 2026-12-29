// Into and out of the site's own games, and the water in each way of drawing it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrived, site } from './setup.mjs';

const { visit } = site([
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
]);
const moving = 'no-preference';

/** The site leaves slow, software-drawn WebGL alone. Take it anyway, to test the live water. */
const live = (page) =>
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

const withoutWebGL = (page) =>
  page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, options) {
      return kind.startsWith('webgl') ? null : get.call(this, kind, options);
    };
  });

test('a game page shows its opening picture until the game draws, and so does the way back', async (t) => {
  const page = await visit(t, '/projects#murmur', 900, 600, moving);
  await arrived(page, 'projects');
  const game = Promise.withResolvers();
  await page.route('**/arcade/vendor/three.module.min.js', async (route) => {
    await game.promise;
    await route.continue();
  });
  const app = Promise.withResolvers();
  try {
    await page.getByRole('link', { name: 'Play game — MURMUR' }).click();
    await page.waitForURL('**/arcade/murmur/index.html', {
      waitUntil: 'commit',
    });
    const picture = page.locator('.opening img');
    await picture.evaluate((img) => img.decode());
    const shown = await picture.evaluate((img) => {
      const { width, height } = img.getBoundingClientRect();
      return [
        width,
        height,
        getComputedStyle(document.querySelector('canvas')).opacity,
      ];
    });
    assert.deepEqual(shown, [900, 600, '0']);
  } finally {
    game.resolve();
  }
  await page.locator('html.drawn').waitFor({ state: 'attached' });

  // Back, with the site's own code held up: the picture is already there.
  await page.route('**/assets/index-*.js', async (route) => {
    await app.promise;
    await route.continue();
  });
  try {
    await page.getByRole('link', { name: /Projects/ }).click();
    await page.waitForURL('**/projects#murmur', { waitUntil: 'commit' });
    await page.waitForFunction(() =>
      /openings\/murmur-wide/.test(
        document.documentElement.style.backgroundImage
      )
    );
  } finally {
    app.resolve();
  }
  await page.getByRole('heading', { name: 'MURMUR' }).waitFor();
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector('.veil')).visibility === 'hidden'
  );
});

test('EPHEMERIS opens out of its picture while its code loads', async (t) => {
  const page = await visit(t, '/projects#ephemeris', 900, 600, moving);
  await arrived(page, 'projects');
  const code = Promise.withResolvers();
  await page.route('**/assets/Ephemeris-*.js', async (route) => {
    await code.promise;
    await route.continue();
  });
  try {
    await page.getByRole('link', { name: 'Play game — EPHEMERIS' }).click();
    await page.waitForURL('**/ephemeris');
    await page.waitForTimeout(1200);
    const veil = await page.locator('.veil').evaluate((el) => {
      const img = el.querySelector('img');
      return [
        getComputedStyle(el).opacity,
        img.naturalWidth > 0,
        /ephemeris-wide/.test(img.currentSrc),
      ];
    });
    assert.deepEqual(veil, ['1', true, true]);
  } finally {
    code.resolve();
  }
  await page
    .locator('.eph-page[data-drawn="true"]')
    .waitFor({ timeout: 30000 });
});

/** What the pond's canvas shows, small enough to compare. */
const pond = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('.world canvas');
    const small = document.createElement('canvas');
    small.width = 64;
    small.height = 40;
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        const ctx = small.getContext('2d');
        ctx.drawImage(canvas, 0, 0, 64, 40);
        resolve([...ctx.getImageData(0, 0, 64, 40).data]);
      });
    });
  });
const difference = (a, b) =>
  a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / a.length;

test('the live water moves', async (t) => {
  const page = await visit(t, '/', 640, 400, moving, { prepare: live });
  await page.locator('.world[data-surface="live"]').waitFor({ timeout: 20000 });
  await page.waitForTimeout(2500);
  const before = await page.screenshot();
  await page.waitForTimeout(1500);
  assert.notDeepEqual(await page.screenshot(), before);
});

test('without WebGL the koi still swim, on a plain canvas', async (t) => {
  const page = await visit(t, '/', 640, 400, moving, { prepare: withoutWebGL });
  await page.locator('.world[data-surface="flat"]').waitFor();
  const before = await pond(page);
  assert.ok(before.some((value) => value > 0));
  await page.waitForTimeout(2500);
  assert.ok(difference(before, await pond(page)) > 0.5);
});

test('reduced motion gets a still pond and plain cuts', async (t) => {
  const page = await visit(t, '/', 640, 400, 'reduce');
  await page.locator('.world[data-surface="flat"]').waitFor();
  const before = await pond(page);
  assert.ok(before.some((value) => value > 0));
  await page.waitForTimeout(800);
  assert.equal(difference(before, await pond(page)), 0);
  const cut = await page.evaluate(async () => {
    document.querySelector('.nav-foot a[href="/projects"]').click();
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done))
    );
    return document.querySelector('.journey').dataset.position;
  });
  assert.equal(cut, 'projects');
});
