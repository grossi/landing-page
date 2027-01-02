// The halls of the bare planets (src/worlds/7_halls.blood), without a browser:
//   node checks/halls.mjs [--lie] [sort ...]     --lie: only the first of these
// 0. Each lies on its ground, no two touch, and nothing else large stands in one, on all planets near home, those with a landmark too. 1. The hull is where the walls are drawn, and nowhere else. 2. From inside as much of the sky is open in the coarser
// likenesses as in the fine one: no hole closes with the distance. 3. The ship gets in, stops, looks all round and is
// put down and taken up in there, and one that is left inside a wall, as a flight from before there were halls may be, is out
// of it at once. It is never in the hull, nor does its camera go through a wall that is drawn: on fast dives and runs at the
// walls the camera may clip an edge, in ten frames of some four thousand at the most.
import { args, finish, flag, say } from '../tools/common.mjs';
import { near } from '../tools/planets.mjs';
import { HEAD, KIT, PLANET, PROGRAM, STRIDE } from '../web/layout.js';
import { Game, e, numbers } from './core.mjs';

let state = 7;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
/** For each sort: its crop, how high its room is at the middle, a way in from outside to there, and where its roof is dived at. */
const HALLS = {
  12: { crop: 2, mid: [0.1, -0.2, 0], way: [[0.12, 0.75, 0.02], [0.12, -0.3, 0]], roof: () => { const a = random() * 6.2832, r = 0.5 + 0.4 * random(); return [r * Math.sin(a), 0, r * Math.cos(a)]; } },
  13: { crop: 2, mid: [0, 0.2, 0], way: [[0, 0.24, 1.7], [0, 0.22, 0]], roof: () => [0.7 * random() - 0.35, 0.4, 1.6 * random() - 0.8] },
  14: { crop: 2, mid: [0, 0.65, 0], way: [[0, 0.68, 1.9], [0, 0.66, 0]], roof: () => { const a = random() * 6.2832, r = 0.6 * Math.sqrt(random()); return [r * Math.sin(a), 0.6, r * Math.cos(a)]; } },
  15: { crop: 4, mid: [0, 0.15, 0], way: [[0, 0.2, 2.0], [0, 0.16, 0]], roof: () => [0.4 * random() - 0.2, 0.2, 2 * random() - 1] },
};
const how = flag('--lie'), day = '20261231', all = near(day, 5), sorts = args.length ? args.map(Number) : Object.keys(HALLS).map(Number);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], long = (v) => Math.hypot(...v), unit = (v) => v.map((c) => c / long(v));
const turn = ([x, y, z, w], [a, b, c]) => { const u = 2 * (y * c - z * b), v = 2 * (z * a - x * c), t = 2 * (x * b - y * a); return [a + w * u + y * t - z * v, b + w * v + z * u - x * t, c + w * t + x * v - y * u]; };
const airs = (k, at, t) => { let n = 0; const v = numbers([...at, t], 6 * 5000, (a, c, o, m) => { n = e.eph_airs(k, a, c, o, m); }); return Array.from({ length: n }, (_, i) => v.slice(i * 6, i * 6 + 3)); };
/** The faces of each likeness of a model, corners by threes. */
function likenesses(kit, crop) {
  const head = e.blood_alloc(32, 16) >>> 0, made = e.eph_kit(kit, 0), out = new Map(), base = KIT.FIRST + kit * KIT.ROOM + crop * 64;
  while (e.eph_kit_next(made, head, 4)) {
    const [id, words] = new Float64Array(e.memory.buffer, head, 4), p = e.blood_alloc(words * 4, 16) >>> 0; e.eph_kit_take(made, p, words);
    if (id >= base && id < base + 64) { const v = new Float32Array(e.memory.buffer, p, words), faces = []; for (let i = 0; i < words; i += 18) faces.push(Object.assign([0, 6, 12].map((k) => [v[i + k], v[i + k + 1], v[i + k + 2]]), { lit: v[i + 4] > 0.02 })); out.set(id - base, faces); }
    e.blood_free(p, words * 4);
  }
  e.eph_kit_free(made);
  return out;
}
/** Where the way from `a` to `b` meets a face, as a share of it; or null. */
function hit(faces, a, b) {
  const d = sub(b, a); let first = null;
  for (const [p, q, r] of faces) { const u = sub(q, p), v = sub(r, p), h = cross(d, v), det = dot(u, h); if (Math.abs(det) < 1e-14) continue; const s = sub(a, p), m = dot(s, h) / det; if (m < 0 || m > 1) continue; const k = cross(s, u), n = dot(d, k) / det; if (n < 0 || m + n > 1) continue; const t = dot(v, k) / det; if (t >= 0 && t <= 1 && (first === null || t < first)) first = t; }
  return first;
}
const toRod = (x, r) => { if (r[6] < 0) { const [u, y, w] = sub(x, r.slice(0, 3)), t = -1 - r[6], d = [Math.abs(u * Math.cos(t) - w * Math.sin(t)) - r[3], Math.abs(y) - r[4], Math.abs(u * Math.sin(t) + w * Math.cos(t)) - r[5]]; return Math.hypot(...d.map((v) => Math.max(0, v))) + Math.min(0, Math.max(...d)); } const a = r.slice(0, 3), d = sub(r.slice(3, 6), a), l = dot(d, d), t = l ? Math.min(1, Math.max(0, dot(sub(x, a), d) / l)) : 0; return long(sub(x, a.map((c, i) => c + t * d[i]))) - r[6]; };
const toFace = (x, [p, q, r]) => { // (near enough: to its plane inside it, else to its sides)
  const n = unit(cross(sub(q, p), sub(r, p))), away = dot(sub(x, p), n), on = x.map((c, i) => c - away * n[i]); let inside = true, least = 1e9;
  for (const [a, b] of [[p, q], [q, r], [r, p]]) { if (dot(cross(sub(b, a), sub(on, a)), n) < 0) inside = false; least = Math.min(least, toRod(x, [...a, ...b, 0])); }
  return inside ? Math.abs(away) : least; };
