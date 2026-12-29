// A file the page cannot start without does not come: the page starts again once, or says so.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { site } from './setup.mjs';

const { visit } = site(['--disable-webgl']);
const files = readdirSync(new URL('../../dist/assets', import.meta.url));
const needed = {
  'the app': files.find((name) => /^index-.*\.js$/.test(name)),
  react: files.find((name) => /^react-.*\.js$/.test(name)),
  'the stylesheet': files.find((name) => /^index-.*\.css$/.test(name)),
};
const answers = {
  'is missing': { status: 404, contentType: 'text/plain', body: 'NOT_FOUND' },
  'is a page instead': {
    status: 200,
    contentType: 'text/html',
    body: '<!doctype html><div id="root"></div>',
  },
  'breaks off': null,
};
const text = 'This page failed to load. Reload';

/**
 * Visits a page whose `file` fails for as long as `count.until` starts have not
 * passed. `starts` counts how often the page itself was asked for.
 */
async function broken(
  t,
  file,
  until,
  {
    answer = answers['is missing'],
    path = '/projects#hopping-home',
    prepare,
  } = {}
) {
  const count = { starts: 0, until };
  const page = await visit(t, path, 390, 844, 'reduce', {
    prepare: async (page) => {
      page.on(
        'request',
        (request) => request.isNavigationRequest() && count.starts++
      );
      await page.route('**/assets/' + file, (route) => {
        if (count.starts > count.until) return route.continue();
        return answer ? route.fulfill(answer) : route.abort();
      });
      await prepare?.(page);
    },
    started: false,
  });
  return { page, count };
}
const app = (page) =>
  page.locator('main').first().waitFor({ state: 'attached', timeout: 15000 });
const message = (page) => page.getByRole('alert').waitFor({ timeout: 15000 });
const seen = (page) => page.evaluate(() => document.body.innerText.trim());

for (const [name, file] of Object.entries(needed)) {
  for (const [how, answer] of Object.entries(answers)) {
    test(`${name} ${how} at first: the page starts again and works`, async (t) => {
      const { page, count } = await broken(t, file, 1, { answer });
      await app(page);
      assert.equal(count.starts, 2);
      const { pathname, hash } = new URL(page.url());
      assert.equal(pathname + hash, '/projects#hopping-home');
      // Dressed, too.
      assert.equal(
        await page.evaluate(() => getComputedStyle(document.body).margin),
        '0px'
      );
      assert.equal(
        await page.evaluate(() => sessionStorage.getItem('restarted')),
        null
      );
    });

    test(`${name} ${how} for good: one new start, then a message`, async (t) => {
      const { page, count } = await broken(t, file, Infinity, { answer });
      await message(page);
      assert.equal(await seen(page), text);
      // Longer than the wait before a new start.
      await page.waitForTimeout(2500);
      assert.equal(count.starts, 2);
      assert.equal(await seen(page), text);
      assert.equal(new URL(page.url()).hash, '#hopping-home');
      const box = await page.getByRole('alert').boundingBox();
      assert.ok(
        box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y < 844,
        JSON.stringify(box)
      );
      const colors = await page
        .getByRole('link', { name: 'Reload' })
        .evaluate((link) => [
          getComputedStyle(link).color,
          getComputedStyle(document.documentElement).backgroundColor,
        ]);
      assert.deepEqual(colors, ['rgb(255, 255, 255)', 'rgb(3, 38, 46)']);

      // The link keeps the address, and the app starts once the file is back.
      count.until = 0;
      await page.getByRole('link', { name: 'Reload' }).click();
      await app(page);
      assert.equal(count.starts, 3);
      assert.equal(new URL(page.url()).hash, '#hopping-home');
    });
  }
}

test('after a good start the next failure may start again', async (t) => {
  const { page, count } = await broken(t, needed['the app'], 1);
  await app(page);
  assert.equal(count.starts, 2);
  count.until = 3;
  await page.reload();
  await app(page);
  assert.equal(count.starts, 4);
});

test('the message stays until a visitor asks, however often it fails', async (t) => {
  const { page, count } = await broken(t, needed.react, Infinity);
  await message(page);
  await page.getByRole('link', { name: 'Reload' }).click();
  await page.waitForTimeout(2500);
  assert.equal(await seen(page), text);
  assert.equal(count.starts, 3);
});

test('without storage there is no automatic start, only the message', async (t) => {
  const { page, count } = await broken(t, needed['the app'], Infinity, {
    prepare: (page) =>
      page.addInitScript(() =>
        Object.defineProperty(window, 'sessionStorage', {
          get() {
            throw new DOMException('blocked', 'SecurityError');
          },
        })
      ),
  });
  await message(page);
  await page.waitForTimeout(2500);
  assert.equal(count.starts, 1);
  assert.equal(await seen(page), text);
});

test('storage that takes nothing means no automatic start either', async (t) => {
  const { page, count } = await broken(t, needed['the app'], Infinity, {
    prepare: (page) =>
      page.addInitScript(() => {
        Storage.prototype.setItem = () => {
          throw new DOMException('full', 'QuotaExceededError');
        };
      }),
  });
  await message(page);
  await page.waitForTimeout(2500);
  assert.equal(count.starts, 1);
});

