// The veins of the salt planets (src/worlds/7_long.blood, 7_vein.blood), without a browser, on a body of each shape and on one with an arm:
// 1. The brine lies level in its pools, however steep the ground is, and the way through what stands along it is open.
// 2. A ship on the burn flies it from end to end, both ways, and hardly touches anything. It is never in the ground.
// 3. From anywhere in it, its two ends too, one gets away straight up, and neither ship nor camera is in the ground for a frame:
//    not between a beam that leans and a bank that rises either (`WEDGE`).
// 4. What the shaders are told of the lamps is so: the light on the ground is where one goes by.
// 5. Whoever flies into the corners of what stands there gets out again.
//   node checks/along.mjs [halves | ridge | swells | arm | every | planet[:radius] ...] [--day 20270101] [--flights 14] [--lie | --lamps]     only the first, or only the fourth
import { args, finish, flag, option, say } from '../tools/common.mjs';
import { BODIES as SHAPES, near } from '../tools/planets.mjs';
import { clear, frameOf, longOf, longTold, over as above, putAt } from '../tools/long.mjs';
import { read } from '../web/state.js';
import { e } from './core.mjs';

const still = flag('--lie'), lamps_ = flag('--lamps'), DAY = option('--day', '20270101'), N = Number(option('--flights', 14)), all = near(DAY, 4);
const sub = (a, b) => a.map((c, i) => c - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], long = (v) => Math.hypot(...v), unit = (v) => { const n = long(v); return v.map((c) => c / n); }, clamp = (x) => Math.max(-1, Math.min(1, x));
/** A start low under such a beam that once ended in the ground: the way it is there and the nose, in the planet's frame. Where it slips to goes by the clock. */
const WEDGE = { name: 'MIRRHO-4', day: '20270101', at: [-340.2952, 268.1325, -182.6888], nose: [-0.3129, 0.7348, 0.6017] };
let state = 11;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647;

