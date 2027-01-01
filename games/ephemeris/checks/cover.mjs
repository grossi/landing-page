// The covered ways of the layered planets and the canyons (src/worlds/7_cover.blood), without a browser, on a body of each shape:
// 1. The way is free all along, on both sides of a fork and past a fall, and so is the door of every side hall. Pieces reach each other and stand on the
//    ground, the steps of the last hall all round, and nothing of the plain stands in it.
// 2. A ship on the burn flies all of it, from the hall to the end and back, each time by the other side of the forks, and touches nothing.
// 3. It goes into every side hall and comes out again.
// 4. From anywhere in it one gets away straight up, from under a whole roof too.
// 5. Whoever flies into the corners of what stands there gets out again. Neither ship nor camera is in the ground for a frame.
// 6. From its floor, from over its roofs and from its ends nothing in plain sight is still to be made.
// 7. A flight that was left where it is now is out of stone and ground before its first picture (`long_frees`), and one in nobody's way stays.
//   node checks/cover.mjs [halves | ridge | ... | every | planet ...] [--day 20270420] [--flights 24] [--still | --sight]     only the first, or only the sixth
import { args, finish, flag, option, say } from '../tools/common.mjs';
import { BODIES, near } from '../tools/planets.mjs';
import { clear, frameOf, longOf, longTold, over, putAt, steer } from '../tools/long.mjs';
import { read } from '../web/state.js';
import { Game, e, numbers } from './core.mjs';

const still = flag('--still'), sight = flag('--sight'), DAY = option('--day', '20270420'), N = Number(option('--flights', 24)), DAYS = [DAY, '20270101', '20261231', '20270203'], FORK = 7, NOOK = 5, FALL = 6;
const sub = (a, b) => a.map((c, i) => c - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], long = (v) => Math.hypot(...v), unit = (v) => { const n = long(v); return v.map((c) => c / n); };
let state = 11;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
const walled = (p) => p.make % 16 === 7 && longTold(p)?.kind === 3, on = (t, x, y, z) => [0, 1, 2].map((k) => t.at[k] + t.axes[0][k] * x + t.axes[1][k] * y + t.axes[2][k] * z), within = (t, q) => t.axes.map((a) => dot(sub(q, t.at), a) / t.size ** 2);

const shapes = BODIES.slice(1), picked = [], of = (day) => near(day, 4).filter(walled).map((p) => ({ ...p, day }));
if (args[0] === 'every') picked.push(...of(DAY));
else if (args.length && !shapes.includes(args[0])) for (const name of args) picked.push(...of(DAY).filter((p) => p.name === name).slice(0, 1));
// (what there is none of on that day there is on another)
else for (const body of args.length ? args : shapes) { let p = null; for (const day of DAYS) p ??= of(day).find((q) => q.body === body); if (p) picked.push(p); else say(false, `${body}: none near home on ${DAYS.length} days`); }
if (!picked.length) say(false, 'no such planet');

