// The projects on an upright phone: one picture down to the water, composed for it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { site } from './setup.mjs';

const { visit } = site(['--disable-webgl']);
const phones = [
  [360, 640],
  [390, 844],
  [430, 932],
];

/**
 * What each picture is about, by the file it is in. All of it has to be in
 * view. For art that runs off the screen on purpose, `part` is the stretch of
 * its width that matters.
 */
const subjects = {
  'hopping-home': [{ art: 'hopping-tsuki' }],
  frostwake: [],
  'star-survival': [{ art: 'star-witch' }],
  'hoshi-labs': [{ art: 'hoshi-pair-tall' }],
  ephemeris: [],
  // The four swallows; the swarm behind them runs off the screen.
  murmur: [{ art: 'murmur-birds', part: [0.231, 0.816] }],
  // The ship is so small a file that it is part of the code. It is the last layer.
  hypertunnel: [{ art: 'tunnel-gate' }, { art: 'the last layer' }],
  // From the hand of the one to the basket of the other.
  isuzu: [{ art: 'isuzu-back', part: [0.363, 0.81] }],
  // From the frame round the gate to the ring round the goal.
  'hopping-home-maker': [
    { art: 'maker-tsuki' },
    { art: 'maker-level', part: [0.493, 0.787] },
  ],
};

async function show(page, slug) {
  await page.locator(`[data-project="${slug}"]`).click();
  await page
    .locator(
      `.frame:not([aria-hidden="true"]) .scene[data-scene="${slug}"][data-ready="true"]`
    )
    .waitFor();
}

/** Boxes on the screen: of an element, or of what is painted in a picture. */
const boxes = (page, selector) =>
  page
    .locator(selector)
    .evaluateAll((all) =>
      all
        .map((el) => el.getBoundingClientRect())
        .map(({ left, right, top, bottom }) => ({ left, right, top, bottom }))
    );
