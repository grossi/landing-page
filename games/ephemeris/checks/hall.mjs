// The halls under the clouds of some giants (src/worlds/8_hall.blood), flown:
// 1. Down through the eye of the well and up again, at two slopes: the lens does not leap, and neither it nor the ship is ever in the ground.
// 2. Down through the clouds beside it, along under them, and up: the same.
// 3. At pillars and lanterns, into the gaps of a core and along them, on the burn: what one sees is solid, and one comes away from everywhere.
//    Up into a bell and out of it again, and through a ring. In a bell at its crown and its shoulder, on eight sides: it holds, and one comes away from there.
// 4. Brought to a stand under the clouds and low over the floor, and looking about: it stands, and sees.
// 5. Down through the well into a hall of pillars or lanterns, and far through it, high and low: none of them comes or goes while more than a few pixels of it are in sight, nor is it
//    farther off than the dome of the sky stands, which would be painted over it.
//   node checks/hall.mjs [core | pillars | lanterns] [--planets 2] [--planet NAME] [--day 20270201]
import { args, finish, option, say } from '../tools/common.mjs';
import { clearOf, pillarsOf, wellOf } from '../tools/hall.mjs';
import { frameOf, over, putAt } from '../tools/long.mjs';
import { near } from '../tools/planets.mjs';
import { e, numbers } from './core.mjs';
import { HEAD, PLANET, PROGRAM, STRIDE } from '../web/layout.js';

const DT = 1 / 60, MANY = Number(option('--planets', 2)), day = option('--day', '20270201');
const len = (a) => Math.hypot(...a), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const n = len(a); return a.map((c) => c / n); }, sub = (a, b) => a.map((c, i) => c - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], clamp = (x) => Math.max(-1, Math.min(1, x));
/** The most the lens may leap in a frame: farther from the ship, as a share, and the ship aside in the picture. (as checks/lens.mjs) */
const FAR = 0.25, ASIDE = 0.15;
/** So many pixels of 1080 may be seen of what comes or goes at once (the picture is some 935 of them to a radian). */
const FEW = 6, RADIAN = 935;
/** A list of what stands about: its kind, and how many numbers each has (src/scatter.blood). */
const PLANTED = 7, INSTANCE = 8;

