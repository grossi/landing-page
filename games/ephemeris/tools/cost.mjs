// What a world costs: node tools/cost.mjs [world 0..6 ..., default all]
// The budget: a probe under 0.6 microseconds, a frame of low flight under
// 1 ms at the median and 6 ms at the 99th percentile.
import { e, Game, numbers } from '../checks/core.mjs';
import { WORLDS, args } from './common.mjs';

for (const kind of args.length ? args.map(Number) : WORLDS.keys()) {
  const g = new Game('20261127'), dirs = [];
  for (let i = 0; i < 2000; i++) {
    const z = 1 - (2 * i + 1) / 2000, a = i * 2.399963, r = Math.sqrt(1 - z * z);
    dirs.push(r * Math.cos(a), z, r * Math.sin(a));
  }
  let best = Infinity, low = Infinity, high = -Infinity;
  for (let k = 0; k < 12; k++) {
    const t = performance.now();
    const out = numbers(dirs, 8000, (a, n, o, m) => e.eph_probe(g.h, kind, a, n, o, m));
    best = Math.min(best, performance.now() - t);
    if (!k) for (let i = 1; i < 8000; i += 4) { low = Math.min(low, out[i]); high = Math.max(high, out[i]); }
  }
  g.start(1, kind);
  const cost = [];
  for (let i = 0; i < 2400; i++) {
    const t = performance.now();
    g.frame(1 / 60, 0.35 * Math.sin(i / 70), i < 500 ? -0.1 : 0.02, i % 500 > 260);
    cost.push(performance.now() - t);
  }
  cost.sort((a, b) => a - b);
  const at = (q) => cost[Math.floor(q * cost.length)].toFixed(2);
  console.log(`world ${kind}: probe ${(best / 2).toFixed(2)} us, land ${low.toFixed(1)} to ${high.toFixed(1)} km, frame ${at(0.5)} ms, 99% ${at(0.99)}, worst ${cost.at(-1).toFixed(1)}`);
  e.eph_free(g.h);
}
