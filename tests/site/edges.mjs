// What happens when input, history and the network do not behave.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrived, live, site } from './setup.mjs';

const { visit } = site([
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
]);
const moving = 'no-preference';

test('a second finger lets go of the camera instead of freezing it', async (t) => {
  const page = await visit(t, '/', 390, 844, moving, {
    hasTouch: true,
    isMobile: true,
  });
  await arrived(page, 'pond');
  const touch = await page.context().newCDPSession(page);
  const send = (type, ...touchPoints) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', { x: 200, y: 650, id: 1 });
  for (let y = 640; y >= 520; y -= 10)
    await send('touchMove', { x: 200, y, id: 1 });
  assert.notEqual(
    await page.locator('.journey').getAttribute('data-position'),
    'pond'
  );
  await send(
    'touchStart',
    { x: 200, y: 520, id: 1 },
    { x: 300, y: 700, id: 2 }
  );
  await send('touchEnd');
  // It goes on to one end or the other, and the address agrees.
  await page.waitForFunction(() =>
    /^(pond|projects)$/.test(
      document.querySelector('.journey').dataset.position
    )
  );
  await page.waitForTimeout(300);
  const position = await page.locator('.journey').getAttribute('data-position');
  await arrived(page, position);
  if (position === 'pond')
    await page
      .locator('.nav-foot')
      .getByRole('link', { name: 'Projects' })
      .tap();
  await arrived(page, 'projects');
});

for (const [from, to, name, input] of [
  ['/', '/experience', 'a wheel notch down', { deltaY: 100 }],
  ['/projects', '/experience', 'a wheel notch up', { deltaY: -100 }],
  ['/projects', '/blog', 'an arrow key', { key: 'ArrowRight' }],
  ['/projects', '/experience', 'the key back to the pond', { key: 'ArrowUp' }],
]) {
  test(`${name} at once or right after leaving ${from} does not cancel the way to ${to}`, async (t) => {
    // In the same moment as the click, before React shows the new page, and
    // while the old page leaves.
    for (const wait of [0, 90]) {
      const page = await visit(t, from, 1200, 760, moving);
      await arrived(page, from === '/' ? 'pond' : 'projects');
      await page.evaluate(
        ([to, input, wait]) => {
          const links = [
            ...document.querySelectorAll(`.site-header a[href="${to}"]`),
          ];
          const send = () => {
            const how = { ...input, bubbles: true, cancelable: true };
            document.body.dispatchEvent(
              input.key
                ? new KeyboardEvent('keydown', how)
                : new WheelEvent('wheel', how)
            );
          };
          links.find((link) => !link.closest('[inert], dialog')).click();
          if (wait) setTimeout(send, wait);
          else send();
        },
        [to, input, wait]
      );
      await page.waitForTimeout(900);
      const { pathname, hash } = new URL(page.url());
      assert.equal(pathname + hash, to, `after ${wait} ms`);
    }
  });
}

test('Back while EPHEMERIS is starting leaves the site in place', async (t) => {
  const page = await visit(t, '/', 900, 600, moving);
  await page.evaluate(() =>
    document.querySelector('.nav-foot a[href="/projects"]').click()
  );
  await arrived(page, 'projects');
  await page.locator('[data-project="ephemeris"]').click();
  await page.waitForURL('**/projects#ephemeris');
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    new MutationObserver((_, observer) => {
      if (!document.querySelector('.eph-page')) return;
      observer.disconnect();
      history.back();
    }).observe(document.body, { childList: true, subtree: true });
  });
  await page.getByRole('link', { name: 'Play game — EPHEMERIS' }).click();
  await page.waitForURL('**/ephemeris');
  await page.waitForURL('**/projects#ephemeris');
  await page.waitForTimeout(2500);
  assert.equal(await page.locator('.world').isVisible(), true);
  await page.getByRole('heading', { name: 'EPHEMERIS' }).waitFor();

  // The next way in still shows the picture until the game draws.
  await page.getByRole('link', { name: 'Play game — EPHEMERIS' }).click();
  await page.locator('.eph-page').waitFor({ state: 'attached' });
  assert.equal(await page.locator('.world').isVisible(), true);
  await page
    .locator('.eph-page[data-drawn="true"]')
    .waitFor({ timeout: 30000 });
});

