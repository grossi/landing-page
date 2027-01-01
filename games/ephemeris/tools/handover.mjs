// The way down to each world, watched for jumps: where the tiles take over from
// the ball seen from space, and where one layer of the sky takes over from another.
//   node tools/handover.mjs [OUT_DIR] [world ...]     a world is 0 to 6, or a planet beyond home: sort07, pair07, like3, giant, or its name on 20261127
// Flies straight down from 1.1 radii to 0.1 and compares each frame with the one
// before. A frame that changes much more than those round it is something that
// popped. With OUT_DIR it keeps the worst pair of each world, and the pair at the switch.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, openGame, serve } from './browser.mjs';
import { WORLDS, args } from './common.mjs';
import { wellOf } from './hall.mjs';
import { near } from './planets.mjs';
import { turn } from './turn.mjs';

/** The most a frame may change beyond the frames round it, of 255, in any of
 *  16 x 9 parts of the picture: where the tiles take over, and anywhere else. */
export const SWITCH = 3, JUMP = 8;

/** Flies down to `kind` in `page`. Says how far the worst frame stood out, where, and how far the one at the switch did. */
export const descend = (page, kind, keep = false, beyond = null, bare = false) => page.evaluate(async ([kind, name, keep, beyond, bare]) => {
  const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b, gl = b.renderer.gl, view = document.getElementById('view');
  b.stop();
  // at one sharpness, however busy the machine
  b.pin(1);
  // (beyond home the ship is lit by another star once it is near, and that is not what this is about: it is left out)
  const draw = (b.draw ??= b.renderer.render), SHIP = [30, 31, 32], STRIDE = 112;
  b.renderer.render = !beyond ? draw : (d, n, s) => {
    const kept = new Float32Array(d.length);
    let k = 0;
    // (`bare`: without the pillars of a giant's hall. One that slides past near the lens changes much of the picture, and is no jump)
    const pillar = (i) => bare && d[i] === 16 && d[i + 1] >= 2000000 + 8 * 2048 && d[i + 1] < 2000000 + 9 * 2048;
    for (let i = 0; i < n * STRIDE; i += STRIDE) if (!SHIP.includes(d[i]) && !pillar(i)) kept.set(d.subarray(i, i + STRIDE), k++ * STRIDE);
    draw(kept, k, s);
  };
  // where the sun stands on its left and the day side fills the picture
  if (!beyond) e.eph_start(game, -1);
  b.step(0);
  if (beyond) { e.eph_warp(game, beyond.x + 4 * beyond.radius, beyond.y, beyond.z, beyond.x, beyond.y, beyond.z); b.fly(4); }
  const all = JSON.parse(b.text(2)), far = (p) => (beyond ? Math.hypot(p.x - beyond.x, p.y - beyond.y, p.z - beyond.z) : 0);
  const at = all.filter((p) => p.name === name).sort((p, q) => far(p) - far(q))[0], star = beyond && all.find((p) => p.name === beyond.star);
  const to = star ? [star.x - at.x, star.y - at.y, star.z - at.z] : beyond ? [-0.790231, 0.597492, 0.134917] : [-at.x, -at.y, -at.z], n = Math.hypot(...to);
  const sun = to.map((v) => v / n), from = [sun[0] - 0.45 * sun[2], sun[1] + 0.35, sun[2] + 0.45 * sun[0]], m = Math.hypot(...from);
  const way = from.map((v) => v / m), pos = (k) => [at.x, at.y, at.z].map((c, i) => c + way[i] * at.radius * k);
  const w = view.width, h = view.height, px = [new Uint8Array(w * h * 4), new Uint8Array(w * h * 4)], out = [];
  const look = (into) => gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, into);
  const heights = [];
  for (let k = 1.1; k > 0.1; k *= 0.988) heights.push(k);
  let held = null, worst = null, swap = null, was = false;
  e.eph_warp(game, ...pos(2.1), at.x, at.y, at.z);
  for (let i = 0; i < 40; i++) b.step(0);
  // (its fine skin may only now be coming in)
  for (let i = 0; beyond && i < 200 && !(b.whole() && i > 15); i++) { b.step(0); await new Promise((r) => setTimeout(r, 60)); }
  for (const [i, k] of heights.entries()) {
    // the planet moves on its way too, so each step is aimed anew, with the clocks held
    e.eph_warp(game, ...pos(1 + k), at.x, at.y, at.z);
    // (what stands there is made anew after each warp, and a ship that flies has it long before)
    b.fly(80, [], { dt: 0, each: 80 });
    b.step(0);
    b.step(0);
    look(px[i & 1]);
    // which world's tiles are drawn: a neighbour's, it may be, until this one is nearer
    const down = b.fly(1, [], { dt: 0 }).kind === kind;
    if (i) {
      const [p, q] = [px[i & 1], px[1 - (i & 1)]], sum = new Float64Array(144), many = new Float64Array(144);
      for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
        const o = (y * w + x) * 4, c = Math.floor((y * 9) / h) * 16 + Math.floor((x * 16) / w);
        sum[c] += Math.abs(p[o] - q[o]) + Math.abs(p[o + 1] - q[o + 1]) + Math.abs(p[o + 2] - q[o + 2]);
        many[c]++;
      }
      out.push({ k, parts: Array.from(sum, (s, c) => s / many[c] / 3), swap: down !== was });
    }
    if (keep) { const url = view.toDataURL(); out.length && (out.at(-1).pair = [held, url]); held = url; }
    was = down;
  }
  // how far each frame stands out from the four round it, part by part
  out.forEach((f, i) => {
    const round = [i - 2, i - 1, i + 1, i + 2].filter((j) => out[j]);
    f.jump = Math.max(...f.parts.map((v, c) => v - Math.max(...round.map((j) => out[j].parts[c]))));
    if (!worst || f.jump > worst.jump) worst = f;
    if (f.swap) swap = f;
  });
  const said = (f) => f && { k: f.k, jump: f.jump, pair: f.pair };
  return { worst: said(worst), swap: said(swap) };
}, [kind, beyond?.name ?? WORLDS[kind], keep, beyond, bare]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [out, ...only] = args;
  await turn(1);
  const browser = await launch(), page = await openGame(browser, await serve(), { size: [1120, 630] });
  await page.addStyleTag({ content: '.eph-flight, .eph-menu, .eph-shade { display: none !important; }' });
  if (out) mkdirSync(out, { recursive: true });
  let bad = 0;
  for (const which of only.length ? only : WORLDS.keys()) {
    const beyond = /^\d$/.test(which) ? null : near('20261127', 4).find((p) => p.sort === which || p.name === which), kind = beyond ? beyond.make % 16 : Number(which);
    if (beyond) {
      // its shaders and its things first
      await page.evaluate((p) => { const b = window.__EPHEMERIS_BLOOD; b.release(); b.exports.eph_start(b.game, -1); b.exports.eph_warp(b.game, p.x + 2 * p.radius, p.y, p.z, p.x, p.y, p.z); b.stop(); b.fly(4); }, beyond);
      await page.waitForFunction(() => { const b = window.__EPHEMERIS_BLOOD; b.renderer.warm(8); b.step(0); return b.whole(); }, null, { timeout: 60000, polling: 50 });
    }
    let { worst, swap } = await descend(page, kind, !!out, beyond), also = '';
    const jumps = () => !swap || swap.jump > SWITCH || worst.jump > JUMP;
    // (pillars are looked at by themselves: checks/likes.mjs)
    if (jumps() && beyond && /^(pillars|lanterns)$/.test(wellOf(beyond)?.kind)) { also = `, and ${worst.jump.toFixed(1)} at ${worst.k.toFixed(2)} with the pillars that go by`; ({ worst, swap } = await descend(page, kind, !!out, beyond, true)); }
    const over = jumps();
    bad += over;
    console.log(`world ${which}: at the switch ${swap?.jump.toFixed(1)}, worst ${worst.jump.toFixed(1)} at ${worst.k.toFixed(2)} radii${also}${over ? '   jumps' : ''}`);
    for (const [f, what] of [[worst, 'worst'], [swap, 'switch']]) f?.pair?.forEach((u, i) => u && writeFileSync(`${out}/${which}-${what}-${'ab'[i]}.png`, Buffer.from(u.split(',')[1], 'base64')));
  }
  await browser.close();
  process.exit(bad ? 1 : 0);
}
