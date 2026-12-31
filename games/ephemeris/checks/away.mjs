// Flies into the large things of the likes of home worlds (src/worlds/9_likes.blood), and has to come away again.
//   node checks/away.mjs [planet:model ...] [--flights 12]     KHERHO-4:0 is the first of the models of its world, on the day below
// Each flight goes to a thing on the stick, half of them with the burn held, and on into its corners. Then it tries to get
// out as one would who sees where he is: toward the open side, up, back, aside, a few seconds each. All of it is reckoned in
// the frame of the thing itself: a planet turns by some km a second, and whoever aims at where a thing stood flies through air.
import { HEAD, KIT, PROGRAM, STRIDE } from '../web/layout.js';
import { read } from '../web/state.js';
import { args, finish, option, say } from '../tools/common.mjs';
import { near } from '../tools/planets.mjs';
import { Game, e } from './core.mjs';

const DAY = '20261231', FROM = 124; // LIKE_FROM
const N = Number(option('--flights', 12));
const wanted = args.length ? args : ['KHERHO-4:0', 'KHERHO-4:1', 'RHORHO-2:2', 'CALZEPH-1:3', 'ORADUV-3:0', 'ORADUV-3:1', 'MIRVEL-6:2', 'MIRVEL-6:3', 'ALKSEN-2:0', 'VELIMB-4:1', 'RHOSEN-8:2', 'RHOSEN-8:3', 'KHEDUV-4:0', 'KHEDUV-4:1', 'KHEMIR-3:2', 'KHEMIR-3:3'];
/** So near, in its own km, a flight has to have come to count, and so far it has to get. */
const THERE = 30, GONE = 72;
/** Where one looks to get out, one after the other, in the frame of the thing; and for how long, s. */
const WAYS = [[0, 15, 60], [0, 200, 20], [0, 15, -80], [90, 10, 0], [-90, 10, 0], [0, 200, -20]], TRY = 7;

