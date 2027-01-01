// The planets whose ground lies on a body as large as they are (src/worlds/7_body.blood), on all eight shapes:
// 1. Lakes lie level, however steep the ground is about them.
// 2. What stands there and has a hull has its feet in the ground, on the steepest slopes too. (No more of them hang free
//    than on a ball: there the towers of the shafts stand over their rims, and columns on steps, too.)
// 3. A ship comes down to the lowest place there is as it does to any, and finds small things beside it.
// 4. It stops on the slope and stays, looks all round, and skims up it, and is never in the ground.
// 5. Nothing that stands in plain sight, over the horizon that a ball would have, is still to be made.
// 6. A landmark, and the border of two lands, on each of the shapes: water in it lies level and things have their feet in the ground
//    as they do on a ball, a tower is level on top, a ship on the burn gets into it, over it and out of it, and is never in the ground.
//   node checks/bodies.mjs [sort or landmark ...]      each sort in a process of its own, three at a time (JOBS=n: so many)
// The likes of the Choir beyond home, whose gem is cut otherwise by their form, are looked at in the same way (`cut`).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { args, finish, option, say } from '../tools/common.mjs';
import { longTold } from '../tools/long.mjs';
import { near } from '../tools/planets.mjs';
import { Game, e, numbers } from './core.mjs';

// what share of them has a foot in the air on a planet that is a ball, somewhat rounded up (ice: shards that lean count, and stand; shafts: their towers stand over the rims)
const HANG = { 0: 0.04, 1: 0.22, 2: 0.02, 3: 0.15, 4: 0.02, 5: 0.02, 6: 0.02, 7: 0.22, 8: 0.02, 9: 0.02, 11: 0.02, 12: 0.58, 13: 0.48, 14: 0.02, 15: 0.03, cut: 0.02 };
const DAY = '20270101', MARKED = ['rift', 'meet', 'basin', 'peak', 'half', 'crown', 'tower'], SHAPES = ['halves', 'ridge', 'swells', 'waist', 'die', 'corners', 'egg', 'bite'], CUT = 'cut', CUTS = ['twelve sides', 'long', 'flat'];
const part = option('--part', null), all = near(DAY, MARKED.includes(part) ? 7 : 5), sorts = args.length ? args : [...MARKED, CUT, 5, 3, 0, 1, 2, 4, 6, 7, 8, 9, 11, 12, 13, 14, 15];
if (part === null) {
  const self = fileURLToPath(import.meta.url), run = (sort) => new Promise((done) => {
    const child = spawn(process.execPath, [self, '--part', sort], { stdio: ['ignore', 'pipe', 'inherit'] }); let out = '';
    child.stdout.on('data', (d) => { out += d; }); child.on('close', (code) => { process.stdout.write(out); if (code !== 0) say(false, `bodies ${sort}`); done(); });
  });
  await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 3) }, async () => { while (sorts.length) await run(sorts.shift()); }));
  finish();
}
const unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const turn = ([x, y, z, w], [a, b, c]) => { const u = 2 * (y * c - z * b), v = 2 * (z * a - x * c), t = 2 * (x * b - y * a); return [a + w * u + y * t - z * v, b + w * v + z * u - x * t, c + w * t + x * v - y * u]; };
const round = (n) => Array.from({ length: n }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [r * Math.cos(a), y, r * Math.sin(a)]; }), at = (list, q) => [...list].sort((a, b) => a - b)[Math.floor(q * (list.length - 1))];
const sides = (d) => { const u = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])); return [u, cross(d, u)]; };
const planets = (g) => { let n = 0; const v = numbers([], 12 * 200, (a, c, o, m) => { n = e.eph_planets(g.h, o, m); }); return Array.from({ length: n }, (_, i) => v.slice(i * 12, i * 12 + 12)); };

