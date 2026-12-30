// Low over each sort of planet beyond home, without a browser: what a frame costs the module,
// how high the ship goes, and how often it runs into something.
//   node tools/wander.mjs [--day 20261231] [sort ...]
import { e, Game } from '../checks/core.mjs';
import { read } from '../web/state.js';
import { args, option } from './common.mjs';
import { near, sortName } from './planets.mjs';

const day = option('--day', '20261231'), all = near(day, 4), only = args.map(sortName);
const at = (list, q) => [...list].sort((a, b) => a - b)[Math.floor(q * (list.length - 1))];
for (const sort of only.length ? only : [...new Set(all.map((p) => p.sort))].sort()) {
  const p = all.find((q) => q.sort === sort), g = new Game(day), cost = [], high = [];
  if (!p) continue;
  g.start(-1);
  e.eph_warp(g.h, p.x + p.radius * 3, p.y, p.z, p.x, p.y, p.z);
  g.frame(1 / 60, 0, 0, false);
  const scale = Math.min(1, p.radius / 620), find = () => g.text(2).filter((q) => q.name === p.name).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) - Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z))[0];
  for (let h = 1.3, i = 0; i < 8; i++) { const q = find(), r = q.radius * h; e.eph_warp(g.h, q.x + r * 0.7, q.y + r * 0.1, q.z + r * 0.7, q.x + r * 0.7 - 9, q.y + r * 0.1 + 1, q.z + r * 0.7 + 9); g.frame(1 / 60, 0, 0, false); h -= ((g.debug().altitude - 4 * scale) / q.radius) * 0.9; }
  let hits = 0, hurt = 0, still = 0, draws = 0;
  for (let i = 0; i < 1200; i++) {
    const t = performance.now(), s = read(g.frame(1 / 60, 0.3 * Math.sin(i / 70), i % 600 < 200 ? -0.12 : 0.02, i % 500 > 330));
    cost.push(performance.now() - t);
    high.push(s.altitude / scale);
    if (s.hit > 0.02) hits++;
    if (s.hurt) hurt++;
    if (s.speed < 0.2 * scale) still++;
    draws = Math.max(draws, g.draws);
  }
  console.log(`${sort} ${String(Math.round(p.radius)).padStart(5)} km: frame ${at(cost, 0.5).toFixed(2)} ms, 99% ${at(cost, 0.99).toFixed(1)}, worst ${Math.max(...cost).toFixed(0)}   height ${at(high, 0.1).toFixed(1)} ${at(high, 0.5).toFixed(1)} ${at(high, 0.9).toFixed(1)}   ran into something in ${hits} frames, thrown ${hurt} times, stood still ${still}   ${draws} draws`);
  e.eph_free(g.h);
}
