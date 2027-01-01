// The lens keeps to the ship on the way through clouds and water: it does not leap, neither away from the ship nor
// across the picture; no layer is between the two for more than a moment; and it is never half in the water, for the
// picture is drawn as from over it or as from under it, all of it.
//   node checks/lens.mjs [part of a name ...]
import { WORLDS, finish, picked, say } from '../tools/common.mjs';
import { near } from '../tools/planets.mjs';
import { read } from '../web/state.js';
import { Game, e } from './core.mjs';

const DAY = '20270110', SECONDS = 21;
/** In a sixtieth of a second: how much farther or nearer, the share of it, how far aside, of half the picture, and how far
 * the view turns that the ship does not, degrees. And for how long there may be a layer between, s. */
const FAR = 0.25, ASIDE = 0.15, TURN = 4, MOMENT = 0.4;
const len = (a) => Math.hypot(...a), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const OUT = [0.5211, 0.471, 0.7115], ALONG = [-0.6709, 0.7416, 0];

/** Flies in at `slope` degrees and out again; or with `level` stays about so deep, km, and `swing` more or less, going through again and again; and
 *  with `stop` it is brought to a stand from that second on, and looks about from two seconds later by `look`, heights of the picture a second;
 *  with `loop` it goes round and round there from that second on, the stick held. */
function fly(name, { kind, slope = 25, level, swing = 0, hz = 60, stop = Infinity, look = 0, loop = Infinity }) {
  const DT = 1 / hz;
  const giant = kind < 0 && near(DAY, 4).find((p) => p.sort === 'giant' && p.radius > 300), g = new Game(DAY);
  g.start(kind);
  const place = () => {
    if (!giant) { const w = g.place(kind, 99); return { at: w.foot, radius: w.radius }; }
    const q = g.text(2).filter((q) => q.name === giant.name).sort((a, b) => Math.hypot(a.x - giant.x, a.y - giant.y, a.z - giant.z) - Math.hypot(b.x - giant.x, b.y - giant.y, b.z - giant.z))[0];
    return { at: [q.x, q.y, q.z], radius: q.radius };
  };
  if (giant) { e.eph_warp(g.h, giant.x + giant.radius * 3, giant.y, giant.z, giant.x, giant.y, giant.z); g.frame(DT, 0, 0, false); }
  const a = slope / 57.3;
  for (let i = 0; i < 3; i++) {
    const w = place(), at = w.at.map((v, k) => v + OUT[k] * w.radius * 1.04);
    e.eph_warp(g.h, ...at, ...at.map((v, k) => v + 1000 * (ALONG[k] * Math.cos(a) - OUT[k] * Math.sin(a))));
    g.frame(DT, 0, 0, false);
  }
  let was = null, through = 0, between = 0, most = 0, half = 0, far = { much: 0 }, aside = { much: 0 }, turned = { much: 0 };
  for (let i = 0; i < SECONDS * hz; i++) {
    const now60 = (i * 60) / hz;
    const w = place(), d = g.debug(), from = d.p.map((c, k) => c - w.at[k]), r = len(from), up = from.map((c) => c / r);
    const rise = level === undefined ? Math.sin(a) * (now60 < 640 ? -1 : 1) : Math.max(-0.7, Math.min(0.7, 0.4 * ((d.deep > 0 ? d.deep : -(was?.high ?? 40)) - level - swing * Math.sin(now60 / 50))));
    const flat = ALONG.map((c, k) => c - dot(ALONG, up) * up[k]), way = up.map((c, k) => c * rise + (flat[k] / len(flat)) * Math.sqrt(1 - rise * rise));
    const x = dot(way, cross(d.nose, d.crown)), y = dot(way, d.crown), turn = Math.min(1, 3 * Math.acos(Math.min(1, dot(way, d.nose)))) / (Math.hypot(x, y) || 1);
    const numbers = g.frame(DT, i * DT >= loop ? 0 : x * turn, i * DT >= loop ? -1 : y * turn, i * DT < stop && now60 % 90 < (level === undefined ? 60 : 20), { slow: i * DT >= stop, look: [0, i * DT >= stop + 2 ? look * DT : 0] }), s = read(numbers), km = s.scale || 1, V = s.view, deep = g.debug().deep;
    // the ship as the lens has it
    const at = [0, 1, 2].map((k) => V[k] * s.ship[0] + V[3 + k] * s.ship[1] + V[6 + k] * s.ship[2]);
    const now = { far: len(at) / km, x: at[0] / -at[2], y: at[1] / -at[2], high: s.altitude / km, in: deep > 0.01, deep, lens: numbers[28], back: [V[2], V[5], V[8]], nose: d.nose };
    if (s.kind >= 0 && now.in !== now.lens > 0.01) most = Math.max(most, (between += DT)); else between = 0;
    if ((kind === 2 || kind === 6) && now.lens > 0 && now.lens < 0.045) half++;
    if (was && i * DT > 0.5) {
      if (now.in !== was.in) through++;
      const more = Math.exp(Math.abs(Math.log(now.far / was.far)) / (60 * DT)) - 1, side = Math.hypot(now.x - was.x, now.y - was.y) / (60 * DT);
      // (what the view turns by more than the ship does)
      const by = (a, b) => 2 * Math.asin(Math.min(1, len(a.map((c, k) => c - b[k])) / 2)) * 57.3, over = (by(now.back, was.back) - by(now.nose, was.nose)) / (60 * DT);
      const say = `at ${(i * DT).toFixed(1)} s, ${was.far.toFixed(2)} to ${now.far.toFixed(2)} km from the ship`;
      if (more > far.much) far = { much: more, say };
      if (over > turned.much) turned = { much: over, say };
      if (side > aside.much) aside = { much: side, say };
    }
    was = now;
  }
  const faults = [];
  if (through < 1) faults.push('it never went through');
  if (far.much > FAR) faults.push(`the lens leaps ${far.say}`);
  if (aside.much > ASIDE) faults.push(`the ship leaps by ${(aside.much * 100).toFixed(0)}% of half the picture ${aside.say}`);
  if (turned.much > TURN) faults.push(`the view turns by ${turned.much.toFixed(1)} degrees ${turned.say}`);
  // (who looks straight down or up from there has it between: the lens would have to leave the ship)
  if (!look && loop === Infinity && most > MOMENT) faults.push(`a layer is between lens and ship for ${most.toFixed(2)} s`);
  if (half) faults.push(`the lens is half in for ${half} frames`);
  say(!faults.length, `${name}  ${faults.join('; ') || `${through} times through, ${(far.much * 100).toFixed(0)}% farther and ${(aside.much * 100).toFixed(0)}% aside in 1/60 s at most, turned by ${turned.much.toFixed(1)} degrees more than the ship, a layer between for ${most.toFixed(2)} s`}`);
}