/** What one can go into or through, by its kind of world and its model: from where, past which points of its frame, and how near to each. */
const trunk = (x) => [x, 7.4 - (x * x) / 1240, 4 * Math.sin(4 * (x / 108 + 0.5))];
const ROOMS = { '3:0': [[0, 14, 75], [0, 11, 20], [0, 10, -4]], '3:2': [[0, 16, 85], [0, 14, 20], [0, 14, -20], [0, 14, -55]], '2:0': [[95, 6, 2], ...[50, 30, 10, -10, -30, -50].map(trunk)] }, PAST = 6;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], clamp = (x) => Math.max(-1, Math.min(1, x));
const all = near(DAY, 4);
for (const name of wanted) {
  const [planet, model] = name.split(':'), p = all.find((q) => q.name === planet), g = new Game(DAY), k = Math.min(1, p.radius / 620), first = KIT.FIRST + (p.make % 16) * KIT.ROOM + 512 + (FROM + Number(model)) * 4;
  const mid = () => { const q = g.text(2).find((v) => v.name === p.name) ?? p; return [q.x, q.y, q.z]; }, warp = (a, b) => e.eph_warp(g.h, ...a, ...b);
  let s = null;
  const fly = (dt, [x, y] = [0, 0], burn = false) => { s = read(g.frame(dt, x, y, burn)); };
  /** The nearest of them: where it is, its axes, as long as it is large, and where the ship is in that frame. */
  const nearest = () => {
    const d = g.list(), ship = g.debug().p, eye = ship.map((v, j) => v - s.ship[j]);
    let best = null, off = Infinity;
    for (let at = 0; at < g.draws * STRIDE; at += STRIDE) {
      if (d[at] !== PROGRAM.SCENERY || d[at + HEAD.list] || d[at + HEAD.mesh] < first || d[at + HEAD.mesh] >= first + 4) continue;
      const three = (o) => Array.from(d.subarray(at + o, at + o + 3)), place = three(HEAD.place).map((c, j) => c + eye[j]), far = Math.hypot(...place.map((c, j) => c - ship[j]));
      if (far < off) { off = far; best = { place, axes: [0, 4, 8].map((o) => three(HEAD.model + o)) }; }
    }
    if (best) best.at = best.axes.map((a) => dot(a, ship.map((c, j) => c - best.place[j])) / dot(a, a));
    return best;
  };
  const on = (t, q) => t.place.map((c, j) => c + t.axes[0][j] * q[0] + t.axes[1][j] * q[1] + t.axes[2][j] * q[2]);
  /** The stick of one who looks at `q`. */
  const toward = (t, q) => {
    const { p: at, nose, crown } = g.debug(), v = on(t, q).map((c, j) => c - at[j]), n = Math.hypot(...v), u = v.map((c) => c / n);
    return dot(u, nose) < 0 ? [1, 0] : [clamp(dot(u, cross(nose, crown)) * 3), clamp(dot(u, crown) * 3)];
  };
  g.start();
  warp([p.x + 3 * p.radius, p.y, p.z], [p.x, p.y, p.z]);
  fly(1 / 60);
  let t = null;
  for (let i = 0; i < 200 && !t; i++) {
    const y = 1 - (2 * i + 1) / 200, a = i * 2.4, r = Math.sqrt(1 - y * y), c = mid();
    warp([r * Math.cos(a), y, r * Math.sin(a)].map((v, j) => c[j] + v * (p.radius + 40 * k)), c);
    for (let f = 0; f < 3; f++) fly(1 / 60);
    t = nearest();
  }
  if (!t) { say(false, `${name}: none found`); continue; }
  let came = 0, met = 0;
  const shut = [];
  for (let i = 0; i < N; i++) {
    const a = i * 2.4, from = [45 * Math.cos(a), 4 + (i % 7) * 3, 45 * Math.sin(a)], to = [10 * Math.sin(i * 1.7), 3 + (i % 5) * 4, 14 * Math.sin(i * 0.9)];
    // (twice: the first time by where it was)
    for (let n = 0; n < 2; n++) {
      warp(on(t, from), on(t, to));
      for (let f = 0; f < 45; f++) fly(0);
      t = nearest() ?? t;
    }
    warp(on(t, from), on(t, to));
    let hit = false, least = Infinity;
    const step = (x, burn) => { fly(1 / 60, x, burn); if (s.hit > 0) hit = true; };
    for (let f = 0; f < 420; f++) {
      if (f % 10 === 0) { t = nearest() ?? t; least = Math.min(least, Math.hypot(...t.at)); }
      step(toward(t, to), i % 2 === 0);
    }
    // on, nose down, into whatever corner that leads to
    for (let f = 0; f < 90; f++) step([0, -0.3], true);
    if (least < THERE) came++;
    if (hit) met++;
    let free = false;
    for (let f = 0; f < WAYS.length * TRY * 60 && !free; f++) {
      if (f % 10 === 0) { const now = nearest(); if (now) t = now; free = !now || Math.hypot(t.at[0], t.at[2]) > GONE || t.at[1] > GONE; }
      step(toward(t, WAYS[Math.floor(f / 60 / TRY)]), true);
    }
    if (!free) shut.push(t.at.map((v) => v.toFixed(0)).join(' '));
  }
  const room = ROOMS[`${p.make % 16}:${model}`];
  if (room) {
    // (where a crowd of crystals stands in the way one goes round it: not every flight has to come through)
    let through = 0;
    for (let i = 0; i < 6; i++) {
      const from = room[0].map((v, j) => v + [(i % 3) - 1, i % 2, 0][j] * 4);
      for (let n = 0; n < 2; n++) {
        warp(on(t, from), on(t, room[1]));
        for (let f = 0; f < 45; f++) fly(0);
        t = nearest() ?? t;
      }
      warp(on(t, from), on(t, room[1]));
      let next = 1;
      for (let f = 0; f < 60 * 40 && next < room.length; f++) {
        if (f % 3 === 0) { t = nearest() ?? t; if (Math.hypot(...t.at.map((v, j) => v - room[next][j])) < PAST) next++; }
        if (next < room.length) fly(1 / 60, toward(t, room[next]), false);
      }
      if (next === room.length) through++;
    }
    say(through >= 5, `${name}: ${through} of 6 flights went ${p.make % 16 === 3 && model === '0' ? 'into it' : 'through it'}`);
  }
  say(!shut.length && came > 0.8 * N, `${name}: of ${N} flights ${came} came within ${THERE} km, ${met} met it or the ground, ${N - shut.length} came away again${shut.length ? `, and the others are at ${shut.join('; ')}` : ''}`);
  e.eph_free(g.h);
}
finish();