const painted = (page, { art, part }) =>
  page.evaluate(
    ([art, part]) => {
      const images = [
        ...document.querySelectorAll(
          '.frame:not([aria-hidden="true"]) .layer img'
        ),
      ];
      const image =
        art === 'the last layer'
          ? images.at(-1)
          : images.find((img) =>
              new RegExp(`/${art}-[^/]*$`).test(img.currentSrc)
            );
      if (!image)
        return `no ${art} among ${images.map((img) => img.currentSrc.split('/').pop())}`;
      const box = image.getBoundingClientRect();
      if (part) {
        return {
          left: box.left + box.width * part[0],
          right: box.left + box.width * part[1],
          top: box.top,
          bottom: box.top,
        };
      }
      const canvas = document.createElement('canvas');
      canvas.width = 200;
      canvas.height = 200;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0, 200, 200);
      const { data } = ctx.getImageData(0, 0, 200, 200);
      let [left, right, top, bottom] = [200, 0, 200, 0];
      for (let i = 3; i < data.length; i += 4) {
        // Solid paint only, not a glow or a shadow.
        if (data[i] < 200) continue;
        const x = ((i - 3) / 4) % 200;
        const y = Math.floor((i - 3) / 4 / 200);
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
      if (/^matrix\(-1/.test(getComputedStyle(image).transform))
        [left, right] = [200 - right, 200 - left];
      return {
        left: box.left + (box.width * left) / 200,
        right: box.left + (box.width * right) / 200,
        top: box.top + (box.height * top) / 200,
        bottom: box.top + (box.height * bottom) / 200,
      };
    },
    [art, part]
  );
const shore = (page) =>
  page.evaluate(() =>
    parseFloat(document.documentElement.style.getPropertyValue('--shore'))
  );

for (const [width, height] of phones) {
  test(`all nine projects are composed for ${width}×${height}`, async (t) => {
    const page = await visit(t, '/projects', width, height, 'reduce', {
      isMobile: true,
      hasTouch: true,
    });
    const wrong = [];
    const water = await shore(page);
    // The picture takes most of the screen.
    assert.ok(water > height * 0.75, `the water begins at ${water}`);
    for (const [slug, parts] of Object.entries(subjects)) {
      await show(page, slug);
      const check = (ok, what, box) =>
        ok || wrong.push(`${slug}: ${what} ${JSON.stringify(box)}`);
      const inside = ({ left, right, top, bottom }) =>
        left >= 0 && right <= width && top >= 0 && bottom <= height;
      const now = 'article:not([inert])';
      const [name] = await boxes(page, `${now} h1`);
      const text = await boxes(page, `${now} :is(h1, p)`);
      const buttons = await boxes(
        page,
        `${now} .cinema-links > :is(a, button)`
      );
      const [card] = await boxes(page, '.film-strip [aria-pressed="true"]');
      for (const box of [...text, ...buttons, card])
        check(inside(box), 'off the screen', box);
      for (const box of buttons) {
        check(box.bottom - box.top >= 44, 'hard to hit', box);
        // The lower part of the screen, where a thumb is.
        check(box.top >= height * 0.7, 'out of reach', box);
        check(box.top >= water, 'on the picture', box);
        check(box.bottom <= card.top, 'on the reel', box);
      }
      check(card.bottom - card.top >= 44, 'hard to hit', card);
      for (const part of parts) {
        const box = await painted(page, part);
        if (typeof box === 'string') {
          wrong.push(`${slug}: ${box}`);
          continue;
        }
        check(
          box.left >= 0 && box.right <= width,
          `${part.art} cut by the edge`,
          box
        );
        if (part.part) continue;
        check(box.top >= name.bottom - 2, `${part.art} under the name`, box);
        check(box.bottom <= water, `${part.art} in the water`, box);
      }
    }
    assert.deepEqual(wrong, []);
  });
}

test('the water stays above the bars of a phone’s browser', async (t) => {
  const page = await visit(t, '/projects', 390, 754, 'reduce', {
    isMobile: true,
    hasTouch: true,
  });
  const open = await shore(page);
  const [before] = await boxes(page, 'article:not([inert]) .play-project');
  // A browser whose bars cover 90 px: the world reaches under them.
  await page.addStyleTag({
    content: '.world { height: calc(100dvh + 90px) !important; }',
  });
  await page.waitForFunction(
    () => document.querySelector('.world').clientHeight === 844
  );
  await page.waitForTimeout(100);
  assert.equal(await shore(page), open);
  const [after] = await boxes(page, 'article:not([inert]) .play-project');
  assert.deepEqual(after, before);
});

for (const [width, height] of [
  [1440, 900],
  [768, 1024],
  [610, 900],
  [844, 390],
]) {
  test(`${width}×${height} keeps the arrows, the counter and the wide pictures`, async (t) => {
    const asked = [];
    const page = await visit(t, '/projects', width, height, 'reduce', {
      prepare: (page) =>
        page.on('request', (request) => asked.push(request.url())),
    });
    for (const slug of ['hoshi-labs', 'isuzu']) {
      await show(page, slug);
      assert.equal(
        await page.getByRole('heading', { name: 'Projects' }).isVisible(),
        true
      );
      assert.equal(
        await page.getByRole('button', { name: 'Next project' }).isVisible(),
        true
      );
      assert.equal(
        await page.locator('.film-strip strong').first().isVisible(),
        true
      );
    }
    assert.deepEqual(
      asked.filter((url) => /(-tall|-upright)-[^/]*\.webp/.test(url)),
      []
    );
  });
}

test('turning the phone changes to the other composition and back', async (t) => {
  const page = await visit(t, '/projects#hoshi-labs', 390, 844, 'reduce', {
    isMobile: true,
    hasTouch: true,
  });
  const art = () =>
    page.evaluate(() =>
      [
        ...document.querySelectorAll(
          '.frame:not([aria-hidden="true"]) .layer img'
        ),
      ].some((img) => /hoshi-pair-tall/.test(img.currentSrc))
    );
  assert.equal(await art(), true);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(() =>
    /hoshi-pair-(?!tall)/.test(
      [
        ...document.querySelectorAll(
          '.frame:not([aria-hidden="true"]) .layer img'
        ),
      ].at(-1).currentSrc
    )
  );
  assert.equal(
    await page.getByRole('button', { name: 'Next project' }).isVisible(),
    true
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() =>
    /hoshi-pair-tall/.test(
      [
        ...document.querySelectorAll(
          '.frame:not([aria-hidden="true"]) .layer img'
        ),
      ].at(-1).currentSrc
    )
  );
  assert.equal(
    await page.getByRole('button', { name: 'Next project' }).isVisible(),
    false
  );
});

for (const [width, height] of [
  [800, 1190],
  [1280, 700],
  [844, 334],
]) {
  test(`the bars of a browser do not move the picture at ${width}×${height}`, async (t) => {
    const page = await visit(t, '/projects', width, height);
    // The world reaches 56 px under the bars, or there are none.
    const at = async (covered) => {
      await page.evaluate(
        ([covered]) => {
          document.querySelector('.world').style.height = 'calc(100dvh + 56px)';
          document.querySelector('.visible').style.height = covered
            ? '100dvh'
            : 'calc(100dvh + 56px)';
        },
        [covered]
      );
      await page.waitForTimeout(200);
      const sizes = await page.evaluate(() =>
        ['.world', '.visible'].map(
          (name) => document.querySelector(name).offsetHeight
        )
      );
      assert.deepEqual(sizes, [height + 56, covered ? height : height + 56]);
      return shore(page);
    };
    assert.equal(await at(true), await at(false));
  });
}

for (const [width, height, scale] of [
  [390, 844, 1.15],
  [360, 640, 1.3],
  [360, 640, 1.5],
  [320, 568, 1.3],
]) {
  test(`the buttons stay on a ${width}×${height} screen with text at ${Math.round(scale * 100)}%`, async (t) => {
    const page = await visit(t, '/projects', width, height, 'reduce', {
      isMobile: true,
      hasTouch: true,
    });
    const wrong = [];
    for (const slug of ['hopping-home', 'frostwake', 'star-survival']) {
      await show(page, slug);
      for (const size of [1, scale]) {
        await page.evaluate(
          (size) =>
            (document.documentElement.style.fontSize = size * 100 + '%'),
          size
        );
        const all = await page
          .locator('article:not([inert]) .cinema-links > :is(a, button)')
          .evaluateAll((buttons) =>
            buttons.map((el) => {
              const { left, right, top, bottom } = el.getBoundingClientRect();
              const range = document.createRange();
              range.selectNodeContents(el);
              const text = range.getBoundingClientRect();
              return {
                left,
                right,
                top,
                bottom,
                textTop: text.top,
                textBottom: text.bottom,
                lines: new Set(
                  [...range.getClientRects()].map((r) => Math.round(r.bottom))
                ).size,
              };
            })
          );
        const [card] = await boxes(page, '.film-strip [aria-pressed="true"]');
        for (const box of all) {
          const ok =
            box.left >= 0 &&
            box.right <= width &&
            box.bottom <= card.top &&
            box.textTop >= box.top - 1 &&
            box.textBottom <= box.bottom + 1;
          if (!ok)
            wrong.push(
              `${slug} at ${size}: ${JSON.stringify(box)}, reel at ${card.top}`
            );
          if (size === 1 && width >= 360 && box.bottom - box.top > 51)
            wrong.push(`${slug}: a label in two lines at normal size`);
        }
      }
    }
    assert.deepEqual(wrong, []);
  });
}

for (const failures of [0, 1]) {
  test(`turning the phone shows the small picture until the other art ${failures ? 'came at the second try' : 'is there'}`, async (t) => {
    let asked = 0;
    const page = await visit(t, '/projects#hoshi-labs', 844, 390, 'reduce', {
      isMobile: true,
      hasTouch: true,
      prepare: (page) =>
        page.route('**/assets/hoshi-pair-tall-*.webp', async (route) => {
          if (++asked <= failures) return route.abort();
          await new Promise((done) => setTimeout(done, 900));
          await route.continue();
        }),
    });
    const scene = page.locator('.frame:not([aria-hidden="true"]) .scene');
    const ready = page.locator(
      '.frame:not([aria-hidden="true"]) .scene[data-ready="true"]'
    );
    await ready.waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(400);
    assert.equal(await scene.getAttribute('data-ready'), 'false');
    assert.match(
      await scene.locator('.scene-thumb').evaluate((img) => img.currentSrc),
      /-upright-/
    );
    assert.equal(
      await scene
        .locator('.scene-thumb')
        .evaluate((img) => getComputedStyle(img).opacity),
      '1'
    );
    await ready.waitFor();
    assert.equal(asked, failures + 1);
    const box = await painted(page, { art: 'hoshi-pair-tall' });
    assert.ok(box.left >= 0 && box.right <= 390, JSON.stringify(box));
  });
}

test('the phone’s own margins stay free', async (t) => {
  const margins = async (page, insets) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
    await page.waitForTimeout(200);
  };
  const inView = async (page, selector) =>
    (await boxes(page, selector)).filter((box) => box.right > box.left);
  const phone = { isMobile: true, hasTouch: true };
  const upright = await visit(t, '/projects', 390, 844, 'reduce', phone);
  await margins(upright, { top: 47, bottom: 34 });
  for (const box of [
    ...(await inView(upright, 'article:not([inert]) :is(h1, p, a, button)')),
    ...(await inView(upright, '.film-strip [aria-pressed="true"]')),
  ])
    assert.ok(box.top >= 47 && box.bottom <= 844 - 34, JSON.stringify(box));
  for (const [path, selector] of [
    ['/projects', 'article:not([inert]) :is(h1, p, a, button)'],
    ['/experience', 'main :is(h1, h2, p)'],
    ['/blog', 'main :is(h1, h2, p)'],
    ['/nowhere', 'main :is(h1, p, a)'],
    ['/arcade/ephemeris/index.html', '.game-return'],
  ]) {
    const page = await visit(t, path, 844, 390, 'reduce', phone);
    await margins(page, { left: 59, right: 59 });
    const all = await inView(page, selector);
    assert.ok(all.length, path);
    for (const box of all)
      assert.ok(
        box.left >= 58.5 && box.right <= 844 - 58.5,
        `${path} ${JSON.stringify(box)}`
      );
  }
});
