// The long things of the bare planets (src/worlds/7_long.blood) for checks and tools: where one is, what stands along it, and where a ship is.
import { Game, e, numbers } from '../checks/core.mjs';
import { HEAD, PLANET, PROGRAM, SIGNALS, STRIDE } from '../web/layout.js';

const sub = (a, b) => a.map((c, i) => c - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], long = (v) => Math.hypot(...v);

/** What is known of the long thing of a planet: null if it has none. `on(run, u)` is the way up there and the way on. It holds half a MB of the module until `free()`. */
export function longOf(p) {
  const k = e.eph_baker(p.seed, p.dealt, 0, p.radius), scale = Math.min(1, p.radius / 620), R = p.radius / scale;
  const told = numbers([0, 0], 13, (a, c, o, m) => e.eph_long(k, a, c, o, m)); if (!told[0]) { e.eph_baker_free(k); return null; }
  const on = (run, u) => { const v = numbers([run, u], 13, (a, c, o, m) => e.eph_long(k, a, c, o, m)); return { d: v.slice(7, 10), way: v.slice(10, 13) }; };
  const land = (dirs) => { const out = []; for (let i = 0; i < dirs.length; i += 2600) { const its = dirs.slice(i, i + 2600), v = numbers(its.flat(), its.length * 3, (a, c, o, m) => e.eph_land(k, a, c, o, m)); for (let j = 0; j < its.length; j++) out.push(v.slice(j * 3, j * 3 + 3)); } return out; };
  let n = 0; const v = numbers([0], 6000, (a, c, o, m) => { n = e.eph_along(k, a, c, o, m); });
  const things = Array.from({ length: n }, (_, i) => { const t = v.slice(i * 13, i * 13 + 13); return { model: t[0], axes: [t.slice(1, 4), t.slice(4, 7), t.slice(7, 10)], at: t.slice(10, 13), size: long(t.slice(1, 4)) }; });
  /** Where its lamps are at `t` seconds, and how bright. */
  const lamps = (t) => { const w = numbers([t], 6000, (a, c, o, m) => e.eph_along(k, a, c, o, m)), at = n * 13; return Array.from({ length: w[at] }, (_, i) => w.slice(at + 1 + i * 4, at + 5 + i * 4)); };
  return { kind: told[0], runs: [[told[2], told[3]], [told[4], told[5]]].slice(0, told[1]), joint: told[6], on, land, things, R, scale, lamps, free: () => e.eph_baker_free(k) };
}
/** The same without what must be asked of the module (`on`, `land`, `lamps`): only numbers, and nothing to free. */
export function longTold(p) { const l = longOf(p); if (!l) return null; l.free(); const { kind, runs, joint, things, R, scale } = l; return { kind, runs, joint, things, R, scale }; }
/** The first of these planets that has one of a kind (1 a vein, 2 a wall, 3 a covered way, 4 skips), and it, to be freed: null if none has. */
export function firstLong(planets, kind) { for (const p of planets) { const l = longOf(p); if (l?.kind === kind) return { p, l }; l?.free(); } return null; }
/** What of a model is solid. */
const solids = new Map();
const solid = (kind, model) => { const key = `${kind} ${model}`; if (!solids.has(key)) { let n = 0; const v = numbers([], 7 * 400, (a, c, o, m) => { n = e.eph_along_hull(kind, model, o, m); }); solids.set(key, Array.from({ length: n }, (_, i) => v.slice(i * 7, i * 7 + 7))); } return solids.get(key); };
const toBlock = (x, r) => {
  if (r[6] < 0) { const [u, y, w] = sub(x, r.slice(0, 3)), t = -1 - r[6], d = [Math.abs(u * Math.cos(t) - w * Math.sin(t)) - r[3], Math.abs(y) - r[4], Math.abs(u * Math.sin(t) + w * Math.cos(t)) - r[5]]; return Math.hypot(...d.map((c) => Math.max(0, c))) + Math.min(0, Math.max(...d)); }
  const a = r.slice(0, 3), d = sub(r.slice(3, 6), a), l = dot(d, d), t = l ? Math.min(1, Math.max(0, dot(sub(x, a), d) / l)) : 0; return long(sub(x, a.map((c, i) => c + t * d[i]))) - r[6];
};
/** How far `q`, local km from the planet's middle, is from the nearest solid thing along it. */
export const clear = (l, q) => { let least = 1e9; for (const t of l.things) { const off = sub(q, t.at); if (long(off) > (l.kind === 4 ? 70 : 48) * t.size) continue; const at = t.axes.map((a) => dot(off, a) / (t.size * t.size)); for (const b of solid(l.kind, t.model)) least = Math.min(least, toBlock(at, b) * t.size); } return least; };