test('Back takes back a click on Play', async (t) => {
  const page = await visit(t, '/', 900, 600, moving);
  await page.evaluate(() =>
    document.querySelector('.nav-foot a[href="/projects"]').click()
  );
  await arrived(page, 'projects');
  await page.locator('[data-project="murmur"]').click();
  await page.waitForURL('**/projects#murmur');
  const asked = [];
  page.on('request', (request) => {
    if (/murmur\/index\.html/.test(request.url())) asked.push(request.url());
  });
  await page.evaluate(() => {
    document.querySelector('article:not([inert]) .play-project').click();
    setTimeout(() => history.back(), 150);
  });
  await arrived(page, 'pond');
  await page.waitForTimeout(1500);
  assert.deepEqual(asked, []);
  assert.equal(new URL(page.url()).pathname, '/');
});

test('the menu closes when the page under it changes', async (t) => {
  const page = await visit(t, '/projects', 390, 844);
  await page.evaluate(() =>
    document.querySelector('.site-menu a[href="/experience"]').click()
  );
  await page.waitForURL('**/experience');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('dialog').waitFor();
  await page.goBack();
  await arrived(page, 'projects');
  assert.equal(await page.locator('dialog[open]').count(), 0);
});

test('a page kept by the browser uses up the note a game left', async (t) => {
  const page = await visit(t, '/projects#murmur', 900, 600, moving);
  const left = await page.evaluate(() => {
    sessionStorage.setItem('opening', 'murmur');
    window.dispatchEvent(
      new PageTransitionEvent('pageshow', { persisted: true })
    );
    return sessionStorage.getItem('opening');
  });
  assert.equal(left, null);
});

test('only the projects page offers the picture of a project to a screen reader', async (t) => {
  const page = await visit(t, '/', 900, 600);
  const picture = page.getByRole('img', {
    name: /Tsuki stands on a vermilion bridge/,
  });
  await page.locator('.scenes').waitFor({ state: 'attached' });
  assert.equal(await picture.count(), 0);
  await page.evaluate(() =>
    document.querySelector('.nav-foot a[href="/projects"]').click()
  );
  await arrived(page, 'projects');
  assert.equal(await picture.count(), 1);
  await page.evaluate(() =>
    document.querySelector('.nav-top a[href="/blog"]').click()
  );
  await page.waitForURL('**/blog');
  assert.equal(await picture.count(), 0);
});

/** Colour of one point of the page, as people see it. */
async function colour(page, x, y) {
  const shot = (await page.screenshot()).toString('base64');
  return page.evaluate(
    async ([shot, x, y]) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + shot;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);
      return [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3);
    },
    [shot, x, y]
  );
}

test('without the code of the live water there is still a pond', async (t) => {
  const page = await visit(t, '/', 640, 400, moving, {
    prepare: (page) =>
      page.route('**/assets/water-*.js', (route) => route.abort()),
  });
  await page.locator('.world[data-surface="flat"]').waitFor();
  await page.waitForFunction(
    () => Number(document.querySelector('.depth').style.opacity) < 0.02
  );
});

test('a pond picture that does not load leaves water, not a black shape', async (t) => {
  const page = await visit(t, '/', 640, 400, moving, {
    prepare: async (page) => {
      await live(page);
      await page.route('**/assets/lotus-*.webp', (route) => route.abort());
    },
  });
  await page.locator('.world[data-surface="live"]').waitFor({ timeout: 20000 });
  await page.waitForTimeout(3000);
  const [red, green, blue] = await colour(page, 610, 12);
  assert.ok(green > 40 && blue > 40, `the corner is ${red}, ${green}, ${blue}`);
});

for (const [name, failures, size] of [
  [
    'a layer that fails once is asked for again, and the scene appears',
    1,
    [1200, 760],
  ],
  ['a layer for phones that fails once is asked for again', 1, [390, 844]],
  [
    'a layer that never loads leaves the small picture, after two tries',
    9,
    [1200, 760],
  ],
]) {
  test(name, async (t) => {
    const tall = size[0] < 600;
    let asked = 0;
    const page = await visit(
      t,
      '/projects#' + (tall ? 'hoshi-labs' : 'star-survival'),
      ...size,
      'reduce',
      {
        prepare: (page) =>
          page.route(
            tall
              ? '**/assets/hoshi-pair-tall-*.webp'
              : '**/assets/star-witch-*.webp',
            (route) => (++asked > failures ? route.continue() : route.abort())
          ),
      }
    );
    const scene = page.locator('.frame:not([aria-hidden="true"]) .scene');
    const small = () =>
      scene
        .locator('.scene-thumb')
        .evaluate((img) => getComputedStyle(img).opacity);
    await page.waitForTimeout(700);
    assert.equal(await scene.getAttribute('data-ready'), 'false');
    assert.equal(await small(), '1');
    if (failures === 1) {
      await page
        .locator('.frame:not([aria-hidden="true"]) .scene[data-ready="true"]')
        .waitFor();
      assert.equal(asked, 2);
    } else {
      await page.waitForTimeout(4500);
      assert.equal(await scene.getAttribute('data-ready'), 'false');
      assert.equal(await small(), '1');
      assert.equal(asked, 2);
    }
  });
}

