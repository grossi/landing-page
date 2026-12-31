// The planets whose ground lies on a body as large as they are (src/worlds/7_body.blood), on all three shapes:
// 1. Lakes lie level, however steep the ground is about them.
// 2. What stands there and has a hull has its feet in the ground, on the steepest slopes too. (No more of them hang free
//    than on a ball: there the towers of the shafts stand over their rims, and columns on steps, too.)
// 3. A ship comes down to the lowest place there is as it does to any, and finds small things beside it.
// 4. It stops on the slope and stays, looks all round, and skims up it, and is never in the ground.
// 5. Nothing that stands in plain sight, over the horizon that a ball would have, is still to be made.
//   node checks/bodies.mjs [sort ...]
import { args, finish, say } from '../tools/common.mjs';
import { near } from '../tools/planets.mjs';
import { Game, e, numbers } from './core.mjs';

// what share of them has a foot in the air on a planet that is a ball, somewhat rounded up (ice: shards that lean count, and stand)
const HANG = { 0: 0.04, 1: 0.22, 2: 0.02, 3: 0.15, 4: 0.02, 5: 0.02, 6: 0.02, 7: 0.22, 8: 0.02, 9: 0.02, 11: 0.02, 12: 0.3, 13: 0.48, 14: 0.02, 15: 0.03 };
const DAY = '20270101', all = near(DAY, 5), sorts = args.length ? args.map(Number) : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15];
const unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const turn = ([x, y, z, w], [a, b, c]) => { const u = 2 * (y * c - z * b), v = 2 * (z * a - x * c), t = 2 * (x * b - y * a); return [a + w * u + y * t - z * v, b + w * v + z * u - x * t, c + w * t + x * v - y * u]; };
const round = (n) => Array.from({ length: n }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [r * Math.cos(a), y, r * Math.sin(a)]; }), at = (list, q) => [...list].sort((a, b) => a - b)[Math.floor(q * (list.length - 1))];
const sides = (d) => { const u = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); return [u, cross(d, u)]; };
const planets = (g) => { let n = 0; const v = numbers([], 12 * 200, (a, c, o, m) => { n = e.eph_planets(g.h, o, m); }); return Array.from({ length: n }, (_, i) => v.slice(i * 12, i * 12 + 12)); };

