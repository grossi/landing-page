// How long the first draw of each shader takes, with shaders that no machine has kept from last time:
//   node tools/first.mjs [URL]
// Lists the longest, and those that are made behind a flight (LIGHT in web/choice.js) but take too long for it.
// Run it on a machine that is quiet, and more than once: one draw is easily held up by something else.
import { drawn, launch, openGame, serve } from './browser.mjs';
import { args, finish, say } from './common.mjs';
import { turn } from './turn.mjs';

/** The longest that a first draw behind a flight may take, ms: with the frame it falls in that stays under 50 or so. */
const MOST = 40;
await turn(2);
const url = args[0] ?? await serve(), browser = await launch(), salt = `s${Date.now().toString(36)}`;
/** One at a time, each waited for; and a name in each that nobody has seen. */
const watched = async (route) => {
  const res = await route.fetch();
  let text = await res.text();
  const put = (a, b) => { if (!text.includes(a)) throw new Error(`programs.js has changed: no ${a}`); text = text.replace(a, b); };
  put('prologue(text))', `prologue(text) + (type === gl.FRAGMENT_SHADER ? '#define pixel pixel_${salt}\\n' : ''))`);
  put(text.match(/\.slice\(0, side \? most : .+\);/)?.[0] ?? '.slice(0, side ? most : ...)', '.slice(0, 1);');
  put('for (const p of trying) rehearse(p);', 'for (const p of trying) { const t = performance.now(); rehearse(p); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); (window.__first ??= []).push([p.key, performance.now() - t, p.light]); }');
  await route.fulfill({ response: res, body: text });
};
const page = await openGame(browser, url, { ready: drawn, before: (page) => page.route('**/programs.js', watched) });
await page.waitForFunction(() => window.__EPHEMERIS_BLOOD.renderer.has(), null, { timeout: 90000, polling: 100 });
const all = (await page.evaluate(() => window.__first)).sort((a, b) => b[1] - a[1]), sum = (list) => (list.reduce((a, [, ms]) => a + ms, 0) / 1000).toFixed(1);
const light = all.filter(([,, l]) => l), heavy = all.filter(([,, l]) => !l), told = (list) => list.map(([key, ms]) => `${key} ${ms.toFixed(0)}`).join(', ');
console.log(`${heavy.length} before a flight, ${sum(heavy)} s: ${told(heavy.slice(0, 12))} ...`);
console.log(`${light.length} behind it, ${sum(light)} s: ${told(light.slice(0, 12))} ...`);
const slow = light.filter(([, ms]) => ms > MOST);
say(!slow.length, `no first draw behind a flight takes over ${MOST} ms${slow.length ? `: ${told(slow)}` : ''}`);
const quick = heavy.filter(([, ms]) => ms < 14);
if (quick.length) console.log(`these might be light: ${told(quick)}`);
await browser.close();
finish();
