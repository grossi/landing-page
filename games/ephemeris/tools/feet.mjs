// How what stands on a planet stands: how far the highest side of each foot is over the ground there. For the checks (moons, feet).
import { e, numbers } from '../checks/core.mjs';
import { markOf } from './planets.mjs';

const BIG = 600000, out = e.blood_alloc(BIG * 8, 16) >>> 0, place = e.blood_alloc(24, 16) >>> 0;
const len = (v) => Math.hypot(...v), unit = (v) => v.map((c) => c / len(v)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const turn = ([x, y, z, w], [a, b, c]) => { const u = 2 * (y * c - z * b), v = 2 * (z * a - x * c), t = 2 * (x * b - y * a); return [a + w * u + y * t - z * v, b + w * v + z * u - x * t, c + w * t + x * v - y * u]; };
/** All that stands at the landmark of `p` and at eight places round about (or about `at`), each once: its crop and model, how wide its foot and how tall it is, local km, whether the land is made round it, and how far it hangs, by the highest of four sides of a round foot, or with `own` by where it has feet. */
export function feetOf(p, make, { at = null, places = 9 } = {}) {
  const ground = e.eph_baker(p.seed, make, 0, p.radius), R = Math.max(p.radius, 620), mark = markOf({ ...p, make }), mid = unit(at ?? mark.way ?? [0.6, 0.5, 0.62]), a = unit(cross(mid, [0.3, 0.2, 0.9])), b = cross(mid, a), seen = new Map();
  const over = (q) => len(q) - R - numbers(unit(q), 3, (x, c, o, n) => e.eph_land(ground, x, c, o, n))[0];
  for (let s = 0; s < places; s++) {
    const far = s ? (mark.wide || 0.1) * (s % 2 ? 1 : 0.6) : 0, d = unit(mid.map((c, i) => c + far * (Math.cos(s * 0.785) * a[i] + Math.sin(s * 0.785) * b[i])));
    new Float64Array(e.memory.buffer, place, 3).set(d.map((c) => c * (R + 5)));
    const n = e.eph_footed(ground, make % 1024, place, 3, out, BIG), all = Array.from(new Float64Array(e.memory.buffer, out, n * 12));
    for (let i = 0; i < n; i++) { const t = all.slice(i * 12, i * 12 + 12); seen.set(t.slice(0, 5).map((x) => x.toFixed(2)).join(), t); }
  }
  const feet = new Map(), feetAt = (crop, model) => { const k = `${crop} ${model}`; if (!feet.has(k)) feet.set(k, numbers([], 12, (_, l, o) => e.eph_feet(make % 1024, crop, model, o, 12))); return feet.get(k).flatMap((r, i) => (r > 0 ? [[r * Math.cos((i * Math.PI) / 6), r * Math.sin((i * Math.PI) / 6)]] : [])); };
  const things = [...seen.values()].map((t) => ({ crop: t[0], model: t[1], foot: t[9], tall: t[10], seated: !!t[11], hangs: (own = false) => Math.max(...(own ? feetAt(t[0], t[1]) : [[1, 0], [-1, 0], [0, 1], [0, -1]]).map(([x, z]) => { const o = turn(t.slice(5, 9), [x * t[9], 0, z * t[9]]); return over(t.slice(2, 5).map((c, i) => c + o[i])); })) }));
  return { things, free: () => e.eph_baker_free(ground) };
}
