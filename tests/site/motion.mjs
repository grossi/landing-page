// How the site moves between its pages, with a mouse, keys and a finger.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { arrived, finger, site } from './setup.mjs';

const { visit } = site(['--disable-webgl']);
const moving = 'no-preference';
const phone = { hasTouch: true, isMobile: true };

test('a finger moves the camera itself, and a small pull springs back', async (t) => {
  const page = await visit(t, '/', 390, 844, moving, phone);
  await arrived(page, 'pond');
  const release = await finger(page, [200, 650], [200, 560], {
    rest: 300,
    lift: false,
  });
  // It stays where the finger holds it, between the two views.
  assert.equal(
    await page.locator('.journey').getAttribute('data-position'),
    'rising'
  );
  assert.equal(new URL(page.url()).pathname, '/');
  await release();
  await arrived(page, 'pond');
  await finger(page, [200, 650], [200, 300]);
  await arrived(page, 'projects');
  await finger(page, [300, 300], [90, 306]);
  await page.waitForURL('**/projects#frostwake');
  await finger(page, [90, 300], [300, 306]);
  await page.waitForURL('**/projects#hopping-home');
  await finger(page, [200, 260], [200, 640]);
  await arrived(page, 'pond');
});

test('the move to the projects can be turned round halfway', async (t) => {
  const page = await visit(t, '/', 900, 600, moving);
  await arrived(page, 'pond');
  // Turn round at the first frame on which the camera is under way.
  await page.evaluate(() => {
    const view = document.querySelector('.journey');
    new MutationObserver((_, observer) => {
      if (view.dataset.position !== 'rising') return;
      observer.disconnect();
      history.back();
    }).observe(view, { attributes: true });
  });
  await page
    .locator('.nav-foot')
    .getByRole('link', { name: 'Projects' })
    .click();
  await page.waitForURL((url) => url.pathname === '/');
  await arrived(page, 'pond');
  assert.equal(await page.locator('.cinema').count(), 0);
});

test('next and previous arrive from opposite sides', async (t) => {
  const page = await visit(t, '/projects#star-survival', 1000, 650, moving);
  await arrived(page, 'projects');
  for (const [key, slug, side] of [
    ['ArrowRight', 'hoshi-labs', 1],
    ['ArrowLeft', 'star-survival', -1],
  ]) {
    await page.locator('.frame').nth(2).waitFor({ state: 'attached' });
    const from = await page.evaluate(
      ([key]) =>
        new Promise((resolve) => {
          window.dispatchEvent(
            new KeyboardEvent('keydown', { key, cancelable: true })
          );
          const look = () => {
            const title = document.querySelector('article:not([inert])');
            const x = /translate3d\((-?[\d.]+)px/.exec(
              title?.style.transform ?? ''
            )?.[1];
            if (x) resolve(Number(x));
            else requestAnimationFrame(look);
          };
          requestAnimationFrame(look);
        }),
      [key]
    );
    assert.equal(Math.sign(from), side, `${key} came from ${from}`);
    await page.waitForURL('**#' + slug);
    await page.waitForTimeout(1200);
  }
});

for (const [width, height] of [
  [1440, 900],
  [390, 844],
]) {
  test(`one navigation on the screen at ${width}×${height}`, async (t) => {
    const page = await visit(t, '/', width, height);
    const showing = () =>
      page.evaluate(() => {
        const seen = (el) =>
          el.checkVisibility({
            opacityProperty: true,
            visibilityProperty: true,
          });
        return {
          navs: [...document.querySelectorAll('.site-header nav')].filter(seen)
            .length,
          button: seen(document.querySelector('.open-menu')),
        };
      });
    assert.deepEqual(await showing(), { navs: 1, button: false });
    for (const path of ['/projects', '/experience', '/blog', '/nowhere']) {
      await page.goto(path);
      assert.deepEqual(
        await showing(),
        width > 950 ? { navs: 1, button: false } : { navs: 0, button: true },
        path
      );
    }
  });
}

test('a job opens from its row by mouse and keyboard, with the text of the data file', async (t) => {
  const { experiences } = JSON.parse(
    readFileSync('src/assets/experience-data.json', 'utf8')
  );
  const page = await visit(t, '/experience', 1280, 800);
  const rows = page.locator('.work-history li');
  assert.equal(await rows.count(), experiences.length);
  for (const [i, job] of experiences.entries()) {
    const row = rows.nth(i);
    const details = row.locator('.job');
    assert.equal(await details.isVisible(), false, job.organization);
    if (i % 2) await row.getByRole('button').press('Enter');
    else await row.click();
    await details.getByText(job.description, { exact: true }).waitFor();
    await details.getByText(job.skills.join(', '), { exact: true }).waitFor();
    await row.getByRole('button').click();
    await details.waitFor({ state: 'hidden' });
  }
});

test('leaving through the menu never shows the old page under it', async (t) => {
  const page = await visit(t, '/blog', 390, 844, moving, phone);
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.getByRole('button', { name: 'Open menu' }).tap();
  await page.waitForTimeout(500);
  const worst = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const link = [...document.querySelectorAll('.site-menu a')].find(
          (a) => a.textContent.trim() === 'Projects'
        );
        const start = performance.now();
        let worst = 0;
        link.click();
        const look = () => {
          const old = document.querySelector('.place[data-place="blog"]');
          const menu = document.querySelector('.site-menu');
          if (old && menu.checkVisibility() && old.dataset.state === 'out') {
            worst = Math.max(worst, Number(getComputedStyle(old).opacity));
          }
          if (performance.now() - start < 600) requestAnimationFrame(look);
          else resolve(worst);
        };
        requestAnimationFrame(look);
      })
  );
  assert.equal(worst, 0);
  await arrived(page, 'projects');
});
