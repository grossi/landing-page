// The skips of the splashed planets (src/worlds/7_skips.blood), without a browser:
// 1. Every crown stands on the ground all round, its wall has no hole that a ship fits through, and nothing of the plain stands in it. The stone lies in the ground.
// 2. A ship on the burn leaps from crown to crown, in over the low back of each and out at its front, to the stone and back, and grazes a drop now and then at most.
// 3. Every crown is left by a ship at rest in it, slowly and on the burn, over the rim on any side; and by one that holds one heading nose up, and then goes straight up.
// 4. Whoever flies into the glass, the arms or the stone gets out again. Neither ship nor camera is in the ground for a frame, and the camera never in glass.
// 5. A ship comes to rest beside the stone, and leaves.
// 6. A flight that was left where one is now is out of glass and ground before its first picture (`long_frees`), and one in nobody's way stays.
//   node checks/skips.mjs [planet ...] [--day 20270420] [--most 3] [--part 2]     only one of them, or some, as 456 (b is the way back of 2)
import { args, finish, option, say } from '../tools/common.mjs';
import { near } from '../tools/planets.mjs';
import { clear, frameOf, longOf, longTold, over, putAt, steer } from '../tools/long.mjs';
import { read } from '../web/state.js';
import { Game, e } from './core.mjs';

const parts = option('--part', '12b3456'), day = option('--day', '20270420'), most = Number(option('--most', 3)), STONE = 4, ARMS = 2;
const sub = (a, b) => a.map((c, i) => c - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], long = (v) => Math.hypot(...v), unit = (v) => { const n = long(v); return v.map((c) => c / n); };
let state = 11;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647, r = (a, b) => a + (b - a) * random();
const on = (t, x, y, z) => [0, 1, 2].map((k) => t.at[k] + t.axes[0][k] * x + t.axes[1][k] * y + t.axes[2][k] * z), within = (t, q) => t.axes.map((a) => dot(sub(q, t.at), a) / t.size ** 2);

// (the smallest and the largest of that day, and what lies between)
const all = near(day, 4).filter((p) => p.make % 16 === 7 && longTold(p)?.kind === 4).sort((a, b) => a.radius - b.radius);
const picked = args.length ? args.map((name) => all.find((p) => p.name === name)).filter(Boolean) : all.filter((_, i) => all.length <= most || Array.from({ length: most }, (_, k) => Math.round((k * (all.length - 1)) / Math.max(1, most - 1))).includes(i));
if (!picked.length) say(false, 'no such planet');

