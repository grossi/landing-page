// How leaving a world and coming to the next one feels, in numbers: from the ground
// of one, burn held as a player holds it, up, across, and down to the ground of
// another. Second by second: the speed, how hard the ship is pushed, and how large
// each of the two worlds stands in the sky and how fast that changes.
//   node tools/legs.mjs [from-to ...]      worlds 0..6, default 0-3 3-5 6-1
//   node tools/legs.mjs --open             a burn held in empty space, and let go
//   node tools/legs.mjs --tap              short burns
//   node tools/legs.mjs --wander           two minutes among the worlds, burn on and off: how fast
//                                          anything at all grows or shrinks in the view
//   EPHEMERIS_WASM=old.wasm flies another build; BRIEF=1 prints the sums only
import { Game, e } from '../checks/core.mjs';
import { DT, add, dot, len, sub, toward, unit } from '../checks/gates.mjs';

const DEG = 180 / Math.PI, brief = !!process.env.BRIEF;
const pad = (v, n, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : '-').padStart(n);

/** Half the width of a world in the sky, in degrees: 90 on the ground. */
const wide = (p, w) => Math.asin(Math.min(1, w.radius / len(sub(p, w.foot)))) * DEG;

/** Watches one flight: call it after each frame. */
function watch(from, to) {
  const rows = [];
  let was = null, push = 0;
  return {
    rows,
    see(g, t, burn, says) {
      const d = g.debug(), a = from === null ? null : g.place(from, 99), b = to === null ? null : g.place(to, 99);
      const now = { t, burn, says, v: d.speed, p: d.p, low: a ? len(sub(d.p, a.foot)) - a.radius : NaN, far: b ? len(sub(d.p, b.foot)) - b.radius : NaN, behind: a ? wide(d.p, a) : NaN, ahead: b ? wide(d.p, b) : NaN, fov: d.fov };
      if (was) {
        now.a = (now.v - was.v) / DT;
        // over a tenth of a second: what a hand would feel, not one frame
        push += (now.a - push) * Math.min(1, DT / 0.1);
        now.push = push;
        now.shrinks = (was.behind - now.behind) / DT;
        now.grows = (now.ahead - was.ahead) / DT;
      } else Object.assign(now, { a: 0, push: 0, shrinks: 0, grows: 0 });
      now.jerk = was ? (now.push - was.push) / DT : 0;
      rows.push(was = now);
    },
  };
}

function table(rows, every = 1) {
  if (brief) return;
  console.log('     s     km/s   km/s2   over it     size    a second |  to it     size    a second  lens');
  for (let i = 0; i < rows.length; i += Math.round(every / DT)) {
    const r = rows[i];
    console.log(`${pad(r.t, 6, 1)} ${pad(r.v, 8, r.v < 20 ? 1 : 0)} ${pad(r.push, 7, Math.abs(r.push) < 20 ? 1 : 0)} ${pad(r.low, 9)} ${pad(r.behind, 7, 1)}\u00b0 ${pad(-r.shrinks, 9, 1)}\u00b0 |${pad(r.far, 7)} ${pad(r.ahead, 7, 1)}\u00b0 ${pad(r.grows, 9, 1)}\u00b0 ${pad(r.fov, 6, 1)} ${r.burn ? 'burn' : '    '} ${r.says}`);
  }
}
const most = (rows, f) => rows.reduce((m, r) => Math.max(m, f(r)), 0);
/** Seconds from the first row that has it to the last that has not. */
const between = (rows, a, b) => { const i = rows.findIndex(a), j = rows.findIndex(b); return i < 0 || j < 0 ? NaN : rows[j].t - rows[i].t; };

