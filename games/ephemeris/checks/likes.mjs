// The large things of the likes of home worlds (src/worlds/9_likes.blood), and what stands along the long things of the bare
// planets (src/worlds/7_long.blood) and the pillars under the clouds of giants (src/worlds/8_hall.blood), are seen from afar, and are there all the way
// as one burns straight at one: from beyond 200 km a list of them is drawn, nearer the world draws each itself.
//   node checks/likes.mjs [planet:model ...]     KHERHO-4:0 is the first of the models of its world, on the day below
import { launch, openGame, serve } from '../tools/browser.mjs';
import { args, finish, say } from '../tools/common.mjs';
import { pillarsOf, wellOf } from '../tools/hall.mjs';
import { longTold } from '../tools/long.mjs';
import { near } from '../tools/planets.mjs';
import { turn } from '../tools/turn.mjs';

const DAY = '20261231', FROM = 124, LONG_FROM = 112, HALL_FROM = 96, TREE = 32; // LIKE_FROM, LONG_FROM and LANTERN_FROM (from 16 on those are pillars, and 32 is the tree of a dark giant: src/worlds/8_dark.blood)
const FAR = 420, NEAR = 150; // km
/** What it takes of the picture, each time reckoned to one distance: never less than so much of the most (from afar thin parts
 *  count for more than they are, since each pixel that one touches counts), and over four looks, a tenth of the way, it gains no more than so much. */
const LEAST = 0.4, GAIN = 1.5;
/** So much a pixel has to differ without it, of 765. It is one moment drawn twice, and may be little: in haze of its own tone a thing is hard to see, and is there all the same. */
const FINE = 10;
/** How one comes in, up and along: steeply, and so low that one is some 50 km up at 200: what goes by the angle it is seen at is gone there. */
// (a covered way lies under its rim: from so low nothing of it is to be seen)
const WAYS = { steeply: [0.6, 0.8], low: [0.1, 0.995] };
/** A pillar under the clouds of a giant is come at under them, level, at half its height: from over them one does not see it. */
const UNDER = { 'under the clouds': null };
const wanted = args.length ? args : ['KHERHO-4:0', 'KHERHO-4:1', 'RHORHO-2:2', 'CALZEPH-1:3', 'ORADUV-3:0', 'ORADUV-3:1', 'MIRVEL-6:2', 'MIRVEL-6:3', 'ALKSEN-2:0', 'VELIMB-4:1', 'RHOSEN-8:2', 'RHOSEN-8:3', 'KHEDUV-4:0', 'KHEDUV-4:1', 'KHEMIR-3:2', 'KHEMIR-3:3', 'MIRZEPH-3:0', 'MIRZEPH-3:5', 'CALTAU-1:6', 'TAUIMB-3:7', 'CALVEL-1:3', 'CALVEL-1:9', 'CALZEPH-6:5', 'CALVEL-1:10', 'ORADUV-7:11', 'ORAIMB-7:19', 'SENSEN-1:22', 'ZEPHDUV-2:27', 'ALKORA-5:16', 'TAUMIR-2:6', 'TAUMIR-2:15', 'VELIMB-1:2', 'VELIMB-1:0', 'VELIMB-1:3', 'TAUKHE-4:5', 'VELVEL-2:2', 'VELMIR-2:4', 'CALMIR-2:10', 'VELMIR-2:11', 'KHEKHE-2:0', 'KHEKHE-2:2', 'MIRZEPH-1:1', 'MIRZEPH-1:4', 'CALORA-2:3', 'ORAVEL-6:32'];

