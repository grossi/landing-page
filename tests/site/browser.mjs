// Run against the production build with npm run test:browser.
// Install Chromium with npx playwright install chromium, or set CHROMIUM_PATH.
import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { chromium } from 'playwright';
import { preview } from 'vite';

let browser, server;
before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--disable-webgl'],
  });
  server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function visit(t, path, width, height, reducedMotion = 'reduce') {
  const page = await browser.newPage({
    baseURL: server.resolvedUrls.local[0],
    viewport: { width, height },
    reducedMotion,
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.goto(path);
  await page.locator('main').waitFor({ state: 'attached' });
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function arrived(page, chapter) {
  await page.locator('[data-position="' + chapter + '"]').waitFor({ timeout: 5000 });
  assert.equal(new URL(page.url()).pathname, chapter === 'pond' ? '/' : '/projects');
}

for (const path of ['/', '/projects']) {
  test(`a fractional scroll endpoint activates the reel from ${path}`, async (t) => {
    const page = await visit(t, path, 392, 746, 'no-preference');
    // At a fractional display scale, scrollTop has subpixel precision even
    // though clientHeight rounds to an integer. Reproduce the final scroll
    // event of a swipe or the browser settling after a direct load.
    await page.locator('.journey').evaluate((element) => {
      Object.defineProperty(element, 'scrollTop', { configurable: true, value: 745.52 });
      element.dispatchEvent(new Event('scroll'));
      element.dispatchEvent(new Event('scrollend'));
    });
    await arrived(page, 'projects');
    await page.keyboard.press('ArrowRight');
    await page.getByRole('heading', { name: 'Frostwake' }).waitFor();
  });
}

for (const [width, height] of [
  [700, 450],
  [390, 844],
  [1440, 900],
]) {
  for (const motion of ['reduce', 'no-preference']) {
    test(`wheel and trackpad at ${width}×${height}, motion ${motion}`, async (t) => {
      const page = await visit(t, '/', width, height, motion);
      await arrived(page, 'pond');
      const media = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name));
      assert.ok(!media.some((url) => /\.(webm|mp4)$|\/(fjord|spellbook|studio)-/.test(url)));
      await page.mouse.move(width / 2, height / 2);
      await page.mouse.wheel(0, 100);
      await arrived(page, 'projects');
      // Separate gestures by an idle interval, including with instant cuts.
      await page.waitForTimeout(300);
      await page.mouse.wheel(0, -100);
      await arrived(page, 'pond');
      await page.waitForTimeout(300);
      const before = await page.evaluate(() => history.length);
      for (let i = 0; i < 6; i++) {
        await page.mouse.wheel(0, 200);
        await page.waitForTimeout(60);
      }
      await arrived(page, 'projects');
      assert.equal(await page.evaluate(() => history.length), before + 1);
      await page.waitForTimeout(300);
      await page.mouse.wheel(0, -9);
      await page.mouse.wheel(0, -11);
      await arrived(page, 'pond');
    });
  }
}

// Text lets swipes through to the art below it. Include it in the browser's
// hit test here so a positioned background concealing the text fails the test.
async function foreground(page, selector) {
  const obstruction = await page.locator(selector).evaluate((node) => {
    const { x, y, width, height } = node.getBoundingClientRect();
    const old = node.style.pointerEvents;
    node.style.pointerEvents = 'auto';
    const top = document.elementFromPoint(x + width / 2, y + height / 2);
    node.style.pointerEvents = old;
    return node.contains(top) ? null : (top?.className ?? 'outside viewport');
  });
  assert.equal(obstruction, null, selector + ' is covered by ' + obstruction);
}

for (const [width, height] of [
  [1280, 800],
  [390, 844],
]) {
  test(`reduced motion keeps the programme above the art at ${width}×${height}`, async (t) => {
    const page = await visit(t, '/projects#star-survival', width, height);
    for (const project of ['Star Survival', 'Hoshi Labs']) {
      await page.getByRole('heading', { name: project }).waitFor();
      for (const selector of [
        'article h1',
        'article p',
        '.play-project',
        '.film-label h2',
        '.film-label button:last-child',
      ]) {
        await foreground(page, selector);
      }
      await page.getByRole('button', { name: 'Next project' }).click({ timeout: 3000 });
    }
  });
}

test('the reel keeps a scene visible while the full painting downloads', async (t) => {
  const page = await visit(t, '/projects', 1440, 900);
  const card = page.getByRole('button', { name: 'Star Survival', exact: true });
  const preview = await card.locator('img').first().evaluate(async (img) => {
    await img.decode();
    return img.currentSrc;
  });
  const download = Promise.withResolvers();
  const art = /\/spellbook[^/]*\.webp/;
  await page.route(art, async (route) => {
    await download.promise;
    await route.continue();
  });
  try {
    const requested = page.waitForRequest(art);
    await card.click();
    await requested;
    await page.waitForFunction(
      (src) =>
        [...document.querySelectorAll('.panorama img')].some(
          (img) => img.currentSrc === src && img.naturalWidth && img.clientWidth >= innerWidth
        ),
      preview
    );
  } finally {
    download.resolve();
  }
  await page.locator('.panorama img:not([alt=""])').evaluate((img) => img.decode());
});

test('Forward can reverse Back before the first animated scroll frame', async (t) => {
  const page = await visit(t, '/projects#frostwake', 390, 844, 'no-preference');
  await page.getByRole('link', { name: 'Gabriel Rossi home' }).click();
  await arrived(page, 'pond');
  const wentBack = page.waitForURL('**/projects#frostwake');
  // Return as soon as Back has mounted the incoming project. The old
  // smooth scroll must not complete after the visitor has left it.
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector('[data-scene="frostwake"]')) return;
      observer.disconnect();
      history.forward();
    });
    observer.observe(document.querySelector('main'), { childList: true });
    history.back();
  });
  await wentBack;
  await page.waitForURL('**/');
  await page.waitForTimeout(1100);
  await arrived(page, 'pond');
});