for (const p of picked) {
  state = 11;
  const l = longOf(p), { R } = l, name = `${p.name}, ${Math.round(p.radius)} km`, high = (q) => long(q) - R - l.land([unit(q)])[0][0], lift = (q, up) => { const h = high(q); return h < up ? unit(q).map((c) => c * (long(q) + up - h)) : q; };
  const crowns = l.things.filter((t) => t.model !== STONE), stone = l.things.find((t) => t.model === STONE);
  // How high its wall is at `a` round it, size 1 (`skip_high` and `drawn_out` have the same sums), and how far out it is there, by feeling for it once.
  // Spikes stand on it all round, an odd number: over the back one flies between two of them, and so at `PI / tines` before
  const round = (a) => Math.atan2(Math.sin(a), Math.cos(a) * (Math.cos(a) > 0 ? 1 / 0.76 : 1 / 1.08)), tines = (t) => 15 + 2 * t.model;
  const wall = (t, a) => { const f = 0.5 + 0.5 * Math.cos(a), x = Math.min(1, Math.max(0, (f - 0.8) / 0.13)); return 9.5 * (0.55 + 0.8 * f) * (t.model >= ARMS ? 1 - 0.72 * x * x * (3 - 2 * x) : 1); };
  const felt = new Map(), feel = (t, a, y) => { const key = `${t.model} ${a.toFixed(3)} ${y.toFixed(2)}`; if (!felt.has(key)) { const d = round(a); let far = 0; const f = 0.5 + 0.5 * Math.cos(a), its = Math.hypot(21.2 * Math.sin(a), (21.2 * Math.cos(a)) / (Math.cos(a) > 0 ? 0.76 : 1.08) + 0.4 * y * f); /* (there, and not an arm before it) */ for (let x = its - 4; x < its + 4 && !far; x += 0.3) if (clear(l, on(t, x * Math.sin(d), y, x * Math.cos(d))) < 0.2) far = x; felt.set(key, far); } return felt.get(key); };
  const rim = (t, a) => [feel(t, a, 0.8 * wall(t, a)), wall(t, a)], by = (t, a, x, y) => on(t, x * Math.sin(round(a)), y, x * Math.cos(round(a)));
  // ---- 1 ----
  if (parts.includes('1')) { let hangs = 0, buried = 0, least_ = 99; const holes = new Set(); for (const t of crowns) for (let i = 0; i < 24; i++) { const a = i * 0.2618, foot = feel(t, a, 1.2), over_ = -high(by(t, a, foot, 0)); hangs = Math.min(hangs, over_); buried = Math.max(buried, over_ / t.size); least_ = Math.min(least_, t.size * wall(t, a) - over_);
      // (at every height up to its edge there is glass, and a little to the side as well)
      for (const f of [0.15, 0.35, 0.55, 0.75, 0.9]) for (const b of [0, 0.03, 0.06, 0.1, 0.14, 0.18, 0.22]) if (!feel(t, a + b, f * wall(t, a + b))) holes.add(`${t.model} ${(a + b).toFixed(2)} ${f}`); }
    if (process.env.SAY && holes.size) console.log('  holes', [...holes].slice(0, 12).join(', '));
    say(!holes.size && hangs > -1 && buried < 4 && least_ > 0.3, `${name}: ${crowns.length} crowns; ${holes.size} holes in their walls; the ground is ${(-hangs).toFixed(1)} km under a foot at the most, and ${buried.toFixed(1)} over it for one of size 1; the lowest edge is ${least_.toFixed(1)} km over the ground`);
    // (what is sown round each crown, as it is made for a ship over it: none of it has its foot in the glass, or in the stone)
    { const k = e.eph_baker(p.seed, p.dealt, 0, p.radius), IN = e.blood_alloc(64, 16) >>> 0, BIG = 12 * 30000, OUT = e.blood_alloc(BIG * 8, 16) >>> 0; let within_ = 0, all_ = 0;
      for (const t of l.things) { new Float64Array(e.memory.buffer, IN, 3).set(on(t, 0, 10, 0)); const n = e.eph_things(k, p.make, IN, 3, OUT, BIG), v = Array.from(new Float64Array(e.memory.buffer, OUT, n * 12)); // (a copy: that memory moves when it grows)
        for (let j = 0; j < n; j++) { const foot = v.slice(j * 12 + 2, j * 12 + 5), size = Math.max(v[j * 12 + 9], v[j * 12 + 10]); if (size < 1) continue; all_++; if ([0.5, 2, 5].some((y) => clear(l, unit(foot).map((c) => c * (long(foot) + y))) < 0)) { within_++; if (process.env.SAY) console.log('  in the glass:', t.model, t.size.toFixed(2), within(t, foot).map((c) => c.toFixed(1)).join(' '), 'size', size.toFixed(1)); } } }
      e.eph_baker_free(k); say(!within_ && all_ > 10, `${name}: ${within_} of ${all_} things of the plain that are made for a ship over them stand in the glass or the stone`); }
    const lies = Array.from({ length: 8 }, (_, i) => -high(on(stone, 7 * Math.sin(i * 0.7854), 0, 7 * Math.cos(i * 0.7854)))); say(Math.min(...lies) > -1 && Math.max(...lies) < 5, `${name}: the stone lies ${Math.min(...lies).toFixed(1)} to ${Math.max(...lies).toFixed(1)} km in the ground`); }
  if (parts === '1') { l.free(); continue; }

  const g = over(p.day ?? day, p); let low = 1e9, lens = 1e9, blind = 0, hits = 0;
  const fly = (at, burn, slow = false) => { const f = frameOf(g); if (!f) return null; const [a, b] = l.land([unit(f.q), unit(f.eye)]); low = Math.min(low, long(f.q) - R - a[0]); lens = Math.min(lens, long(f.eye) - R - b[0]); if (clear(l, f.eye) < -0.02) blind++; const hit = read(g.frame(1 / 60, ...steer(g, f, typeof at === 'function' ? at(f.q) : at), burn, { slow })).hit; if (hit > 0) { hits++; if (process.env.SAY === '2') { const t = [...l.things].sort((x, y) => long(sub(x.at, f.q)) / x.size - long(sub(y.at, f.q)) / y.size)[0]; console.log('  touched', t.model, t.size.toFixed(2), within(t, f.q).map((v) => v.toFixed(1)).join(' '), hit.toFixed(2)); } } return f; };
  const least = () => `${low.toFixed(2)} km over the ground at the least, the camera ${lens.toFixed(2)}, and in glass for ${blind} frames`, sound = () => low > 0.02 && lens > 0.02 && !blind, anew = () => { low = lens = 1e9; blind = hits = 0; };
  // ---- 2 ----
  for (const back of [false, true]) { if (!parts.includes(back ? 'b' : '2')) continue;
    const path = []; for (const t of crowns) { const front = Math.PI / tines(t), [fb, tb] = rim(t, Math.PI), [ff, tf] = rim(t, front); path.push(by(t, Math.PI, fb + 1, tb + 4), on(t, 5, 7, 0), by(t, front, ff + 1, tf + 3)); } path.push(on(stone, 0, 20, -14)); if (back) path.reverse();
    anew(); putAt(g, p, on(back ? stone : crowns[0], 0, 24, back ? 60 : -60), path[0]); let at = 0, i = 0, close = 0;
    for (; i < 60 * 200 && at < path.length; i++) { const f = fly(path[at], true); if (!f) break; const to = path[at], next = path[at + 1]; if (long(sub(f.q, to)) < 3.5 || (next && dot(sub(f.q, to), sub(next, to)) > 0 && long(sub(f.q, to)) < 12)) { close = Math.max(close, long(sub(f.q, to))); at++; } }
    say(at === path.length && hits < 8 && sound(), `${name}: ${back ? 'back' : 'there'}, through ${Math.floor(at / 3)} of ${crowns.length} crowns in ${(i / 60).toFixed(0)} s on the burn, ${close.toFixed(1)} km off the way at most; touched something in ${hits} frames; ${least()}`);
  }
  // ---- 3 ----
  if (parts.includes('3')) { let n = 0, held = 0, slow = 0; anew();
    for (const t of crowns) for (let i = 0; i < 6; i++) { const a = i * 1.0472 + 0.3, [far, top] = rim(t, a), from = lift(on(t, 9 * Math.sin(a * 2.3), 1, 9 * Math.cos(a * 2.3)), 0.6); if (clear(l, from) < 0.3) continue; n++; putAt(g, p, from, by(t, a, 20, within(t, from)[1]));
      const over_ = by(t, a, far + 12, top + 6); let free = false, k = 0;
      // (slowly: the burn for one frame in four, or never more than it takes to move)
      for (; k < 60 * 40 && !free; k++) if (!fly((q) => { const [x, , z] = within(t, q); free = Math.hypot(x, z) > far + 3; return over_; }, i % 2 ? true : k % 4 === 0)) break;
      slow = Math.max(slow, k / 60); if (!free) { held++; if (process.env.SAY) { const q = within(t, frameOf(g).q); console.log('  held', t.model, t.size.toFixed(2), 'toward', a.toFixed(1), 'at', q.map((v) => v.toFixed(1)).join(' '), 'glass', clear(l, frameOf(g).q).toFixed(2)); } } }
    say(!held && n > 3 * crowns.length && sound(), `${name}: ${n - held} of ${n} ships at rest in a crown left it over the rim, the slowest in ${slow.toFixed(0)} s, touching something in ${hits} frames; ${least()}`);
    n = held = slow = 0; let waits = 0; anew();
    for (let i = 0; i < 36; i++) { const t = crowns[i % crowns.length], from = lift(on(t, r(-13, 13), r(0.5, 5), r(-13, 13)), 0.5), tilt = r(0.3, 1.4), way = r(0, 6.283); if (clear(l, from) < 0.3) continue; n++; const x = unit(t.axes[0]), z = unit(t.axes[2]), to = (q) => { const up = unit(q); return q.map((c, j) => c + 20 * (Math.cos(tilt) * (Math.cos(way) * x[j] + Math.sin(way) * z[j]) + Math.sin(tilt) * up[j])); }, out = (q) => within(t, q)[1] > 30 || long(sub(q, t.at)) > 50 * t.size; putAt(g, p, from, to(from)); let free = false, k = 0;
      for (; k < 60 * 12 && !free; k++) if (!fly((q) => { free = out(q); return to(q); }, i % 4 > 0 || k % 3 === 0)) break; if (free) continue; waits++;
      for (k = 0; k < 60 * 20 && !free; k++) if (!fly((q) => { free = out(q); return q.map((c) => c * 1.3); }, true)) break; slow = Math.max(slow, k / 60); if (!free) { held++; if (process.env.SAY) console.log('  held', t.model, within(t, frameOf(g).q).map((v) => v.toFixed(1)).join(' ')); } }
    say(!held && waits < 0.2 * n && sound(), `${name}: of ${n} ships on one heading nose up ${n - waits} got out of a crown in 12 s, and ${waits - held} of the ${waits} others straight up, the slowest in ${slow.toFixed(0)} s; ${least()}`); }
  // ---- 4 ----
  if (parts.includes('4')) { let shut = 0, met = 0, flights = 0; anew(); const seen = new Set();
    for (const t of l.things.filter((q) => (seen.has(q.model) ? false : seen.add(q.model)))) for (let n = 0; n < 8; n++) { const a = n * 2.4 + 0.5, its = t === stone ? 0.6 : 1, aim = t.model >= ARMS && t !== stone && n % 2 ? on(t, 7 * Math.sin(n * 1.7), 10, 42) : on(t, its * 21 * Math.sin(a * 3), 3 + (n % 4) * 3, its * 21 * Math.cos(a * 3)); let from = lift(on(t, 58 * Math.sin(a), 6 + (n % 5) * 5, 58 * Math.cos(a)), 2); while (clear(l, from) < 0.6) from = from.map((c, k) => c + unit(t.at)[k]); putAt(g, p, from, aim); flights++; const was = hits;
      for (let i = 0; i < 420; i++) if (!fly(aim, n % 2 === 0)) break; if (hits > was) met++; let free = false; const up = unit(t.at), ways = [up, t.axes[2], up, t.axes[0], t.axes[2].map((c) => -c), up];
      for (let i = 0; i < ways.length * 240 && !free; i++) { const w = unit(ways[Math.floor(i / 240)]); if (!fly((q) => { free = long(sub(q, t.at)) > 66 * t.size || within(t, q)[1] > 34; return q.map((c, k) => c + 60 * (w[k] + 0.25 * up[k])); }, true)) break; } if (!free) { shut++; if (process.env.SAY) console.log('  shut in', t.model, within(t, frameOf(g).q).map((v) => v.toFixed(1)).join(' ')); } }
    say(!shut && met > flights / 3 && sound(), `${name}: ${flights} flights into the glass and the stone, ${met} met something, and ${flights - shut} got out again; ${least()}`); }
  // ---- 5 ----
  if (parts.includes('5')) { let n = 0, wrong = 0; anew(); for (let i = 0; i < 6; i++) { const a = i * 1.0472, from = lift(on(stone, 40 * Math.sin(a), 8, 40 * Math.cos(a)), 3), to = lift(on(stone, 14 * Math.sin(a), 0, 14 * Math.cos(a)), 0.5); n++; putAt(g, p, from, to); let k = 0, off = 99; for (; k < 60 * 30; k++) { const f = fly(to, off > 16, off < 12); off = f ? long(sub(f.q, to)) : 99; if (off < 3) break; } for (let j = 0; j < 180; j++) g.frame(1 / 60, 0, 0, false, { slow: true }); const a_ = frameOf(g); for (let j = 0; j < 30; j++) g.frame(1 / 60, 0, 0, false, { slow: true }); const f = frameOf(g); if (!f || long(sub(f.q, a_.q)) > 0.3 || long(sub(f.q, stone.at)) > 30 || clear(l, f.q) < 0.1 || clear(l, f.eye) < 0) { wrong++; if (process.env.SAY) console.log('  no rest', k, off.toFixed(1), f && [long(sub(f.q, a_.q)), long(sub(f.q, stone.at)), clear(l, f.q), clear(l, f.eye)].map((x) => x.toFixed(2)).join(' ')); continue; } let free = false; for (let j = 0; j < 60 * 30 && !free; j++) if (!fly((q) => { free = high(q) > 30; const up = unit(q), off_ = unit(sub(q, stone.at)); return q.map((c, n) => c + 20 * (up[n] + 0.7 * off_[n])); }, true)) break; if (!free) { wrong++; if (process.env.SAY) console.log('  not away', a.toFixed(1), frameOf(g) && [high(frameOf(g).q), clear(l, frameOf(g).q), g.debug().speed].join(' ')); } }
    say(!wrong && sound(), `${name}: ${n - wrong} of ${n} ships came to rest beside the stone and left; ${least()}`); }
  // ---- 6 ----
  if (parts.includes('6')) { const again = new Game(p.day ?? day); again.start(-1); for (let i = 0; i < 5; i++) again.frame(1 / 60, 0, 0, false); let n = 0, inside = 0, wrong = 0, far = 0;
    const look = (q, stays) => { putAt(g, p, q, q.map((c, i) => c + 20 * l.on(0, 0).way[i]), null); n++; if (clear(l, q) < 0 || high(q) < 0) inside++; if (!again.takeUp(g.putDown())) { wrong++; return; } again.frame(0, 0, 0, false); const f = frameOf(again), by = f ? long(sub(f.q, q)) : Infinity; far = Math.max(far, by); if (!f || clear(l, f.q) < 0.1 || high(f.q) < 0.1 || clear(l, f.eye) < 0 || high(f.eye) < 0 || (stays && by > 0.5)) { wrong++; if (process.env.SAY) console.log('  wrong', f ? [clear(l, f.q), high(f.q), clear(l, f.eye), high(f.eye), by].map((x) => x.toFixed(2)).join(' ') : 'no frame'); } };
    for (const t of crowns) { const [fa, ta] = rim(t, 2.2); look(on(t, 0, 3, 0)); look(by(t, 2.2, fa + 0.6, 0.8 * ta)); look(on(t, 5, -3, 4)); } look(on(stone, 0, 4, 0)); look(on(stone, 4, 7, 2));
    for (let i = 0; i < 5; i++) { const { d } = l.on(0, l.runs[0][0] + ((i + 0.5) / 5) * (l.runs[0][1] - l.runs[0][0])); look(d.map((c) => c * (R + l.land([d])[0][0] + 60)), true); }
    say(!wrong && inside > 10, `${name}: of ${n} flights left where the skips are now ${inside} were in the ground or in glass; ${wrong || 'none'} ${wrong === 1 ? 'is' : 'are'} still, or moved for nothing, and the farthest was lifted by ${far.toFixed(0)} km`); e.eph_free(again.h); }
  e.eph_free(g.h); l.free();
}
finish();
