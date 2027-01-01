// The great moons that have a ground (`moon_ground` in src/world.blood), flown: they go round in minutes, and turn. Over each of a day
// 1. a ship at rest 6 km up stays where it is for ten seconds, on four sides, be the moon a ball, an egg or bitten;
// 2. one that burns straight at it from some radii off is never in the ground, nor is its lens, and leaves it again;
// 3. all that stands at its landmark and round about has its foot in the ground on four sides.
//   node checks/moons.mjs [--day 20270102] [--planets 12]      (about a minute)
import { finish, option, say } from '../tools/common.mjs';
import { frameOf } from '../tools/long.mjs';
import { markOf, near } from '../tools/planets.mjs';
import { Game, e, numbers, seedOf, string } from './core.mjs';

const DT = 1 / 60, day = option('--day', '20270102'), MANY = Number(option('--planets', 12)), g = new Game(day);
const len = (v) => Math.hypot(...v), unit = (v) => v.map((c) => c / len(v)), BODIES = { 0: 'a ball', 7: 'an egg', 8: 'bitten' }, room = e.blood_alloc(12 * 8 * 64, 16) >>> 0;
const BIG = 400000, out = e.blood_alloc(BIG * 8, 16) >>> 0, place = e.blood_alloc(24, 16) >>> 0, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const turn = ([x, y, z, w], [a, b, c]) => { const u = 2 * (y * c - z * b), v = 2 * (z * a - x * c), t = 2 * (x * b - y * a); return [a + w * u + y * t - z * v, b + w * v + z * u - x * t, c + w * t + x * v - y * u]; };
/** All that stands at the landmark of a moon and at eight places round about, and how far the highest of four sides of the worst foot is over the ground, local km. */
function feet(m, make, ground, over) {
  const mark = markOf({ ...m, make }), at = unit(mark.way), a = unit(cross(at, [0.3, 0.2, 0.9])), b = cross(at, a), seen = new Map();
  for (let s = 0; s < 9; s++) {
    const far = s ? (mark.wide || 0.1) * (s % 2 ? 1 : 0.6) : 0, d = unit(at.map((c, i) => c + far * (Math.cos(s * 0.785) * a[i] + Math.sin(s * 0.785) * b[i])));
    new Float64Array(e.memory.buffer, place, 3).set(d.map((c) => c * (Math.max(m.radius, 620) + 5)));
    const n = e.eph_footed(ground, make % 1024, place, 3, out, BIG), all = Array.from(new Float64Array(e.memory.buffer, out, n * 12));
    for (let i = 0; i < n; i++) { const t = all.slice(i * 12, i * 12 + 12); seen.set(t.slice(0, 5).map((x) => x.toFixed(2)).join(), t); }
  }
  let worst = 0, hang = 0;
  for (const t of seen.values()) {
    const most = Math.max(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => { const o = turn(t.slice(5, 9), [x * t[9], 0, z * t[9]]); return over(t.slice(2, 5).map((c, i) => c + o[i])); }));
    // (a twentieth of how tall it is, or some tens of meters, nobody sees)
    if (most > Math.max(0.05, 0.05 * t[10])) hang++;
    worst = Math.max(worst, most);
  }
  return [seen.size, hang, worst];
}
/** What its ground is made from (`Ground.dealt`), as the game has it. */
const madeOf = (seed) => { const n = e.eph_planets(g.h, room, 12 * 64), v = new Float64Array(e.memory.buffer, room, n * 12); for (let i = 0; i < n; i++) if (v[i * 12 + 1] === seed) return v[i * 12 + 10]; return null; };
const all = near(day, 4).filter((p) => !p.star).map((p) => [p, JSON.parse(string((a, n) => e.eph_cell(seedOf(day), ...p.cell, a, n))).pois.find((q) => q.seed && q.name.includes('·'))]).filter((x) => x[1]).slice(0, MANY);
say(all.length > 2, `${all.length} great moons with a ground are near home on ${day}`);
for (const [p, m] of all) {
  const k = Math.min(1, m.radius / 620), at = () => { const q = g.text(2).find((q) => q.name === m.name); return [q.x, q.y, q.z]; }, near_ = () => { g.start(-1); e.eph_warp(g.h, p.x + 2.5 * p.radius, p.y, p.z, p.x, p.y, p.z); for (let i = 0; i < 2; i++) g.frame(DT, 0, 0, false); };
  const put = (d, r) => { const c = at(); e.eph_warp(g.h, ...c.map((v, i) => v + r * d[i]), ...c); };
  near_(); const make = madeOf(m.seed), ground = e.eph_baker(m.seed, make, 0, m.radius), over = (q) => len(q) - Math.max(m.radius, 620) - numbers(unit(q), 3, (a, c, o, n) => e.eph_land(ground, a, c, o, n))[0];
  let worst = 0, low = 1e9, lens = 1e9, away = 0;
  for (let i = 0; i < 4; i++) {
    const y = 1 - (2 * i + 1) / 4, r = Math.sqrt(1 - y * y), d = [r * Math.cos(i * 2.4), y, r * Math.sin(i * 2.4)];
    near_(); put(d, 1.03 * m.radius); g.frame(DT, 0, 0, false, { slow: true });
    // (how high that is one knows when it is there, and the land lies otherwise by then: so a few times)
    for (let n = 0; n < 4; n++) { const c = at(), D = g.debug(), v = D.p.map((x, j) => x - c[j]), to = len(v) + (6 - D.altitude) * k; put(v.map((x) => x / len(v)), to); g.frame(DT, 0, 0, false, { slow: true }); }
    for (let n = 0; n < 90; n++) g.frame(DT, 0, 0, false, { slow: true });
    const was = g.debug().altitude; for (let n = 0; n < 600; n++) g.frame(DT, 0, 0, false, { slow: true });
    worst = Math.max(worst, Math.abs(g.debug().altitude - was), was > 12 ? 99 : 0);
    // on the burn, with the stick at rest; and then it is pulled until one is well up
    near_(); put(d, 1.9 * m.radius);
    const seen = () => { const f = g.debug().altitude < 60 && frameOf(g); if (f) { low = Math.min(low, over(f.q)); lens = Math.min(lens, over(f.eye)); } };
    for (let n = 0; n < 600; n++) { g.frame(DT, 0, 0, true); seen(); }
    for (let n = 0; n < 900 && g.debug().altitude < 60; n++) { g.frame(DT, 0, 0.8, true); seen(); }
    if (g.debug().altitude >= 60) away++;
  }
  const [things, hang, highest] = feet(m, make, ground, over);
  e.eph_baker_free(ground);
  say(worst < 1 && low > 0.05 && lens > 0.02 && away === 4, `${m.name}, sort ${(make >> 4) % 16}, ${BODIES[(make >> 16) % 16]}, ${m.radius.toFixed(0)} km: at rest over four sides a ship's height changes by ${worst.toFixed(2)} km at the most; on the burn ship ${low.toFixed(2)} and lens ${lens.toFixed(2)} km over the ground at the least, and up again from ${away} of 4`);
  say(things > 100 && !hang, `${m.name}: of ${things} things that stand at its landmark and round about ${hang} hang over the ground on a side, the worst by ${highest.toFixed(2)} km`);
}
e.eph_free(g.h);
finish();
