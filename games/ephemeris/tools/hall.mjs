// The halls under the clouds of some giants (src/worlds/8_hall.blood), for the checks and the tools: where the well of one is, in
// the planet's own frame, and how high its deck would lie there.
import { e, numbers } from '../checks/core.mjs';

const KINDS = [null, 'core', 'pillars', 'lanterns'];
/** The hall of a planet as `near` gives it, or null. `wide` is half as wide as the opening is, a share of the radius; `edge` how far out its edge is each way round, where 1 is that wide; `low(d)` how high the level of the deck is, local km. */
export function wellOf(p) {
  let n = 0;
  const v = numbers([], 85, (a, c, o, m) => { n = e.eph_hall(p.seed, p.dealt ?? p.make, p.radius, o, m); });
  if (!n) return null;
  const R = p.radius / Math.min(1, p.radius / 620);
  return { kind: KINDS[v[0]], at: v.slice(1, 4), a: v.slice(4, 7), b: v.slice(7, 10), long: v[10], wide: v[11], R, flat: v[12], edge: v.slice(13), low: (d) => -v[12] * d[1] * d[1] * R };
}

const hulls = new Map();
const hullOf = (name, fn) => { if (!hulls.has(name)) { let n = 0; const v = numbers([], 7 * 1200, (a, c, o, m) => { n = fn(o, m); }); hulls.set(name, Array.from({ length: n }, (_, i) => v.slice(i * 7, i * 7 + 7))); } return hulls.get(name); };
/** What stands about as `fn` lists it, each with its axes, and its limbs as rods in the planet's own frame: `a`, `b` and how thick. */
function standsOf(fn, hull) {
  let n = 0;
  const v = numbers([], 13 * 600, (a, c, o, m) => { n = fn(o, m); });
  return Array.from({ length: n }, (_, i) => {
    const t = v.slice(i * 13, i * 13 + 13), size = Math.hypot(...t.slice(4, 7)), to = (q) => [0, 1, 2].map((j) => t[1 + j] + t[4 + j] * q[0] + t[7 + j] * q[1] + t[10 + j] * q[2]);
    return { model: t[0], at: t.slice(1, 4), axes: [t.slice(4, 7), t.slice(7, 10), t.slice(10, 13)], size, to, rods: hull(t[0]).map((r) => ({ a: to(r.slice(0, 3)), b: to(r.slice(3, 6)), r: r[6] * size })) };
  });
}
/** The pillars of a planet, or its lanterns. */
export const pillarsOf = (p) => standsOf((o, m) => e.eph_pillars(p.seed, p.dealt ?? p.make, p.radius, o, m), (model) => hullOf(model, (o, m) => e.eph_pillar_hull(model, o, m)));
/** The large things of a like of a home world, without what of them is no rod. */
export const largeOf = (p) => standsOf((o, m) => e.eph_likes(p.seed, p.dealt ?? p.make, p.radius, o, m), (model) => hullOf(`${p.make % 16} ${model}`, (o, m) => e.eph_like_hull(p.make % 16, model, o, m)).filter((r) => r[6] > 0));
/** How far `q` is from the nearest of them, local km: under 0 inside. */
export function clearOf(pillars, q) {
  let least = 30;
  for (const t of pillars) {
    if (Math.hypot(...t.at.map((c, i) => c - q[i])) > (t.model < 16 ? 150 : 420)) continue;
    for (const { a, b, r } of t.rods) { const d = b.map((c, i) => c - a[i]), x = q.map((c, i) => c - a[i]), l = d[0] * d[0] + d[1] * d[1] + d[2] * d[2], u = l ? Math.min(1, Math.max(0, (d[0] * x[0] + d[1] * x[1] + d[2] * x[2]) / l)) : 0; least = Math.min(least, Math.hypot(...x.map((c, i) => c - u * d[i])) - r); }
  }
  return least;
}

const unit = (v) => { const n = Math.hypot(...v); return v.map((c) => c / n); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Where to look at what one flies along in there, for `stand`: low in the `nth` gap of a core that goes on for 50 km, along it; or beside the foot of a pillar. */
export function closeTo(p, nth = 0) {
  const w = wellOf(p), k = e.eph_baker(p.seed, p.dealt ?? p.make, 0, p.radius), land = (d) => numbers(unit(d), 3, (a, c, o, m) => e.eph_land(k, a, c, o, m)), at = (d, h) => unit(d).map((c) => c * (w.R + h));
  let view = null;
  if (w.kind !== 'core') {
    const t = pillarsOf(p).filter((x) => Math.hypot(...x.at.map((c, i) => c / w.R - w.at[i])) < 0.5)[nth], r = t.rods.find((x) => Math.hypot(...x.a) - w.R - land(x.a)[0] > 12) ?? t.rods[0], up = unit(r.a), side = unit(cross(up, [0.3, 0.2, 0.9])), from = r.a.map((c, i) => c + (r.r + 30) * side[i]), low = land(from)[0] + 8;
    view = { from: at(from, Math.max(low, Math.hypot(...from) - w.R)), to: r.a.map((c, i) => c + 3 * up[i]) };
  } else for (let i = 0, n = 0; i < 900 && !view; i++) {
    const a = i * 2.4, far = 0.25 * Math.sqrt(i) * w.wide, d = unit(w.at.map((c, j) => c + far * (Math.cos(a) * w.a[j] + Math.sin(a) * w.b[j])));
    if (land(d)[1] > 0.05) continue;
    let best = [0, null];
    for (let j = 0; j < 24; j++) { const s = unit(cross(d, [Math.cos(j * 0.26), 0.3, Math.sin(j * 0.26)])); let x = 0; while (x < 90 && land(d.map((c, l) => c + (x / w.R) * s[l]))[1] < 0.5) x += 2; if (x > best[0]) best = [x, s]; }
    if (best[0] >= 50 && n++ === nth) { const h = land(d)[0] + 12; view = { from: at(d, h), to: at(d.map((c, l) => c + 0.05 * best[1][l]), h + 1) }; }
  }
  e.eph_baker_free(k);
  return view;
}