test('reel history, captions and user-controlled clips on the keyboard', async (t) => {
  const page = await visit(t, '/', 1440, 900);
  await page.getByRole('link', { name: 'Projects' }).focus();
  await page.keyboard.press('Enter');
  await arrived(page, 'projects');
  for (const label of ['Hopping Home', 'Frostwake', 'Star Survival']) {
    await page.getByRole('heading', { name: label }).waitFor();
    assert.equal(await page.locator('video').count(), 0);
    await page.getByRole('button', { name: 'Watch gameplay' }).click();
    await page.getByRole('dialog').waitFor();
    await page.waitForFunction(() => document.querySelector('video')?.currentTime > 0, null, {
      timeout: 8000,
    });
    await page.keyboard.press('Escape');
    await page.locator('video').waitFor({ state: 'detached' });
    await page.keyboard.press('ArrowRight');
  }
  await page.getByRole('heading', { name: 'Hoshi Labs' }).waitFor();
  await page.goBack();
  await arrived(page, 'pond');
  await page.goForward();
  await page.getByRole('heading', { name: 'Hoshi Labs' }).waitFor();
});

test('each game has a way back to its exact project without WebGL', async (t) => {
  const page = await visit(t, '/arcade', 390, 844);
  for (const name of ['EPHEMERIS', 'MURMUR', 'HYPERTUNNEL']) {
    await page.getByRole('button', { name, exact: true }).click();
    await page.getByRole('link', { name: 'Play game — ' + name }).click();
    await page.getByText(/needs WebGL 2/i).waitFor({ timeout: 10000 });
    await page.getByRole('link', { name: /Projects/ }).click();
    await page.getByRole('heading', { name }).waitFor({ timeout: 5000 });
    assert.equal(
      await page.locator('.film-strip button[aria-pressed=true]').getAttribute('aria-label'),
      name
    );
  }
});

