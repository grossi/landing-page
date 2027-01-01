// The small moons that one can fly into (src/hollow.blood): that they are dealt as they should be, that a ship holds in each and comes out of
// it again from everywhere, that S stops it there, and that none is ever seen to change its shape.
//   node checks/open.mjs [deal meshes shell halves bored cage geode nest]     --day D   another day
import { args, finish, option, picked, say } from '../tools/common.mjs';
import { SHAPES, dealt, openMoons, rock } from '../tools/open.mjs';
import { Game, e } from './core.mjs';

const DAY = option('--day', '20270102'), DT = 1 / 60, len = (v) => Math.hypot(...v), sub = (a, b) => a.map((c, i) => c - b[i]), dot = (a, b) => a.reduce((s, c, i) => s + c * b[i], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Evenly all round. */
const round = (n) => Array.from({ length: n }, (_, k) => { const y = 1 - (2 * k + 1) / n, s = Math.sqrt(1 - y * y); return [s * Math.cos(2.4 * k), y, s * Math.sin(2.4 * k)]; });
const SLOW = { slow: true };

if (picked('deal')) for (const day of [DAY, '20270103', '20270104', '20261231']) {
  // (one cell more is asked than is judged: whose next one lies past the edge has no next one here)
  const all = dealt(day, 4), near = all.filter((c) => Math.max(...c.cell.map(Math.abs)) < 4), open = near.flatMap((c) => c.open), every = all.flatMap((c) => c.open), planets = near.reduce((s, c) => s + c.planets, 0), plain = near.reduce((s, c) => s + c.plain, 0);
  const alike = open.filter((o) => every.filter((q) => q !== o).sort((a, b) => len(sub(a.at, o.at)) - len(sub(b.at, o.at)))[0].shape === o.shape).length, twice = every.filter((o, i) => i && every[i - 1].shape === o.shape).length, each = SHAPES.map((_, k) => open.filter((o) => o.shape === k).length);
  // (whoever rests in one is taken along, and not into the star next door)
  const suns = all.filter((c) => c.sun), star = Math.min(...near.filter((c) => !c.sun).flatMap((c) => c.open.map((o) => Math.min(...suns.map((s) => len(sub(s.at, c.at)))) - o.way)));
  const low = Math.min(...open.map((o) => (o.way - 3 * o.r) / o.planet)), clear = Math.min(...open.map((o) => o.clear)), on = planets / open.length, sizes = open.map((o) => o.r);
  say(on > 3 && on < 5 && plain > open.length && !alike && !twice && low > 1.24 && clear > 0 && star > 2900 && Math.min(...sizes) >= 18 && Math.max(...sizes) < 90 && Math.min(...each) > 2,
    `${day}: ${open.length} open moons on ${planets} planets, one on ${on.toFixed(1)}, and ${plain} plain ones; ${alike} next to one of their kind and ${twice} after one; of each ${each.join(' ')}; what they take along begins at ${low.toFixed(2)} radii of the planet, and ${clear.toFixed(2)} beside the line over a landmark; none comes nearer a star next door than ${star.toFixed(0)} km`);
}

if (picked('meshes')) {
  // Every fixed number is sent once, or by one that sends it afresh each time; and who comes near one before its shape is made has it made at once
  const g = new Game(DAY), sent = new Map(), made = () => [0, 1, 2, 3, 4, 5].every((k) => sent.has(70 + k));
  g.on = { mesh: (id, stride, points, faces) => { if (id >= 50 && id < 100) (sent.get(id) ?? sent.set(id, []).get(id)).push(`${stride}/${points.length}/${faces.length}`); } };
  let n = 0; while (n < 3000 && !made()) { g.frame(DT, 0, 0, false); n++; }
  for (let i = 0; i < 60; i++) g.frame(DT, 0, 0, false);
  const twice = [...sent].filter(([, l]) => l.length > 1).map(([id]) => id);
  say(!twice.length && made(), `each of the ${sent.size} fixed meshes from 50 on has a number of its own${twice.length ? `, but not ${twice.join(', ')}` : ''}; the six shapes are made in the first ${n} frames`);
  let seen = 0, tried = 0; for (const o of dealt(DAY, 2).flatMap((c) => c.open).slice(0, 12)) { const h = new Game(DAY); h.start(-1); for (const far of [900, 300]) { e.eph_warp(h.h, o.at[0] + far * o.r, o.at[1], o.at[2], ...o.at); h.frame(DT, 0, 0, false); for (const q of openMoons(h)) { const d = len(sub(q.at, h.debug().p)); if (q.r > 0.001 * d) { tried++; if (!q.made) seen++; } } } e.eph_free(h.h); }
  say(!seen && tried > 12, `of ${tried} that stand in the view by more than a pixel right after a jump ${seen || 'none'} ${seen === 1 ? 'is' : 'are'} still a ball`);
  const times = []; { const h = new Game(DAY); for (let i = 0; i < n - 5; i++) { const t = performance.now(); h.frame(DT, 0, 0, false); if (i > 2) times.push(performance.now() - t); } e.eph_free(h.h); } times.sort((a, b) => a - b);
  console.log(`     a frame meanwhile takes ${times[times.length >> 1].toFixed(2)} ms, one in a hundred ${times[Math.floor(times.length * 0.99)].toFixed(2)}`);
  e.eph_free(g.h);
}

/** A game with the ship by that moon; `put` takes places in its own frame, in its radii. */
function by(o) {
  const g = new Game(DAY); g.start(-1);
  e.eph_warp(g.h, o.at[0] + 900, o.at[1], o.at[2], ...o.at); g.frame(DT, 0, 0, false); g.frame(DT, 0, 0, false);
  const now = () => openMoons(g).find((q) => Math.abs(q.r - o.r) < 1e-9), own = [];
  for (const d of [[1.5, 0, 0], [0, 1.5, 0], [0, 0, 1.5]]) { const c = now().at; e.eph_warp(g.h, ...c.map((v, i) => v + d[i] * o.r), ...c); g.frame(0, 0, 0, false); own.push(now().ship.map((c) => c / 1.5)); }
  const space = (v) => own.map((a) => dot(a, v));
  return { g, now, space, put(p, to) { const c = now().at, f = space(p), t = space(to); e.eph_warp(g.h, ...c.map((v, i) => v + f[i] * o.r), ...c.map((v, i) => v + t[i] * o.r)); } };
}
const WAYS = round(300), STEPS = 40, FAR = 2;
/** Where somebody who looks about steers to from there: where the sky is, or the most room. */
const looks = (o, p) => { const d = rock(o.shape, WAYS.flatMap((w) => Array.from({ length: STEPS }, (_, s) => p.map((c, i) => c + (w[i] * FAR * (s + 1)) / STEPS)))); let best = [-1, null]; WAYS.forEach((w, k) => { let s = 0; while (s < STEPS && d[k * STEPS + s] > 1.2 / o.r) s++; const f = s / STEPS + (s === STEPS ? 1 : 0); if (f > best[0]) best = [f, w]; }); return best[1]; };
const near = args.some((a) => SHAPES.some((s) => s.includes(a))) || !args.length ? dealt(DAY, 3).flatMap((c) => c.open) : [];
for (const [shape, name] of SHAPES.entries()) {
  if (!picked(name)) continue;
  // the smallest and the largest of the ten nearest of them
  const ten = near.filter((o) => o.shape === shape).slice(0, 10).sort((a, b) => a.r - b.r);
  for (const o of [ten[0], ten.at(-1)]) {
    const { g, now, space, put } = by(o), room = round(60).map((d, k) => d.map((c) => c * (0.1 + 0.8 * ((k * 0.618) % 1)))).filter((p) => rock(shape, [p])[0] * o.r > 0.7), sky = [];
    // with hands off the burn and S held, from places all over its inside: it stands, and goes on standing
    let drift = 0, wall = 1e9, pressed = 0; const some = room.filter((_, k) => k % Math.ceil(room.length / 8) === 0);
    for (const p of some) { put(p, p.map((c) => c * 2 + 0.01)); for (let i = 0; i < 240; i++) g.frame(DT, 0, 0, false, SLOW); let was = now().ship; const from = was; for (let i = 0; i < 1500; i++) { g.frame(DT, 0, 0, false, SLOW); if (i % 10) continue; const q = now(), v = (len(sub(q.ship, was)) * o.r) / (10 * DT); was = q.ship; wall = Math.min(wall, q.off * o.r); if (q.off * o.r < 0.62 && v > 0.1) pressed++; } drift = Math.max(drift, len(sub(was, from)) * o.r); }
    // a burn of two seconds and S
    let slow = 0; for (const d of round(4)) { const p = some[0]; put(p, p.map((c, i) => c + d[i])); for (let i = 0; i < 120; i++) g.frame(DT, 0, 0, true); let n = 0; while (g.debug().speed > 0.05 && n < 900) { g.frame(DT, 0, 0, false, SLOW); n++; } slow = Math.max(slow, n * DT); }
    // and on the burn: blind for three seconds, and then to where one sees the most
    let least = 1e9, eye = 1e9, out = 0, tried = 0, longest = 0; const ways = round(10);
    for (const [k, p] of some.entries()) { put(p, p.map((c, i) => c + ways[k % 10][i])); tried++; let aim = null, t = 0; for (; t < 60 / DT; t++) { let x = 0, y = 0; if (t > 3 / DT) { if (!aim || t % 40 === 0) aim = looks(o, now().ship); const D = g.debug(), w = space(aim), back = dot(w, D.nose) < 0; x = back ? 1 : Math.max(-1, Math.min(1, 3 * dot(w, cross(D.nose, D.crown)))); y = back ? 0 : Math.max(-1, Math.min(1, 3 * dot(w, D.crown))); } g.frame(DT, x, y, true); const q = now(); least = Math.min(least, q.off * o.r); eye = Math.min(eye, q.eye * o.r); if (len(q.ship) > 1.25) break; } if (t < 60 / DT) { out++; longest = Math.max(longest, t * DT); } }
    // (the small one in a nest moves who is in its way, and that is all that may)
    say(drift < (shape === 5 ? 0.8 * o.r : 0.05) && !pressed && slow < 4 && least > 0.55 && eye > 0 && out === tried && some.length > 4,
      `${name} of ${o.r.toFixed(0)} km: at rest it moves ${drift.toFixed(2)} km in 25 s, ${pressed ? 'pressed along the wall' : `never nearer the wall than ${wall.toFixed(1)}`}; S stops it in ${slow.toFixed(1)} s; on the burn ${least.toFixed(2)} km from rock at the least and the eye ${eye.toFixed(2)}; out from ${out} of ${tried} places, in ${longest.toFixed(0)} s at the longest`);
    e.eph_free(g.h);
  }
}
finish();