const FLIGHTS = {};
for (const [name, kind, level, swing] of [[WORLDS[2], 2, 0.5, 3], [WORLDS[4], 4, 0.5], [WORLDS[6], 6, 0.5, 3], ['giant', -1, 0.2]]) {
  for (const slope of [25, 60]) FLIGHTS[`${name} at ${slope} degrees`] = { kind, slope };
  FLIGHTS[`${name} beside the surface`] = { kind, level, swing };
}
for (const deep of [0.5, 1, 1.5]) FLIGHTS[`giant, ${deep} km deep`] = { kind: -1, level: deep };
for (const [name, kind] of [[WORLDS[4], 4], ['giant', -1]]) {
  FLIGHTS[`${name} beside the surface, 30 pictures a second`] = { kind, level: 0.5, hz: 30 };
  // (wherever it comes to a stand by then: about the surface, over it or inside)
  for (const stop of [10, 11.5, 13]) FLIGHTS[`${name}, brought to a stand after ${stop} s`] = { kind, level: 0.8, stop };
  for (const hz of [60, 30]) {
    for (const [way, look] of [['down', 0.3], ['up', -0.3]]) FLIGHTS[`${name}, at a stand and looking ${way}, ${hz} pictures a second`] = { kind, level: 0.8, stop: 11.5, look, hz };
    for (const level of [1.5, 6]) FLIGHTS[`${name}, loops from ${level} km deep, ${hz} pictures a second`] = { kind, level, loop: 12, hz };
  }
}
for (const name in FLIGHTS) if (picked(name)) fly(name, FLIGHTS[name]);
finish();