const IN = e.blood_alloc(64, 16) >>> 0, BIG = 12 * 30000, OUT = e.blood_alloc(BIG * 8, 16) >>> 0;
/** One planet: its ground at ways up it, on its body or (`ball`) as it would be without; ways round about one. */
function ground(p, ball = false) {
  const k = e.eph_baker(p.seed, ball ? p.make : p.dealt, 0, p.radius), scale = Math.min(1, p.radius / 620), R = p.radius / scale;
  const land = (dirs) => { const out = []; for (let i = 0; i < dirs.length; i += 2600) { const its = dirs.slice(i, i + 2600), v = numbers(its.flat(), its.length * 3, (a, c, o, m) => e.eph_land(k, a, c, o, m)); for (let j = 0; j < its.length; j++) out.push(v.slice(j * 3, j * 3 + 3)); } return out; };
  const about = (d, far, n) => { const [u, w] = sides(d); return Array.from({ length: n }, (_, i) => { const a = i * 2.39996, r = (far / R) * Math.sqrt((i + 0.5) / n); return unit(d.map((c, j) => c + r * (Math.cos(a) * u[j] + Math.sin(a) * w[j]))); }); };
  return { k, scale, R, land, about };
}
/** How far those of `things` that have feet are over the ground with one of them. */
function footing(p, { R, land }, things) {
  const hulls = new Map(), gaps = []; for (const t of things.filter((_, i) => i % Math.ceil(things.length / 260) === 0)) {
    const key = `${t[0]} ${t[1]}`; if (!hulls.has(key)) { let c = 0; const v = numbers([], 7 * 800, (a, l, o, m) => { c = e.eph_hull(p.make, t[0], t[1], o, m); }); hulls.set(key, Array.from({ length: c }, (_, i) => v.slice(i * 7, i * 7 + 7))); }
    const [, , x, y, z, qx, qy, qz, qw, wide, tall] = t, ends = hulls.get(key).flatMap((b) => (b[6] >= 0 ? [b.slice(0, 3), b.slice(3, 6)] : [b.slice(0, 3)])); const foot = Math.min(...ends.map((b) => b[1])); if (!ends.length || foot > 0.15) continue;
    const feet = ends.filter((b) => b[1] < foot + 0.1), spots = feet.map((b) => { const q = turn([qx, qy, qz, qw], [b[0] * wide, b[1] * tall, b[2] * wide]); return [x + q[0], y + q[1], z + q[2]]; }), h = land(spots.map(unit)); gaps.push({ gap: Math.max(...spots.map((s, i) => Math.hypot(...s) - R - h[i][0])), wide, key }); }
  return gaps;
}
/** Of what stands in plain sight from 3 km over each of `eyes`, how much is not made there, though it is for a ship elsewhere: so far off, radii. */
function sight(p, { k, R, land }, eyes, fars) {
  const made = (d, up) => { const r = R + land([d])[0][0] + up; new Float64Array(e.memory.buffer, IN, 3).set(d.map((c) => c * r)); const n = e.eph_things(k, p.make, IN, 3, OUT, BIG), v = Array.from(new Float64Array(e.memory.buffer, OUT, n * 12)); return { eye: d.map((c) => c * r), its: Array.from({ length: n }, (_, i) => v.slice(i * 12, i * 12 + 12)) }; }, named = (t) => t.slice(0, 5).map((x) => x.toFixed(1)).join();
  let plain = 0, lost = 0; for (const d of eyes) { const { eye, its } = made(d, 3), had = new Set(its.map(named)), more = new Map(), [u, w] = sides(d); for (const far of fars) for (let a = 0; a < 6; a++) for (const t of made(unit(d.map((c, i) => c + far * (Math.cos(a * 1.0472) * u[i] + Math.sin(a * 1.0472) * w[i]))), 6).its) more.set(named(t), t);
    for (const [key, t] of more) { const foot = t.slice(2, 5), top = foot.map((c) => c * (1 + (0.8 * t[10]) / Math.hypot(...foot))), off = Math.hypot(...top.map((c, i) => c - eye[i])), size = Math.max(t[9], t[10]); if (off > 170 * size || off > 700) continue; const line = Array.from({ length: 50 }, (_, i) => eye.map((c, j) => c + (top[j] - c) * ((i + 1) / 51))), g = land(line.map(unit)); if (!line.every((q, i) => Math.hypot(...q) - R > g[i][0])) continue; plain++; if (!had.has(key)) { lost++; if (process.env.SAY) console.log('  lost:', off.toFixed(0), 'km off,', size.toFixed(1), 'large, crop', t[0], 'ship', (Math.hypot(...eye) - R).toFixed(0), 'foot', (Math.hypot(...foot) - R).toFixed(0)); } } }
  return [plain, lost];
}
/** A flight near a planet: `over` is where the eye is, `put` puts the ship over a way up, on its way to another. */
function flight(p, { land, scale, R }) {
  const g = new Game(DAY); g.start(-1); e.eph_warp(g.h, p.x + p.radius * 1.8, p.y, p.z, p.x, p.y, p.z); for (let i = 0; i < 3; i++) g.frame(1 / 60, 0, 0, false);
  const its = () => planets(g).find((q) => q[1] === p.seed), body = () => g.text(2).filter((q) => q.name === p.name).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) - Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z))[0];
  const over = () => { const q = its(), d = unit([q[6], q[7], q[8]]); return { d, up: q[9] - land([d])[0][0] }; };
  // which way it is turned
  const put = (d, h, to) => { for (let i = 0; i < 2; i++) { const c = body(), own = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((w) => { e.eph_warp(g.h, c.x + w[0] * 4 * p.radius, c.y + w[1] * 4 * p.radius, c.z + w[2] * 4 * p.radius, c.x, c.y, c.z); g.frame(0, 0, 0, false); const q = its(); return unit([q[6], q[7], q[8]]); }), out = (v) => own.map((o) => dot(o, v)), r = (R + land([d])[0][0] + h) * scale, [w, a] = [out(d), out(to ?? unit([d[0] + d[1] / 9, d[1] - d[0] / 9, d[2]]))], b = body(); e.eph_warp(g.h, b.x + w[0] * r, b.y + w[1] * r, b.z + w[2] * r, b.x + a[0] * r, b.y + a[1] * r, b.z + a[2] * r); g.frame(0, 0, 0, false); } };
  return { g, over, put };
}

