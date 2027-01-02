// The small moons that one can fly into (src/hollow.blood): that they are dealt as they should be, that a ship holds in each and comes out of
// it again from everywhere, that S stops it there, and that none is ever seen to change its shape.
//   node checks/open.mjs [deal meshes shell halves bored cage geode nest]     --day D   another day
import { args, finish, option, picked, say } from '../tools/common.mjs';
import { HEAD, STRIDE } from '../web/layout.js';
import { SHAPES, dealt, meshes, openMoons, rock, shipRoom } from '../tools/open.mjs';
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
  // Every fixed number is sent once, or by one that sends it afresh each time; and who comes near one before its shape is made has it made
  const g = new Game(DAY), sent = new Map(), made = () => [0, 1, 2, 3, 4, 5].every((k) => sent.has(70 + k));
  g.on = { mesh: (id, stride, points, faces) => { if (id >= 50 && id < 100) (sent.get(id) ?? sent.set(id, []).get(id)).push(`${stride}/${points.length}/${faces.length}`); } };
  let n = 0; while (n < 3000 && !made()) { g.frame(DT, 0, 0, false); n++; }
  for (let i = 0; i < 60; i++) g.frame(DT, 0, 0, false);
  const twice = [...sent].filter(([, l]) => l.length > 1).map(([id]) => id);
  say(!twice.length && made(), `each of the ${sent.size} fixed meshes from 50 on has a number of its own${twice.length ? `, but not ${twice.join(', ')}` : ''}; the six shapes are made in the first ${n} frames`);
  // (right after a jump, as where a flight is taken up: what stands larger than some three pixels is whole at once, the rest within seconds, and no frame waits for all of them)
  let seen = 0, tried = 0, late = 0, longest = 0; for (const o of dealt(DAY, 2).flatMap((c) => c.open).slice(0, 6)) for (const far of [900, 200]) { const h = new Game(DAY); h.start(-1); e.eph_warp(h.h, o.at[0] + far * o.r, o.at[1], o.at[2], ...o.at); const balls = (least) => openMoons(h).filter((q) => q.r / len(sub(q.at, h.debug().p)) > least).map((q) => q.made);
    h.frame(DT, 0, 0, false); const near = balls(0.0015); tried += near.length; seen += near.filter((m) => !m).length; let k = 0; for (; k < 400 && balls(0.0008).some((m) => !m); k++) h.frame(DT, 0, 0, false); longest = Math.max(longest, k); if (balls(0.0008).some((m) => !m)) late++; e.eph_free(h.h); }
  say(!seen && tried > 5 && !late, `of ${tried} that stand in the view by more than three pixels right after a jump ${seen || 'none'} ${seen === 1 ? 'is' : 'are'} still a ball, and of all larger than one pixel none is after ${longest} frames`);
  const times = []; { const h = new Game(DAY); for (let i = 0; i < n - 5; i++) { const t = performance.now(); h.frame(DT, 0, 0, false); if (i > 2) times.push(performance.now() - t); } e.eph_free(h.h); } times.sort((a, b) => a - b);
  console.log(`     a frame meanwhile takes ${times[times.length >> 1].toFixed(2)} ms, one in a hundred ${times[Math.floor(times.length * 0.99)].toFixed(2)}`);
  e.eph_free(g.h);
}

if (picked('meshes')) {
  // (the crystals of a geode have open feet, six edges to each, deep in the wall)
  const torn = meshes(DAY).map((m) => m.torn()); say(torn.every((n, k) => (k === 4 ? n % 6 === 0 && n < 500 : n === 0)), `none of the six meshes is torn or cut off: open edges ${torn.join(' ')}`);
}

/** A game with the ship by that moon. All of it goes by the picture: the axes are those of its model, as it is drawn, and `see` tells where ship and eye are for that,
 *  in its radii. (Ask the sum alone, and nobody notices that it holds the ship off a rock that lies otherwise than the one in the picture.) */
