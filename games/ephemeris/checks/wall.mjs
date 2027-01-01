// The walls of the slab and arch planets (src/worlds/7_wall.blood), without a browser, on a body of each shape:
// 1. The lane is free from the neck on, and so is every gate, down to the ground.
// 2. A ship on the burn flies all of it, through the ruins and the piece that has fallen to the last tooth, and back, and touches nothing.
// 3. It goes through every sort of gate, from the sand to the bare side and back.
// 4. From anywhere in it one gets away straight up: the lane, under a gateway, in a gate, the neck, the fallen piece.
// 5. Whoever flies into the corners of what stands there gets out again. Neither ship nor camera is in the ground for a frame.
// 6. From the lane, from over the neck and from the bed of a gate nothing in plain sight is still to be made.
// 7. A flight that was left where the wall is now is out of it before its first picture (`long_frees`), and one in nobody's way stays.
//   node checks/wall.mjs [halves | ridge | ... | every | planet ...] [--day 20270420] [--flights 24] [--still | --sight]     only the first, or only the sixth
import { args, finish, flag, option, say } from '../tools/common.mjs';
import { BODIES, near } from '../tools/planets.mjs';
import { clear, frameOf, longOf, longTold, over, putAt, steer } from '../tools/long.mjs';
import { read } from '../web/state.js';
import { Game, e, numbers } from './core.mjs';

const still = flag('--still'), sight = flag('--sight'), DAY = option('--day', '20270420'), N = Number(option('--flights', 24)), DAYS = [DAY, '20270101', '20261231', '20270203'], NECK = 9, WRECK = 10;
const sub = (a, b) => a.map((c, i) => c - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], long = (v) => Math.hypot(...v), unit = (v) => { const n = long(v); return v.map((c) => c / n); };
let state = 11;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
const walled = (p) => p.make % 16 === 7 && longTold(p)?.kind === 2, on = (t, x, y, z) => [0, 1, 2].map((k) => t.at[k] + t.axes[0][k] * x + t.axes[1][k] * y + t.axes[2][k] * z), within = (t, q) => t.axes.map((a) => dot(sub(q, t.at), a) / t.size ** 2);

const shapes = BODIES.slice(1), picked = [], of = (day) => near(day, 4).filter(walled).map((p) => ({ ...p, day }));
if (args[0] === 'every') picked.push(...of(DAY));
else if (args.length && !shapes.includes(args[0])) for (const name of args) picked.push(...of(DAY).filter((p) => p.name === name).slice(0, 1));
// (what there is none of on that day there is on another)
else for (const body of args.length ? args : shapes) { let p = null; for (const day of DAYS) p ??= of(day).find((q) => q.body === body); if (p) picked.push(p); else say(false, `${body}: no wall near home on ${DAYS.length} days`); }
if (!picked.length) say(false, 'no such wall');