function leg(from, to) {
  const g = new Game('20261127');
  g.start(1, from);
  for (let i = 0; i < 30; i++) g.frame(DT, 0, 0.3, false);
  // from the side of it that faces the other, a little round, so that the way up is a climb and a turn
  const whole = (k) => g.place(k, 99), way = (a, b) => unit(sub(whole(b).foot, whole(a).foot));
  const own = whole(from), u = own.local(add(own.foot, way(from, to))).map((v) => v * own.scale), lat = Math.asin(u[1]) * DEG, lon = Math.atan2(u[0], u[2]) * DEG;
  g.park(from, Math.max(-60, Math.min(60, lat + 14)), lon + 14, 1.2, 40, 0);
  const seen = watch(from, to), target = whole(to);
  let part = 'low', t = 0, landed = 0;
  for (let i = 0; i < 120 * 60 && landed < 1.5; i++, t += DT) {
    const d = g.debug(), a = whole(from), b = whole(to), out = unit(sub(d.p, a.foot)), h = len(sub(d.p, a.foot)) - a.radius, range = len(sub(d.p, b.foot)) - b.radius;
    let hands = { x: 0, y: 0 }, burn = true;
    if (t < 2.5) part = 'low';
    // up, and over onto the way there as the ground falls away
    else if (h < a.radius * 0.6 && range > b.radius) { part = 'up'; hands = toward(d, add(d.p, add(out, way(from, to), Math.max(0.15, h / a.radius)), 1000)); }
    else if (d.planet !== to || d.altitude > 40 * b.scale) {
      part = range > b.radius ? 'across' : 'down';
      // to the side of it that faces the ship
      hands = toward(d, add(b.foot, unit(add(unit(sub(d.p, b.foot)), d.crown, 0.15)), b.radius));
    } else { part = 'level'; hands = toward(d, add(d.p, sub(d.nose, unit(sub(d.p, b.foot)).map((v) => v * (dot(d.nose, unit(sub(d.p, b.foot))) + 0.1))), 100)); burn = d.altitude > 20 * b.scale; }
    g.frame(DT, hands.x, hands.y, burn);
    seen.see(g, t, burn, part);
    if (d.planet === to && d.altitude < 20 * b.scale) landed += DT;
  }
  // (the ship was only just put there)
  const rows = seen.rows.slice(30);
  console.log(`\nfrom world ${from} (${own.radius.toFixed(0)} km) to world ${to} (${target.radius.toFixed(0)} km):`);
  table(rows);
  const last = rows.at(-1), top = rows.reduce((m, r) => (r.v > m.v ? r : m));
  const b = target.radius;
  console.log(`  ${last.t.toFixed(0)} s in all; ${between(rows, (r) => r.says === 'up', (r) => r.behind < 45).toFixed(1)} s from pulling up until it is a ball of 90\u00b0, ${between(rows, (r) => r.behind < 45, (r) => r.behind < 15).toFixed(1)} more until 30\u00b0`);
  console.log(`  top ${top.v.toFixed(0)} km/s, ${top.t.toFixed(0)} s in; pushed at most ${most(rows, (r) => r.push).toFixed(0)} km/s2, braked ${most(rows, (r) => -r.push).toFixed(0)}, and that changing by ${most(rows, (r) => Math.abs(r.jerk)).toFixed(0)} a second (${rows.reduce((m, r) => (Math.abs(r.jerk) > Math.abs(m.jerk) ? r : m)).t.toFixed(1)} s in)`);
  console.log(`  the world behind closes by at most ${most(rows, (r) => r.shrinks).toFixed(0)}\u00b0 a second, the one ahead opens by ${most(rows, (r) => r.grows).toFixed(0)}\u00b0; from 10\u00b0 wide to the ground in ${between(rows, (r) => r.ahead > 5, (r) => r.far < b * 0.06).toFixed(1)} s`);
  const by = most(rows.filter((r) => r.v > 20), (r) => r.push / r.v), slow = most(rows.filter((r) => r.v > 20), (r) => -r.push / r.v);
  console.log(`  at the most it gains ${(by * 100).toFixed(0)}% of its speed in a second, and loses ${(slow * 100).toFixed(0)}%`);
  e.eph_free(g.h);
}

