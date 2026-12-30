// The way down to each world, watched for jumps: where the tiles take over from
// the ball seen from space, and where one layer of the sky takes over from another.
//   node tools/handover.mjs [OUT_DIR] [world ...]
// Flies straight down from 1.1 radii to 0.1 and compares each frame with the one
// before. A frame that changes much more than those round it is something that
// popped. With OUT_DIR it keeps the worst pair of each world, and the pair at the switch.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch, openGame, serve } from './browser.mjs';
import { WORLDS, args } from './common.mjs';
import { turn } from './turn.mjs';

/** The most a frame may change beyond the frames round it, of 255, in any of
 *  16 x 9 parts of the picture: where the tiles take over, and anywhere else. */
export const SWITCH = 3, JUMP = 8;

/** Flies down to `kind` in `page`. Says how far the worst frame stood out, where, and how far the one at the switch did. */
export const descend = (page, kind, keep = false) => page.evaluate(([kind, name, keep]) => {
  const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b, gl = b.renderer.gl, view = document.getElementById('view');
  b.stop();
  // at one sharpness, however busy the machine
  b.pin(1);
  // where the sun stands on its left and the day side fills the picture
  e.eph_start(game, 1, -1);
  b.step(0);
  const at = JSON.parse(b.text(4)).find((p) => p.name === name), n = Math.hypot(at.x, at.y, at.z);
  const sun = [-at.x / n, -at.y / n, -at.z / n], from = [sun[0] - 0.45 * sun[2], sun[1] + 0.35, sun[2] + 0.45 * sun[0]], m = Math.hypot(...from);
  const way = from.map((v) => v / m), pos = (k) => [at.x, at.y, at.z].map((c, i) => c + way[i] * at.radius * k);
  const w = view.width, h = view.height, px = [new Uint8Array(w * h * 4), new Uint8Array(w * h * 4)], out = [];
  const look = (into) => gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, into);
  const heights = [];
  for (let k = 1.1; k > 0.1; k *= 0.988) heights.push(k);
  let held = null, worst = null, swap = null, was = false;
  e.eph_warp(game, ...pos(2.1), at.x, at.y, at.z);
  for (let i = 0; i < 40; i++) b.step(0);
  for (const [i, k] of heights.entries()) {
    // the planet moves on its way too, so each step is aimed anew, with the clocks held
    e.eph_warp(game, ...pos(1 + k), at.x, at.y, at.z);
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
}, [kind, WORLDS[kind], keep]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [out, ...only] = args;
  await turn(1);
  const browser = await launch(), page = await openGame(browser, await serve(), { size: [1120, 630] });
  await page.addStyleTag({ content: '.eph-flight, .eph-menu, .eph-shade { display: none !important; }' });
  if (out) mkdirSync(out, { recursive: true });
  let bad = 0;
  for (const kind of only.length ? only.map(Number) : WORLDS.keys()) {
    const { worst, swap } = await descend(page, kind, !!out);
    const over = !swap || swap.jump > SWITCH || worst.jump > JUMP;
    bad += over;
    console.log(`world ${kind}: at the switch ${swap?.jump.toFixed(1)}, worst ${worst.jump.toFixed(1)} at ${worst.k.toFixed(2)} radii${over ? '   jumps' : ''}`);
    for (const [f, what] of [[worst, 'worst'], [swap, 'switch']]) f?.pair?.forEach((u, i) => u && writeFileSync(`${out}/${kind}-${what}-${'ab'[i]}.png`, Buffer.from(u.split(',')[1], 'base64')));
  }
  await browser.close();
  process.exit(bad ? 1 : 0);
}