for (const p of picked) {
  state = 11;
  const l = longOf(p), { R } = l, name = `${p.name}, ${p.body}`, high = (q) => long(q) - R - l.land([unit(q)])[0][0], lift = (q, up) => { const h = high(q); return h < up ? unit(q).map((c) => c * (long(q) + up - h)) : q; };
  const source = l.things.find((t) => t.model === 8 || t.model === 9), sink = l.things.find((t) => t.model === 10 || t.model === 11), pieces = l.things.filter((t) => t !== source && t !== sink), nooks = pieces.filter((t) => t.model === NOOK);
  // the way along it, a spot every two km: by one side of each fork, past a fall on the side that is free
  const along = (left) => { const way = [], to = (q) => { const was = way.at(-1); if (was) { const n = Math.ceil(long(sub(q, was)) / 2), a = long(was), b = long(q); for (let i = 1; i < n; i++) { const d = unit(was.map((c, k) => c + ((q[k] - c) * i) / n)); way.push(d.map((c) => c * (a + ((b - a) * i) / n))); } } way.push(q); };
    to(on(source, 0, 5, 16)); let fork = 0;
    for (const [i, t] of pieces.entries()) { const next = pieces[i + 1] ?? sink, ahead = dot(sub(next.at, t.at), t.axes[2]) < 0 ? -1 : 1, side = (fork % 2 ? 1 : -1) * (left ? 1 : -1);
      if (t.model === FORK) { fork++; for (const [z, x] of [[-28, 1], [-21, 5], [-15, 9.5], [-8, 11.6], [8, 11.6], [15, 9.5], [21, 5], [28, 1]]) to(on(t, side * x, 4.4, z * ahead)); } else if (t.model === FALL) for (const [z, x] of [[-8, 0], [-3, -3.6], [3, -3.6], [8, 0]]) to(on(t, x, 4.6, z * ahead)); else for (const z of [-6, 6]) to(on(t, 0, 4.6, z * ahead)); }
    to(on(sink, 0, 5, -30)); to(on(sink, 0, 5, -14)); return way; }, way = along(true), other = along(false);
  // ---- 1 ----
  { let shut = 0, tight = 0; for (const q of [...way, ...other]) if (clear(l, q) < 0.6) { shut++; if (process.env.SAY) { const t = [...l.things].sort((x, y) => long(sub(x.at, q)) - long(sub(y.at, q)))[0]; console.log('  shut', t.model, within(t, q).map((v) => v.toFixed(1)).join(' '), clear(l, q).toFixed(1)); } } for (const t of nooks) for (const x of [0, 5, 8, 11, 15]) { const q = lift(on(t, x, 0.4, 0), 0.4), up = high(q); let room = 0; for (let y = 0.2; y < 7; y += 0.2) { if (clear(l, unit(q).map((c) => c * (long(q) - up + 0.4 + y))) > 0.25) room += 0.2; else break; } if (room < 3) { tight++; if (process.env.SAY) console.log('  tight', x, room.toFixed(1)); } }
    say(!shut && !tight, `${name}: ${(way.length * 2).toFixed(0)} km of it, ${shut} spots on the way are shut, by either side of its ${pieces.filter((t) => t.model === FORK).length} forks, and ${tight} of ${nooks.length * 5} in the doors of its ${nooks.length} side halls have less than 3 km of room`); }
  // (and each stands on the ground: at eight places of the floor of both ends, and under every open piece, or what is on it hangs in the air, or is buried)
  { const over_ = (t, r) => Array.from({ length: 8 }, (_, i) => { const q = on(t, r * Math.sin(i * 0.7854), 0, r * Math.cos(i * 0.7854)); return -high(q); }), worst = (t, r) => over_(t, r).reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a)), ends = [worst(source, 15), worst(sink, 18)], flat = pieces.filter((t) => t.model < 2).map((t) => worst(t, 3)), most = flat.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0);
    say([...ends, most].every((x) => Math.abs(x) < 2), `${name}: the ground is over the floor of its hall by ${ends[0].toFixed(1)} km where that is most, of its stair by ${ends[1].toFixed(1)}, and of its ${flat.length} open pieces by ${most.toFixed(1)}`); }
  // (the steps of its last hall, by the sums of `cover_sink`: the ground lies over none of them, and what is their back, their front and their sides at the way goes down into it. The
  // outermost slopes into the plain, which comes up to its edge)
  { const form = sink.model - 10, [n_, wide, down] = form ? [2, 4, 5.6] : [5, 5.2, 2.5], around = (r, a, y) => high(on(sink, r * Math.sin(a), y, r * Math.cos(a))), ring = (i) => ((i % 28) / 28) * 2 * Math.PI; let over_ = 0, air = 0, lid = 0, n = 0;
    for (let s = 0; s < n_; s++) { const out = 38 - wide * s, inn = out - wide, top = 10.8 - down * s, open = (i) => Math.abs(((i + 0.5) / 28) * 2 * Math.PI - Math.PI) * inn < 8.6;
      for (let i = 0; i < 28; i++) { if (open(i)) continue; n++; const a = ((i + 0.5) / 28) * 2 * Math.PI; if (around(s ? (inn + out) / 2 : inn + 0.3, a, top) < -0.3) over_++; const deep = []; if (!s) deep.push(around(out + 0.5, a, -5)); if (s === n_ - 1 || Math.abs(a - Math.PI) * (inn - wide) < 8.6) deep.push(around(inn - 0.4, a, -6.7)); /* (where no step is before it) */ if (open(i + 1)) deep.push(around(inn, ring(i + 1), -5), around(out, ring(i + 1), -5)); if (i && open(i - 1)) deep.push(around(inn, ring(i), -5), around(out, ring(i), -5)); if (deep.some((h) => h > 0)) air++; if (!s && Math.abs(a - Math.PI) > 0.75 && around(out + 0.5, a, top - 3.2) > 0.6) lid++; } }
    say(!over_ && !air && lid < 4, `${name}: of ${n} pieces of the steps in its last hall the ground lies over ${over_}, ${air} end in the air, and ${lid} of the outermost stand over the plain by more than 0.6 km`); }
  // (every two pieces that stand side by side reach each other: there is stone under the lane where they meet, all across it. And nothing of the plain stands in the wall)
  { let open = 0, joints = 0; pieces.forEach((t, i) => { const next = pieces[i + 1]; if (!next || [t, next].some((q) => q.model === FORK) || long(sub(next.at, t.at)) > 26 * t.size) return; joints++; for (const x of [-9.4, 9.4]) { const side = unit(t.axes[0]), up = unit(t.axes[1]), half = t.at.map((c, k) => (c + next.at[k]) / 2 + side[k] * x * t.size + up[k] * 5 * t.size); let all = true; for (const z of [-1, -0.5, 0, 0.5, 1]) if (clear(l, half.map((c, k) => c + unit(t.axes[2])[k] * z)) > 0) all = false; if (!all) open++; } });
    const k = e.eph_baker(p.seed, p.dealt, 0, p.radius), IN = e.blood_alloc(64, 16) >>> 0, BIG = 12 * 30000, OUT = e.blood_alloc(BIG * 8, 16) >>> 0, roots = new Map(); for (let i = 0; i < way.length; i += 25) { new Float64Array(e.memory.buffer, IN, 3).set(way[i]); const n = e.eph_things(k, p.make, IN, 3, OUT, BIG), v = new Float64Array(e.memory.buffer, OUT, n * 12); for (let j = 0; j < n; j++) { const foot = Array.from(v.slice(j * 12 + 2, j * 12 + 5)), size = Math.max(v[j * 12 + 9], v[j * 12 + 10]); if (long(sub(foot, way[i])) < 80) roots.set(foot.map((c) => c.toFixed(1)).join(), [foot, size]); } } e.eph_baker_free(k);
    let within_ = 0; for (const [foot, size] of roots.values()) if (size > 2 && [0.5, 2, 5].some((y) => clear(l, unit(foot).map((c) => c * (long(foot) + y))) < 0)) { within_++; if (process.env.SAY) console.log('  in the wall:', size.toFixed(1), (() => { const t = [...l.things].sort((x, y) => long(sub(x.at, foot)) - long(sub(y.at, foot)))[0]; return `ground over its foot ${(R + l.land([unit(foot)])[0][0] - long(foot)).toFixed(1)}, stone ${clear(l, unit(foot).map((c) => c * (R + l.land([unit(foot)])[0][0] + 0.5))).toFixed(1)} half a km over that, by ${t.model} ${within(t, foot).map((v) => v.toFixed(0)).join(' ')}`; })()); }
    say(!open && !within_, `${name}: ${open} gaps at ${joints} joints, and ${within_} of ${roots.size} things of the plain stand in it`); }
  if (still) { l.free(); continue; }
  const g = over(p.day, p); let low = 1e9, lens = 1e9, blind = 0;
  const fly = (at, burn) => { const f = frameOf(g); if (!f) return null; low = Math.min(low, high(f.q)); lens = Math.min(lens, high(f.eye)); if (clear(l, f.eye) < -0.02) blind++; return { f, hit: read(g.frame(1 / 60, ...steer(g, f, typeof at === 'function' ? at(f.q) : at), burn)).hit }; }, least = () => `${low.toFixed(2)} km over the ground at the least, the camera ${lens.toFixed(2)}, and in stone for ${blind} frames`, anew = () => { low = lens = 1e9; blind = 0; };
  if (!sight) {
  // ---- 2 ----
  // (where pieces lie over each other the way goes back by a spot or two: the nearest of the next ones, then, and not the next as long as that is nearer)
  for (const back of [false, true]) {
    const path = back ? [...other].reverse() : way; let at = 0, hits = 0, i = 0, off = 0; anew(); putAt(g, p, path[0], path[5]);
    for (; i < 60 * 300 && at < path.length - 3; i++) { const now = fly((q) => { let best = at; for (let n = at + 1; n < Math.min(path.length, at + 13); n++) if (long(sub(path[n], q)) < long(sub(path[best], q))) best = n; at = best; off = Math.max(off, long(sub(path[at], q))); return path[Math.min(path.length - 1, at + 5)]; }, true); if (!now) break; if (now.hit > 0) hits++; }
    if (process.env.SAY && at < path.length - 3) { const q = frameOf(g).q, t = [...l.things].sort((x, y) => long(sub(x.at, q)) - long(sub(y.at, q)))[0]; console.log('  held at', t.model, within(t, q).map((v) => v.toFixed(1)).join(' '), 'over', high(q).toFixed(1)); }
    say(at >= path.length - 3 && hits < 4 && off < 7 && low > 0.02 && lens > 0.02 && !blind, `${name}: ${back ? 'back again' : 'from the hall to the end'}, ${at * 2} of ${path.length * 2} km in ${(i / 60).toFixed(0)} s on the burn; touched something in ${hits} frames, ${off.toFixed(1)} km off the way at most; ${least()}`);
  }
  // ---- 3 ----
  if (nooks.length) { let through = 0, n = 0, hits = 0; anew(); for (const t of nooks.slice(0, 5)) { const start = lift(on(t, -2.5, 4.5, 0), 2), inner = lift(on(t, 20, 4.5, 0), 2); n++; putAt(g, p, start, inner); let was_in = false, out = false; for (let i = 0; i < 60 * 40 && !out; i++) { const now = fly((q) => { const x = within(t, q)[0]; if (x > 15) was_in = true; out = was_in && x < 1; return was_in ? start : inner; }, i < 30 || i % 3 === 0); if (!now) break; if (now.hit > 0) hits++; } if (out) through++; else if (process.env.SAY) console.log('  not out', was_in, within(t, frameOf(g).q).map((v) => v.toFixed(1)).join(' ')); }
    say(through === n && low > 0.02 && lens > 0.02 && !blind, `${name}: ${through} of ${n} ships went into a side hall and came out, and touched something in ${hits} frames; ${least()}`); }
  // ---- 4 ----
  { let held = 0; anew(); const pick = (list) => list[Math.floor(random() * list.length)], starts = [], r = (a, b) => a + (b - a) * random(), of_ = (m) => pieces.filter((q) => q.model === m);
    for (let i = 0; i < N; i++) { const what = i % 6, t = what === 0 ? source : what === 1 ? sink : what === 2 ? pick(of_(2)) : what === 3 ? pick(nooks) ?? pick(of_(3)) : what === 4 ? pick(of_(FORK)) ?? pick(of_(2)) : pick(pieces);
      starts.push([t, t === source ? on(t, r(-8, 8), r(2, 8), r(-8, 8)) : t === sink ? on(t, r(-8, 8), r(3, 8), r(-26, 4)) : t.model === NOOK && what === 3 ? on(t, r(16, 26), r(1, 6), r(-5, 5)) : t.model === FORK ? on(t, (random() < 0.5 ? 1 : -1) * 11.6, r(1, 6), r(-9, 9)) : on(t, r(-4, 4), r(1, 6), r(-7, 7))]); }
    let n = 0, slow = 0; for (const [t, spot] of starts) { const a = lift(spot, 0.6); if (clear(l, a) < 0.3) continue; n++; putAt(g, p, a, on(t, 0, within(t, a)[1], within(t, a)[2] + 20)); let free = false, i = 0; for (; i < 60 * 24 && !free; i++) if (!fly((q) => { free = high(q) > 45; return q.map((c) => c * 1.3); }, true)) break; slow = Math.max(slow, i / 60); if (!free) { held++; if (process.env.SAY) console.log('  held', t.model, within(t, frameOf(g).q).map((v) => v.toFixed(1)).join(' ')); } }
    say(!held && n > N / 2 && low > 0.02 && lens > 0.02 && !blind, `${name}: of ${n} ships in it ${n - held} got away straight up, the slowest in ${slow.toFixed(0)} s; ${least()}`); }
  // (and on one heading all the time, nose up by 23 to 80 degrees: who ends in a corner so is out as soon as it goes straight up)
  { let n = 0, waits = 0, held = 0, slow = 0; anew(); const r = (a, b) => a + (b - a) * random();
    for (let i = 0; i < 3 * N; i++) { const t = l.things[Math.floor(random() * l.things.length)], spot = t.model === NOOK ? on(t, r(12, 30), r(1, 7), r(-9, 9)) : t.model === FORK ? on(t, (random() < 0.5 ? -1 : 1) * r(5, 15), r(1, 7), r(-14, 14)) : t.model >= 8 ? on(t, r(-18, 18), r(2, 9), r(-18, 18)) : on(t, r(-5, 5), r(1, 7), r(-8, 8)), a = lift(spot, 0.5), tilt = r(0.4, 1.4), way_ = r(0, 6.283); if (clear(l, a) < 0.3) continue; n++;
      const east = unit(t.axes[0]), north = unit(t.axes[2]), to = (q) => { const up = unit(q); return q.map((c, k) => c + 20 * (Math.cos(tilt) * (Math.cos(way_) * east[k] + Math.sin(way_) * north[k]) + Math.sin(tilt) * up[k])); }, out = (q) => high(q) > 16 || long(sub(q, t.at)) > 70; putAt(g, p, a, to(a)); let free = false;
      for (let k = 0; k < 60 * 8 && !free; k++) if (!fly((q) => { free = out(q); return to(q); }, i % 4 > 0 || k % 3 === 0)) break; if (free) continue; waits++; let k = 0;
      for (; k < 60 * 14 && !free; k++) if (!fly((q) => { free = out(q); return q.map((c) => c * 1.3); }, true)) break; slow = Math.max(slow, k / 60); if (!free) { held++; if (process.env.SAY) console.log('  held', t.model, within(t, frameOf(g).q).map((v) => v.toFixed(1)).join(' ')); } }
    say(!held && waits < 0.15 * n && low > 0.02 && lens > 0.02 && !blind, `${name}: of ${n} ships on one heading nose up ${n - waits} got out in 8 s, and ${waits - held} of the ${waits} others straight up, the slowest in ${slow.toFixed(1)} s; ${least()}`); }
  // ---- 5 ----
  { let shut = 0, met = 0, flights = 0; anew(); const seen = new Set();
    for (const t of l.things.filter((q) => (seen.has(q.model) ? false : seen.add(q.model)))) for (let n = 0; n < 6; n++) {
      const up = unit(t.at), a = n * 2.4 + 0.5, far = t === sink || t.model === FORK ? 46 : 32, aim = on(t, 7 * Math.sin(n * 1.7), 2 + (n % 4) * 4, 9 * Math.sin(n * 0.9)); let from = lift(on(t, far * Math.sin(a), 4 + (n % 5) * 5, far * Math.cos(a)), 2); while (clear(l, from) < 0.6) from = from.map((c, k) => c + up[k]); putAt(g, p, from, aim); flights++; let hit = false;
      for (let i = 0; i < 300; i++) { const now = fly(aim, n % 2 === 0); if (!now) break; if (now.hit > 0) hit = true; }
      for (let i = 0; i < 80; i++) { const now = fly((q) => q.map((c, k) => c + 20 * (t.axes[2][k] / t.size - 0.5 * up[k])), true); if (!now) break; if (now.hit > 0) hit = true; }
      const ways = [up, t.axes[2], up, t.axes[0], t.axes[2].map((c) => -c), up]; let free = false;
      for (let i = 0; i < ways.length * 300 && !free; i++) { const w = ways[Math.floor(i / 300)]; if (!fly((q) => { free = long(sub(q, t.at)) > 62; return q.map((c, k) => c + 60 * (w[k] + 0.25 * up[k])); }, true)) break; }
      if (hit) met++; if (!free) { shut++; if (process.env.SAY) console.log('  shut in', t.model, within(t, frameOf(g)?.q ?? t.at).map((v) => v.toFixed(1)).join(' ')); }
    }
    say(!shut && met > 0 && low > 0.02 && lens > 0.02 && !blind, `${name}: ${flights} flights into the corners of ${seen.size} sorts of things, ${met} met something, and ${flights - shut} got out again; ${least()}`); }
  }
  // ---- 6: against what is made for a ship elsewhere, as in bodies.mjs ----
  { const k = e.eph_baker(p.seed, p.dealt, 0, p.radius), IN = e.blood_alloc(64, 16) >>> 0, BIG = 12 * 30000, OUT = e.blood_alloc(BIG * 8, 16) >>> 0, named = (t) => t.slice(0, 5).map((x) => x.toFixed(1)).join();
    const made = (eye) => { new Float64Array(e.memory.buffer, IN, 3).set(eye); const n = e.eph_things(k, p.make, IN, 3, OUT, BIG), v = Array.from(new Float64Array(e.memory.buffer, OUT, n * 12)); return Array.from({ length: n }, (_, i) => v.slice(i * 12, i * 12 + 12)); };
    const mid_ = pieces[Math.floor(0.3 * pieces.length)], open_ = pieces.filter((t) => t.model < 2), eyes = { ...Object.fromEntries([0.1, 0.5, 0.9].map((x) => [`its floor at ${100 * x}%`, lift(on(open_[Math.floor(x * open_.length)], 0, 2, 0), 1)])), ...Object.fromEntries([0.2, 0.7].map((x) => [`over it at ${100 * x}%`, on(pieces[Math.floor(x * pieces.length)], 0, 13, 0)])), 'the hall': on(source, 0, 6, 0), 'over its end': on(sink, 0, 24, 0) }; let plain = 0, lost = 0; const from = [];
    for (const [where, eye] of Object.entries(eyes)) { let its = 0, sees = 0; const d = unit(eye), had = new Set(made(eye).map(named)), more = new Map(), u = unit(mid_.axes[0]), w = unit(mid_.axes[2]);
      for (const far of [0.12, 0.25, 0.5]) for (let a = 0; a < 6; a++) { const at = unit(d.map((c, i) => c + far * (Math.cos(a * 1.0472) * u[i] + Math.sin(a * 1.0472) * w[i]))); for (const t of made(at.map((c) => c * (R + l.land([at])[0][0] + 6)))) more.set(named(t), t); }
      for (const [key, t] of more) { const foot = t.slice(2, 5), top = foot.map((c) => c * (1 + (0.8 * t[10]) / long(foot))), off = long(sub(top, eye)), size = Math.max(t[9], t[10]); if (off > 170 * size || off > 700) continue;
        const line = Array.from({ length: 50 }, (_, i) => eye.map((c, j) => c + (top[j] - c) * ((i + 1) / 51))), h = l.land(line.map(unit)); if (!line.every((q, i) => long(q) - R > h[i][0] && clear(l, q) > 0)) continue; sees++; if (!had.has(key)) { its++; if (process.env.SAY) console.log('  lost from', where, off.toFixed(0), 'km off', size.toFixed(1), 'large, crop', t[0]); } }
      plain += sees; lost += its; from.push(`${where} ${its} of ${sees}`); }
    say(plain > 5 && lost <= 2 + plain * 0.01, `${name}: of ${plain} things in plain sight ${lost} are not made: from ${from.join(', from ')}`); e.eph_baker_free(k); }
  if (sight) { e.eph_free(g.h); l.free(); continue; }
  // ---- 7 ----
  { const again = new Game(p.day); again.start(-1); for (let i = 0; i < 5; i++) again.frame(1 / 60, 0, 0, false); let n = 0, inside = 0, wrong = 0, far = 0; const look = (q, stays) => { putAt(g, p, q, q.map((c, i) => c + 20 * l.on(0, 0).way[i]), null); n++; if (clear(l, q) < 0 || high(q) < 0) inside++; if (!again.takeUp(g.putDown())) { wrong++; return; } again.frame(0, 0, 0, false); const f = frameOf(again), by = f ? long(sub(f.q, q)) : Infinity; far = Math.max(far, by); if (!f || clear(l, f.q) < 0.1 || high(f.q) < 0.1 || clear(l, f.eye) < 0 || high(f.eye) < 0 || (stays && by > 0.5)) { wrong++; if (process.env.SAY) console.log('  wrong', f ? [clear(l, f.q), high(f.q), clear(l, f.eye), high(f.eye), by].map((x) => x.toFixed(2)).join(' ') : 'no frame'); } };
    for (const t of [source, sink, ...pieces]) for (const at of [[0, 4, 3], [0, 10.2, 2], [8.3, 5, -3], [1, -2, 6]]) look(on(t, ...at));
    for (let i = 0; i < 6; i++) { const { d } = l.on(0, l.runs[0][0] + ((i + 0.5) / 6) * (l.runs[0][1] - l.runs[0][0])); look(d.map((c) => c * (R + l.land([d])[0][0] + 50)), true); }
    say(!wrong && inside > 10, `${name}: of ${n} flights left where the wall is now ${inside} were in the ground or in stone; ${wrong || 'none'} ${wrong === 1 ? 'is' : 'are'} still, or moved for nothing, and the farthest was lifted by ${far.toFixed(0)} km`); e.eph_free(again.h); }
  e.eph_free(g.h); l.free();
}
finish();
