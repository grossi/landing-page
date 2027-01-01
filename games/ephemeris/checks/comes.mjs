// What is solid in space comes in a grain at a time, in its own light.
//   node checks/comes.mjs [--root FOLDER] [--out DIR]
//
// A flight through open space stops wherever rocks, slabs or a wreck are in the picture, and that moment is drawn again:
// without them, with all of them, and as if their sector had only just come (`alpha`). In that last one every point
// is what is behind them or what they are themselves, so many of a hundred of each: nothing darker, nothing lighter.
// (They once came up out of black, all there from the first picture: before a bright cloud they were holes in the sky.)
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openGame, serve } from '../tools/browser.mjs';
import { finish, option, say } from '../tools/common.mjs';
import { turn } from '../tools/turn.mjs';

const root = option('--root'), out = option('--out'), W = 1280, H = 720;
/** How much of them is there; so many of a hundred points may be neither (one rock is seen through another), and so far off may the share be. */
const SHARES = [0.08, 0.5, 0.92], NEITHER = 8, OFF = 0.07;
/** A wreck is a hull seen from near by: through the holes in its near side there is its far one, which counts as neither. */
const HULL = 2.5;
if (out) mkdirSync(out, { recursive: true });

async function look([W, H, SHARES, keep]) {
  const b = window.__EPHEMERIS_BLOOD, r = b.renderer, gl = r.gl, { HEAD, PROGRAM, STRIDE } = await import('/arcade/ephemeris/layout.js');
  const KINDS = { rocks: PROGRAM.ROCK, slabs: PROGRAM.SLAB, 'a wreck': PROGRAM.CRAFT }, whole = r.render, last = {}, found = {};
  const picture = (d, n) => { whole(d, n, { ...last.s }); const c = new Uint8Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, c); return { c, url: keep ? document.getElementById('view').toDataURL('image/png') : null }; };
  const apart = (a, c, i) => Math.max(Math.abs(a[i] - c[i]), Math.abs(a[i + 1] - c[i + 1]), Math.abs(a[i + 2] - c[i + 2]));
  const list = () => { r.render = (d, n, s) => Object.assign(last, { d: d.slice(0, n * STRIDE), n, s: { ...s } }); b.step(0); r.render = whole; };
  // (by chance none may come near: after that it goes to the nearest there is of what is still wanted, nearer and nearer, and
  // stands still there)
  const go = (km, ship) => {
    const wanted = Object.entries(KINDS).find(([name]) => !found[name])[1], p = b.module.debug(b.game).p;
    let near = null;
    for (let at = 0; at < last.d.length; at += STRIDE) if (last.d[at] === wanted) { const to = [0, 1, 2].map((i) => last.d[at + HEAD.place + i] - ship[i]); if (!near || Math.hypot(...to) < Math.hypot(...near)) near = to; }
    if (!near) return false;
    const far = Math.hypot(...near), there = p.map((v, i) => v + near[i]);
    b.exports.eph_warp(b.game, ...there.map((v, i) => v - (near[i] / far) * km), ...there);
    return true;
  };
  b.exports.eph_start(b.game, -1);
  let ship = [0, 0, 0];
  for (let k = 0; k < 130 && Object.keys(found).length < 3; k++) {
    const went = k >= 90 && go([400, 250, 160, 100, 60, 40, 25, 16][(k - 90) % 8], ship);
    ship = b.fly(went ? 120 : 60, went ? [0, 0, 0, 1] : [0.12 * Math.sin(k / 5), 0.08 * Math.cos(k / 7), 1], { each: 20 }).ship;
    list();
    for (const [name, id] of Object.entries(KINDS)) {
      const mine = (at) => last.d[at] === id && last.d[at + HEAD.alpha] > 0.99, those = [];
      for (let at = 0; at < last.d.length; at += STRIDE) if (mine(at)) those.push(at);
      if (found[name] || !those.length) continue;
      const rest = new Float32Array(last.d.length);
      let n = 0;
      for (let at = 0; at < last.d.length; at += STRIDE) if (!mine(at)) rest.set(last.d.subarray(at, at + STRIDE), n++ * STRIDE);
      const all = picture(last.d, last.n), none = picture(rest, n), spots = [];
      for (let i = 0; i < all.c.length; i += 4) if (apart(all.c, none.c, i) > 24) spots.push(i);
      if (spots.length < 400) continue;
      found[name] = { at: k, spots: spots.length, shares: SHARES.map((share) => {
        const d = last.d.slice();
        for (const at of those) d[at + HEAD.alpha] = share;
        const part = picture(d, last.n);
        let there = 0, neither = 0;
        for (const i of spots) { const a = apart(part.c, all.c, i), c = apart(part.c, none.c, i); if (Math.min(a, c) > 10) neither++; else if (a < c) there++; }
        return { share, there: there / spots.length, neither: (neither / spots.length) * 100, url: part.url };
      }) };
    }
  }
  return { found, error: gl.getError() };
}

await turn(1);
const browser = await launch(), page = await openGame(browser, await serve(root), { size: [W, H], seed: '20270104' });
await page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD; b.stop(); b.pin(1); });
const { found, error } = await page.evaluate(look, [W, H, SHARES, !!out]);
say(!error, 'no error of the GPU');
for (const name of ['rocks', 'slabs', 'a wreck']) {
  const it = found[name], room = name === 'a wreck' ? HULL : 1;
  say(!!it && it.shares.every((s) => s.neither < NEITHER * room && Math.abs(s.there - s.share) < OFF * room), it ? `${name}, ${it.spots} points: ${it.shares.map((s) => `${(s.there * 100).toFixed(0)}% of them there where ${(s.share * 100).toFixed(0)} are meant, ${s.neither.toFixed(1)}% neither they nor the sky`).join('; ')}` : `${name}: none met`);
  if (out && it) it.shares.forEach((s) => writeFileSync(`${out}/${name.replace(' ', '-')}-${s.share}.png`, Buffer.from(s.url.split(',')[1], 'base64')));
}
await browser.close();
finish();
