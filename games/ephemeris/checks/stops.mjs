// A ship that is slowed to a stop stays where it is, low over every sort of bare planet, and right
// against what stands there where it runs into something within 40 s. Something may be pulling at it: the Eyelet did, on a planet it reaches.
//   node checks/stops.mjs [sort00 pair00 ...]
import { args, finish, say } from '../tools/common.mjs';
import { near } from '../tools/planets.mjs';
import { read } from '../web/state.js';
import { Game, e, numbers } from './core.mjs';

const off = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// one of each sort, and IMBKHE-1 of 2027-02-05, which stands inside the Eyelet's reach
const PLANETS = [...Array.from({ length: 16 }, (_, k) => ['20261231', `sort${String(k).padStart(2, '0')}`]), ...Array.from({ length: 12 }, (_, k) => ['20261231', `pair${String(k).padStart(2, '0')}`]), ...Array.from({ length: 11 }, (_, k) => ['20261231', `more${String(k).padStart(2, '0')}`]), ['20270205', 'IMBKHE-1']].filter(([, name]) => !args.length || args.includes(name));
const seen = (g, p, scale) => {
  const v = numbers([], 12 * 64, (a, n, o, m) => e.eph_planets(g.h, o, m));
  for (let i = 0; i < 64; i++) if (v[i * 12 + 1] === p.seed) return [6, 7, 8].map((k) => v[i * 12 + k] * (v[i * 12 + 9] + p.radius / scale));
  return null;
};
let against = 0;
const lists = new Map();
for (const [day, name] of PLANETS) {
  if (!lists.has(day)) lists.set(day, near(day, 4));
  const p = lists.get(day).find((q) => q.sort === name || q.name === name), g = new Game(day), scale = Math.min(1, p.radius / 620), up = [0.7, 0.1, 0.707];
  let mid = [p.x, p.y, p.z];
  g.start(-1);
  e.eph_warp(g.h, mid[0] + p.radius * 3, mid[1], mid[2], ...mid);
  g.frame(1 / 60, 0, 0, false);
  // down until the ground is 2 km off
  for (let far = 1.3, i = 0; i < 8; i++) {
    // (one of a star has gone on round it since)
    const now = g.text(2).filter((q) => q.name === p.name).sort((a, b) => off([a.x, a.y, a.z], mid) - off([b.x, b.y, b.z], mid))[0] ?? p;
    mid = [now.x, now.y, now.z];
    const at = mid.map((v, k) => v + up[k] * p.radius * far);
    e.eph_warp(g.h, ...at, at[0] - 9, at[1] + 1, at[2] + 9);
    g.frame(1 / 60, 0, 0, false);
    far -= ((g.debug().altitude - 2 * scale) / p.radius) * 0.9;
  }
  // on for up to 40 s, or until it runs into something, and then S for five, and hands off for ten
  let met = false, place = null, moved = 0, stood = 0;
  for (let i = 0; i < 2400 && !met; i++) met = read(g.frame(1 / 60, 0.25 * Math.sin(i / 90), 0, false)).hit > 0.02;
  against += met;
  for (let i = 0; i < 900; i++) {
    g.frame(1 / 60, 0, 0, false, { slow: i < 300 });
    if (i < 300) continue;
    // where the eye is in the planet's own frame, local km: the planet turns, and the ship with it
    const ship = seen(g, p, scale);
    place ??= ship;
    stood += g.debug().stands;
    moved = Math.max(moved, off(ship, place));
  }
  say(stood === 600 && moved < 0.02, `${name}${met ? ', against something' : ''}: stands still for ${(stood / 60).toFixed(0)} of 10 s, and moved ${(moved * 1000).toFixed(1)} m`);
  e.eph_free(g.h);
}
if (!args.length) say(against >= 4, `${against} of them against something`);
finish();