for (const [width, height] of [
  [390, 844],
  [768, 1024],
  [1440, 900],
]) {
  test(`interior pages keep the masthead clear at ${width}×${height}`, async (t) => {
    const page = await visit(t, '/experience', width, height);
    async function check(title, pageName) {
      const heading = page.getByRole('heading', { level: 1, name: title });
      await heading.waitFor();
      assert.match(await heading.innerText(), title);
      assert.equal(await page.title(), pageName + ' · Gabriel Rossi');
      assert.equal(await page.locator('head title').count(), 1);
      const header = await page.locator('header').boundingBox();
      const rect = await heading.boundingBox();
      assert.ok(rect.y >= header.y + header.height);
      assert.equal(await page.locator('header > nav').isVisible(), width > 950);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    await check(/Experience/, 'Experience');
    assert.equal(await page.locator('main li').count(), 6);
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('dialog').getByRole('link', { name: 'Blog' }).click();
    await check(/Publishing a NPM library/, 'Blog');
    assert.equal(await page.locator('time').innerText(), 'June 1, 2021');
    assert.ok(await page.locator('pre code :is(.hljs-string, .hljs-keyword, .hljs-literal)').count());
    await page.goto('/not-a-page');
    await check(/Page not found/, 'Page not found');
    await page.getByRole('link', { name: 'Back home' }).click();
    await arrived(page, 'pond');
  });
}

test('the whole reel fits on short phones', async (t) => {
  const page = await visit(t, '/projects', 320, 568);
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height });
    for (const button of await page.locator('.film-strip button').all()) {
      const slug = await button.getAttribute('data-project');
      await button.click();
      await page.locator(`[data-scene="${slug}"]`).waitFor();
      const overflow = await page.locator('.cinema').evaluate((e) => e.scrollHeight - e.clientHeight);
      assert.ok(overflow <= 1, `${slug} at ${width}×${height} clips ${overflow}px of the reel`);
    }
  }
});

async function launchGame(t, slug, name) {
  const gl = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  t.after(() => gl.close());
  const page = await gl.newPage({
    baseURL: server.resolvedUrls.local[0],
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.goto('/projects#' + slug);
  await page.getByRole('link', { name: 'Play game — ' + name }).click();
  await page.locator('canvas').waitFor();
  return page;
}

test('EPHEMERIS launches a survey and returns to its card via the menu', async (t) => {
  const page = await launchGame(t, 'ephemeris', 'EPHEMERIS');
  await page.getByRole('button', { name: 'Begin loop' }).click();
  await page.locator('[data-phase="survey"] .eph-clock').waitFor();
  await page.getByRole('button', { name: /Menu/ }).click();
  await page.getByRole('link', { name: /Projects/ }).click();
  await page.getByRole('heading', { name: 'EPHEMERIS', exact: true }).waitFor();
});

test('MURMUR launches, pauses and returns to its card', async (t) => {
  const page = await launchGame(t, 'murmur', 'MURMUR');
  await page.getByRole('button', { name: 'Take flight' }).click();
  await page.waitForFunction(() => document.querySelector('#count').textContent !== '1');
  await page.getByRole('button', { name: 'Pause flight' }).click();
  await page.getByRole('heading', { name: 'Paused' }).waitFor();
  await page.getByRole('link', { name: /Projects/ }).click();
  await page.getByRole('heading', { name: 'MURMUR', exact: true }).waitFor();
});

test('HYPERTUNNEL keeps a steering thumb clear of the Projects link', async (t) => {
  const page = await launchGame(t, 'hypertunnel', 'HYPERTUNNEL');
  const back = page.getByRole('link', { name: /Projects/ });
  assert.ok(await back.isVisible());
  assert.equal(await page.locator('#menu .blink').evaluate((e) => getComputedStyle(e).animationName), 'none');
  await page.touchscreen.tap(305, 710);
  await page.locator('#score').waitFor();
  assert.equal(await back.isVisible(), false);
  assert.equal(await page.evaluate(() => !!document.elementFromPoint(60, 818)?.closest('a')), false);
  await page.locator('#over').waitFor({ timeout: 30000 });
  await back.click();
  await page.getByRole('heading', { name: 'HYPERTUNNEL' }).waitFor();
});

test('MURMUR also loads when the host serves its page without a trailing slash', async (t) => {
  const page = await visit(t, '/projects#murmur', 390, 844);
  const missing = [];
  page.on('response', (r) => {
    if (r.status() >= 400) missing.push(r.url());
  });
  // Some static hosts serve a directory's index directly at the directory URL.
  await page.route('**/arcade/murmur', async (route) => {
    const response = await page.request.get('/arcade/murmur/index.html');
    await route.fulfill({ response });
  });
  await page.goto('/arcade/murmur');
  await page.getByText(/needs WebGL 2/i).waitFor({ timeout: 3000 });
  assert.deepEqual(missing, []);
  await page.getByRole('link', { name: /Projects/ }).click();
  await page.getByRole('heading', { name: 'MURMUR' }).waitFor();
});