test('losing WebGL while running falls back to the plain pond', async (t) => {
  const page = await visit(t, '/', 640, 400, moving, { prepare: live });
  await page.locator('.world[data-surface="live"]').waitFor({ timeout: 20000 });
  await page.evaluate(() => {
    const canvas = document.querySelector('.world .live');
    canvas
      .getContext('webgl2')
      .getExtension('WEBGL_lose_context')
      .loseContext();
  });
  await page.locator('.world[data-surface="flat"]').waitFor();
  await page.waitForFunction(
    () => Number(document.querySelector('.depth').style.opacity) < 0.02
  );
});

/** Lets time pass by `step` milliseconds in every frame, however long it really takes. */
const frames = (page, step) =>
  page.addInitScript((step) => {
    const real = window.requestAnimationFrame.bind(window);
    let now = performance.now();
    window.drawn = 0;
    real(function count() {
      now += step;
      window.drawn++;
      real(count);
    });
    window.requestAnimationFrame = (draw) => real(() => draw(now));
  }, step);

for (const [step, sharp] of [
  [1000 / 30, true],
  [60, false],
]) {
  test(`the pond ${sharp ? 'stays sharp at a battery saver’s 30' : 'gives up sharpness at 17'} frames per second`, async (t) => {
    const page = await visit(t, '/', 240, 160, moving, {
      prepare: async (page) => {
        await live(page);
        await frames(page, step);
        // Every size the canvas is given, even the one it has.
        await page.addInitScript(() => {
          const { get, set } = Object.getOwnPropertyDescriptor(
            HTMLCanvasElement.prototype,
            'width'
          );
          window.widths = [];
          Object.defineProperty(HTMLCanvasElement.prototype, 'width', {
            get,
            set(value) {
              if (this.matches('.world .live')) window.widths.push(value);
              set.call(this, value);
            },
          });
        });
      },
    });
    await page
      .locator('.world[data-surface="live"]')
      .waitFor({ timeout: 20000 });
    // The water decides by frames, not by the clock: three times fifteen until
    // it is sharp again. A busy machine takes its time over them.
    const from = await page.evaluate(() => window.drawn);
    await page.waitForFunction((from) => window.drawn > from + 100, from, {
      timeout: 60000,
    });
    const width = await page
      .locator('.world .live')
      .evaluate((canvas) => canvas.width);
    if (sharp) assert.equal(width, 240);
    else assert.ok(width < 200, `still ${width} wide`);
    const widths = await page.evaluate(() => window.widths);
    assert.ok(
      widths.every((one, i) => one !== widths[i - 1]),
      `the same size again: ${widths}`
    );
    // Trying whether less to draw helps must not blur the water much.
    if (sharp) assert.ok(Math.min(...widths) > 240 * 0.6, `${widths}`);
  });
}

test('a graphics chip that keeps up with less to draw gets less to draw', async (t) => {
  const page = await visit(t, '/', 240, 160, moving, {
    prepare: async (page) => {
      await live(page);
      // 33 frames a second at full size, 60 once a third of it is gone.
      await page.addInitScript(() => {
        const real = window.requestAnimationFrame.bind(window);
        let now = performance.now();
        real(function count() {
          const canvas = document.querySelector('.world .live');
          now += canvas && canvas.width > 170 ? 30 : 1000 / 60;
          real(count);
        });
        window.requestAnimationFrame = (draw) => real(() => draw(now));
      });
    },
  });
  await page.locator('.world[data-surface="live"]').waitFor({ timeout: 20000 });
  const width = () =>
    page.locator('.world .live').evaluate((canvas) => canvas.width);
  await page.waitForFunction(
    () => document.querySelector('.world .live').width < 170
  );
  const settled = await width();
  await page.waitForTimeout(2000);
  assert.equal(await width(), settled);
  assert.ok(settled > 100, `${settled} wide`);
});