/** 6: one with a landmark or two lands, beside the same as a ball. */
function landmark(p) {
  const its = ground(p), was = ground(p, true), { R, land, about, scale } = its, sort = p.make >> 4, name = `${p.mark} on ${p.body}, ${p.sort}`, wide = p.mark === 'rift' ? 0.12 : p.mark === 'half' || p.mark === 'meet' ? 0.3 : p.wide, spots = about(p.way, 1.2 * wide * R, 4000), h = land(spots);
  // water, on the first of two lands (well on its side of the border)
  const lands = { 16: 2, 18: 9, 20: 4, 24: 4, 27: 9 }, of = sort < 16 ? sort : lands[sort];
  if ([4, 9, 12].includes(of)) {
    const wet = (x) => (of === 4 ? x[1] : x[2]) > 0.97, level = ({ land: on }) => { const list = []; for (const d of spots) { if (p.mark === 'meet' && dot(d, p.pole) > -0.17) continue; const x = on([d])[0]; if (!wet(x)) continue; const y = on(about(d, 0.22, 8)); if (y.every(wet)) list.push((Math.max(...y.map((v) => v[0])) - Math.min(...y.map((v) => v[0]))) / 0.44); } return list; };
    const [a, b] = [level(its), level(was)], q = (l) => (l.length ? at(l, 0.85) : 0); say(q(a) < q(b) + 0.03, `${name}: ${a.length} spots in water, 85 of 100 of them less aslant than ${q(a).toFixed(3)}; as a ball ${b.length}, ${q(b).toFixed(3)}`);
  }
  // what stands in it
  const free = (g) => { const things = []; for (const d of [p.way, ...about(p.way, wide * R, 4)]) { let n = 0; const v = numbers(d.map((c) => c * (R + g.land([d])[0][0] + 12)), 60000, (a, c, o, m) => { n = e.eph_things(g.k, p.make, a, c, o, m); }); for (let i = 0; i < n; i++) things.push(v.slice(i * 12, i * 12 + 12)); } const gaps = footing(p, g, things); return [gaps.filter((x) => x.gap > 0.10 * x.wide).length, gaps.length]; };
  const [[a, n], [b, m]] = [free(its), free(was)]; if (n) say(a / n <= (m ? b / m : 0) + 0.04 + 2 / n, `${name}: of ${n} things with feet ${a} have one over the ground; as a ball ${b} of ${m}`);
  // what stands in plain sight from where it is lowest, from its middle, and from its rim or the edge of its top
  { const rim = about(p.way, 1.15 * wide * R, 1500), up = land(rim).map((x) => x[0]), eyes = [spots[h.reduce((x, v, i) => (v[0] < h[x][0] ? i : x), 0)], p.way, rim[up.indexOf(Math.max(...up))]], fars = [0.08, 0.16, 0.3, 0.5], [plain, lost] = sight(p, its, eyes, fars), [plain_, lost_] = sight(p, was, eyes, fars);
    say(lost <= 2 + plain * 0.01, `${name}: of ${plain} things in plain sight from its lowest place, its middle and its rim ${lost} are not made; as a ball ${lost_} of ${plain_}`); }
  if (p.mark === 'tower') { const top = land(about(p.way, 0.7 * wide * R, 200)).map((x) => x[0]), ball = was.land(about(p.way, 0.7 * wide * R, 200)).map((x) => x[0]), d = top.map((x, i) => x - ball[i]); say(Math.max(...d) - Math.min(...d) < 0.02 || [2, 3, 4, 9, 12, 13].includes(sort), `${name}: its top is as level as on a ball (${(Math.max(...d) - Math.min(...d)).toFixed(2)} km)`); }
  // flown: into it or at it on the burn from outside, stick at rest; a stop where it is lowest or on top of it, a look round, and away
  const { g, over, put } = flight(p, its), [u, w] = sides(p.way), high = ['basin', 'rift'].includes(p.mark) ? null : p.way, best = high ?? spots[h.reduce((x, v, i) => (v[0] < h[x][0] ? i : x), 0)], from = unit(p.way.map((c, i) => c + 1.5 * Math.max(wide, 0.1) * (p.mark === 'rift' || p.mark === 'half' || p.mark === 'meet' ? p.pole[i] : 0.6 * u[i] + 0.8 * w[i])));
  let least = 1e9, stuck = 0, held = 0, way = 0; const step = (o, last) => { least = Math.min(least, o.up, g.debug().altitude / scale); const s = Math.acos(Math.min(1, dot(last, o.d))) * R; way += s; return s; };
  for (const [a_, b_] of [[from, best], [best, from]]) { put(a_, 6, b_); let last = over().d; for (let i = 0; i < 480; i++) { g.frame(1 / 60, held > 15 ? 0.9 : 0, 0, true); const o = over(), s = step(o, last); last = o.d; if (s < 0.005) stuck++, held++; else if (s > 0.03) held = 0; } }
  say(least > 0.05 && way > 60 && stuck < 120, `${name}: in and out on the burn, 16 s, stick at rest: ${way.toFixed(0)} km, never nearer to the ground than ${least.toFixed(2)}; ${stuck} frames without way on`);
  put(best, 5); for (let i = 0; i < 300; i++) g.frame(1 / 60, 0, 0, false, { slow: true }); least = 1e9; const stood = over(); for (let i = 0; i < 240; i++) { g.frame(1 / 60, 0, 0, false, { slow: true, look: [9, 0] }); step(over(), stood.d); }
  const stands = g.debug().stands; let up = 0; for (let i = 0; i < 540; i++) { g.frame(1 / 60, 0, i < 80 ? -0.6 : -0.09, i > 40); const o = over(); step(o, o.d); up = Math.max(up, o.up); }
  say(stands && least > 0.05 && up > 40, `${name}: it stops ${high ? 'on it' : 'at the bottom of it'}, looks round, and gets ${up.toFixed(0)} km away in nine seconds; never nearer to the ground than ${least.toFixed(2)}`);
  e.eph_free(g.h); e.eph_baker_free(its.k); e.eph_baker_free(was.k);
}