const only = option('--planet'), all = near(day, 4).filter((p) => p.sort === 'giant' && (!only || p.name === only)).map((p) => ({ p, w: wellOf(p) })).filter((x) => x.w && (!args.length || args.includes(x.w.kind)));
const kinds = [...new Set(all.map((x) => x.w.kind))];
if (!kinds.length) say(false, `${args.join(' ') || 'halls'}: no giant near home has that on ${day}`);
// (and the flattest of each: near its poles all lies far lower)
const some = (kind) => { const its = all.filter((x) => x.w.kind === kind), flat = [...its].sort((a, b) => b.w.flat - a.w.flat)[0]; return [...new Set([...its.slice(0, MANY), flat])]; };
for (const kind of kinds) for (const { p, w } of some(kind)) {
  const g = over(day, p), k = e.eph_baker(p.seed, p.dealt, 0, p.radius), name = `${p.name}, ${kind}`;
  const land = (d) => w.R + numbers(unit(d), 3, (a, c, o, m) => e.eph_land(k, a, c, o, m))[0], level = (d) => w.R + w.low(unit(d));
  const pillars = kind === 'core' ? [] : pillarsOf(p);
  const beside = (a, b) => unit(w.at.map((c, i) => c + a * w.wide * w.long * w.a[i] + (b * w.wide * w.b[i]) / w.long)), at = (d, h) => unit(d).map((c) => c * (level(d) + h));
  /** Flies from `from` past `marks`, each in the planet's own frame, and says what went wrong. `after(i)` may take the stick. */
  const fly = (from, marks, seconds, { burn = true, slow = () => false, look = () => [0, 0], reach = 14, each = null } = {}) => {
    putAt(g, p, from, marks[0]);
    const told = { low: 1e9, eye: 1e9, side: 1e9, lens: 1e9, far: 0, aside: 0, way: 0, met: 0, deep: 0, through: 0, last: null, done: 0 };
    let was = null, next = 0;
    for (let i = 0; i < seconds / DT; i++) {
      const f = frameOf(g); if (!f) break;
      const to = unit(sub(marks[next], f.q)), up = unit(f.q);
      if (len(sub(marks[next], f.q)) < reach) { next++; told.done++; if (next === marks.length) break; }
      // the stick, as one who looks there has it
      const d = g.debug(), own = unit(sub(f.world(f.q.map((c, j) => c + to[j])), f.world(f.q))), back = dot(own, d.nose) < 0, x = back ? 1 : clamp(dot(own, cross(d.nose, d.crown)) * 3), y = back ? 0 : clamp(dot(own, d.crown) * 3);
      const n = g.frame(DT, x, y, burn && !slow(i * DT), { slow: slow(i * DT), look: look(i * DT) });
      const q = frameOf(g); if (!q) break; each?.(q, i);
      told.low = Math.min(told.low, len(q.q) - land(q.q)); told.eye = Math.min(told.eye, len(q.eye) - land(q.eye));
      // (over the clouds there is nothing of a lantern, and about a well those lie lower: the ship and the lens each by where it is itself)
      const hangs = kind === 'lanterns';
      if (pillars.length && !each && (!hangs || g.debug().deep > 0)) told.side = Math.min(told.side, clearOf(pillars, q.q));
      if (pillars.length && !each && (!hangs || q.under > 0)) told.lens = Math.min(told.lens, clearOf(pillars, q.eye));
      const step = len(sub(q.q, f.q)); told.way += step; if (step < 0.01) told.met++;
      const arm = sub(q.eye, q.q), high = len(q.q) - level(q.q), now = { far: len(arm), arm: unit(arm), in: g.debug().deep > 0.01 };
      if (was && i > 20) { told.far = Math.max(told.far, Math.exp(Math.abs(Math.log(now.far / was.far))) - 1); told.aside = Math.max(told.aside, len(sub(now.arm, was.arm))); if (now.in !== was.in) told.through++; }
      told.deep = Math.min(told.deep, high); told.last = q.q; was = now;
    }
    return told;
  };
  // 1 and 2
  for (const [what, a, b] of [['the eye', 0.1, 0.1], ['the clouds', 3.4, 1.8]]) for (const steep of [0.5, 1.4]) {
    const m = beside(a, b), t = unit(cross(m, [0.3, 0.9, 0.2])), on = (far, h) => at(m.map((c, i) => c + (far / w.R) * t[i]), h);
    const o = fly(on(-70 / steep, 60), [on(20 / steep, -60), on(80, -70), on(190, -45), on(260, 50)], 60);
    say(o.low > 0.05 && o.eye > 0.02 && o.far < FAR && o.aside < ASIDE && o.deep < -40 && o.done === 4, `${name}: through ${what}, ${steep > 1 ? 'steeply' : 'aslant'}, along under the clouds and up again: ${o.way.toFixed(0)} km, down to ${o.deep.toFixed(0)}; ship ${o.low.toFixed(2)} and lens ${o.eye.toFixed(2)} km over the ground at the least, the lens ${(o.far * 100).toFixed(0)}% farther and ${(o.aside * 100).toFixed(0)}% aside in a frame at most; through the deck ${o.through} times`);
  }
  // 4
  for (const [what, h] of [['under the clouds', -9], ['low over the floor', null]]) {
    const m = beside(2.4, -1.6), from = h === null ? unit(m).map((c) => c * (land(m) + 3)) : at(m, h), ahead = unit(cross(m, [0.2, 0.1, 0.9]));
    const o = fly(from, [from.map((c, i) => c + 400 * ahead[i])], 7, { burn: false, slow: () => true, look: (t) => (t > 2 ? [9, 2 * Math.sin(t)] : [0, 0]) });
    const s = g.debug().stands;
    say(s && o.low > 0.05 && o.eye > 0.02 && o.way < 25, `${name}: brought to a stand ${what}, and looks about: ${o.way.toFixed(1)} km on, ship ${o.low.toFixed(2)} and lens ${o.eye.toFixed(2)} km over the ground at the least`);
  }
  if (kind === 'core') {
    // 3: gaps are where the floor is lowest: into one, along it on the burn with the stick at rest, and out
    let n = 0, low = 1e9, eye = 1e9, stuck = 0, out = 0, way = 0, far = 0;
    for (let i = 0; i < 400 && n < 14; i++) {
      const a = i * 2.4, m = beside(0.4 * Math.sqrt(i) * Math.cos(a), 0.4 * Math.sqrt(i) * Math.sin(a)); if (land(m) - level(m) > -218) continue;
      // (along it: the way on which the floor stays low the longest)
      let best = [0, null]; for (let j = 0; j < 24; j++) { const s = unit(cross(m, [Math.cos(j * 0.26), 0.3, Math.sin(j * 0.26)])); let x = 0; while (x < 60 && land(m.map((c, l) => c + (x / w.R) * s[l])) - level(m) < -205) x += 3; if (x > best[0]) best = [x, s]; }
      if (!best[1]) continue; n++;
      const from = unit(m).map((c) => c * (land(m) + 5)), on = from.map((c, l) => c + 300 * best[1][l]), o = fly(from, [on], 6), up = fly(o.last, [unit(o.last).map((c) => c * (level(o.last) - 60))], 18);
      low = Math.min(low, o.low, up.low); eye = Math.min(eye, o.eye, up.eye); far = Math.max(far, o.far); stuck += o.met; way += o.way; if (up.done) out++;
    }
    say(n > 8 && low > 0.05 && eye > 0.02 && out === n && stuck < 30 * n, `${name}: ${n} gaps, six seconds along each: ${(way / n).toFixed(0)} km on average, ${stuck} frames without way on, out of ${out}; ship ${low.toFixed(2)} and lens ${eye.toFixed(2)} km over the ground at the least, the lens ${(far * 100).toFixed(0)}% farther in a frame at most`);
  }
  if (kind !== 'core') {
    // 3: at one limb after another on the burn, from ever another side and height; and then away from there, to the open side
    let n = 0, met = 0, away = 0, side = 1e9, lens = 1e9, low = 1e9, eye = 1e9, far = 0; const shut = [];
    for (let i = 0; i < 24; i++) {
      const t = pillars[(i * 5) % pillars.length], r = t.rods[(i * 7) % t.rods.length], mid = r.a.map((c, j) => (c + r.b[j]) / 2), up = unit(mid); if (len(mid) - level(mid) > 30 || len(mid) < land(mid) + 6) continue;
      const u = unit(cross(up, [0.3, 0.2, 0.9])), v = cross(up, u), a = i * 2.4, out = u.map((c, j) => c * Math.cos(a) + v[j] * Math.sin(a)), from = mid.map((c, j) => c + 60 * out[j] + 4 * up[j]); if (len(from) < land(from) + 4 || clearOf(pillars, from) < 3) continue; n++;
      const o = fly(from, [mid.map((c, j) => c - 2 * out[j])], 5, { reach: 0 }); if (o.side < 2.5) met++;
      // who sees where he is turns to where it is open: six ways are tried in turn, a few seconds each
      let gone = 0, at_ = o.last; for (let w = 0; w < 6 && gone < 30; w++) { const b = a + [0, 0.9, -0.9, 1.8, -1.8, 3.1][w], way = u.map((c, j) => c * Math.cos(b) + v[j] * Math.sin(b)), goal = at_.map((c, j) => c + 200 * way[j] + 12 * up[j]), q = fly(at_, [goal], 4); for (const k_ of ['side', 'lens', 'low', 'eye']) o[k_] = Math.min(o[k_], q[k_]); o.far = Math.max(o.far, q.far); gone = len(sub(q.last, o.last)); }
      if (gone >= 30) away++; else shut.push(`${t.model}: ${gone.toFixed(0)} km, ${(len(mid) - level(mid)).toFixed(0)} high, ${(len(o.last) - land(o.last)).toFixed(1)} over the ground`);
      side = Math.min(side, o.side); lens = Math.min(lens, o.lens); low = Math.min(low, o.low); eye = Math.min(eye, o.eye); far = Math.max(far, o.far);
    }
    say(n > 8 && met > n * 0.6 && away === n && side > -0.15 && lens > -0.05 && low > 0.05 && eye > 0.02, `${name}: of ${n} flights at a ${kind.slice(0, -1)} ${met} met it, ${away} came away${shut.length ? ` (${shut.join('; ')})` : ''}; ship ${side.toFixed(2)} and lens ${lens.toFixed(2)} km beside one at the least, ${low.toFixed(2)} and ${eye.toFixed(2)} over the ground, the lens ${(far * 100).toFixed(0)}% farther in a frame at most`);
  }
  if (kind !== 'core') {
    // 5: what is listed is matched with what hangs or stands there, and of one that comes or goes it is asked what one sees of it past the floor
    const lists = new Map(), scale = Math.min(1, p.radius / 620), told = { most: 0, came: 0, name: '', drawn: 0, behind: 0 }; let was = null, eye = null, dome = 0;
    const which = (x, y, z) => pillars.findIndex(({ at: q }) => Math.abs(q[0] - x) < 1 && Math.abs(q[1] - y) < 1 && Math.abs(q[2] - z) < 1);
    g.on = { mesh: (id, stride, v) => { if (stride === PLANTED) { const its = []; for (let k = 0; k < v.length; k += INSTANCE) its.push(which(v[k] / scale, v[k + 1] / scale, v[k + 2] / scale)); lists.set(id, its.filter((k) => k >= 0)); } else if (!stride) lists.delete(id); } };
    const there = () => { const l = g.list(), its = new Set();
      for (let at = 0; at < g.draws * STRIDE; at += STRIDE) { if (l[at] === PROGRAM.WEATHER) dome = len(l.slice(at + HEAD.model, at + HEAD.model + 3)) / l[at + PLANET.unit]; if (l[at] !== PROGRAM.SCENERY) continue; if (l[at + HEAD.list]) for (const k of lists.get(l[at + HEAD.list]) ?? []) its.add(k); else if (l[at + PLANET.params + 2] > 0.5) { const k = which(l[at + PLANET.params + 13], l[at + PLANET.params + 14], l[at + PLANET.params + 15]); if (k >= 0) its.add(k); } }
      return its; };
    // (one looks through the clouds only where the well is)
    const shut = (a, b) => { const x = len(a) - level(a), y = len(b) - level(b); if ((x > 0) === (y > 0)) return false; const d = unit(a.map((c, j) => c + (x / (x - y)) * (b[j] - c))); return dot(d, w.at) < 0 || Math.hypot(dot(d, w.a) / w.long, dot(d, w.b) * w.long) > 1.1 * w.wide; };
    const seen = (t, from) => { const up = unit(from), high = []; for (const r of t.rods) for (const q of [r.a, r.b]) { if (len(q) > level(q) - 12) continue; const way = sub(q, from); let free = true, last = from; for (let k = 1; k < 30 && free; k++) { const s = from.map((c, j) => c + (k / 30) * way[j]); if (shut(last, s) || len(s) < land(s)) free = false; last = s; } if (free) high.push(Math.asin(dot(unit(way), up))); } return high.length ? 2 + RADIAN * (Math.max(...high) - Math.min(...high)) : 0; };
    const each = (f, i) => { if (i % 4) return; const its = there(); if (was && i > 2) for (const [now, then, from, what] of [[its, was, f.eye, 'came'], [was, its, eye, 'went']]) for (const k of now) if (!then.has(k)) { told.came++; const px = seen(pillars[k], from); if (px > told.most) { told.most = px; told.name = `${what} ${len(sub(pillars[k].at, from)).toFixed(0)} km off, for an eye ${(len(from) - level(from)).toFixed(0)} km over the clouds`; } } if (i % 32 === 0) for (const k of its) if (len(sub(pillars[k].at, f.eye)) > dome - 90 * pillars[k].size) told.behind = Math.max(told.behind, seen(pillars[k], f.eye)); told.drawn = Math.max(told.drawn, its.size); was = its; eye = f.eye; };
    let way = fly(at(beside(2.4, 0.2), 190), [at(beside(0.5, 0), 20), at(beside(0, 0), -60), at(beside(-1.2, 0), -95)], 30, { each }).way;
    for (const over of [110, 34]) for (const turn of [0, 1.9]) { const m = beside(0.3, 0.2), s = unit(cross(m, [Math.cos(turn), 0.3, Math.sin(turn)])), on = (far) => { const d = unit(m.map((c, i) => c * Math.cos(far / w.R) + s[i] * Math.sin(far / w.R))); return d.map((c) => c * (land(d) + over)); }; was = null; way += fly(on(0), [120, 240, 360, 480].map(on), 30, { reach: 30, each }).way; }
    g.on = {};
    say(told.most <= FEW && told.behind <= FEW && told.came > 10, `${name}: far through the hall, ${way.toFixed(0)} km, ${told.came} of them came or went, ${told.drawn} drawn at the most; of none was more than ${told.most.toFixed(0)} pixels in sight then${told.most > FEW ? ` (${told.name})` : ''}${told.behind > FEW ? `; and the sky is painted over ${told.behind.toFixed(0)} pixels of one` : ''}`);
  }
  if (kind === 'lanterns') {
    const on = (t, x, y, z) => t.at.map((c, i) => c + x * t.axes[0][i] + y * t.axes[1][i] + z * t.axes[2][i]), told = { bell: [0, 0, 1e9, 1e9, 0], ring: [0, 0, 1e9, 1e9, 0] };
    for (const [what, sort] of [['bell', 2], ['ring', 7]]) for (const t of pillars.filter((t) => t.model % 8 === sort).slice(0, 5)) {
      const its = told[what]; its[0]++;
      // (the middle of a ring is that of its first forty rods)
      const mid = [0, 1, 2].map((i) => t.rods.slice(0, 40).reduce((a, r) => a + r.a[i], 0) / 40), by = (z) => mid.map((c, i) => c + z * t.axes[2][i]);
      let ways;
      if (what === 'bell') { const o = fly(on(t, 9, -62, 0), [on(t, 0, -20, 0), on(t, 0, 8, 0)], 20, { reach: 5 }); ways = [o, fly(o.last, [on(t, 2, -30, 0), on(t, 50, -40, 9)], 20, { reach: 6 })]; } else ways = [fly(by(-70), [by(0), by(80)], 8, { reach: 8 })];
      if (ways.every((o) => o.done === 2)) its[1]++;
      for (const o of ways) { its[2] = Math.min(its[2], o.side); its[3] = Math.min(its[3], o.lens); its[4] = Math.max(its[4], o.far); }
    }
    // In one bell of each shape: up a few km off its axis, and out at its shoulder. Neither leads through; and from where the wall stopped it, after a second at rest, the ship finds down and out
    for (const t of pillars.filter((t, i) => t.model % 8 === 2 && pillars.findIndex((o) => o.model === t.model) === i)) {
      const its = (q) => { const v = sub(q, t.at); return t.axes.map((x) => dot(v, x) / (t.size * t.size)); }, top = Math.min(...t.rods.flatMap((r) => [its(r.a), its(r.b)]).filter((q) => Math.hypot(q[0], q[2]) < 0.2).map((q) => q[1]));
      let n = 0, side = 1e9, lens = 1e9; const out = [], shut = [];
      for (const [what, from, to, up] of [['crown', 5, 5, 60], ['shoulder', 0, 75, 60]]) for (let i = 0; i < 8; i++) {
        // (between two staves, where every third of 44 stood once)
        const a = ((Math.floor((i * 15) / 8) * 3 + 1.5) / 44) * 2 * Math.PI, by = (r, y) => on(t, r * Math.cos(a), y, r * Math.sin(a)), o = fly(by(from, top - 30), [by(to, top + up)], 6, { reach: 1 }), q = its(o.last);
        n++; side = Math.min(side, o.side); lens = Math.min(lens, o.lens);
        if (q[1] > top + 4 || Math.hypot(q[0], q[2]) > 40) { out.push(`${what} ${i}`); continue; }
        const rest = fly(o.last, [o.last.map((c, j) => c + t.axes[1][j])], 1, { burn: false, slow: () => true, reach: 0 }), away = fly(rest.last, [on(t, 0, -30, 0), by(60, -45)], 20, { reach: 6 });
        for (const k_ of [rest, away]) { side = Math.min(side, k_.side); lens = Math.min(lens, k_.lens); }
        if (away.done !== 2) shut.push(`${what} ${i}`);
      }
      say(!out.length && !shut.length && side > -0.15 && lens > -0.05, `${name}: bell ${t.model}, size ${t.size.toFixed(2)}: of ${n} flights at its crown and its shoulder ${out.length} went out through it${out.length ? ` (${out.join(', ')})` : ''}, and ${shut.length} of the others did not get away downward${shut.length ? ` (${shut.join(', ')})` : ''}; ship ${side.toFixed(2)} and lens ${lens.toFixed(2)} km beside it at the least`);
    }
    for (const [what, [all, through, side, lens, far]] of Object.entries(told)) say(all > 2 && through === all && side > -0.15 && lens > -0.05, `${name}: ${through} of ${all} flights ${what === 'bell' ? 'up into a bell, and out of it again' : 'through a ring'}; ship ${side.toFixed(2)} and lens ${lens.toFixed(2)} km beside it at the least, the lens ${(far * 100).toFixed(0)}% farther in a frame at most`);
  }
  e.eph_free(g.h); e.eph_baker_free(k);
}
finish();
