// The halls under the clouds of some giants (src/worlds/8_hall.blood), for the checks and the tools: where the well of one is, in
// the planet's own frame, and how high its deck would lie there.
import { e, numbers } from '../checks/core.mjs';

const KINDS = [null, 'core', 'pillars'];
/** The hall of a planet as `near` gives it, or null. `wide` is half as wide as the opening is, a share of the radius; `low(d)` how high the level of the deck is, local km. */
export function wellOf(p) {
  let n = 0;
  const v = numbers([], 13, (a, c, o, m) => { n = e.eph_hall(p.seed, p.dealt ?? p.make, p.radius, o, m); });
  if (!n) return null;
  const R = p.radius / Math.min(1, p.radius / 620);
  return { kind: KINDS[v[0]], at: v.slice(1, 4), a: v.slice(4, 7), b: v.slice(7, 10), long: v[10], wide: v[11], R, low: (d) => -v[12] * d[1] * d[1] * R };
}

const hulls = new Map();
const hullOf = (model) => { if (!hulls.has(model)) { let n = 0; const v = numbers([], 7 * 400, (a, c, o, m) => { n = e.eph_pillar_hull(model, o, m); }); hulls.set(model, Array.from({ length: n }, (_, i) => v.slice(i * 7, i * 7 + 7))); } return hulls.get(model); };
/** The pillars of a planet, each with its limbs as rods in the planet's own frame: `a`, `b` and how thick. */
export function pillarsOf(p) {
  let n = 0;
  const v = numbers([], 13 * 240, (a, c, o, m) => { n = e.eph_pillars(p.seed, p.dealt ?? p.make, p.radius, o, m); });
  return Array.from({ length: n }, (_, i) => {
    const t = v.slice(i * 13, i * 13 + 13), size = Math.hypot(...t.slice(4, 7)), to = (q) => [0, 1, 2].map((j) => t[1 + j] + t[4 + j] * q[0] + t[7 + j] * q[1] + t[10 + j] * q[2]);
    return { model: t[0], at: t.slice(1, 4), size, rods: hullOf(t[0]).map((r) => ({ a: to(r.slice(0, 3)), b: to(r.slice(3, 6)), r: r[6] * size })) };
  });
}
/** How far `q` is from the nearest of them, local km: under 0 inside. */
export function clearOf(pillars, q) {
  let least = 1e9;
  for (const t of pillars) {
    if (Math.hypot(...t.at.map((c, i) => c - q[i])) > 420) continue;
    for (const { a, b, r } of t.rods) { const d = b.map((c, i) => c - a[i]), x = q.map((c, i) => c - a[i]), l = d[0] * d[0] + d[1] * d[1] + d[2] * d[2], u = l ? Math.min(1, Math.max(0, (d[0] * x[0] + d[1] * x[1] + d[2] * x[2]) / l)) : 0; least = Math.min(least, Math.hypot(...x.map((c, i) => c - u * d[i])) - r); }
  }
  return least;
}