for (const when of ['before', 'after']) {
  test(`a visitor who goes offline ${when} the file fails keeps the page and gets the message`, async (t) => {
    const { page, count } = await broken(t, needed['the app'], Infinity, {
      prepare: (page) =>
        when === 'before' &&
        page.addInitScript(() =>
          Object.defineProperty(navigator, 'onLine', { get: () => false })
        ),
    });
    if (when === 'after') await page.context().setOffline(true);
    await message(page);
    await page.waitForTimeout(2500);
    assert.equal(count.starts, 1);
    assert.equal(await seen(page), text);
  });
}

test('Back and Forward go where they went before the new start', async (t) => {
  const { page, count } = await broken(t, needed['the app'], 0, {
    path: '/blog',
  });
  await app(page);
  const length = await page.evaluate(() => history.length);
  count.until = 2;
  await page.goto('/projects#murmur');
  await app(page);
  assert.equal(count.starts, 3);
  assert.equal(await page.evaluate(() => history.length), length + 1);
  await page.goBack();
  await app(page);
  assert.equal(new URL(page.url()).pathname, '/blog');
  await page.goForward();
  await app(page);
  assert.equal(page.url().split('/').at(-1), 'projects#murmur');
});

test('a normal visit starts once and shows no message', async (t) => {
  const { page, count } = await broken(t, needed['the app'], 0);
  await app(page);
  await page.waitForTimeout(2500);
  assert.equal(count.starts, 1);
  assert.equal(await page.getByRole('alert').count(), 0);
});

test('a chunk that comes when the browser asks again needs no new start', async (t) => {
  let asked = 0;
  const { page, count } = await broken(t, 'nothing', 0, {
    prepare: (page) =>
      page.route('**/assets/' + needed.react, (route) =>
        asked++ ? route.continue() : route.abort()
      ),
  });
  await app(page);
  await page.waitForTimeout(2500);
  assert.equal(count.starts, 1);
});

for (const hangs of [false, true]) {
  // Safari would take the failed chunk from its memory in the new start, too.
  test(`before a new start the chunk is asked for past the cache${hangs ? ', but not waited for forever' : ''}`, async (t) => {
    const fresh = [];
    const { page, count } = await broken(t, needed['the app'], 1, {
      prepare: (page) =>
        page.route('**/assets/' + needed.react, (route) => {
          // Asked for by the page's own script, not by a tag or an import.
          if (route.request().resourceType() !== 'fetch')
            return route.continue();
          fresh.push(route.request().url());
          if (!hangs) return route.continue();
        }),
    });
    await app(page);
    assert.equal(count.starts, 2);
    assert.equal(fresh.length, 1);
  });
}

for (const [when, add] of [
  [
    'before the app',
    () =>
      document.addEventListener('readystatechange', window.addForeign, {
        once: true,
      }),
  ],
  [
    'after the app',
    () => addEventListener('load', () => setTimeout(window.addForeign, 500)),
  ],
]) {
  test(`what an extension adds ${when} and does not load is not the page’s failure`, async (t) => {
    const { page, count } = await broken(t, 'nothing', 0, {
      prepare: async (page) => {
        await page.route('https://extension.test/**', (route) => route.abort());
        await page.addInitScript(() => {
          window.addForeign = () => {
            const script = document.createElement('script');
            script.type = 'module';
            script.src = 'https://extension.test/a.js';
            const sheet = document.createElement('link');
            sheet.rel = 'stylesheet';
            sheet.href = 'https://extension.test/a.css';
            document.head.prepend(script, sheet);
          };
        });
        await page.addInitScript(add);
      },
    });
    await app(page);
    // Long enough for two more starts.
    await page.waitForTimeout(6000);
    assert.equal(count.starts, 1);
    assert.equal(await page.getByRole('alert').count(), 0);
  });
}

test('a stylesheet whose failure is reported late still means one new start', async (t) => {
  // Firefox may run the app before it reports the stylesheet.
  const { page, count } = await broken(t, needed['the stylesheet'], Infinity, {
    prepare: (page) =>
      page.addInitScript(() =>
        addEventListener(
          'error',
          (event) => {
            const { target } = event;
            if (target.rel !== 'stylesheet' || target.late) return;
            event.stopImmediatePropagation();
            target.late = true;
            setTimeout(() => target.dispatchEvent(new Event('error')), 400);
          },
          true
        )
      ),
  });
  await message(page);
  await page.waitForTimeout(3500);
  assert.equal(count.starts, 2);
  assert.equal(await seen(page), text);
  assert.equal(await page.locator('main').count(), 0);
});

test('the site starts where inline scripts are blocked', async (t) => {
  const { page, count } = await broken(t, 'nothing', 0, {
    prepare: (page) =>
      page.route('**/projects', async (route) => {
        const response = await route.fetch();
        await route.fulfill({
          response,
          headers: {
            ...response.headers(),
            'content-security-policy': "script-src 'self'",
          },
        });
      }),
  });
  await app(page);
  assert.equal(await page.evaluate(() => 'styled' in window), false);
  assert.equal(count.starts, 1);
});

test('a visitor who starts to leave but stays gets the message', async (t) => {
  let left = false;
  const { page } = await broken(t, needed['the app'], Infinity, {
    prepare: async (page) => {
      // An answer that keeps the page, as a download does.
      await page.route('**/download', (route) =>
        route.fulfill({ status: 204 })
      );
      await page.route('**/assets/' + needed.react, async (route) => {
        if (route.request().resourceType() !== 'fetch') return route.continue();
        left = true;
        await page.evaluate(() => {
          location.href = '/download';
        });
        await route.continue();
      });
    },
  });
  await message(page);
  assert.equal(left, true);
  assert.equal(await seen(page), text);
});
