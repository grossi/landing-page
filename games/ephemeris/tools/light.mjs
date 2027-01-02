// The light that runs in a dark giant (src/worlds/8_dark.blood), for the checks and the tools: where its way is, in the planet's own frame, local km.
import { e, numbers } from '../checks/core.mjs';

const long = (v) => Math.hypot(...v), unit = (v) => { const n = long(v); return v.map((c) => c / n); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The same sum as `giant_bent` in src/worlds/8_giant.blood, for a place on a dark one: 0 along the middle of a canyon. */
const bent = (q) => { const [x, y, z] = q.map((c) => c * 0.6), b = Math.sin(0.0083 * x - 0.0061 * y + 0.0072 * z + 1.3), c = Math.sin(0.0171 * y + 0.0119 * x - 0.0143 * z + b); return Math.sin(0.0109 * z + 0.0127 * y - 0.0094 * x + 1.2 * b + 0.5 * c); };
/** The way of the light on a planet as `near` gives it, or null. `way(s, y, x)` is a place `s` km along it, `y` over the level of the deck and `x` aside from the middle of the canyon; `along(q)`, `high(q)` the
 *  same of a place. `gone(s, age)`: how many km the last front is ahead of there. `tree`: its foot, and its three axes. */
export function lightOf(p) {
  let n = 0; const v = numbers([], 12, (a, c, o, m) => { n = e.eph_light(p.seed, p.dealt ?? p.make, p.radius, o, m); }); if (!n) return null;
  const at = v.slice(0, 3), ahead = v.slice(3, 6), [LONG, FAST, EVERY, OPEN, flat, deep] = v.slice(6), pole = cross(at, ahead), R = p.radius / Math.min(1, p.radius / 620);
  const on = (s, x) => unit(at.map((c, i) => c * Math.cos(s / R) + ahead[i] * Math.sin(s / R) + (pole[i] * x) / R)), low = (d) => flat * d[1] * d[1] * R;
  const mids = Array.from({ length: LONG / 10 + 3 }, (_, k) => { let best = 0, least = 9; for (let x = -60; x <= 60; x += 0.5) { const b = Math.abs(bent(on(k * 10, x).map((c) => c * R))); if (b < least) [least, best] = [b, x]; } return best; });
  const mid = (s) => { const k = Math.max(0, Math.min(mids.length - 2, s / 10)), f = k - Math.floor(k); return mids[Math.floor(k)] * (1 - f) + mids[Math.floor(k) + 1] * f; };
  const up = on(LONG, 0), z = unit(ahead.map((c, i) => c - dot(ahead, up) * up[i]));
  return { R, flat, LONG, FAST, EVERY, OPEN, on, way: (s, y, x = 0) => { const d = on(s, mid(s) + x); return d.map((c) => c * (R + y - low(d))); }, along: (q) => R * Math.atan2(dot(q, ahead), dot(q, at)), high: (q) => long(q) - R + low(unit(q)), gone: (s, age) => ((((age - s / FAST) % EVERY) + EVERY) % EVERY) * FAST,
    tree: { foot: up.map((c) => c * (R - low(up) - deep)), axes: [cross(up, z), up, z] } };
}
