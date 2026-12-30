// What the ground of each sort of bare planet is like without looking: how far it stands over
// the horizon of a ship 2 km up, how high it is, how steep, and what a sample of it costs.
//   node tools/relief.mjs [sort ...]
// The land only: what stands on it comes on top. Angles in degrees, over 60 spots on five planets.
import { e, numbers } from '../checks/core.mjs';
import { args } from './common.mjs';

const at = (list, q) => [...list].sort((a, b) => a - b)[Math.floor(q * (list.length - 1))];
const unit = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
let state = 7;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
for (const sort of args.length ? args.map(Number) : Array.from({ length: 16 }, (_, i) => i)) {
  const rise = [], range = [], slope = [];
  let cost = Infinity;
  for (let n = 0; n < 5; n++) {
    const baker = e.eph_baker(1000 + n * 7919, 7 + 16 * sort, 0, 200), R = 620, land = (dirs) => numbers(dirs, dirs.length, (a, k, o, m) => e.eph_land(baker, a, k, o, m));
    for (let m = 0; m < 12; m++) {
      const up = unit([random() - 0.5, random() - 0.5, random() - 0.5]), east = unit(cross(up, [0.3, 0.8, 0.4])), north = cross(up, east), eye = land(up)[0] + 2, dirs = [], off = [];
      for (let a = 0; a < 40; a++) for (let d = 10; d < 106; d += 1.6) { const w = d / R, t = (a / 40) * Math.PI * 2, s = Math.sin(w); dirs.push(...[0, 1, 2].map((i) => up[i] * Math.cos(w) + s * (east[i] * Math.cos(t) + north[i] * Math.sin(t)))); off.push(d); }
      const t = performance.now(), out = land(dirs);
      cost = Math.min(cost, ((performance.now() - t) * 1000) / off.length);
      const high = off.map((_, i) => out[i * 3]);
      // of a view a quarter as wide as the world: how high the land is on its skyline, in the mean
      const line = Array.from({ length: 40 }, (_, a) => Math.max(...off.slice(0, 60).map((d, i) => (Math.atan2(high[a * 60 + i] - eye - (d * d) / 2 / R, d) * 180) / Math.PI)));
      rise.push(Math.max(...line));
      range.push(at(high, 0.98) - at(high, 0.02));
      for (let i = 1; i < high.length; i++) if (off[i] > off[i - 1]) slope.push((Math.atan2(Math.abs(high[i] - high[i - 1]), 1.6) * 180) / Math.PI);
    }
    e.eph_baker_free(baker);
  }
  console.log(`sort ${String(sort).padStart(2)}: skyline ${at(rise, 0.1).toFixed(1).padStart(5)} ${at(rise, 0.5).toFixed(1).padStart(5)} ${at(rise, 0.9).toFixed(1).padStart(5)}   ${at(range, 0.5).toFixed(1).padStart(5)} km between low and high   steep: ${at(slope, 0.5).toFixed(0)}, ${at(slope, 0.95).toFixed(0)}   ${cost.toFixed(2)} us`);
}