await turn(1);
const all = near(DAY, 4), browser = await launch(), page = await openGame(browser, await serve(), { size: [1120, 630], seed: DAY });
await page.addStyleTag({ content: '.eph-flight, .eph-menu, .eph-shade { display: none !important; }' });
for (const name of wanted) {
  const [planet, model] = name.split(':'), p = all.find((q) => q.name === planet);
  // (of a long thing it is known where each stands: in the planet's own frame, local km)
  const giant = p?.make % 16 === 8, tree = giant && Number(model) === TREE, pillar = giant && !tree, sunk = p?.make % 16 === 7 && longTold(p)?.kind === 3, stands = p?.make % 16 === 7 || giant ? (giant ? pillarsOf(p) : longTold(p)?.things ?? []).filter((t) => t.model === Number(model)) : null;
  if (!p || stands?.length === 0) { say(false, `${name}: ${p ? 'nothing that stands there has that model' : 'no such planet near home'}`); continue; }
  const told = await page.evaluate(async ({ p, first, FAR, NEAR, WAYS, FINE, stands, deck, glows }) => {
    const b = window.__EPHEMERIS_BLOOD, e = b.exports, g = b.game, gl = b.renderer.gl, STRIDE = 112, SCENERY = 16, HULL = [30, 31, 32];
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)), unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); };
    const find = () => JSON.parse(b.text(2)).find((q) => q.name === p.name) ?? p, k = Math.min(1, p.radius / 620);
    const mine = (d, at) => d[at] === SCENERY && ((d[at + 1] >= first && d[at + 1] < first + 4) || (d[at + 6] > 0 && d[at + 1] === first - 512 + (glows ? -60 : 384 - 96 * 4)));
    b.stop();
    b.pin(1);
    e.eph_start(g, -1);
    e.eph_warp(g, p.x + p.radius * 3, p.y, p.z, p.x, p.y, p.z);
    b.fly(3, [], { each: 1 });
    // one of them by day, and on a Sea where the water stands as usual
    const q0 = find(), star = JSON.parse(b.text(2)).find((x) => x.name === p.star), sun = star ? unit([star.x - q0.x, star.y - q0.y, star.z - q0.z]) : [-0.790231, 0.597492, 0.134917];
    const t = unit(Math.abs(sun[1]) < 0.9 ? [-sun[2], 0, sun[0]] : [0, sun[2], -sun[1]]), u = [sun[1] * t[2] - sun[2] * t[1], sun[2] * t[0] - sun[0] * t[2], sun[0] * t[1] - sun[1] * t[0]];
    let it = null, pole = null;
    if (stands) {
      const q = find(), own = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((w) => { e.eph_warp(g, q.x + w[0] * 4 * p.radius, q.y + w[1] * 4 * p.radius, q.z + w[2] * 4 * p.radius, q.x, q.y, q.z); b.fly(1, [], { each: 1, dt: 0 }); return b.module.planets(g).find((r) => r.seed === p.seed).way; }), out = (d) => own.map((w) => w[0] * d[0] + w[1] * d[1] + w[2] * d[2]), all = stands.map((t) => ({ foot: out(t.at).map((c) => c * k), up: unit(out(t.axes[1])), aft: unit(out(t.axes[2])) })), lit = (t) => unit(t.foot).reduce((a, c, j) => a + c * sun[j], 0);
      // (each of `own` is a way of the world's in the planet's own frame: so its axis in the world is a column of them)
      pole = own.map((w) => w[1]);
      const best = all.sort((a, c) => lit(c) - lit(a))[0];
      // (the tree has a light of its own, and there is but one)
      if (glows || lit(best) > 0.2) it = best;
      e.eph_warp(g, ...[q.x, q.y, q.z].map((c, j) => c + best.foot[j] * 1.1), q.x, q.y, q.z);
      b.fly(3, [], { each: 1, dt: 0 });
    } else for (let i = 0; i < 200 && !it; i++) {
      const r = 0.3 + 0.0045 * i, a = i * 2.4, way = unit(sun.map((c, j) => c * Math.cos(r) + (t[j] * Math.cos(a) + u[j] * Math.sin(a)) * Math.sin(r))), q = find();
      e.eph_warp(g, ...[q.x, q.y, q.z].map((c, j) => c + way[j] * (p.radius + 40 * k)), q.x, q.y, q.z);
      b.fly(3, [], { each: 1 });
      const { count } = b.module.frame(g, 0, innerWidth, innerHeight, Array(9).fill(0)), d = b.module.list(g, count).slice(), s = b.fly(1, [], { dt: 0, each: 9 }), eye = b.module.debug(g).p.map((c, j) => c - s.ship[j]), c = find();
      if (s.altitude / s.scale < (p.make % 16 === 6 ? 36 : 22)) continue;
      for (let at = 0; at < d.length && !it; at += STRIDE) if (mine(d, at) && !(d[at + 6] > 0)) it = { foot: eye.map((v, j) => v + d[at + 20 + j] - [c.x, c.y, c.z][j]), up: unit(Array.from(d.subarray(at + 12, at + 15))), aft: unit(Array.from(d.subarray(at + 16, at + 19))) };
    }
    if (!it) return null;
    // (nor is anything drawn that stands about otherwise: a crowd of crystals before it is no fault of its own)
    const draw = b.renderer.render;
    let kept = null;
    const paint = ([d, n, s], without) => { const out = d.slice(); let m = 0; for (let at = 0; at < n * STRIDE; at += STRIDE) if (!HULL.includes(d[at]) && (d[at] !== SCENERY || (mine(d, at) && !without))) out.set(d.subarray(at, at + STRIDE), m++ * STRIDE); draw(out, m, s); };
    b.renderer.render = (d, n, s) => { kept = [d.slice(0, n * STRIDE), n, s]; paint(kept, false); };
    // (from whichever of six sides no other one is in the picture: that would be counted with it)
    let way = Object.values(WAYS)[0], from = it.aft;
    const aside = [it.up[1] * it.aft[2] - it.up[2] * it.aft[1], it.up[2] * it.aft[0] - it.up[0] * it.aft[2], it.up[0] * it.aft[1] - it.up[1] * it.aft[0]], sides = [0, 1, 2, 3, 4, 5].map((i) => it.aft.map((c, j) => c * Math.cos((i * Math.PI) / 3) + aside[j] * Math.sin((i * Math.PI) / 3)));
    // (under the clouds: as far under them as the middle of it is, for on one that is spun flat they lie much lower toward its poles)
    const level = (v) => { const n = unit(v), y = n.reduce((a, c, j) => a + c * pole[j], 0); return [n, k * deck.R * (1 - deck.flat * y * y)]; };
    const under = (far) => { const [, high] = level(it.foot), deep = high - Math.hypot(...it.foot), [n, there] = level(it.foot.map((v, j) => v + k * from[j] * far)); return n.map((v) => v * (there - deep)); };
    // (the foot of the tree is 112 km under the clouds: what one burns at is what stands over them)
    const over = glows ? 150 : 0;
    const put = (far) => { const c = find(), mid = [c.x, c.y, c.z], on = (y, z) => mid.map((v, j) => v + it.foot[j] + k * (it.up[j] * (y + over) + from[j] * z)); e.eph_warp(g, ...(way ? on(far * way[0], far * way[1]) : under(far).map((v, j) => v + mid[j])), ...on(10, 0)); b.fly(2, [], { dt: 0, each: 1 }); b.step(0); };
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, box = [Math.floor(W * 0.38), Math.floor(H * 0.3), Math.floor(W * 0.24), Math.floor(H * 0.4)], size = box[2] * box[3] * 4;
    const look = () => { const px = new Uint8Array(size); gl.readPixels(...box, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
    put(FAR);
    await wait(600);
    for (let i = 0; i < 100; i++) { b.step(0); await wait(20); }
    // how many pixels change without it
    const count = () => {
      const a = look();
      paint(kept, true);
      const c = look();
      let n = 0;
      for (let i = 0; i < size; i += 4) if (Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]) > FINE) n++;
      return n;
    };
    // at one distance after another, as fast as one burns
    const all = {};
    for (const name in WAYS) {
      way = WAYS[name];
      const steps = (all[name] = []), others = [];
      for (const side of sides) {
        from = side;
        let n = 0;
        for (const far of [FAR, 330, 260]) { put(far); await wait(60); b.step(0); n += count() * far * far; }
        others.push(n);
      }
      // (the middle one of the fewer half: where hardly any of it is seen something else is before it)
      from = sides[others.indexOf([...others].sort((a, b) => a - b)[1])];
      put(FAR);
      await wait(700);
      b.step(0);
      for (let far = FAR; far > NEAR; far *= 0.97) {
        put(far);
        await wait(40);
        b.step(0);
        steps.push([far, count()]);
      }
    }
    b.renderer.render = draw;
    return all;
  }, { p, first: 2000000 + (p.make % 16 === 7 ? 9 + (p.make >> 4) : p.make % 16) * 2048 + 512 + ((p.make % 16 === 7 ? LONG_FROM : tree ? HALL_FROM - 1 - TREE : giant ? HALL_FROM : FROM) + Number(model)) * 4, FAR, NEAR, WAYS: pillar ? UNDER : sunk ? { steeply: WAYS.steeply } : WAYS, FINE, stands, deck: pillar && (({ R, flat }) => ({ R, flat }))(wellOf(p)), glows: tree });
  if (!told) { say(false, `${name}: none found by day`); continue; }
  for (const [way, steps] of Object.entries(told)) {
    // (a pillar is taller than what is looked at, so near by only its width grows)
    if (process.env.SAY) console.log('  ', way, steps.map(([far, n]) => `${far.toFixed(0)}:${n}`).join(' '));
    const tall = all.find((q) => q.name === name.split(':')[0]).make % 16 === 8, share = steps.map(([far, n]) => [far, n * far * (tall ? 1 : far)]), most = [...share].sort((a, b) => a[1] - b[1])[Math.floor(share.length * 0.8)][1], [at, least] = share.reduce((a, c) => (c[1] < a[1] ? c : a));
    const gains = share.slice(0, -3).map(([far, v], i) => [far, Math.max(...share.slice(i + 1, i + 4).map((w) => w[1])) / Math.max(v, 1)]), [from, gain] = gains.reduce((a, c) => (c[1] > a[1] ? c : a));
    say(most > 0 && least > LEAST * most && gain < GAIN, `${name}, ${way}: ${steps[0][1]} pixels of it from ${FAR} km, ${steps.at(-1)[1]} from ${steps.at(-1)[0].toFixed(0)}; at ${steps.length} looks on the way never less than ${((100 * least) / (most || 1)).toFixed(0)}% of what it should take (${at.toFixed(0)} km), and gains ${gain > 99 ? 'all' : `${((gain - 1) * 100).toFixed(0)}%`} at most in four (${from.toFixed(0)} km)`);
  }
}
await browser.close();
finish();