for (const p of picked) {
  state = 11;
  const l = longOf(p), { R } = l, name = `${p.name}, ${p.body}`, high = (q) => long(q) - R - l.land([unit(q)])[0][0], lift = (q, up) => { const h = high(q); return h < up ? unit(q).map((c) => c * (long(q) + up - h)) : q; };
  const neck = l.things.find((t) => t.model === NECK), wreck = l.things.find((t) => t.model === WRECK), pieces = l.things.filter((t) => t !== neck && t !== wreck), gates = pieces.filter((t) => [3, 4, 8].includes(t.model)), mid = (t) => (t.model === 4 ? 6.2 : 0);
  // the way along it, a spot every two km: over the lane of every piece, and through the last
  const way = [], to = (q) => { const was = way.at(-1); if (was) { const n = Math.ceil(long(sub(q, was)) / 2), a = long(was), b = long(q); for (let i = 1; i < n; i++) { const d = unit(was.map((c, k) => c + ((q[k] - c) * i) / n)); way.push(d.map((c) => c * (a + ((b - a) * i) / n))); } } way.push(q); };
  // (over both its ends; one that is turned about has them the other way round)
  pieces.forEach((t, i) => { const next = pieces[i + 1] ?? wreck, ahead = dot(sub(next.at, t.at), t.axes[2]) < 0 ? -1 : 1; for (const z of [-11, 11]) to(on(t, 0, 11.3, z * ahead)); });
  for (const z of [-40, -30, -7, 12, 30]) to(on(wreck, 0, 4.4, z));
  to(on(wreck, 0, 5, 42)); to(on(wreck, 0, 8, 60));
  // ---- 1 ----
  { let shut = 0, tight = 0; for (const q of way) if (clear(l, q) < 0.6) { shut++; if (process.env.SAY) { const t = [...l.things].sort((x, y) => long(sub(x.at, q)) - long(sub(y.at, q)))[0]; console.log('  shut', t.model, within(t, q).map((v) => v.toFixed(1)).join(' '), clear(l, q).toFixed(1)); } } for (const t of gates) for (const x of [-12, -6, 0, 6, 12]) { const q = on(t, x, 0, mid(t)), up = high(q); let room = 0; for (let y = 0.3; y < 9; y += 0.2) { if (clear(l, unit(q).map((c) => c * (long(q) - up + y))) > 0.25) room += 0.2; else break; } if (room < 3) { tight++; if (process.env.SAY) console.log('  tight', t.model, x, room.toFixed(1)); } }
    say(!shut && !tight, `${name}: ${(way.length * 2).toFixed(0)} km of it, ${shut} spots on the way are shut, and ${tight} of ${gates.length * 5} in its ${gates.length} gates have less than 3 km of room`); }
  // (every two pieces that stand side by side reach each other: there is stone under the lane where they meet, all across it. And nothing of the plain stands in the wall)
  { let open = 0, joints = 0; pieces.forEach((t, i) => { const next = pieces[i + 1]; if (!next || long(sub(next.at, t.at)) > 34 * t.size) return; joints++; for (const x of [-5, 0, 5]) { const a = on(t, 0, 0, 0), side = unit(t.axes[0]), up = unit(t.axes[1]), b = next.at, half = a.map((c, k) => (c + b[k]) / 2 + side[k] * x * t.size + up[k] * 8.2 * t.size); let all = true; for (const z of [-1, -0.6, -0.3, 0, 0.3, 0.6, 1]) if (clear(l, half.map((c, k) => c + unit(t.axes[2])[k] * z)) > 0) all = false; if (!all) open++; } });
    const k = e.eph_baker(p.seed, p.dealt, 0, p.radius), IN = e.blood_alloc(64, 16) >>> 0, BIG = 12 * 30000, OUT = e.blood_alloc(BIG * 8, 16) >>> 0, roots = new Map(); for (let i = 0; i < way.length; i += 25) { new Float64Array(e.memory.buffer, IN, 3).set(way[i]); const n = e.eph_things(k, p.make, IN, 3, OUT, BIG), v = new Float64Array(e.memory.buffer, OUT, n * 12); for (let j = 0; j < n; j++) { const foot = Array.from(v.slice(j * 12 + 2, j * 12 + 5)), size = Math.max(v[j * 12 + 9], v[j * 12 + 10]); if (long(sub(foot, way[i])) < 80) roots.set(foot.map((c) => c.toFixed(1)).join(), [foot, size]); } } e.eph_baker_free(k);
    let within_ = 0; for (const [foot, size] of roots.values()) if (size > 2 && [0.5, 2, 5].some((y) => clear(l, unit(foot).map((c) => c * (long(foot) + y))) < 0)) { within_++; if (process.env.SAY) console.log('  in the wall:', size.toFixed(1), within(wreck, foot).map((v) => v.toFixed(0)).join(' ')); }
    say(!open && !within_, `${name}: ${open} gaps at ${joints} joints, and ${within_} of ${roots.size} things of the plain stand in it`); }
  if (still) { l.free(); continue; }
  const g = over(p.day, p); let low = 1e9, lens = 1e9, blind = 0;
  const fly = (at, burn) => { const f = frameOf(g); if (!f) return null; low = Math.min(low, high(f.q)); lens = Math.min(lens, high(f.eye)); if (clear(l, f.eye) < -0.02) blind++; return { f, hit: read(g.frame(1 / 60, ...steer(g, f, typeof at === 'function' ? at(f.q) : at), burn)).hit }; }, least = () => `${low.toFixed(2)} km over the ground at the least, the camera ${lens.toFixed(2)}, and in stone for ${blind} frames`, anew = () => { low = lens = 1e9; blind = 0; };
  if (!sight) {
  // ---- 2 ----
  for (const back of [false, true]) {
    const path = back ? [...way].reverse() : way; let at = 0, hits = 0, i = 0, off = 0; anew(); putAt(g, p, path[0], path[5]);
    for (; i < 60 * 300 && at < path.length - 3; i++) { const now = fly((q) => { for (let n = 0; n < 12 && at < path.length - 1 && long(sub(path[at + 1], q)) < long(sub(path[at], q)); n++) at++; off = Math.max(off, long(sub(path[at], q))); return path[Math.min(path.length - 1, at + 5)]; }, true); if (!now) break; if (now.hit > 0) hits++; }
    if (process.env.SAY && at < path.length - 3) { const q = frameOf(g).q, t = [...l.things].sort((x, y) => long(sub(x.at, q)) - long(sub(y.at, q)))[0]; console.log('  held at', t.model, within(t, q).map((v) => v.toFixed(1)).join(' '), 'over', high(q).toFixed(1)); }
    say(at >= path.length - 3 && hits < 4 && off < 4 && low > 0.02 && lens > 0.02 && !blind, `${name}: ${back ? 'back again' : 'from the neck to the last tooth'}, ${at * 2} of ${path.length * 2} km in ${(i / 60).toFixed(0)} s on the burn; touched something in ${hits} frames, ${off.toFixed(1)} km off the way at most; ${least()}`);
  }
  // ---- 3 ----
  { let through = 0, n = 0, hits = 0; anew(); const some = [3, 4, 8].flatMap((m) => gates.filter((t) => t.model === m).slice(0, 3));
    for (const t of some) for (const side of [1, -1]) {
      const z = mid(t), a = lift(on(t, side * 17, 3.5, z), 2.5), c = lift(on(t, 0, 2.8, z), 1.5), b = lift(on(t, -side * 30, 5, z), 4); n++; putAt(g, p, a, c); let past = false;
      for (let i = 0; i < 60 * 30 && !past; i++) { const now = fly((q) => { const x = within(t, q)[0] * side; past = x < -16; return x > 3 ? c : b; }, i < 40 || i % 3 === 0); if (!now) break; if (now.hit > 0) hits++; }
      if (past) through++; else if (process.env.SAY) console.log('  not through', t.model, side, within(t, frameOf(g).q).map((v) => v.toFixed(1)).join(' '));
    }
    say(through === n && low > 0.02 && lens > 0.02 && !blind, `${name}: ${through} of ${n} ships came through a gate, and touched something in ${hits} frames; ${least()}`); }
  // ---- 4 ----
  { let held = 0; anew(); const pick = (list) => list[Math.floor(random() * list.length)], starts = [];
    for (let i = 0; i < N; i++) { const what = i % 6, t = what === 0 ? neck : what === 1 ? wreck : what === 2 ? pick(pieces.filter((q) => q.model === 5)) ?? pick(pieces) : what === 3 ? pick(gates) ?? pick(pieces) : pick(pieces);
      starts.push([t, what === 0 ? on(t, 12 * (random() - 0.5), 2 + 9 * random(), 12 * (random() - 0.5)) : what === 1 ? on(t, 8 * (random() - 0.5), 1 + 5 * random(), 52 * (random() - 0.5)) : what === 3 && gates.length ? on(t, 11 * (random() - 0.5), 1 + 1.6 * random(), mid(t) + 5 * (random() - 0.5)) : on(t, 5 * (random() - 0.5), 10 + 2 * random(), what === 2 ? 5 * (random() - 0.5) : 20 * (random() - 0.5))]); }
    // (and under the stones of the gateways, where one is held the longest)
    const ways_ = pieces.filter((q) => q.model === 5); for (let i = 0; ways_.length && i < 3 * N; i++) { const t = ways_[i % ways_.length]; starts.push([t, on(t, 5 * (random() - 0.5), 10 + 2 * random(), 5 * (random() - 0.5))]); }
    let n = 0, slow = 0; for (const [t, spot] of starts) { const a = lift(spot, 0.6); if (clear(l, a) < 0.3) continue; n++; putAt(g, p, a, on(t, 0, within(t, a)[1], within(t, a)[2] + 20)); let free = false, i = 0; for (; i < 60 * 14 && !free; i++) if (!fly((q) => { free = high(q) > 45; return q.map((c) => c * 1.3); }, true)) break; slow = Math.max(slow, i / 60); if (!free) { held++; if (process.env.SAY) console.log('  held', t.model, within(t, frameOf(g).q).map((v) => v.toFixed(1)).join(' ')); } }
    say(!held && n > N / 2 && low > 0.02 && lens > 0.02 && !blind, `${name}: of ${n} ships in it ${n - held} got away straight up, the slowest in ${slow.toFixed(1)} s; ${least()}`); }
  // ---- 5 ----
  { let shut = 0, met = 0, flights = 0; anew(); const seen = new Set();
    for (const t of l.things.filter((q) => (seen.has(q.model) ? false : seen.add(q.model)))) for (let n = 0; n < 6; n++) {
      const up = unit(t.at), a = n * 2.4 + 0.5, far = t === wreck ? 44 : 32, aim = on(t, 7 * Math.sin(n * 1.7), 2 + (n % 4) * 4, 9 * Math.sin(n * 0.9)); let from = lift(on(t, far * Math.sin(a), 4 + (n % 5) * 5, far * Math.cos(a)), 2); while (clear(l, from) < 0.6) from = from.map((c, k) => c + up[k]); putAt(g, p, from, aim); flights++; let hit = false;
      for (let i = 0; i < 300; i++) { const now = fly(aim, n % 2 === 0); if (!now) break; if (now.hit > 0) hit = true; }
      for (let i = 0; i < 80; i++) { const now = fly((q) => q.map((c, k) => c + 20 * (t.axes[2][k] / t.size - 0.5 * up[k])), true); if (!now) break; if (now.hit > 0) hit = true; }
      const ways = [up, t.axes[2], up, t.axes[0], t.axes[2].map((c) => -c), up]; let free = false;
      for (let i = 0; i < ways.length * 300 && !free; i++) { const w = ways[Math.floor(i / 300)]; if (!fly((q) => { free = long(sub(q, t.at)) > 62; return q.map((c, k) => c + 60 * (w[k] + 0.25 * up[k])); }, true)) break; }
      if (hit) met++; if (!free) { shut++; if (process.env.SAY) console.log('  shut in', t.model, within(t, frameOf(g).q).map((v) => v.toFixed(1)).join(' ')); }
    }
    say(!shut && met > 0 && low > 0.02 && lens > 0.02 && !blind, `${name}: ${flights} flights into the corners of ${seen.size} sorts of things, ${met} met something, and ${flights - shut} got out again; ${least()}`); }
  }
  // ---- 6: against what is made for a ship elsewhere, as in bodies.mjs ----
  { const k = e.eph_baker(p.seed, p.dealt, 0, p.radius), IN = e.blood_alloc(64, 16) >>> 0, BIG = 12 * 30000, OUT = e.blood_alloc(BIG * 8, 16) >>> 0, named = (t) => t.slice(0, 5).map((x) => x.toFixed(1)).join();
    const made = (eye) => { new Float64Array(e.memory.buffer, IN, 3).set(eye); const n = e.eph_things(k, p.make, IN, 3, OUT, BIG), v = Array.from(new Float64Array(e.memory.buffer, OUT, n * 12)); return Array.from({ length: n }, (_, i) => v.slice(i * 12, i * 12 + 12)); };
    const mid_ = pieces[Math.floor(0.3 * pieces.length)], eyes = { ...Object.fromEntries([0.05, 0.2, 0.4, 0.6, 0.9].map((x) => [`the lane at ${100 * x}%`, on(pieces[Math.floor(x * pieces.length)], 0, 11.5, 0)])), 'over the neck': on(neck, 0, 31, 0), ...(gates.length ? { 'the bed of a gate': lift(on(gates[0], 0, 1.5, mid(gates[0])), 1.2) } : {}) }; let plain = 0, lost = 0; const from = [];
    for (const [where, eye] of Object.entries(eyes)) { let its = 0, sees = 0; const d = unit(eye), had = new Set(made(eye).map(named)), more = new Map(), u = unit(mid_.axes[0]), w = unit(mid_.axes[2]);
      for (const far of [0.12, 0.25, 0.5]) for (let a = 0; a < 6; a++) { const at = unit(d.map((c, i) => c + far * (Math.cos(a * 1.0472) * u[i] + Math.sin(a * 1.0472) * w[i]))); for (const t of made(at.map((c) => c * (R + l.land([at])[0][0] + 6)))) more.set(named(t), t); }
      for (const [key, t] of more) { const foot = t.slice(2, 5), top = foot.map((c) => c * (1 + (0.8 * t[10]) / long(foot))), off = long(sub(top, eye)), size = Math.max(t[9], t[10]); if (off > 170 * size || off > 700) continue;
        const line = Array.from({ length: 50 }, (_, i) => eye.map((c, j) => c + (top[j] - c) * ((i + 1) / 51))), h = l.land(line.map(unit)); if (!line.every((q, i) => long(q) - R > h[i][0] && clear(l, q) > 0)) continue; sees++; if (!had.has(key)) { its++; if (process.env.SAY) console.log('  lost from', where, off.toFixed(0), 'km off', size.toFixed(1), 'large, crop', t[0]); } }
      plain += sees; lost += its; from.push(`${where} ${its} of ${sees}`); }
    say(plain > 20 && lost <= 2 + plain * 0.01, `${name}: of ${plain} things in plain sight ${lost} are not made: from ${from.join(', from ')}`); e.eph_baker_free(k); }
  if (sight) { e.eph_free(g.h); l.free(); continue; }
  // ---- 7 ----
  { const again = new Game(p.day); again.start(-1); for (let i = 0; i < 5; i++) again.frame(1 / 60, 0, 0, false); let n = 0, inside = 0, wrong = 0, far = 0; const look = (q, stays) => { putAt(g, p, q, q.map((c, i) => c + 20 * l.on(0, 0).way[i]), null); n++; if (clear(l, q) < 0 || high(q) < 0) inside++; if (!again.takeUp(g.putDown())) { wrong++; return; } again.frame(0, 0, 0, false); const f = frameOf(again), by = f ? long(sub(f.q, q)) : Infinity; far = Math.max(far, by); if (!f || clear(l, f.q) < 0.1 || high(f.q) < 0.1 || clear(l, f.eye) < 0 || high(f.eye) < 0 || (stays && by > 0.5)) { wrong++; if (process.env.SAY) console.log('  wrong', f ? [clear(l, f.q), high(f.q), clear(l, f.eye), high(f.eye), by].map((x) => x.toFixed(2)).join(' ') : 'no frame'); } };
    for (const t of [neck, wreck, ...pieces]) for (const at of [[0, 4, 9], [5.3, 10, 2], [8.3, 3, -3], [1, -2, 6]]) look(on(t, ...at));
    for (let i = 0; i < 6; i++) { const { d } = l.on(0, l.runs[0][0] + ((i + 0.5) / 6) * (l.runs[0][1] - l.runs[0][0])); look(d.map((c) => c * (R + l.land([d])[0][0] + 50)), true); }
    say(!wrong && inside > 10, `${name}: of ${n} flights left where the wall is now ${inside} were in the ground or in stone; ${wrong || 'none'} ${wrong === 1 ? 'is' : 'are'} still, or moved for nothing, and the farthest was lifted by ${far.toFixed(0)} km`); e.eph_free(again.h); }
  e.eph_free(g.h); l.free();
}
finish();