/** The stick of somebody who flies `to`, in the planet's frame, with `f` from `frameOf`. */
export function steer(g, f, to) { const d = g.debug(), way = sub(f.world(to), d.p), n = long(way), v = way.map((c) => c / n), side = [d.nose[1] * d.crown[2] - d.nose[2] * d.crown[1], d.nose[2] * d.crown[0] - d.nose[0] * d.crown[2], d.nose[0] * d.crown[1] - d.nose[1] * d.crown[0]], held = (x) => Math.max(-1, Math.min(1, 3 * x)); return dot(v, d.nose) < 0 ? [1, 0.2] : [held(dot(v, side)), held(dot(v, d.crown))]; }

/** The planet `p` as it stands now. */
export const now = (g, p) => { const off = (w) => long(sub([w.x, w.y, w.z], [p.x, p.y, p.z])); return g.text(2).filter((w) => w.name === p.name).sort((a, b) => off(a) - off(b))[0]; };
/** Where ship and eye are in the frame of the planet whose ground is drawn, local km, and the way from there to where things are: null if none is. */
export function frameOf(g) {
  const list = g.list(), row = (id, tiled) => { for (let i = 0; i < g.draws * STRIDE; i += STRIDE) if (list[i] === id && (!tiled || list[i + PLANET.tiled] > 0)) return list.slice(i, i + STRIDE); return null; };
  const w = row(PROGRAM.GROUND, true), v = row(PROGRAM.SHIP); if (!w || !v) return null;
  const M = [0, 4, 8].map((c) => [w[HEAD.model + c], w[HEAD.model + c + 1], w[HEAD.model + c + 2]]), l2 = dot(M[0], M[0]), ground = [0, 1, 2].map((i) => w[HEAD.place + i]), ship = [0, 1, 2].map((i) => v[HEAD.place + i]), at = g.debug().p, inn = (x) => M.map((c) => dot(c, sub(x, ground)) / l2 / w[PLANET.unit]);
  // (`told`: what the shaders are told of a lamp, `tell_lamp` in src/worlds/7_long.blood)
  return { q: inn(ship), eye: inn([0, 0, 0]), under: w[PLANET.under], told: [9, 13, 12, 16].map((i) => w[SIGNALS + i]), world: (q) => [0, 1, 2].map((i) => at[i] - ship[i] + ground[i] + w[PLANET.unit] * (M[0][i] * q[0] + M[1][i] * q[1] + M[2][i] * q[2])) };
}
/** Puts the ship of a game at `from` looking at `to`, both in the frame of planet `p`, and lets `last` seconds go by after. */
export function putAt(g, p, from, to, last = 0) {
  for (let i = 0; i < 5; i++) {
    const f = frameOf(g); if (!f) { const c = now(g, p); e.eph_warp(g.h, c.x + p.radius * 1.02, c.y, c.z, c.x, c.y, c.z); } else e.eph_warp(g.h, ...f.world(from), ...f.world(to));
    if (i < 4) g.frame(1 / 60, 0, 0, false, { slow: true }); else if (last !== null) g.frame(last, 0, 0, false);
  }
}
/** A game over a planet, with its ground there. */
export function over(day, p) { const g = new Game(day); g.start(-1); e.eph_warp(g.h, p.x + p.radius * 1.6, p.y, p.z, p.x, p.y, p.z); for (let i = 0; i < 3; i++) g.frame(1 / 60, 0, 0, false); return g; }