function by(o) {
  const g = new Game(DAY); g.start(-1);
  e.eph_warp(g.h, o.at[0] + 900, o.at[1], o.at[2], ...o.at); g.frame(DT, 0, 0, false); g.frame(DT, 0, 0, false);
  const now = () => openMoons(g).find((q) => Math.abs(q.r - o.r) < 1e-9);
  /** Its model: three axes of its radius' length, and its middle from the eye. */
  const model = () => { const l = g.list(); for (let i = 0; i < l.length; i += STRIDE) if (l[i + HEAD.mesh] === 70 + o.shape && Math.abs(len(Array.from(l.slice(i + HEAD.model, i + HEAD.model + 3))) / o.r - 1) < 1e-4) return [0, 4, 8, 12].map((k) => Array.from(l.slice(i + HEAD.model + k, i + HEAD.model + k + 3))); return null; };
  const axes = model().slice(0, 3).map((a) => a.map((c) => c / o.r)), space = (v) => [0, 1, 2].map((i) => axes[0][i] * v[0] + axes[1][i] * v[1] + axes[2][i] * v[2]), own = (v) => axes.map((a) => dot(a, v));
  const see = () => { const m = model(), eye = own(m[3]).map((c) => -c / o.r), q = now(), D = g.debug(); return { eye, ship: own(sub(D.p, q.at)).map((c) => c / o.r), q }; };
  return { g, now, space, own, see, put(p, to) { const c = now().at, f = space(p), t = space(to); e.eph_warp(g.h, ...c.map((v, i) => v + f[i] * o.r), ...c.map((v, i) => v + t[i] * o.r)); } };
}
const MESH = args.some((a) => SHAPES.some((s) => s.includes(a))) || !args.length ? meshes(DAY) : [], off = (p, d) => len(sub(p, d.map((c) => c * dot(p, d)))), SECOND = [-0.5, 0.3, 0.81].map((c) => c / len([-0.5, 0.3, 0.81]));
/** Whether a place as far out as the middle of the wall is in one of the ways in: nowhere else may one see the sky. */
const open = [(p) => off(p, [1, 0, 0]) < (p[0] > 0 ? 0.5 : 0.32), (p) => Math.abs(p[0] + 0.1 * Math.sin(2.6 * p[1]) + 0.06 * Math.sin(3.4 * p[2] + 1)) < 0.24, (p) => len([p[1] - 0.16 * Math.sin(2.2 * p[0]), p[2] - 0.13 * Math.sin(1.7 * p[0] + 0.8)]) < 0.42, () => true, (p) => p[0] > 0 && off(p, [1, 0, 0]) < 0.72, (p) => (p[0] > 0 && off(p, [1, 0, 0]) < 0.57) || (dot(p, SECOND) > 0 && off(p, SECOND) < 0.47)];
/** Looks along `ways` from a place at what is drawn: how often one sees the back of a wall, and how often the sky where there is no way out. */
function look(shape, from, ways) {
  let back = 0, hole = 0; const R = 0.86;
  for (const d of ways) { const h = MESH[shape].ray(from, d); if (h) { if (!h.front) back++; continue; } const b = dot(from, d), c = dot(from, from) - R * R, k = b * b - c; if (k <= 0) continue; for (const t of [-b - Math.sqrt(k), -b + Math.sqrt(k)]) if (t > 0 && !open[shape](from.map((x, i) => x + t * d[i]))) hole++; }
  return [back, hole];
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
    const { g, now, space, see, put } = by(o), room = round(60).map((d, k) => d.map((c) => c * (0.1 + 0.8 * ((k * 0.618) % 1)))).filter((p) => rock(shape, [p])[0] * o.r > 0.7), sky = [];
    // what holds the ship is what one sees: both have it in the same place
    let apart = 0; for (const p of room.slice(0, 6)) { put(p, [0, 0, 0]); g.frame(DT, 0, 0, false, SLOW); const s = see(); apart = Math.max(apart, len(sub(s.ship, s.q.ship)), len(sub(s.eye, s.q.lens))); }
    // from inside all round, and from outside into each way in: no sky but through one of them, and no back of a wall
    const all = round(260), eyes = []; let back = 0, hole = 0; const count = ([b, h]) => { back += b; hole += h; };
    for (const p of room.slice(0, 8)) count(look(shape, p, all));
    for (const d of round(40)) if (open[shape](d.map((c) => c * 0.86))) { const p = d.map((c) => c * 1.7); count(look(shape, p, all.map((w) => { const t = sub(w.map((c) => c * 0.8), p), l = len(t); return t.map((c) => c / l); }))); }
    // with hands off the burn and S held, from places all over its inside: it stands, and goes on standing
    let drift = 0, wall = 1e9, pressed = 0; const some = room.filter((_, k) => k % Math.ceil(room.length / 8) === 0);
    for (const p of some) { put(p, p.map((c) => c * 2 + 0.01)); for (let i = 0; i < 240; i++) g.frame(DT, 0, 0, false, SLOW); let was = now().ship; const from = was; for (let i = 0; i < 1500; i++) { g.frame(DT, 0, 0, false, SLOW); if (i % 10) continue; const q = now(), v = (len(sub(q.ship, was)) * o.r) / (10 * DT); was = q.ship; wall = Math.min(wall, q.off * o.r); if (q.off * o.r < 0.62 && v > 0.1) pressed++; } drift = Math.max(drift, len(sub(was, from)) * o.r); }
    // a burn of two seconds and S
    let slow = 0; for (const d of round(4)) { const p = some[0]; put(p, p.map((c, i) => c + d[i])); for (let i = 0; i < 120; i++) g.frame(DT, 0, 0, true); let n = 0; while (g.debug().speed > 0.05 && n < 900) { g.frame(DT, 0, 0, false, SLOW); n++; } slow = Math.max(slow, n * DT); }
    // and on the burn: blind for three seconds, and then to where one sees the most
    let least = 1e9, eye = 1e9, out = 0, tried = 0, longest = 0; const ways = round(10);
    for (const [k, p] of some.entries()) { put(p, p.map((c, i) => c + ways[k % 10][i])); tried++; let aim = null, t = 0; for (; t < 60 / DT; t++) { let x = 0, y = 0; if (t > 3 / DT) { if (!aim || t % 40 === 0) aim = looks(o, now().ship); const D = g.debug(), w = space(aim), back = dot(w, D.nose) < 0; x = back ? 1 : Math.max(-1, Math.min(1, 3 * dot(w, cross(D.nose, D.crown)))); y = back ? 0 : Math.max(-1, Math.min(1, 3 * dot(w, D.crown))); } g.frame(DT, x, y, true); const q = now(); least = Math.min(least, q.off * o.r); eye = Math.min(eye, q.eye * o.r); if (t % 90 === 0) eyes.push(see().eye); if (len(q.ship) > 1.25) break; } if (t < 60 / DT) { out++; longest = Math.max(longest, t * DT); } }
    for (const p of eyes.slice(0, 40)) count(look(shape, p, all.filter((_, k) => k % 3 === 0)));
    // From far outside, straight at it on the burn and never letting go: into its rock nobody comes, nor through it between two frames
    let hit = 1e9, leap = 0, fast = 0; for (const d of round(8)) { put(d.map((c) => c * 60), [0, 0, 0]); let was = now().ship; for (let i = 0; i < 1500; i++) { const D = g.debug(), q = now(), to = sub(q.at, D.p), l = len(to), w = to.map((c) => c / l); if (len(q.ship) < 1.4 && i % 3 === 0) { const n = 12, on = rock(shape, Array.from({ length: n }, (_, k) => was.map((c, j) => c + ((q.ship[j] - c) * (k + 1)) / n))); if (Math.min(...on) < 0 && len(sub(q.ship, was)) > 0.1) leap++; } was = q.ship; hit = Math.min(hit, q.off * o.r); if (len(q.ship) < 2) fast = Math.max(fast, D.speed); if (i > 600 && len(q.ship) > 3) break; const aim = len(q.ship) > 1.2 ? w : D.nose; g.frame(DT, Math.max(-1, Math.min(1, 3 * dot(aim, cross(D.nose, D.crown)))), Math.max(-1, Math.min(1, 3 * dot(aim, D.crown))), true); } }
    // (all the room that a ship is held off by; but between two crystals of a geode there is not always so much, and then it is in the middle. But never as near as the picture may stand out of the sum, that share of the radius)
    // (the small one in a nest moves who is in its way, and that is all that may)
    say(apart < 2e-3 && !back && !hole, `${name} of ${o.r.toFixed(0)} km: ship and eye are ${(apart * o.r).toFixed(3)} km from where the picture has them; in ${all.length} ways from ${8 + eyes.length} places inside and from before each way in the back of a wall is seen ${back || 'no'} time${back === 1 ? '' : 's'}, and sky through no way in ${hole || 'never'}`);
    say(drift < (shape === 5 ? 0.8 * o.r : 0.05) && !pressed && slow < 4 && Math.min(least, hit) > (shape === 4 ? 0.1 + 0.012 * o.r : 0.98 * shipRoom(o.r)) && !leap && eye > 0 && out === tried && some.length > 4,
      `${name} of ${o.r.toFixed(0)} km: at rest it moves ${drift.toFixed(2)} km in 25 s, ${pressed ? 'pressed along the wall' : `never nearer the wall than ${wall.toFixed(1)}`}; S stops it in ${slow.toFixed(1)} s; on the burn ${least.toFixed(2)} km from rock at the least and the eye ${eye.toFixed(2)}; out from ${out} of ${tried} places, in ${longest.toFixed(0)} s at the longest; from outside on the burn ${hit.toFixed(2)} at the least, and ${leap || 'never'} through a wall, at ${fast.toFixed(0)} km/s within two radii`);
    e.eph_free(g.h);
  }
}
finish();
