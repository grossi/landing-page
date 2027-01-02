// The light that runs in the dark giants (src/worlds/8_dark.blood), without a browser, on the smallest and the largest of a day:
// 1. Who flies in and holds no key stays in the light: a glide from where it begins to the tree, at two depths, is behind the front all the way and never in cloud.
// 2. Who holds the burn slides forward through it, and overtakes it deep down.
// 3. From anywhere in the gorge, open or shut, one is out in 15 s on the burn, and in a glide within a minute.
// 4. A ship at a stop goes round with its planet, and the gorge stands open over it again within 20 s. The camera is never in the glass of the tree.
// 5. Whoever flies into the tree comes away from it.
// 6. A flight that was left in the cloud or in any limb of the tree goes on where it was, out of all glass, its camera too.
// 7. The height that the law of flight goes by never leaps on the way out of the gorge, and close over the clouds beside it it is the height over them, on a flat one too.
//   node checks/dark.mjs [planet ...] [--day 20261127] [--part 1357]
import { args, finish, option, say } from '../tools/common.mjs';
import { near } from '../tools/planets.mjs';
import { lightOf } from '../tools/light.mjs';
import { frameOf, over, putAt, steer } from '../tools/long.mjs';
import { Game, e, numbers } from './core.mjs';

const day = option('--day', '20261127'), parts = option('--part', '1234567');
const L = (v) => Math.hypot(...v), D = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const dark = near(day, 5).filter((p) => p.make % 16 === 8 && (p.make >> 4) % 8 === 5).sort((a, b) => a.radius - b.radius), lower = (p) => { const l = lightOf(p); return l ? l.R - L(l.way(280, 0)) : 0; }, flattest = [...dark].sort((a, b) => lower(b) - lower(a))[0], picked = args.length ? dark.filter((p) => args.includes(p.name)) : [dark[0], dark.at(-1)].filter(Boolean);
if (!picked.length) say(false, 'no dark giant near home');
let state = 11;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647, r = (a, b) => a + (b - a) * random();

