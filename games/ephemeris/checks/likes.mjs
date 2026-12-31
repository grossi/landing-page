// The large things of the likes of home worlds (src/worlds/9_likes.blood) are seen from afar, and are there all the way
// as one burns straight at one: from beyond 200 km a list of them is drawn, nearer the world draws each itself.
//   node checks/likes.mjs [planet:model ...]     KHERHO-4:0 is the first of the models of its world, on the day below
import { launch, openGame, serve } from '../tools/browser.mjs';
import { args, finish, say } from '../tools/common.mjs';
import { near } from '../tools/planets.mjs';
import { turn } from '../tools/turn.mjs';

const DAY = '20261231', FROM = 28; // LIKE_FROM
const FAR = 420, NEAR = 130; // km
/** So much of what it takes of the picture where that is the most, each time reckoned to one distance: less, and it is not all there. */
const LEAST = 0.4;
const wanted = args.length ? args : ['KHERHO-4:0', 'KHERHO-4:1', 'RHORHO-2:2', 'CALZEPH-1:3', 'ORADUV-3:0', 'ORADUV-3:1', 'MIRVEL-6:2', 'MIRVEL-6:3'];

await turn(1);
const all = near(DAY, 4), browser = await launch(), page = await openGame(browser, await serve(), { size: [1120, 630], seed: DAY });
await page.addStyleTag({ content: '.eph-flight, .eph-menu, .eph-shade { display: none !important; }' });
for (const name of wanted) {
  const [planet, model] = name.split(':'), p = all.find((q) => q.name === planet);
  const told = await page.evaluate(async ({ p, first, FAR, NEAR }) => {
    const b = window.__EPHEMERIS_BLOOD, e = b.exports, g = b.game, gl = b.renderer.gl, STRIDE = 112, SCENERY = 16, HULL = [30, 31, 32];
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)), unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
    const find = () => JSON.parse(b.text(2)).find((q) => q.name === p.name) ?? p, k = Math.min(1, p.radius / 620);
    const mine = (d, at) => d[at] === SCENERY && ((d[at + 1] >= first && d[at + 1] < first + 4) || (d[at + 6] > 0 && d[at + 1] === first - 512 + 384));
    b.stop();
    b.pin(1);
    e.eph_start(g, -1);
    e.eph_warp(g, p.x + p.radius * 3, p.y, p.z, p.x, p.y, p.z);
    b.fly(3, [], { each: 1 });
    // one of them by day, and on a Sea where the water stands as usual
    const q0 = find(), star = JSON.parse(b.text(2)).find((x) => x.name === p.star), sun = star ? unit([star.x - q0.x, star.y - q0.y, star.z - q0.z]) : [-0.790231, 0.597492, 0.134917];
    const t = unit(Math.abs(sun[1]) < 0.9 ? [-sun[2], 0, sun[0]] : [0, sun[2], -sun[1]]), u = [sun[1] * t[2] - sun[2] * t[1], sun[2] * t[0] - sun[0] * t[2], sun[0] * t[1] - sun[1] * t[0]];
    let it = null;
    for (let i = 0; i < 200 && !it; i++) {
      const r = 0.3 + 0.0045 * i, a = i * 2.4, way = unit(sun.map((c, j) => c * Math.cos(r) + (t[j] * Math.cos(a) + u[j] * Math.sin(a)) * Math.sin(r))), q = find();
      e.eph_warp(g, ...[q.x, q.y, q.z].map((c, j) => c + way[j] * (p.radius + 40 * k)), q.x, q.y, q.z);
      b.fly(3, [], { each: 1 });
      const { count } = b.module.frame(g, 0, innerWidth, innerHeight, Array(9).fill(0)), d = b.module.list(g, count).slice(), s = b.fly(1, [], { dt: 0, each: 9 }), eye = b.module.debug(g).p.map((c, j) => c - s.ship[j]), c = find();
      if (s.altitude / s.scale < (p.make % 16 === 6 ? 36 : 22)) continue;
      for (let at = 0; at < d.length && !it; at += STRIDE) if (mine(d, at) && !(d[at + 6] > 0)) it = { foot: eye.map((v, j) => v + d[at + 20 + j] - [c.x, c.y, c.z][j]), up: unit(Array.from(d.subarray(at + 12, at + 15))), aft: unit(Array.from(d.subarray(at + 16, at + 19))) };
    }
    if (!it) return null;
    const draw = b.renderer.render;
    let kept = null;
    const paint = ([d, n, s], without) => { const out = d.slice(); let m = 0; for (let at = 0; at < n * STRIDE; at += STRIDE) if (!HULL.includes(d[at]) && !(without && mine(d, at))) out.set(d.subarray(at, at + STRIDE), m++ * STRIDE); draw(out, m, s); };
    b.renderer.render = (d, n, s) => { kept = [d.slice(0, n * STRIDE), n, s]; paint(kept, false); };
    const put = (far) => { const c = find(), on = (y, z) => [c.x, c.y, c.z].map((v, j) => v + it.foot[j] + k * (it.up[j] * y + it.aft[j] * z)); e.eph_warp(g, ...on(far * 0.6, far * 0.8), ...on(10, 0)); b.fly(2, [], { dt: 0, each: 1 }); b.step(0); };
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, box = [Math.floor(W * 0.38), Math.floor(H * 0.3), Math.floor(W * 0.24), Math.floor(H * 0.4)], size = box[2] * box[3] * 4;
    const look = () => { const px = new Uint8Array(size); gl.readPixels(...box, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
    put(FAR);
    await wait(600);
    for (let i = 0; i < 100; i++) { b.step(0); await wait(20); }
    // how many pixels change without it, at one distance after another, as fast as one burns
    const steps = [];
    for (let far = FAR; far > NEAR; far *= 0.97) {
      put(far);
      await wait(40);
      b.step(0);
      const a = look();
      paint(kept, true);
      const c = look();
      let n = 0;
      for (let i = 0; i < size; i += 4) if (Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]) > 24) n++;
      steps.push([far, n]);
    }
    b.renderer.render = draw;
    return steps;
  }, { p, first: 2000000 + (p.make % 16) * 2048 + 512 + (FROM + Number(model)) * 4, FAR, NEAR });
  if (!told) { say(false, `${name}: none found by day`); continue; }
  // reckoned to one distance: it takes the more the nearer one is, by the square
  const share = told.map(([far, n]) => [far, n * far * far]), most = [...share].sort((a, b) => a[1] - b[1])[Math.floor(share.length * 0.8)][1], [at, least] = share.reduce((a, c) => (c[1] < a[1] ? c : a));
  say(most > 0 && least > LEAST * most, `${name}: ${told[0][1]} pixels of it from ${FAR} km, ${told.at(-1)[1]} from ${told.at(-1)[0].toFixed(0)}; ${told.length} looks on the way, at the least ${((100 * least) / (most || 1)).toFixed(0)}% of what it should take, at ${at.toFixed(0)} km`);
}
await browser.close();
finish();