const IN = e.blood_alloc(64, 16) >>> 0, BIG = 12 * 30000, OUT = e.blood_alloc(BIG * 8, 16) >>> 0;
for (const sort of sorts) for (const shape of ['halves', 'ridge', 'swells']) {
  const p = all.find((q) => q.make === 7 + 16 * sort && q.body === shape); if (!p) { say(true, `sort ${sort}, ${shape}: none near home`); continue; }
  const k = e.eph_baker(p.seed, p.dealt, 0, p.radius), scale = Math.min(1, p.radius / 620), R = p.radius / scale;
  const land = (dirs) => { const out = []; for (let i = 0; i < dirs.length; i += 2600) { const its = dirs.slice(i, i + 2600), v = numbers(its.flat(), its.length * 3, (a, c, o, m) => e.eph_land(k, a, c, o, m)); for (let j = 0; j < its.length; j++) out.push(v.slice(j * 3, j * 3 + 3)); } return out; };
  const about = (d, far, n) => { const [u, w] = sides(d); return Array.from({ length: n }, (_, i) => { const a = i * 2.39996, r = (far / R) * Math.sqrt((i + 0.5) / n); return unit(d.map((c, j) => c + r * (Math.cos(a) * u[j] + Math.sin(a) * w[j]))); }); };
  // where it is steepest over some 60 km, and where it lies lowest
  const dirs = round(1200), broad = land(dirs.flatMap((d) => about(d, 40, 9))), mean = dirs.map((_, i) => broad.slice(i * 9, i * 9 + 9).reduce((a, h) => a + h[0], 0) / 9), low = dirs[mean.indexOf(Math.min(...mean))];
  let steep = null, most = 0; dirs.forEach((d, i) => dirs.forEach((f, j) => { const c = dot(d, f); if (c > 0.992 || c < 0.97) return; const s = (mean[j] - mean[i]) / (Math.acos(c) * R); if (s > most) { most = s; steep = [d, f]; } }));
  const mid = unit(steep[0].map((c, i) => c + steep[1][i])), name = `sort ${sort}, ${shape}, ${(Math.atan(most) * 57.3).toFixed(0)} degrees`;
  // ---- 1: a pool is where \`wear\` (springs, shafts, fire) or \`matter\` (salt) is whole ----
  if ([2, 4, 9, 12].includes(sort)) {
    const pools = []; for (const d of [...about(mid, 150, 5000), ...about(low, 150, 2500)]) { const h = land([d])[0], wet = (x) => (sort === 4 ? x[1] : x[2]) > 0.97; if (!wet(h)) continue; const its = land(about(d, 0.25, 8)); if (!its.every(wet)) continue; pools.push((Math.max(...its.map((x) => x[0])) - Math.min(...its.map((x) => x[0]))) / 0.5); }
    // (where one is cut off at the border of its place it is aslant on any planet; a pit of fire is a bowl, and a stream of it runs down its mountain)
    const most_ = pools.length ? at(pools, sort === 2 ? 0.5 : 0.85) : 0; say(most_ < (sort === 2 ? 0.7 : 0.09), `${name}: ${pools.length} spots in pools, ${sort === 2 ? 'half' : '85 of 100'} of them less aslant than ${(Math.atan(most_) * 57.3).toFixed(1)} degrees`);
  }
  // ---- 2: the lowest of its blocks, all round, against the ground ----
  const things = []; for (const d of [mid, unit(mid.map((c, i) => c + 0.12 * steep[1][i])), low]) { let n = 0; const v = numbers(d.map((c) => c * (R + land([d])[0][0] + 12)), 60000, (a, c, o, m) => { n = e.eph_things(k, p.make, a, c, o, m); }); for (let i = 0; i < n; i++) things.push(v.slice(i * 12, i * 12 + 12)); }
  const hulls = new Map(), gaps = []; for (const t of things.filter((_, i) => i % Math.ceil(things.length / 260) === 0)) {
    const key = `${t[0]} ${t[1]}`; if (!hulls.has(key)) { let c = 0; const v = numbers([], 7 * 800, (a, l, o, m) => { c = e.eph_hull(p.make, t[0], t[1], o, m); }); hulls.set(key, Array.from({ length: c }, (_, i) => v.slice(i * 7, i * 7 + 7))); }
    const [, , x, y, z, qx, qy, qz, qw, wide, tall] = t, ends = hulls.get(key).flatMap((b) => (b[6] >= 0 ? [b.slice(0, 3), b.slice(3, 6)] : [b.slice(0, 3)])); const foot = Math.min(...ends.map((b) => b[1])); if (!ends.length || foot > 0.15) continue;
    const feet = ends.filter((b) => b[1] < foot + 0.1), spots = feet.map((b) => { const q = turn([qx, qy, qz, qw], [b[0] * wide, b[1] * tall, b[2] * wide]); return [x + q[0], y + q[1], z + q[2]]; }), h = land(spots.map(unit)); gaps.push({ gap: Math.max(...spots.map((s, i) => Math.hypot(...s) - R - h[i][0])), wide, key }); }
  const free = gaps.filter((g) => g.gap > 0.10 * g.wide); if (gaps.length) say(free.length <= gaps.length * HANG[sort] + 2, `${name}: of ${gaps.length} things with feet ${free.length} have one more than a tenth of their width over the ground; the most ${at(gaps.map((g) => g.gap), 1).toFixed(2)} km${free.length ? ` (${free.slice(0, 3).map((g) => `${g.key}: ${g.gap.toFixed(2)} of ${g.wide.toFixed(1)}`).join('; ')})` : ''}`);
  // ---- 5: from the foot of the slope and from the lowest place, against what is made for a ship elsewhere ----
  const made = (d, up) => { const r = R + land([d])[0][0] + up; new Float64Array(e.memory.buffer, IN, 3).set(d.map((c) => c * r)); const n = e.eph_things(k, p.make, IN, 3, OUT, BIG), v = Array.from(new Float64Array(e.memory.buffer, OUT, n * 12)); return { eye: d.map((c) => c * r), its: Array.from({ length: n }, (_, i) => v.slice(i * 12, i * 12 + 12)) }; }, named = (t) => t.slice(0, 5).map((x) => x.toFixed(1)).join();
  let plain = 0, lost = 0; for (const d of [steep[0], low]) { const { eye, its } = made(d, 3), had = new Set(its.map(named)), more = new Map(), [u, w] = sides(d); for (const far of [0.25, 0.5]) for (let a = 0; a < 6; a++) for (const t of made(unit(d.map((c, i) => c + far * (Math.cos(a * 1.0472) * u[i] + Math.sin(a * 1.0472) * w[i]))), 6).its) more.set(named(t), t);
    for (const [key, t] of more) { const foot = t.slice(2, 5), top = foot.map((c) => c * (1 + (0.8 * t[10]) / Math.hypot(...foot))), off = Math.hypot(...top.map((c, i) => c - eye[i])), size = Math.max(t[9], t[10]); if (off > 170 * size || off > 700) continue; const line = Array.from({ length: 50 }, (_, i) => eye.map((c, j) => c + (top[j] - c) * ((i + 1) / 51))), g = land(line.map(unit)); if (!line.every((q, i) => Math.hypot(...q) - R > g[i][0])) continue; plain++; if (!had.has(key)) { lost++; if (process.env.SAY) console.log('  lost:', off.toFixed(0), 'km off,', size.toFixed(1), 'large, crop', t[0], 'ship', (Math.hypot(...eye) - R).toFixed(0), 'foot', (Math.hypot(...foot) - R).toFixed(0)); } } }
  // (over a ball some two of a hundred needles are late)
  say(lost <= 2 + plain * 0.01, `${name}: of ${plain} things in plain sight ${lost} are not made`);
  // ---- 3 and 4: flown ----
  const g = new Game(DAY); g.start(-1); e.eph_warp(g.h, p.x + p.radius * 1.8, p.y, p.z, p.x, p.y, p.z); for (let i = 0; i < 3; i++) g.frame(1 / 60, 0, 0, false);
  const its = () => planets(g).find((q) => q[1] === p.seed), body = () => g.text(2).filter((q) => q.name === p.name).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) - Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z))[0];
  const over = () => { const q = its(), d = unit([q[6], q[7], q[8]]); return { d, up: q[9] - land([d])[0][0] }; };
  // which way it is turned
  const put = (d, h) => { for (let i = 0; i < 2; i++) { const c = body(), own = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((w) => { e.eph_warp(g.h, c.x + w[0] * 4 * p.radius, c.y + w[1] * 4 * p.radius, c.z + w[2] * 4 * p.radius, c.x, c.y, c.z); g.frame(0, 0, 0, false); const q = its(); return unit([q[6], q[7], q[8]]); }), w = own.map((o) => dot(o, d)), r = (R + land([d])[0][0] + h) * scale, b = body(); e.eph_warp(g.h, b.x + w[0] * r, b.y + w[1] * r, b.z + w[2] * r, b.x + w[0] * r + w[1] * 1e3, b.y + w[1] * r - w[0] * 1e3, b.z + w[2] * r); g.frame(0, 0, 0, false); } };
  put(low, 6); let least = 1e9; for (let i = 0; i < 240; i++) { g.frame(1 / 60, 0, i < 60 ? -0.35 : 0, false, { slow: i > 120 }); least = Math.min(least, over().up); }
  const deep = over(); say(deep.up < 14 && least > 0.1, `${name}: at its lowest place a ship is ${deep.up.toFixed(1)} km over the ground, never less than ${least.toFixed(2)}`);
  put(mid, 5); for (let i = 0; i < 420; i++) g.frame(1 / 60, 0, 0, false, { slow: true }); const stood = over(); least = 1e9; let turned = 0;
  for (let i = 0; i < 300; i++) { g.frame(1 / 60, 0, 0, false, { slow: true, look: [9, 0] }); turned++; least = Math.min(least, over().up); }
  const still = over(), gone = Math.acos(Math.min(1, dot(stood.d, still.d))) * R; say(gone < Math.max(1, 0.4 * (g.debug().altitude / scale)) && g.debug().stands && least > 0.1, `${name}: it stops on the slope, looks about for five seconds, and the eye that swings round it is ${gone.toFixed(2)} km from where it was; ${least.toFixed(2)} km over the ground at the least`);
  least = 1e9; let way = 0, last = still.d, from = its()[9], stuck = 0, held = 0; for (let i = 0; i < 600; i++) { g.frame(1 / 60, held > 15 ? 0.9 : 0.05 * Math.sin(i / 50), i % 120 < 40 ? 0.12 : -0.05, true); const o = over(), step = Math.acos(Math.min(1, dot(last, o.d))) * R; way += step; if (step < 0.005) stuck++, held++; else if (step > 0.03) held = 0; last = o.d; least = Math.min(least, o.up); }
  say(least > 0.05 && way > 30 && stuck < 120, `${name}: ten seconds on the burn take it ${way.toFixed(0)} km along and ${(its()[9] - from).toFixed(0)} up; ${least.toFixed(2)} km over the ground at the least, ${stuck} frames without way on`);
  e.eph_free(g.h); e.eph_baker_free(k);
}
finish();
