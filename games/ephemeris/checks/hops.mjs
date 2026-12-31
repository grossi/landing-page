// Nothing that is painted on a world hangs on where fine noise is counted from.
//   node checks/hops.mjs [world 0..6, or sort00..sort15 ...] [--out DIR] [--root FOLDER]
//
// Near the ship a pattern is read at `Site.p`, which counts from a corner of a grid of 512 km (`anchor` in
// src/draw.blood), or a float would be too coarse for it. As the ship goes from one square of the grid to the next
// that corner hops, and the noise, which comes round every 256 lumps, has to be the same again. Here one and the same
// moment is drawn twice, the second time counted from the next corner: nothing may differ. (The frost on the ice of
// the Choir once was another in one frame, twice in a minute of low flight.)
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openGame, serve } from '../tools/browser.mjs';
import { args, finish, option, say } from '../tools/common.mjs';
import { near } from '../tools/planets.mjs';
import { turn } from '../tools/turn.mjs';
import { ripe, stand } from '../tools/views.mjs';

const out = option('--out'), root = option('--root'), DAY = '20261127', W = 960, H = 540;
/** So many of a hundred points may be off by more than 8 of 255. (Sparks in the ice are: a float is coarser far from the corner.) */
const MOST = 0.35;
/** Where to look: latitude, longitude, local km over the ground, heading, pitch. Over land, and under water, sand and ice. */
const SPOTS = [[21.8, -26.9, 3, 90, -14], [-12, 40, 3, 20, -20], [35, 120, 2, 200, -14], [6.5, -4.4, 1.5, 60, -8], [-40, -100, 6, 300, -30]];
/** And on some worlds: over and in the halls under the ice, under the sand, under water by day and by night. */
const MORE = {
  1: [[21.8, -26.9, -3, 90, 20], [-12, 40, -2, 20, 40]],
  2: [[21.8, -26.9, -3, 90, -10], [-12, 40, -2, 20, -10]],
  3: [[45.568, 6.454, 3, 90, -50], [45.568, 6.454, -8, 90, -20], [50.003, 6.255, -7, 90, -20]],
  6: [[6.54, -4.35, -4.2, 60, -20], [8.26, -5.65, -4.2, 60, -6], [4.04, 152.1, -12, 80, 6]],
};
const sorts = Array.from({ length: 16 }, (_, i) => `sort${String(i).padStart(2, '0')}`), asked = args.length ? args : ['0', '1', '2', '3', '4', '5', '6', ...sorts];
if (out) mkdirSync(out, { recursive: true });

/** In the page: the same moment from this corner and from the next along each axis; the most that differs, in percent. */
async function compare([W, H, keep]) {
  const b = window.__EPHEMERIS_BLOOD, r = b.renderer, gl = r.gl, { PLANET, PROGRAM, STRIDE } = await import('/arcade/ephemeris/layout.js');
  const whole = r.render, last = {}, read = () => { const c = new Uint8Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, c); return c; };
  r.render = (d, n, s) => { Object.assign(last, { d: d.slice(0, n * STRIDE), n, s: { ...s } }); whole(d, n, s); };
  b.step(0);
  r.render = whole;
  const shot = (axis) => {
    const d = last.d.slice();
    if (axis !== undefined) for (let at = 0; at < d.length; at += STRIDE) if ((d[at] >= PROGRAM.GROUND && d[at] <= PROGRAM.MOTES && d[at] !== PROGRAM.RINGS && d[at] !== PROGRAM.STAR && d[at] !== PROGRAM.MOON) || d[at] > PROGRAM.EFFECT) { d[at + PLANET.anchor + axis] += 512; d[at + PLANET.eyeAt + axis] -= 512; }
    whole(d, last.n, { ...last.s });
    return { c: read(), url: keep ? document.getElementById('view').toDataURL('image/png') : null };
  };
  shot();
  const a = shot(), again = shot(), off = (c) => { let n = 0; for (let i = 0; i < c.length; i += 4) if (Math.max(Math.abs(c[i] - a.c[i]), Math.abs(c[i + 1] - a.c[i + 1]), Math.abs(c[i + 2] - a.c[i + 2])) > 8) n++; return (n / (W * H)) * 100; };
  const hops = [0, 1, 2].map((axis) => shot(axis));
  return { still: off(again.c), hops: hops.map((h) => off(h.c)), urls: [a.url, ...hops.map((h) => h.url)], error: gl.getError() };
}

await turn(1);
const browser = await launch(), strangers = near(DAY, 4);
const page = await openGame(browser, await serve(root), { size: [W, H], seed: DAY, ready: null });
await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.renderer, null, { timeout: 60000 });
await page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD; b.stop(); b.pin(1); b.exports.eph_start(b.game, -1); });
for (const what of asked) {
  const seen = [];
  for (const [i, spot] of (/^\d$/.test(what) ? SPOTS.concat(MORE[what] ?? []) : [null]).entries()) {
    if (spot) await page.evaluate(([k, spot]) => { const b = window.__EPHEMERIS_BLOOD; b.exports.eph_start(b.game, k); b.exports.eph_park(b.game, k, ...spot); b.fly(20, [], { each: 10 }); }, [Number(what), spot]);
    else { const p = strangers.find((q) => q.sort === what && !q.star) ?? strangers.find((q) => q.sort === what); if (!p || !(await stand(page, p, 'near'))) continue; }
    await ripe(page);
    const got = await page.evaluate(compare, [W, H, !!out]);
    if (out) got.urls.forEach((url, k) => writeFileSync(`${out}/${what}-${i}-${k ? `hop${k}` : 'here'}.png`, Buffer.from(url.split(',')[1], 'base64')));
    seen.push(got);
  }
  const most = Math.max(...seen.flatMap((s) => s.hops)), still = Math.max(...seen.map((s) => s.still));
  say(seen.length > 0 && seen.every((s) => !s.error) && still < 0.02 && most < MOST, `${what}: ${seen.length ? `${most.toFixed(2)}% of the picture is another after a hop (${seen.map((s) => Math.max(...s.hops).toFixed(2)).join(', ')}), ${still.toFixed(2)}% with none` : 'not there'}`);
}
await browser.close();
finish();