/** Whoever flies about, past and at whatever there is. */
function wander() {
  for (const day of ['20261127', 'khevel']) {
    const g = new Game(day), fastest = [], pushes = [];
    g.start(1, -1);
    let was = null, v = 0, target = 1;
    for (let i = 0; i < 120 * 60; i++) {
      const d = g.debug(), all = g.solids(), size = all.map(([x, y, z, r]) => Math.asin(Math.min(1, r / len(sub(d.p, [x, y, z])))) * DEG);
      // (low over a world it is the ground that goes by, and not the world that grows; and what the sun throws off is thrown)
      if (was && was.length === size.length && !d.mercy) fastest.push(Math.max(...size.map((s, k) => (s < 65 ? Math.abs(s - was[k]) / DT : 0))));
      was = size;
      if (i > 60 && d.altitude > 1e8 && !d.mercy) pushes.push(Math.abs(d.speed - v) / DT);
      v = d.speed;
      // at one world after another, and past it when it is near
      const aim = all[target % 9], near = len(sub(d.p, aim.slice(0, 3))) - aim[3];
      if (near < aim[3] * 0.8) target += 2;
      const s = toward(d, aim.slice(0, 3));
      g.frame(DT, s.x, s.y, i % 600 < 480);
    }
    const at = (list, q) => list.sort((a, b) => a - b)[Math.floor(q * (list.length - 1))];
    console.log(`${day}: the fastest thing in the view changes by ${at(fastest, 0.5).toFixed(1)}\u00b0 a second half the time, ${at(fastest, 0.99).toFixed(1)}\u00b0 at the 99th percentile, ${at(fastest, 1).toFixed(1)}\u00b0 at most; the push in space is ${at(pushes, 0.5).toFixed(0)}, ${at(pushes, 0.99).toFixed(0)} and ${at(pushes, 1).toFixed(0)} km/s2`);
    e.eph_free(g.h);
  }
}

/** Where nothing is near: beside the sun's axis, far up. */
function open(g) {
  g.start(1, -1);
  e.eph_warp(g.h, 0, 60000, 0, 0, 90000, 0);
  for (let i = 0; i < 180; i++) g.frame(DT, 0, 0, false);
}
function inTheOpen() {
  const g = new Game('20261127'), seen = watch(null, null);
  open(g);
  let t = 0;
  for (; t < 14; t += DT) { g.frame(DT, 0, 0, true); seen.see(g, t, true, ''); }
  for (; t < 24; t += DT) { g.frame(DT, 0, 0, false); seen.see(g, t, false, ''); }
  const { rows } = seen;
  if (!brief) for (let i = 0; i < rows.length; i += 30) console.log(`${pad(rows[i].t, 6, 1)} s ${pad(rows[i].v, 6)} km/s ${pad(rows[i].push, 6)} km/s2  lens ${pad(rows[i].fov, 5, 1)} ${rows[i].burn ? 'burn' : ''}`);
  const top = rows.find((r) => r.t > 13.9).v, off = rows.filter((r) => !r.burn);
  console.log(`in the open: ${rows[0].v.toFixed(0)} to ${top.toFixed(0)} km/s; to 95% of it in ${rows.find((r) => r.v > top * 0.95).t.toFixed(1)} s, shed to 200 in ${(off.find((r) => r.v < 200).t - 14).toFixed(1)} s`);
  e.eph_free(g.h);
}
function taps() {
  const g = new Game('20261127');
  for (const long of [0.1, 0.25, 0.5, 1, 2]) {
    open(g);
    let top = 0, gone = 0, back = 0;
    for (let t = 0; t < 12; t += DT) { g.frame(DT, 0, 0, t < long); const v = g.debug().speed; top = Math.max(top, v); gone += (v - 100) * DT; if (t > long && !back && v < 150) back = t - long; }
    console.log(`a burn of ${long} s: up to ${top.toFixed(0)} km/s, ${gone.toFixed(0)} km further on, back at 150 km/s after ${back.toFixed(1)} s`);
  }
  e.eph_free(g.h);
}

const given = process.argv.slice(2);
if (given.includes('--open')) inTheOpen();
if (given.includes('--tap')) taps();
if (given.includes('--wander')) wander();
const legs = given.filter((a) => /^\d-\d$/.test(a));
for (const l of legs.length || given.length ? legs : ['0-3', '3-5', '6-1']) leg(...l.split('-').map(Number));