for (const p of picked) {
  const light = lightOf(p), name = `${p.name}, ${Math.round(p.radius)} km`; if (!light) { say(false, `${name}: no light runs there`); continue; }
  const g = over(day, p), { LONG, FAST, EVERY, OPEN, way, along, high } = light, gone = (s) => light.gone(s, g.debug().age);
  /** Puts a ship there when the front is `behind` km ahead of it, gliding as one comes: not braked, or it would stay. */
  const put = (s, y, behind, x = 0) => { putAt(g, p, way(s, y, x), way(s + 30, y, x), null); const wait = (((behind - gone(s)) / FAST) % EVERY + EVERY) % EVERY - 0.5; for (let i = 0; i < Math.max(0, wait) * 60; i++) g.frame(1 / 60, 0, 0, false, { slow: true }); putAt(g, p, way(s, y, x), way(s + 30, y, x), null); for (let i = 0; i < 30; i++) g.frame(1 / 60, 0, 0, true); };
  const fly = (s0, y, behind, burn) => { put(s0, y, behind); let i = 0, cloud = 0, least = 1e9, most = -1e9, s = s0; const v = []; for (; i < 60 * 75 && s < LONG - 40; i++) { const f = frameOf(g); if (!f) break; const now_ = along(f.q); v.push(now_); s = now_; let back = gone(s); if (back > (EVERY - 1.4) * FAST) back -= EVERY * FAST; least = Math.min(least, back); most = Math.max(most, back); if (g.debug().deep > 0.5) cloud++; g.frame(1 / 60, ...steer(g, f, way(s + 14, y)), burn); } return { s, t: i / 60, cloud, least, most, pace: (s - s0) / (i / 60) }; };
  // ---- 1, 2 ----
  if (parts.includes('1')) for (const y of [-25, -50]) { const f = fly(20, y, 35, false); say(f.s >= LONG - 40 && f.cloud < 6 && f.least > -10 && f.most < OPEN + 20, `${name}: a glide ${-y} km down, no key held, came ${f.s.toFixed(0)} km along in ${f.t.toFixed(0)} s at ${f.pace.toFixed(1)} km/s; the front ${f.least.toFixed(0)} to ${f.most.toFixed(0)} km ahead of it, in cloud for ${f.cloud} frames`); }
  if (parts.includes('2')) for (const y of [-25, -50]) { const f = fly(20, y, 60, true); say(f.s >= LONG - 40 && f.pace > FAST + 1, `${name}: on the burn ${-y} km down ${f.t.toFixed(0)} s at ${f.pace.toFixed(1)} km/s, from 60 km behind the front to ${(60 - (f.pace - FAST) * f.t).toFixed(0)}; in cloud, which is where it gets to before the light, for ${((100 * f.cloud) / (60 * f.t)).toFixed(0)}% of it`); }
  // ---- 3 ----
  if (parts.includes('3')) for (const [how, burn, most] of [['on the burn', true, 15], ['in a glide', false, 60]]) { let n = 0, held = 0, slow = 0; for (let i = 0; i < 12; i++) { const s = r(10, LONG - 10), y = r(-68, -12), behind = r(0, EVERY * FAST); put(s, y, behind, r(-12, 12)); n++; let out = false, k = 0; for (; k < 60 * most && !out; k++) { if (k % 3 === 0) { const f = frameOf(g); if (!f || high(f.q) > 6) out = true; } g.frame(1 / 60, 0, k < 75 ? 1 : 0, burn); } slow = Math.max(slow, k / 60); if (!out) { held++; if (process.env.SAY) console.log('  held', s.toFixed(0), y.toFixed(0), behind.toFixed(0), high(frameOf(g).q).toFixed(0)); } }
    say(!held, `${name}: ${n - held} of ${n} ships were out of the gorge ${how}, the slowest in ${slow.toFixed(0)} s`); }
  // ---- 4 ----
  if (parts.includes('4')) { putAt(g, p, way(262, -46), way(292, -46), null); for (let i = 0; i < 30; i++) g.frame(1 / 60, 0, 0, false, { slow: true }); const from = frameOf(g).q; let far = 0, shut = 0, longest = 0, open = 0; for (let i = 0; i < 60 * 44; i++) { g.frame(1 / 60, 0, 0, false, { slow: true }); if (g.debug().deep > 0.2) { shut++; longest = Math.max(longest, shut); } else { shut = 0; open++; } if (i % 60 === 0) far = Math.max(far, L(frameOf(g).q.map((c, k) => c - from[k]))); }
    say(far < 2 && longest < 60 * EVERY && open > 60 * 8, `${name}: a ship at a stop 46 km down drifted ${far.toFixed(1)} km in 44 s; it was in cloud for ${(longest / 60).toFixed(0)} s at the longest, and the gorge stood open over it for ${(open / 60).toFixed(0)} s in all`); }
  // ---- 5, 6: the tree ----
  let n = 0; const rods = numbers([], 7 * 1200, (a, c, o, m) => { n = e.eph_pillar_hull(32, o, m); }), limbs = Array.from({ length: n }, (_, i) => rods.slice(i * 7, i * 7 + 7)), { foot, axes: [x, d0, z] } = light.tree, glass = (q) => { const o = q.map((c, i) => c - foot[i]), v = [D(o, x), D(o, d0), D(o, z)]; let least = 1e9; for (const b of limbs) { const a = b.slice(0, 3), w = b.slice(3, 6).map((c, i) => c - a[i]), t = Math.max(0, Math.min(1, D(v.map((c, i) => c - a[i]), w) / D(w, w))); least = Math.min(least, L(v.map((c, i) => c - a[i] - t * w[i])) - b[6]); } return least; }, tree = (a, out, y) => foot.map((c, i) => c + x[i] * out * Math.sin(a) + z[i] * out * Math.cos(a) + d0[i] * y);
  if (parts.includes('5')) { let met = 0, above = 0, held = 0, lens = 0, flights = 0, hit = 0; for (let i = 0; i < 10; i++) { const a = i * 2.4, y = 50 + 15 * i; putAt(g, p, tree(a, 105, y), tree(a, 0, y), null); flights++; hit = 0; for (let k = 0; k < 60 * 9; k++) { const f = frameOf(g); if (!f) break; if (glass(f.q) < 0.5) hit = 1; if (glass(f.eye) < -0.05) lens++; g.frame(1 / 60, ...steer(g, f, tree(a, 0, y)), k % 3 > 0); } met += hit; if (hit && y > 125) above++; let out = false; for (let k = 0; k < 60 * 14 && !out; k++) { const f = frameOf(g); if (!f) { out = true; break; } if (glass(f.eye) < -0.05) lens++; out = L(f.q.map((c, j) => c - tree(0, 0, y)[j])) > 90; g.frame(1 / 60, 0, k < 60 ? 0.6 : 0, true); } if (!out) held++; }
    say(!held && met > 2 && above && !lens, `${name}: of ${flights} ships that flew at the tree ${met} met its glass, ${above} of them over the clouds, and ${flights - held} came away; the camera was in it for ${lens} frames`); }
  if (parts.includes('6')) { const again = new Game(day); again.start(-1); for (let i = 0; i < 5; i++) again.frame(1 / 60, 0, 0, false); let wrong = 0, inside = 0, k = 0; const look = (q, to) => { putAt(g, p, q, to, null); k++; if (glass(q) < 0) inside++; for (let i = 0; i < 6; i++) g.frame(1 / 60, 0, 0, false, { slow: true }); const left = frameOf(g); if (!again.takeUp(g.putDown())) { wrong++; return; } again.frame(0, 0, 0, false); const f = frameOf(again), by = f && left ? L(f.q.map((c, i) => c - left.q[i])) : 1e9; if (!f || glass(f.q) < -0.05 || glass(f.eye) < -0.05 || by > 1) { wrong++; if (process.env.SAY) console.log('  wrong', glass(q).toFixed(1), f && glass(f.q).toFixed(1), by.toFixed(1)); } };
    for (let i = 0; i < 6; i++) look(way(40 + 90 * i, -30 - 6 * i), way(70 + 90 * i, -30)); for (let i = 0; i < limbs.length; i += 3) { const b = limbs[i], v = [0, 1, 2].map((j) => (b[j] + b[j + 3]) / 2), at = foot.map((c, j) => c + x[j] * v[0] + d0[j] * v[1] + z[j] * v[2]); look(at, tree(0, 60, v[1])); }
    say(!wrong && inside > 2, `${name}: of ${k} flights that were left in the cloud and in the tree ${inside} were in glass; ${wrong || 'none'} went on wrongly`); e.eph_free(again.h); }
  e.eph_free(g.h);
}
// ---- 7 ----
if (parts.includes('7')) for (const p of new Set([...picked, ...(args.length ? [] : [flattest])])) {
  const light = lightOf(p), g = over(day, p), { way, high, FAST, EVERY } = light, name = `${p.name}, ${Math.round(p.radius)} km`, told = (v) => v[26] / v[25];
  // (as the cloud parts or shuts over a ship it is 20 or 25 for the law, which is a tenth of its pace)
  let most = 0, where = '', n = 0;
  for (const [s, behind] of [[150, 20], [300, 5], [300, 50], [420, 90], [300, 200]]) {
    putAt(g, p, way(s, -46), way(s + 30, -46), null); const wait = (((behind - light.gone(s, g.debug().age)) / FAST) % EVERY + EVERY) % EVERY; for (let i = 0; i < wait * 60; i++) g.frame(1 / 60, 0, 0, false, { slow: true });
    let last = null, was = null; for (let k = 0; k < 60 * 15; k++) { const f = g.frame(1 / 60, 0, k < 60 ? 1 : 0, true), q = frameOf(g)?.q; if (!q || high(q) > 90) break; const now_ = told(f); if (last !== null) { const leap = Math.abs(now_ - last) - 3 * L(q.map((c, i) => c - was[i])); n++; if (leap > most) { most = leap; where = `${last.toFixed(0)} to ${now_.toFixed(0)} at ${high(q).toFixed(0)} km`; } } last = now_; was = q; }
  }
  const all = []; for (const aside of [100, 130, 160, 180]) for (const s of [100, 300, 480]) { putAt(g, p, way(s, 6, aside), way(s + 30, 6, aside), null); const f = g.frame(1 / 60, 0, 0, false, { slow: true }); all.push(told(f)); }
  // (the middle one: beneath some of them is a canyon)
  const middle = all.sort((a, b) => a - b)[all.length >> 1];
  say(n > 300 && Number.isFinite(most) && most < 6, `${name}: on the way out of the gorge the height went with the ship in ${n} frames, and ${most > 0.05 ? `leapt by ${most.toFixed(1)} km more at most (${where})` : 'never leapt'}`);
  say(middle < 14, `${name}, ${(light.flat * light.R).toFixed(0)} km flat: 6 km over the level of the clouds beside it the height is ${middle.toFixed(0)} km`);
  e.eph_free(g.h);
}
finish();