let met = 0;
for (const shape of MARKED.includes(part) ? [] : part === CUT ? CUTS : SHAPES) {
  const sort = part === CUT ? CUT : Number(part);
  const p = all.find((q) => (part === CUT ? q.make === 3 + 16 * (1 + CUTS.indexOf(shape)) : q.make === 7 + 16 * sort && q.body === shape && q.mark === 'none')); if (!p) continue;
  met++;
  const planet = ground(p), { k, scale, R, land, about } = planet;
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
  const gaps = footing(p, planet, things);
  const free = gaps.filter((g) => g.gap > 0.10 * g.wide); if (gaps.length) say(free.length <= gaps.length * HANG[sort] + 2, `${name}: of ${gaps.length} things with feet ${free.length} have one more than a tenth of their width over the ground; the most ${at(gaps.map((g) => g.gap), 1).toFixed(2)} km${free.length ? ` (${free.slice(0, 3).map((g) => `${g.key}: ${g.gap.toFixed(2)} of ${g.wide.toFixed(1)}`).join('; ')})` : ''}`);
  // ---- 5: from the foot of the slope and from the lowest place, against what is made for a ship elsewhere ----
  const [plain, lost] = sight(p, planet, [steep[0], low], [0.25, 0.5]);
  // (over a ball some two of a hundred needles are late)
  say(lost <= 2 + plain * 0.01, `${name}: of ${plain} things in plain sight ${lost} are not made`);
  // ---- 3 and 4: flown ----
  const { g, over, put } = flight(p, planet);
  const bare = e.eph_baker(p.seed, p.make, 0, p.radius);
  put(low, 6); let least = 1e9; for (let i = 0; i < 240; i++) { g.frame(1 / 60, 0, i < 60 ? -0.35 : 0, false, { slow: i > 120 }); least = Math.min(least, over().up); }
  const deep = over(); say(deep.up < 14 && least > 0.1, `${name}: at its lowest place a ship is ${deep.up.toFixed(1)} km over the ground, never less than ${least.toFixed(2)}`);
  put(mid, 5); for (let i = 0; i < 420; i++) g.frame(1 / 60, 0, 0, false, { slow: true }); const stood = over(); least = 1e9; let turned = 0;
  for (let i = 0; i < 300; i++) { g.frame(1 / 60, 0, 0, false, { slow: true, look: [9, 0] }); turned++; least = Math.min(least, over().up); }
  const still = over(), gone = Math.acos(Math.min(1, dot(stood.d, still.d))) * R; say(gone < Math.max(1, 0.4 * (g.debug().altitude / scale)) && g.debug().stands && least > 0.1, `${name}: it stops on the slope, looks about for five seconds, and the eye that swings round it is ${gone.toFixed(2)} km from where it was; ${least.toFixed(2)} km over the ground at the least`);
  // (where the planet has high cliffs of its own a ship on the burn flies off them, on a ball as well)
  // (up the slope and over what is on top of it; and from there down to the lowest place. `over` is where the eye is)
  // (not from within what stands along a long thing, a hall with one door: that is flown by wall.mjs and cover.mjs. From 50 km beside it, then)
  const stands = longTold(p)?.things ?? [], beside = (d) => { const near_ = stands.map((t) => { const u = unit(t.at); return [Math.acos(Math.min(1, dot(u, d))) * R, t, u]; }).sort((x, y) => x[0] - y[0])[0]; if (!near_ || near_[0] > 40) return d; const [, t, u] = near_, out = unit(t.axes[0]), to = dot(out, d) - dot(out, u) < 0 ? -1 : 1; return unit(d.map((c, i) => c + (to * 50 * out[i]) / R)); };
  for (const [what, start, to, h] of [['up over the edge', mid, steep[1], 5], ['down into the lowest place', steep[1], low, 6]]) {
    const from = beside(start); put(from, h, to); let near = 1e9, high = 0, ship = 1e9, way = 0, last = over().d, stuck = 0, held = 0, top = -1e9, fell = 0; for (let i = 0; i < 720; i++) { g.frame(1 / 60, held > 15 ? 0.9 : 0, 0, true); const o = over(), step = Math.acos(Math.min(1, dot(last, o.d))) * R; way += step; if (step < 0.005) stuck++, held++; else if (step > 0.03) held = 0; last = o.d; near = Math.min(near, o.up); high = Math.max(high, o.up); if (i % 10 === 0) { const own = numbers(o.d, 3, (a, c, w, m) => e.eph_land(bare, a, c, w, m))[0]; top = Math.max(top, own); fell = Math.max(fell, top - own); } ship = Math.min(ship, g.debug().altitude / scale); }
    say(near > 0.05 && ship > 0.05 && way > 30 && stuck < 120 && (high < 45 || fell > 25), `${name}: twelve seconds on the burn ${what}, stick at rest: ${way.toFixed(0)} km; the ship ${ship.toFixed(2)} and the eye ${near.toFixed(2)} km over the ground at the least, ${high.toFixed(0)} at the most (its own cliffs go down ${fell.toFixed(0)}); ${stuck} frames without way on`);
  }
  e.eph_free(g.h); e.eph_baker_free(k); e.eph_baker_free(bare);
}
for (const shape of MARKED.includes(part) ? SHAPES : []) {
  // (first one of needles or salt: their land hardly goes under the body, so a landmark is by far the deepest thing there)
  const flat = (q) => ['sort05', 'more03', 'sort04', 'more08'].includes(q.sort), its = all.filter((q) => q.mark === part && q.body === shape);
  for (const p of [...its.filter(flat), ...its.filter((q) => !flat(q))].slice(0, Number(process.env.EACH ?? 1))) { met++; landmark(p); }
}
say(part === CUT ? met === 3 : met > 0, `${MARKED.includes(part) ? '' : 'sort '}${part}: ${met} planets, of ${part === CUT ? 'three cuts' : 'eight shapes'}`);
finish();