/** Whether a point is in the rock: a way out of it meets an odd number of faces. */
const within = (faces, x) => { let odd = 0; for (const d of [[0.31, 9, 0.17], [9, 0.23, 0.41], [-0.37, 0.29, 9]]) { const to = x.map((c, i) => c + d[i]); let n = 0; for (const f of faces) if (hit([f], x, to) !== null) n++; odd += n % 2; } return odd >= 2; };
const draw = (g, test) => { const d = g.list(); for (let i = 0; i < g.draws; i++) if (test(d.subarray(i * STRIDE, i * STRIDE + STRIDE))) return d.slice(i * STRIDE, i * STRIDE + STRIDE); return null; };

for (const sort of sorts) {
  const { crop, mid, way, roof } = HALLS[sort], p = all.find((q) => q.make === 7 + 16 * sort), models = likenesses(9 + sort, crop), hulls = [0, 1, 2].map((m) => { let n = 0; const v = numbers([], 7 * 800, (a, l, o, c) => { n = e.eph_hull(p.make, crop, m, o, c); }); return Array.from({ length: n }, (_, i) => v.slice(i * 7, i * 7 + 7)); });
  // ---- 0: how they lie ----
  { let many = 0, seats = 0, off = 0, sunk = 0, lowest = 0, close = 0, worst = 0, among = 0, across = 0, others = 0, snow = 0; let points = 0; const wide = { 12: 1, 13: 1.16, 14: 1, 15: 1.38 }[sort];
    for (const o of all.filter((w) => w.make % 16 === 7 && (w.make >> 4 === sort || w.sort === `more${{ 13: '07', 15: '10' }[sort]}`)).slice(0, 14)) {
      const k = e.eph_baker(o.seed, o.dealt, 0, o.radius), R = o.radius / Math.min(1, o.radius / 620), over = o.mark === 'none' ? unit([0.61, 0.5, 0.615]) : unit(o.way), high = numbers(over, 3, (a, c, w, m) => e.eph_land(k, a, c, w, m))[0]; let n = 0;
      // (over the landmark, if it has one)
      const v = numbers(over.map((c) => c * (R + high + 25)), 60000, (a, c, w, m) => { n = e.eph_things(k, o.make, a, c, w, m); }), its = Array.from({ length: n }, (_, i) => v.slice(i * 12, i * 12 + 12)).filter((t) => t[0] === crop);
      const rim = its.flatMap((t) => Array.from({ length: 16 }, (_, i) => { const a = i * 0.3927, l = sort === 13 || sort === 15 ? [0.45 * Math.sin(a) * t[9], 0, (sort === 13 ? 1 : 1.25) * Math.cos(a) * t[9]] : [(sort === 12 ? 0.95 : 0.5) * Math.sin(a) * t[9], 0, (sort === 12 ? 0.95 : 0.5) * Math.cos(a) * t[9]]; return turn(t.slice(5, 9), l).map((c, j) => c + t[2 + j]); }));
      // (and is as good as on it: half of its rim no more than that under the ground)
      if (rim.length) { const high = [], ups = []; for (let i = 0; i < rim.length; i += 2000) { const some = rim.slice(i, i + 2000); high.push(...numbers(some.flatMap((q) => unit(q)), some.length * 3, (a, c, w, m) => e.eph_land(k, a, c, w, m))); } rim.forEach((q, i) => { const t = its[i >> 4], up = (long(q) - R - high[i * 3]) / t[9]; worst = Math.max(worst, up); if (up > 0.17) off++; ups[i & 15] = up; if ((i & 15) === 15) { const mid = [...ups].sort((a, b) => a - b)[8]; lowest = Math.min(lowest, mid); if (mid < -0.17) sunk++; } }); }
      its.forEach((a, i) => { for (const b of its.slice(i + 1)) if (long(sub(a.slice(2, 5), b.slice(2, 5))) < wide * (a[9] + b[9])) close++; });
      // (what else has a hull and stands in one of them, or so near that it goes into its wall)
      const FOOT = { 12: [0.7], 13: [0.85, 1.15], 14: [0.95], 15: [0.5, 1.34] }[sort], own_ = (h, q) => turn([-h[5], -h[6], -h[7], h[8]], sub(q, h.slice(2, 5))).map((c) => c / h[9]);
      const near_ = new Map(), at_ = (q) => q.map((c) => Math.floor(c / 40)); for (const t of its) { const [a, b, c] = at_(t.slice(2, 5)); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) { const name = [a + i, b + j, c + l].join(); near_.set(name, [...(near_.get(name) ?? []), t]); } }
      for (let i = 0; i < n; i++) { const t = v.slice(i * 12, i * 12 + 12); if (t[0] === crop) continue; others++; let is = 0; for (const h of near_.get(at_(t.slice(2, 5)).join()) ?? []) { const l = own_(h, t.slice(2, 5)), w = (0.4 * t[9]) / h[9], [x, z] = FOOT; if (z ? Math.abs(l[0]) < x && Math.abs(l[2]) < z : Math.hypot(l[0], l[2]) < x) is = 2; else if (z ? Math.abs(l[0]) < x + w && Math.abs(l[2]) < z + w : Math.hypot(l[0], l[2]) < x + w) is ||= 1; } among += is === 2; across += is === 1; }
      // (and an avalanche that goes through the roof of one, over a round of them)
      if (sort === 15) for (let t = 0; t < 110; t += 5) for (const q of airs(k, over.map((c) => c * (R + high + 6)), 3000 + t)) if ((near_.get(at_(q).join()) ?? []).some((h) => { const l = own_(h, q); return Math.abs(l[0]) < 0.45 && Math.abs(l[2]) < 1.3 && l[1] < 0.45; })) snow++;
      many += its.length; points += rim.length; seats++; e.eph_baker_free(k);
    }
    say(many > 0 && off < points / (sort === 13 ? 1500 : 2000) && !sunk && !close && !among && !across && !snow, `sort ${sort}: ${many} halls on ${seats} planets; ${off} of ${points} points of their rims hang more than a sixth of their size over the ground (at most ${worst.toFixed(2)}), ${sunk} are sunk into it (at most ${(-lowest).toFixed(2)}), ${close} touch another, and of ${others} other large things ${among} stand in one and ${across} in its wall${sort === 15 ? `; ${snow} puffs of avalanches are in one` : ''}`); }
  if (how) continue;
  // ---- 1: hull and walls, in parts of its size ----
  for (let m = 0; m < 3; m++) {
    const faces = models.get(m * 4).filter(([a, b, c]) => long(cross(sub(b, a), sub(c, a))) > 1e-7), hull = hulls[m]; let bare = 0, points = 0, out = 0, worst = 0, sticks = 0;
    for (const [a, b, c] of faces) for (const [u, v] of [[0.33, 0.33], [0.1, 0.1], [0.8, 0.1], [0.1, 0.8]]) { const x = a.map((k, i) => k + u * (b[i] - k) + v * (c[i] - k)); let least = 1e9; for (const r of hull) { least = Math.min(least, toRod(x, r)); if (least < 0.02) break; } points++; if (least > 0.045) bare++; worst = Math.max(worst, least); }
    // (points on the rods: how far out of the walls they stand)
    for (const r of hull) for (let k = 0; k < 12; k++) { const t = (k % 4) / 3, y = unit([Math.cos(k * 2.4), Math.sin(k * 1.7), Math.sin(k * 2.4)]), at = r[6] > 0 ? [0, 1, 2].map((i) => r[i] + t * (r[i + 3] - r[i]) + y[i] * r[6]) : (() => { const c = [0, 1, 2].map((i) => r[i + 3] * (i === k % 3 ? (k % 2 ? 1 : -1) : Math.sin(k * 7.3 + i * 2.1))), a = -1 - r[6]; return [r[0] + c[0] * Math.cos(a) + c[2] * Math.sin(a), r[1] + c[1], r[2] - c[0] * Math.sin(a) + c[2] * Math.cos(a)]; })(); let least = 1e9; for (const f of faces) { least = Math.min(least, toFace(at, f)); if (least < 0.02) break; } sticks++; if (least > 0.02 && !within(faces, at)) out++; }
    say(bare / points < 0.02 && out / sticks < 0.02, `sort ${sort}, model ${m}: ${faces.length} faces and ${hull.length} rods; ${(100 * bare / points).toFixed(1)}% of what is drawn is not solid (${worst.toFixed(3)} of its size at the worst), ${(100 * out / sticks).toFixed(1)}% of the hull stands in the air`);
    // ---- 2: the holes from afar (the coarsest is for what is some 19 pixels high: a crack is one of them) ----
    const sky = Array.from({ length: 300 }, (_, i) => { const y = (i + 0.5) / 300, a = i * 2.39996, w = Math.sqrt(1 - y * y); return [w * Math.cos(a), y, w * Math.sin(a)]; }), open = (l) => sky.map((d) => hit(models.get(m * 4 + l), mid, mid.map((c, i) => c + 5 * d[i])) === null), fine = open(0);
    const told = [2, 3].filter((l) => models.has(m * 4 + l)).map((l) => { const o = open(l); return { l, shut: fine.filter((v, i) => v && !o[i]).length / Math.max(1, fine.filter(Boolean).length), made: fine.filter((v, i) => !v && o[i]).length / Math.max(1, fine.filter((v) => !v).length) }; });
    say(told.every((t) => t.shut < (t.l === 2 ? 0.2 : 0.4) && t.made < 0.2), `sort ${sort}, model ${m}: ${(100 * fine.filter(Boolean).length / 300).toFixed(0)}% of the sky is open from inside; of that ${told.map((t) => `${(100 * t.shut).toFixed(0)}%`).join(' and ')} is shut in the two coarser likenesses, and ${told.map((t) => `${(100 * t.made).toFixed(0)}%`).join(' and ')} of the rest opens`);
  }

  // ---- 3: flying there ----
  const k = e.eph_baker(p.seed, p.dealt, 0, p.radius), scale = Math.min(1, p.radius / 620), R = p.radius / scale, up = unit([0.61, 0.5, 0.615]); let many = 0;
  const rows = numbers(up.map((c) => c * (R + 40)), 60000, (a, c, o, m) => { many = e.eph_things(k, p.make, a, c, o, m); }); e.eph_baker_free(k);
  const its = Array.from({ length: many }, (_, i) => rows.slice(i * 12, i * 12 + 12)).filter((t) => t[0] === crop), chosen = [0, 1, 2].map((m) => its.filter((t) => t[1] === m).sort((a, b) => long(sub(a.slice(2, 5), up.map((c) => c * R))) - long(sub(b.slice(2, 5), up.map((c) => c * R))))[0]).filter(Boolean);
  const g = new Game(day); g.start(-1);
  /** Ship and eye in the planet's own frame, local km, and the way from there to where things are. */
  const frame = (h = g) => { const w = draw(h, (d) => d[0] === PROGRAM.GROUND && d[PLANET.tiled] > 0), s = draw(h, (d) => d[0] === PROGRAM.SHIP); if (!w || !s) return null; const M = [0, 4, 8].map((c) => [w[HEAD.model + c], w[HEAD.model + c + 1], w[HEAD.model + c + 2]]), l2 = dot(M[0], M[0]), ground = [0, 1, 2].map((i) => w[HEAD.place + i]), ship = [0, 1, 2].map((i) => s[HEAD.place + i]), inn = (v) => M.map((c) => dot(c, sub(v, ground)) / l2 / w[PLANET.unit]), at = h.debug().p; return { eye: inn([0, 0, 0]), ship: inn(ship), world: (q) => [0, 1, 2].map((i) => at[i] - ship[i] + ground[i] + w[PLANET.unit] * (M[0][i] * q[0] + M[1][i] * q[1] + M[2][i] * q[2])) }; };
  for (const [, model, x, y, z, qx, qy, qz, qw, wide, tall] of chosen) {
    const at = [x, y, z], q = [qx, qy, qz, qw], place = (v) => turn(q, [v[0] * wide, v[1] * tall, v[2] * wide]).map((c, i) => c + at[i]), own = (l) => turn([-qx, -qy, -qz, qw], sub(l, at)).map((c, i) => c / [wide, tall, wide][i]), faces = models.get(model * 4), walls = faces.filter((f) => !f.lit), what = `sort ${sort}, model ${model}, ${wide.toFixed(1)} km`;
    // near it first, from where it is known how the planet is turned
    const now = () => g.text(2).filter((w) => w.name === p.name).sort((a, b) => long(sub([a.x, a.y, a.z], [p.x, p.y, p.z])) - long(sub([b.x, b.y, b.z], [p.x, p.y, p.z])))[0];
    e.eph_warp(g.h, p.x + p.radius * 3, p.y, p.z, p.x, p.y, p.z); for (let i = 0; i < 3; i++) g.frame(1 / 60, 0, 0, false);
    const put = (eye, to) => { for (let i = 0; i < 4; i++) { const f = frame(); if (!f) { const c = now(); e.eph_warp(g.h, c.x + p.radius * 1.02, c.y, c.z, c.x, c.y, c.z); } else e.eph_warp(g.h, ...f.world(place(eye)), ...f.world(place(to))); g.frame(i < 3 ? 1 / 60 : 0, 0, 0, false, { slow: true }); } };
    let through = [];
    /** Flies on, and looks that neither ship nor eye goes through a face, nor one stands between them. */
    const fly = (n, hand, name, until) => { let f = frame(), was = [own(f.ship), own(f.eye)]; for (let i = 0; i < n; i++) { g.frame(1 / 60, ...hand(i, f)); f = frame(); if (!f) break; const is = [own(f.ship), own(f.eye)]; if (hulls[model].some((r) => toRod(is[0], r) < -0.002)) through.push(`the ship ${name}`); if (hit(walls, was[1], is[1]) !== null) through.push(`the eye ${name}`); if (hit(walls, is[0], is[1]) !== null) through.push(`a wall between ship and eye ${name}`); was = is; if (until?.(is[0])) return i; } return -1; };
    const steer = (to) => (i, f) => { const d = g.debug(), v = unit(sub(f.world(place(to)), d.p)); return [dot(v, cross(d.nose, d.crown)) * 3, dot(v, d.crown) * 3]; };
    put(...way); const came = fly(1500, (i, f) => [...steer(way[1])(i, f), i < 15], 'on the way in', (s) => long(sub(s, way[1])) < 0.22);
    fly(240, () => [0, 0, false, { slow: true }], 'as it stopped');
    const stands = g.debug().stands, stood = own(frame().ship); let turned = 0, nose = g.debug().nose;
    // (standing, one looks about by moving the mouse: round and round, and up and down)
    fly(900, (i) => { const n = g.debug().nose; turned += Math.acos(Math.min(1, dot(n, nose))); nose = n; return [0, 0, false, { slow: true, look: [0.006, 0.004 * Math.sin(i / 50)] }]; }, 'as it looked round');
    const kept = g.putDown(), there = own(frame().ship), other = new Game(day); for (let i = 0; i < 3; i++) other.frame(1 / 60, 0, 0, false);
    const taken = other.takeUp(kept); for (let i = 0; i < 60; i++) other.frame(1 / 60, 0, 0, false, { slow: true }); const f = taken && frame(other), again = f ? long(sub(own(f.ship), there)) * wide : Infinity; e.eph_free(other.h);
    // left in the middle of a wall
    let held = 0, slow = 0; for (let n = 0; n < 24; n++) { const r = hulls[model][Math.floor(random() * hulls[model].length)], at = r[6] < 0 ? r.slice(0, 3) : [0, 1, 2].map((i) => (r[i] + r[i + 3]) / 2); if (at[1] < 0.02) continue; put(at, [at[0], at[1], at[2] + 1]); for (let i = 0; i < 4; i++) g.frame(1 / 60, 0, 0, false, { slow: true }); held++; const is = own(frame().ship); if (hulls[model].some((h) => toRod(is, h) < -0.002)) slow++; }
    say(!slow, `${what}: of ${held} ships left in its walls ${slow ? `${slow} are still in them` : 'none is in them'} four frames later`);
    let inside = 0; for (let n = 0; n < 18; n++) { const to = roof(); put([to[0], 2.2, to[2]], to); fly(150, (i, w) => [...steer(to)(i, w), true], 'on a dive at the roof'); inside++; }
    for (let n = 0; n < 10; n++) { const a = n * 2.4; put(mid, [mid[0] + Math.sin(a), mid[1] + 0.25 * random(), mid[2] + Math.cos(a)]); fly(100, () => [0, 0, true], 'on a run at the walls from inside'); }
    // (a thin crystal may come between ship and eye as any thin thing may. And at a kilometer in six frames the camera may
    // clip an edge for a frame or two of a dive: not when one turns, stops or flies in)
    const few = through.filter((t) => /eye/.test(t) && / a (dive|run)/.test(t)); if (few.length <= 10) through = through.filter((t) => !few.includes(t));
    const kinds = [...new Set(through)];
    say(came >= 0 && stands && turned > 11 && long(sub(there, stood)) * wide < 1 && again < 0.1, `${what}: in after ${came < 0 ? 'never' : `${(came / 60).toFixed(0)} s`}, ${stands ? 'stands there' : 'does not stand'}, looks round by ${(turned * 57.3).toFixed(0)} degrees, and a flight put down in there is ${taken ? `taken up ${(again * 1000).toFixed(0)} m from there` : 'refused'}`);
    say(!kinds.length, `${what}: ${kinds.length ? `goes through what is drawn: ${kinds.map((n) => `${n} (${through.filter((t) => t === n).length} frames)`).join(', ')}` : `neither ship nor eye goes through a wall, on ${inside} dives at the roof and 10 runs at the walls from inside either${few.length && few.length <= 10 ? ` (but the eye, in ${few.length} of ${inside * 150 + 1000} frames)` : ''}`}`);
  }
  e.eph_free(g.h);
}
finish();