const vein = (p) => { const l = longTold(p); return l?.kind === 1 ? l : null; };
const BODIES = [...SHAPES.slice(1), 'arm'], wanted = args.length && !BODIES.includes(args[0]) ? args.map((a) => a.split(':')) : null, picked = [];
if (args[0] === 'every') picked.push(...all.filter((p) => p.make % 16 === 7 && vein(p)));
else if (wanted) for (const [name, r] of wanted) picked.push(...all.filter((p) => p.name === name && (!r || Math.round(p.radius) === Number(r)) && vein(p)).slice(0, 1));
else {
  // (what there is none of on that day there is on another)
  const days = [DAY, '20261231', '20270203', '20270420', '20270601'], its = new Map(), of = (day) => { if (!its.has(day)) its.set(day, near(day, 4).filter((p) => p.make % 16 === 7).map((p) => ({ ...p, day, l: vein(p) })).filter((p) => p.l)); return its.get(day); };
  const one = (what, test) => { for (const day of days) { const p = of(day).find((q) => test(q) && !picked.includes(q)); if (p) return picked.push(p); } return say(false, `${what}: none near home on ${days.length} days`); };
  for (const body of SHAPES.slice(1).filter((b) => !args.length || args.includes(b))) one(body, (p) => p.body === body);
  if (!args.length || args.includes('arm')) { const p = of(DAY).findLast((q) => q.l.runs.length > 1 && !picked.includes(q)); if (p) picked.push(p); else one('with an arm', (q) => q.l.runs.length > 1); }
}
for (const p of picked) {
  state = 11; // (so that a planet is flown the same by itself and among others)
  const l = longOf(p), { R, scale } = l, name = `${p.name}, ${p.body}${l.runs.length > 1 ? ', with an arm' : ''}`, km = (run) => (l.runs[run][1] - l.runs[run][0]) * R;
  // ---- 1 ----
  { const spots = []; let shut = 0, ways = 0; l.runs.forEach(([from], run) => { for (let s = 3; s < km(run) - 3; s += 1.3) { const { d, way } = l.on(run, from + s / R), side = cross(d, way); spots.push(...[[0, 0], [0.3, 0], [0, 0.3], [2.5, 0], [2.5, 0.3]].map(([x, z]) => unit(d.map((c, i) => c + (side[i] * x + way[i] * z) / R)))); } });
    const h = l.land(spots), tilts = []; for (let i = 0; i < h.length; i += 5) { const its = h.slice(i, i + 5); if (its.every((x) => x[1] > 0.95)) tilts.push(Math.max(Math.abs(its[0][0] - its[1][0]), Math.abs(its[0][0] - its[2][0]), Math.abs(its[3][0] - its[4][0])) / 0.3); }
    tilts.sort((a, b) => a - b); const most = tilts[Math.floor(0.95 * tilts.length)]; say(tilts.length > 0.3 * (h.length / 5) && most < 0.02, `${name}: ${((100 * tilts.length * 5) / h.length).toFixed(0)}% of the way is brine, and 95 of 100 spots of that lie less aslant than ${(Math.atan(most) * 57.3).toFixed(2)} degrees`);
    // four km wide and three high: enough for a ship of a quarter of one
    l.runs.forEach(([from], run) => { for (let s = 0; s < km(run) - (run ? 14 : 30); s += 0.8) { const { d, way } = l.on(run, from + s / R), side = cross(d, way), low = l.land([d])[0][0]; ways++; if ([[-2, 1.5], [0, 1.5], [2, 1.5], [-2, 4.5], [0, 4.5], [2, 4.5]].some(([x, up]) => clear(l, d.map((c, i) => c * (R + low + up) + side[i] * x)) < 0.3)) { shut++; if (process.env.SAY) { const q = d.map((c) => c * (R + low + 3)), t = [...l.things].sort((a, b) => long(sub(a.at, q)) - long(sub(b.at, q)))[0]; console.log('  shut', run, s.toFixed(1), 'by', t.model, long(sub(t.at, q)).toFixed(1)); } } } });
    say(shut === 0, `${name}: something stands in the way, 4 km wide and 3 high, at ${shut} of ${ways} spots`); }
  if (still) { l.free(); continue; }
  // ---- flown ----
  const g = above(p.day ?? DAY, p), frame = () => frameOf(g), put = (from, to) => putAt(g, p, from, to);
  const steer = (f, to) => { const d = g.debug(), v = unit(sub(f.world(to), d.p)); return dot(v, d.nose) < 0 ? [1, 0.2] : [clamp(dot(v, cross(d.nose, d.crown)) * 3), clamp(dot(v, d.crown) * 3)]; };
  const high = (q) => long(q) - R - l.land([unit(q)])[0][0], over = (f) => high(f.q);
  const spot = (run, u, up, aside = 0) => { const { d, way } = l.on(run, u), side = cross(d, way), low = l.land([d])[0][0]; return d.map((c, i) => c * (R + low + up) + side[i] * aside); };
  if (!lamps_) {
  // ---- 2: somebody who looks some way ahead, as one does ----
  for (const [run, back] of l.runs.length > 1 ? [[0, false], [1, true]] : [[0, false], [0, true]]) {
    const [from, to] = l.runs[run], begins = back ? to - 34 / R : from + 6 / R, ends = back ? from + (run ? 4 : 12) / R : to - 34 / R, sign = back ? -1 : 1; let u = begins, least = 1e9, hits = 0, hard = 0, i = 0, f = null;
    put(spot(run, u, 3.4), spot(run, u + (sign * 9) / R, 3.4));
    for (; i < 60 * 420 && sign * (ends - u) > 0; i++) {
      f = frame(); if (!f) break;
      // (how far it has come: the nearest spot of the line, a little on)
      const d = unit(f.q); for (let n = 0; n < 40; n++) { const next = u + (sign * 0.25) / R; if (long(sub(l.on(run, next).d, d)) < long(sub(l.on(run, u).d, d))) u = next; else break; }
      const v = read(g.frame(1 / 60, ...steer(f, spot(run, Math.max(l.runs[run][0], Math.min(l.runs[run][1], u + (sign * 9) / R)), 3.4)), true)); if (v.hit > 0) { hits++; hard = Math.max(hard, v.hit); }
      if (i % 5 === 0) least = Math.min(least, over(f));
    }
    say(sign * (ends - u) <= 0 && least > 0.02 && hits < 12, `${name}: ${run ? 'back along the arm' : back ? 'back again' : 'from end to end'}, ${((Math.abs(ends - begins) * R)).toFixed(0)} km on the burn in ${(i / 60).toFixed(0)} s${sign * (ends - u) > 0 ? ', AND NOT THERE' : ''}; it touched something in ${hits} frames, ${hard.toFixed(2)} at the hardest, and was ${least.toFixed(2)} km over the ground at the least`);
  }
  // ---- 3 and 4 ----
  { let held = 0, low = 1e9, lens = 1e9; const last = l.runs[0][1], from = l.runs[0][0]; const spots = [[0, last], [0, last - 6 / R], [0, from], [0, from + 14 / R], ...Array.from({ length: N }, () => [l.runs.length > 1 && random() < 0.3 ? 1 : 0, random()])].map(([run, x], i) => (i < 4 ? [run, x] : [run, l.runs[run][0] + x * (l.runs[run][1] - l.runs[run][0])]));
    // (every frame, as it is drawn)
    const away = (from, to) => { put(from, to); for (let i = 0; i < 60 * 14; i++) { const f = frame(); if (!f) return true; const up = over(f); if (up > 45) return true; low = Math.min(low, up); lens = Math.min(lens, high(f.eye)); g.frame(1 / 60, ...steer(f, f.q.map((c) => c * 1.3)), true); } return false; };
    for (const [run, u] of spots) { const a = spot(run, u, 1.2 + 2 * random(), 5 * (random() - 0.5)); if (!away(a, a.map((c, i) => c + 30 * l.on(run, u).way[i]))) { held++; if (process.env.SAY) { const q = frame().q, t = [...l.things].sort((x, y) => long(sub(x.at, q)) - long(sub(y.at, q)))[0], off = sub(q, t.at); console.log('  held', run, ((u - l.runs[run][0]) * R).toFixed(0), over(frame()).toFixed(1), 'by', t.model, t.axes.map((x) => (dot(off, x) / t.size ** 2).toFixed(1)).join(' ')); } } }
    say(!held && low > 0.02 && lens > 0.02, `${name}: of ${spots.length} ships in it, at both ends too, ${spots.length - held} got away straight up; ${low.toFixed(2)} km over the ground at the least, the camera ${lens.toFixed(2)}`);
    if (p.name === WEDGE.name && (p.day ?? DAY) === WEDGE.day) {
      held = 0; low = lens = 1e9;
      for (let k = 0; k < 16; k++) { if (!away(WEDGE.at, WEDGE.at.map((c, i) => c + 30 * WEDGE.nose[i]))) held++; for (let i = 0; i < 11; i++) g.frame(1 / 60, 0, 0, false); }
      say(!held && low > 0.02 && lens > 0.02, `${name}: between a beam and the bank, at 16 times of the clock, ${16 - held} got away; ${low.toFixed(2)} km over the ground at the least, the camera ${lens.toFixed(2)}`);
    } }
  }
  // ---- 4: stopped in it, for a minute ----
  { const u = l.runs[0][0] + 0.55 * (l.runs[0][1] - l.runs[0][0]), a = spot(0, u, 4); put(a, spot(0, u + 9 / R, 4)); let near_ = 0, wrong = 0, jumps = 0, was = null;
    for (let i = 0; i < 60 * 60; i++) {
      const v = read(g.frame(1 / 60, 0, 0, false, { slow: true })); if (i % 6) continue; const f = frameOf(g), told = f.told, lamps = l.lamps(v.age), r = R - 4000 - told[2], c = Math.cos(told[1]), at = [c * Math.sin(told[0]) * r, Math.sin(told[1]) * r, c * Math.cos(told[0]) * r], bright = -told[3];
      // (of some that go together it is where the middle of them is)
      const by = lamps.filter((m) => m[3] > 0.5 && long(sub(m.slice(0, 3), f.q)) < 30); if (by.length) { near_++; if (bright < 0.3 || Math.min(...by.map((m) => long(sub(m.slice(0, 3), at)))) > 10) wrong++; }
      if (was && Math.min(bright, was.bright) > 0.15 && long(sub(at, was.at)) > 5) jumps++; was = { at, bright };
    }
    say(near_ > 0 && !wrong && !jumps, `${name}: a lamp was near for ${(near_ / 10).toFixed(0)} s of 60, and for ${(wrong / 10).toFixed(1)} of that the shaders were told of another or of none; the light jumped ${jumps} times`); }
  if (!lamps_) { let shut = 0, met = 0, low = 1e9, flights = 0; const seen = new Set(), its = l.things.filter((t) => (seen.has(t.model) ? false : seen.add(t.model)));
    for (const t of its) for (let n = 0; n < Math.max(4, Math.round(N / 2)); n++) {
      const up = unit(t.at), a = n * 2.4 + 0.5, [x, z] = [t.axes[0], t.axes[2]].map(unit), wide = 30, from = t.at.map((c, i) => c + wide * (Math.sin(a) * x[i] + Math.cos(a) * z[i]) + (5 + (n % 5) * 5) * up[i]), to = t.at.map((c, i) => c + 9 * (Math.sin(n * 1.7) * x[i] + Math.sin(n * 0.9) * z[i]) + (2 + (n % 4) * 4) * up[i]);
      put(from, to); flights++; let hit = false; const step = (hand, burn) => { if (read(g.frame(1 / 60, ...hand, burn)).hit > 0) hit = true; };
      for (let i = 0; i < 300; i++) { const f = frame(); if (!f) break; step(steer(f, to), n % 2 === 0); } for (let i = 0; i < 80; i++) step([0, -0.3], true);
      // (up first, then to each side, as one would who sees where he is)
      const ways = [up, z, up, x, z.map((c) => -c), up]; let free = false; for (let i = 0; i < ways.length * 300 && !free; i++) { const f = frame(); if (!f) { free = true; break; } low = Math.min(low, over(f)); if (i % 6 === 0) free = long(sub(f.q, t.at)) > 62; const w = ways[Math.floor(i / 300)]; step(steer(f, f.q.map((c, j) => c + 60 * (w[j] + 0.25 * up[j]))), true); }
      if (hit) met++; if (!free) shut++;
    }
    say(!shut && low > 0.02 && met > 0, `${name}: ${flights} flights into the corners of ${its.length} sorts of things, ${met} met something, and ${flights - shut} got out again; ${low.toFixed(2)} km over the ground at the least`); }
  e.eph_free(g.h); l.free();
}
finish();
