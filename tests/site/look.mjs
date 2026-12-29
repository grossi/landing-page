// What people see: readable text, a light first view, and a clip that opens out of its button.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { foot } from '../../src/components/world/foot.ts';
import { arrived, site } from './setup.mjs';

const { visit } = site(['--disable-webgl']);
const moving = 'no-preference';

/** The contrast between each text and the brightest part of what lies behind it. */
async function contrasts(page, selectors) {
  const texts = await page.evaluate(
    (selectors) =>
      selectors.flatMap((selector) =>
        [...document.querySelectorAll(selector)]
          .filter((el) =>
            el.checkVisibility({
              opacityProperty: true,
              visibilityProperty: true,
            })
          )
          .map((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const { x, y, width, height } = range.getBoundingClientRect();
            const [r, g, b] = getComputedStyle(el)
              .color.match(/[\d.]+/g)
              .map(Number);
            return {
              text: el.textContent.trim(),
              x,
              y,
              width,
              height,
              colour: [r, g, b],
            };
          })
      ),
    selectors
  );
  const hide = await page.addStyleTag({
    content: `:is(${selectors.join(',')}) { visibility: hidden !important; }`,
  });
  const shot = (await page.screenshot()).toString('base64');
  await hide.evaluate((style) => style.remove());
  return page.evaluate(
    async ([shot, texts]) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + shot;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      const light = (rgb) => {
        const [r, g, b] = rgb.map((v) =>
          (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
        );
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return texts.map(({ text, x, y, width, height, colour }) => {
        const { data } = ctx.getImageData(
          x,
          y,
          Math.max(1, width),
          Math.max(1, height)
        );
        const behind = [];
        for (let i = 0; i < data.length; i += 16)
          behind.push(light([data[i], data[i + 1], data[i + 2]]));
        behind.sort((a, b) => a - b);
        const bright = behind[Math.floor(behind.length * 0.95)];
        return { text, contrast: (light(colour) + 0.05) / (bright + 0.05) };
      });
    },
    [shot, texts]
  );
}

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [360, 640],
  [390, 844],
  [430, 932],
]) {
  test(`all text reads over all nine pictures at ${width}×${height}`, async (t) => {
    const page = await visit(t, '/projects', width, height);
    const poor = [];
    for (const card of await page.locator('.film-strip button').all()) {
      await card.click();
      await page
        .locator('.frame:not([aria-hidden="true"]) .scene[data-ready="true"]')
        .waitFor();
      await page.waitForTimeout(350);
      const title = 'article:not([inert]) h1';
      const small = [
        'article:not([inert]) p',
        '.nav-top a',
        '.film-label h2',
        '.film-label span',
        '.watch',
      ];
      const name = await page.locator(title).innerText();
      // WCAG AA: 3 for large type, 4.5 for the rest.
      for (const { text, contrast } of await contrasts(page, [title])) {
        if (contrast < 3)
          poor.push(`${name}: “${text}” ${contrast.toFixed(1)}`);
      }
      for (const { text, contrast } of await contrasts(page, small)) {
        if (contrast < 4.5)
          poor.push(`${name}: “${text}” ${contrast.toFixed(1)}`);
      }
    }
    assert.deepEqual(poor, []);
  });
}

test('the links lie where the koi expect them', async (t) => {
  const page = await visit(t, '/', 1440, 900);
  for (const [width, height] of [
    [1440, 900],
    [1024, 640],
    [390, 844],
    [320, 568],
    [700, 450],
  ]) {
    await page.setViewportSize({ width, height });
    const { y } = await page.locator('.nav-foot nav').boundingBox();
    assert.ok(
      Math.abs(y - foot(width, height)) <= 2,
      `${y} at ${width}×${height}, not ${foot(width, height)}`
    );
  }
});

test('the first view of a phone stays light', async (t) => {
  let weight = 0;
  let counting = true;
  const page = await visit(t, '/', 390, 844, moving, {
    prepare: (page) =>
      page.on('response', (response) => {
        const { pathname } = new URL(response.url());
        if (!counting || !/\.\w+$/.test(pathname)) return;
        const bytes = readFileSync('dist' + pathname);
        // As a host sends it.
        weight += /\.(js|css|svg|json)$/.test(pathname)
          ? gzipSync(bytes).length
          : bytes.length;
      }),
  });
  await page.locator('.world[data-surface="flat"]').waitFor();
  counting = false;
  // The version before had 564 kB.
  assert.ok(
    weight > 300_000 && weight < 610_000,
    `${Math.round(weight / 1000)} kB`
  );
});

test('the typeface of Hoshi Labs is only fetched when that title is next', async (t) => {
  const asked = [];
  const page = await visit(t, '/projects', 1200, 760, 'reduce', {
    prepare: (page) =>
      page.on('request', (request) => {
        if (/fredoka/.test(request.url())) asked.push(request.url());
      }),
  });
  await page.waitForTimeout(1000);
  assert.deepEqual(asked, []);
  await page.locator('[data-project="hoshi-labs"]').click();
  const title = page.locator('article:not([inert]) h1');
  await page.waitForFunction(() =>
    document.fonts.check("600 1em 'Fredoka Hoshi'")
  );
  assert.equal(await title.innerText(), 'Hoshi Labs');
  assert.match(
    await title.evaluate((el) => getComputedStyle(el).fontFamily),
    /^"?Fredoka Hoshi/
  );
  assert.equal(asked.length, 1);
});

test('a clip opens out of its button', async (t) => {
  const page = await visit(t, '/projects', 1200, 760, moving);
  await arrived(page, 'projects');
  const { button, sizes } = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const button = document.querySelector('article:not([inert]) .watch');
        const from = button.getBoundingClientRect();
        const start = performance.now();
        const sizes = [];
        button.click();
        const look = () => {
          const box = document
            .querySelector('.gameplay[open]')
            .getBoundingClientRect();
          sizes.push({
            x: box.x + box.width / 2,
            y: box.y + box.height / 2,
            width: box.width,
          });
          if (performance.now() - start < 900) requestAnimationFrame(look);
          else
            resolve({
              button: {
                x: from.x + from.width / 2,
                y: from.y + from.height / 2,
              },
              sizes,
            });
        };
        look();
      })
  );
  const [first] = sizes;
  const last = sizes.at(-1);
  assert.ok(first.width < last.width / 4, `${first.width} to ${last.width}`);
  assert.ok(
    Math.hypot(first.x - button.x, first.y - button.y) < 60,
    JSON.stringify([first, button])
  );
  assert.ok(Math.abs(last.x - 600) < 2);
  assert.ok(
    sizes.some(
      ({ width }) => width > last.width * 0.3 && width < last.width * 0.9
    )
  );
});
