// A flight that is put down in the middle of anything, and taken up again by a game
// that was just opened, must go on as the first does: with the same hands, to the
// last bit, for as long as is watched. And what is not such a flight is refused.
//   node checks/keep.mjs [part of a name ...]
import { args, finish, picked, say } from '../tools/common.mjs';
import { clear, firstLong, frameOf, over as above, putAt } from '../tools/long.mjs';
import { pillarsOf, wellOf } from '../tools/hall.mjs';
import { SHAPES, dealt, openMoons, rock, shipRoom } from '../tools/open.mjs';
import { groundedMoon, near } from '../tools/planets.mjs';
import { Game, e } from './core.mjs';
import { DT, add, len, sub, toward, unit } from './gates.mjs';

const DAY = '20261127', SECONDS = 12;
/** Somebody who flies about: the same every time. */
const about = (i) => [0.5 * Math.sin(i / 47), 0.35 * Math.sin(i / 31 + 1), i % 170 < 90];
/** The same, but low: mostly off the burn, and never up for long. */
const low = (i) => [0.4 * Math.sin(i / 53), -0.12 + 0.2 * Math.sin(i / 29), i % 220 < 30];
const run = (g, frames, hands = about, from = 0) => { for (let i = from; i < from + frames; i++) { const [x, y, burn, slow, look] = hands(i, g); g.frame(DT, x, y, burn, { slow, look }); } };
const at = (g, name) => g.text(2).find((p) => p.name.includes(name));
/** Down over a world of home, some seconds into the flight, and going `look` km down. */
const over = (kind, lat, lon, high, seconds, look = 0) => (g) => {
  g.start();
  run(g, seconds * 60, () => [0, 0, false]);
  const w = g.place(kind, 99), a = lat / 57.29578, b = lon / 57.29578, d = [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)];
  const p = w.world(d.map((v) => (v * w.radius) / w.scale + v * high)), ahead = w.world(d.map((v, k) => (v * w.radius) / w.scale + v * (high + look) + [30, 0, 5][k]));
  e.eph_warp(g.h, ...p, ...ahead);
};
/** So many radii from the nearest mouth, looking at it, or past it by `aside` radii. */
const beside = (g, far, aside = 0) => { const m = g.debug().mouth, R = g.debug().radius; e.eph_warp(g.h, m[0] + far * R, m[1] + 0.13 * far * R, m[2], m[0], m[1], m[2] + aside * R); };
const fall = (g) => beside(g, 2.2);
const until = (g, test, hands = () => [0, 0, false], most = 3000) => { for (let i = 0; i < most && !test(g.debug()); i++) run(g, 1, hands, i); };
/** Toward something that is named, on the burn. */
const to = (name) => (i, g) => { const p = at(g, name), s = toward(g.debug(), [p.x, p.y, p.z]); return [s.x, s.y, s.off < 0.4]; };

/** Over the moon that has a ground, so many radii from its middle. */
const MOON = groundedMoon(DAY), atMoon = (g, far) => { const p = MOON.planet; g.start(); e.eph_warp(g.h, p.x + 2.5 * p.radius, p.y, p.z, p.x, p.y, p.z); run(g, 3, () => [0, 0, false]); const q = g.text(2).find((q) => q.name === MOON.moon.name), d = unit([0.3, 0.8, -0.5]); e.eph_warp(g.h, ...[q.x, q.y, q.z].map((c, i) => c + far * q.radius * d[i]), q.x + 2 * q.radius, q.y, q.z); };

/** In the nearest open moon of a shape, `p` radii from its middle, looking that way out. */
const OPEN = dealt(DAY, 3).flatMap((c) => c.open), inOpen = (g, shape, p) => { const o = OPEN.find((q) => q.shape === SHAPES.indexOf(shape)); g.start(-1); e.eph_warp(g.h, o.at[0] + 900, o.at[1], o.at[2], ...o.at); run(g, 3, () => [0, 0, false]); const now = () => openMoons(g).find((q) => Math.abs(q.r - o.r) < 1e-9), at = now().at; e.eph_warp(g.h, ...at.map((c, i) => c + p[i] * o.r), ...at.map((c, i) => c + 2 * p[i] * o.r)); return now; };
const MOMENTS = {
  'at rest in a nest': (g) => { inOpen(g, 'nest', [0.1, 0.25, 0.1]); run(g, 300, () => [0, 0, false, true]); },
  'on the burn in a shell': (g) => { inOpen(g, 'shell', [0.1, 0.05, 0.1]); run(g, 300); },
  'against the wall of a bore': (g) => { inOpen(g, 'bored', [0.02, 0.05, 0.02]); run(g, 200, () => [0, 0, true]); },
  'low over a moon': (g) => { atMoon(g, 1.02); run(g, 300, low); },
  'at rest beside a moon': (g) => { atMoon(g, 1.7); run(g, 200, () => [0, 0, false, true]); },
  'just off, on the burn': (g) => { g.start(); run(g, 200, () => [0, 0, true]); },
  'among the worlds': (g) => { g.start(); run(g, 1500); },
  'on the burn at a world, before its air': (g) => { g.start(); run(g, 900, to('MIRKHE')); },
  'low over Cinder Sound': (g) => { over(0, 7, 30, 6, 40)(g); run(g, 500, low); },
  'over the Sunken Dial, nose down at the sand': (g) => { over(1, 30, -20, 5, 60, -20)(g); run(g, 300, () => [0.1, -0.5, false]); },
  'sowing on the Seed Library': (g) => { g.start(2); run(g, 1300, low); },
  'at a spire of the Blue Choir': (g) => { g.start(3); run(g, 900, low); },
  'in a funnel of Storm Anchorage': (g) => { over(4, -9, -34, 9, 30)(g); run(g, 700, low); },
  'in a canyon of Redwater as the sea comes': (g) => { over(5, 14, -58, 1.5, 58)(g); run(g, 500, low); },
  'under the Listening Sea': (g) => { over(6, 8, -8, 2, 20, -30)(g); run(g, 420, () => [0.05, -0.7, false]); },
  'where the sun pulls': (g) => { g.start(); const s = at(g, 'THE SUN'); e.eph_warp(g.h, s.x, s.y + 1600, s.z, s.x + 1000, s.y + 1600, s.z); run(g, 40, () => [0, 0, false]); },
  'on a circle round the sun': (g) => { g.start(); const s = at(g, 'THE SUN'); e.eph_warp(g.h, s.x, s.y + 1500, s.z, s.x + 1000, s.y + 1500, s.z); run(g, 200, () => [0, 0, false, true]); run(g, 200, () => [0, 0, false]); },
  'on the flight that begins after the sun': (g) => { g.start(3); run(g, 60); const s = at(g, 'THE SUN'); e.eph_warp(g.h, s.x, s.y + 1400, s.z, s.x, s.y, s.z + 100); until(g, (d) => d.dark > 0); until(g, (d) => !d.dark); run(g, 60); },
  'being slowed down': (g) => { g.start(); run(g, 120); run(g, 40, () => [0, 0, false, true]); },
  'at a slow pace': (g) => { g.start(3); run(g, 50, () => [0.2, 0, false, true]); run(g, 60, () => [0.2, 0, false]); },
  'stopped, and looking about': (g) => { g.start(6); run(g, 180, () => [0, 0, false, true]); run(g, 40, (i) => [0.3, -0.2, false, false, [0.01, 0.004 * (i % 3)]]); },
  'where the hole pulls': (g) => { g.start(); beside(g, 6, 5); run(g, 60); },
  'on the orbit of a ship that was slowed': (g) => { g.start(); beside(g, 5); run(g, 2, () => [0, 0, false]); run(g, 25, () => [0, 0, false, true]); run(g, 500, () => [0, 0, false]); },
  'thrown by the spin, on the way out': (g) => { g.start(); beside(g, 13, -5.6); until(g, (d) => len(sub(d.p, d.mouth)) < 10.5 * 4400, () => [0, 0, true]); until(g, (d) => len(sub(d.p, d.mouth)) > 12 * 4400, () => [0, 0, false]); },
  'just let go of, and slowed at once': (g) => { g.start(); fall(g); until(g, (d) => d.side === 2); until(g, (d) => d.side !== 2); run(g, 20, () => [0, 0, false, true]); },
  'at the start of the passage': (g) => { g.start(); fall(g); until(g, (d) => d.side === 2); run(g, 30, () => [0, 0, false]); },
  'in the dark of the hole': (g) => { g.start(); fall(g); until(g, (d) => d.side === 2); run(g, 215, () => [0, 0, false]); },
  'while the other side is a point': (g) => { g.start(); fall(g); until(g, (d) => d.side === 2); run(g, 310, () => [0, 0, false]); },
  'far into the passage': (g) => { g.start(); fall(g); until(g, (d) => d.side === 2); run(g, 460, () => [0, 0, false]); },
  'beyond the hole': (g) => { g.start(); fall(g); until(g, (d) => d.side === 2); until(g, (d) => d.side === 0); run(g, 200); },
  'before a marvel, on the second fall': (g) => { g.start(); for (let n = 0; n < 3; n++) { fall(g); until(g, (d) => d.side === 2); until(g, (d) => d.side !== 2); run(g, 120); } run(g, 600); },
  'over a planet nobody has named': (g) => { g.start(); e.eph_warp(g.h, 90000, 3000, 54000, 0, 0, 0); run(g, 20); const w = g.text(2).find((p) => /-\d/.test(p.name) && p.solid && Math.hypot(p.x, p.y, p.z) > 40000 && p.radius > 200); const p = [w.x, w.y, w.z]; e.eph_warp(g.h, ...add(p, unit([1, 0.2, 0.3]), w.radius * 1.05), ...add(p, unit([1, 0.4, 0]), w.radius)); run(g, 400); },
  'long after, with the tide going out': (g) => { over(3, 40, 10, 5, 30)(g); run(g, 60 * 260, low); },
  'far out in the open': (g) => { g.start(); e.eph_warp(g.h, 200000, 30000, -90000, 0, 0, 0); run(g, 900, () => [0.1, 0.05, true]); },
};

// (a flight that a star has is not kept: then neither is)
/** One planet of the day that has a long thing, or null. */
const VEINED = firstLong(near(DAY, 4), 1);
MOMENTS['in a vein of salt'] = (g) => { const { p, l } = VEINED, a = l.on(0, 0.1), up = a.d.map((c) => c * (l.R + l.land([a.d])[0][0] + 3)); g.start(-1); e.eph_warp(g.h, p.x + p.radius * 1.6, p.y, p.z, p.x, p.y, p.z); run(g, 3, () => [0, 0, false]); putAt(g, p, up, up.map((c, i) => c + 20 * a.way[i])); run(g, 200, low); };
/** Nose up on the burn under the roofs of a covered way, in the quarter of a second in which the ship comes down before it slips out (`ducks` in src/surface.blood). */
const ROOFED = firstLong(near(DAY, 4), 3);
MOMENTS['on the way out from under a roof'] = (g) => { const { p, l } = ROOFED, { d, way } = l.on(0, 0.786562), side = [d[1] * way[2] - d[2] * way[1], d[2] * way[0] - d[0] * way[2], d[0] * way[1] - d[1] * way[0]], at = d.map((c, i) => c * (l.R + l.land([d])[0][0] + 6.923) + side[i] * 0.781); g.start(-1); e.eph_warp(g.h, p.x + p.radius * 1.6, p.y, p.z, p.x, p.y, p.z); run(g, 3, () => [0, 0, false]); putAt(g, p, at, at.map((c, i) => c + (way[i] * Math.cos(0.667) + side[i] * Math.sin(0.667)) * 0.7 + d[i] * 0.7), null); run(g, 31, () => [0, 0, true]); };
/** Against a pillar under the clouds of a giant, on the burn; and down in a gap of a core. */
const halled = (kind, at) => (g) => { const p = near(DAY, 6).find((q) => wellOf(q)?.kind === kind), w = wellOf(p), [from, to] = at(p, w); g.start(-1); e.eph_warp(g.h, p.x + p.radius * 1.6, p.y, p.z, p.x, p.y, p.z); run(g, 3, () => [0, 0, false]); putAt(g, p, from, to); run(g, 240, () => [0, 0, true]); };
MOMENTS['against a pillar'] = halled('pillars', (p) => { const r = pillarsOf(p)[9].rods[8], up = unit(r.a), a = unit([up[1], -up[0], 0.1]); return [r.a.map((c, i) => c + 50 * a[i]), r.a]; });
MOMENTS['through the eye of a well'] = halled('core', (p, w) => [w.at.map((c) => c * (w.R + 20)), w.at.map((c, i) => c * (w.R - 200) + 30 * w.a[i])]);
const same = (a, b) => (!a || !b ? a === b : a.length === b.length && a.every((v, i) => v === b[i] || (Number.isNaN(v) && Number.isNaN(b[i]))));
/** What must be the same in the numbers of a frame: all but how much of the ground and the models is made, and whether the page has news. */
const seen = (v) => [...v.slice(0, 17), ...v.slice(22)];
let most = 0, longest = 0;
for (const [name, go] of Object.entries(MOMENTS)) {
  if (!picked(name)) continue;
  const g = new Game(DAY);
  g.frame(DT, 0, 0, false);
  go(g);
  const hands = g.debug().altitude < 1e8 ? low : about, kept = g.putDown(), again = new Game(DAY), wrong = [];
  // as the page does: it has drawn its title, and perhaps flown somewhere else
  run(again, 5, () => [0, 0, false]);
  const began = performance.now();
  if (!again.takeUp(kept)) wrong.push('refused');
  longest = Math.max(longest, performance.now() - began);
  most = Math.max(most, kept.length);
  if (!wrong.length && !same(again.putDown(), kept)) wrong.push('not the same as it was put down');
  let apart = 0;
  for (let i = 0; i < SECONDS * 60 && !wrong.length; i++) {
    const [x, y, burn] = hands(i), more = { slow: i > 400 && i < 560, look: i > 500 ? [0.002, 0.001] : [0, 0] };
    const a = g.frame(DT, x, y, burn && (i < 400 || i > 600), more), b = again.frame(DT, x, y, burn && (i < 400 || i > 600), more);
    if (!same(seen(a), seen(b))) { apart = i + 1; wrong.push(`apart after ${apart} frames, in number ${a.findIndex((v, k) => v !== b[k] && (k < 17 || k > 21))}`); }
    if (i % 6 === 0 && JSON.stringify(g.text(0)) !== JSON.stringify(again.text(0))) wrong.push(`says something else after ${i} frames: ${g.text(0).speed} | ${again.text(0).speed}`);
  }
  if (!wrong.length && !same(g.putDown(), again.putDown())) wrong.push('the same to see, but something kept of it is not');
  say(!wrong.length, `${name}: ${(kept.length / 1024).toFixed(0)} KB${wrong.length ? `; ${wrong.join('; ')}` : ''}`);
  e.eph_free(g.h);
  e.eph_free(again.h);
}
if (picked('left where a vein is now')) {
  // Before there were long things a flight could be left where a beam is now, or in what is ground. It is out of both before its first picture, ship
  // and eye, and no farther than it has to be; and one that is in nobody's way is where it was. (A ship is put there with no frame after that.)
  const { p, l } = VEINED, g = above(DAY, p), again = new Game(DAY); run(again, 5, () => [0, 0, false]);
  let inside = 0, wrong = 0, far = 0, n = 0; const ground = (q) => len(q) - l.R - l.land([unit(q)])[0][0];
  const look = (q, stays) => { putAt(g, p, q, q.map((c, i) => c + 20 * l.on(0, 0).way[i]), null); n++; if (clear(l, q) < 0 || ground(q) < 0) inside++; if (!again.takeUp(g.putDown())) { wrong++; return; } again.frame(0, 0, 0, false); const f = frameOf(again), by = f ? len(sub(f.q, q)) : Infinity; far = Math.max(far, by); if (!f || clear(l, f.q) < 0.1 || ground(f.q) < 0.1 || clear(l, f.eye) < 0 || ground(f.eye) < 0 || (stays && by > 0.05)) wrong++; };
  for (const t of l.things.filter((_, i) => i < 4 || i % 5 === 0)) for (const at of [[7.4, 5, 2], [0, 12.2, 7.3], [1, 8, 1]]) look([0, 1, 2].map((i) => t.at[i] + t.axes[0][i] * at[0] + t.axes[1][i] * at[1] + t.axes[2][i] * at[2]));
  for (let i = 0; i < 6; i++) { const { d } = l.on(0, l.runs[0][0] + ((i + 0.5) / 6) * (l.runs[0][1] - l.runs[0][0])), r = l.R + l.land([d])[0][0]; look(d.map((c) => c * (r - 2.5))); look(d.map((c) => c * (r + 40)), true); }
  say(!wrong && inside > 10, `left where a vein is now: of ${n} flights ${inside} were in the ground or in a beam; ${wrong || 'none'} ${wrong === 1 ? 'is' : 'are'} still, or moved for nothing, and the farthest was lifted by ${far.toFixed(0)} km`);
  e.eph_free(g.h); e.eph_free(again.h);
}
if (picked('left where an open moon is now')) {
  // A flight from before there were any may have been left where one's rock is now: it is out of that before its first picture, ship and eye. Who was beside it, but nearer than a ship is held off, is moved
  // by what is wanting, and who was clear of it is where it was, to the last bit
  const again = new Game(DAY); run(again, 5, () => [0, 0, false]); let n = 0, sunk = 0, wrong = 0, far = 0, longest = 0;
  /** How far the nearest place with so much room is, in radii. */
  const all = Array.from({ length: 240 }, (_, k) => { const y = 1 - (2 * k + 1) / 240, s = Math.sqrt(1 - y * y); return [s * Math.cos(2.4 * k), y, s * Math.sin(2.4 * k)]; }), nearest = (at, shape, room) => { for (let t = 0.004; t < 0.8; t += 0.004) if (rock(shape, all.map((d) => at.map((c, i) => c + t * d[i]))).some((o) => o >= room)) return t; return 0.8; };
  for (const shape of SHAPES) for (let k = 0; k < 12; k++) {
    const g = new Game(DAY), y = 1 - (2 * k + 1) / 12, s = Math.sqrt(1 - y * y), now = inOpen(g, shape, [s * Math.cos(2.4 * k), y, s * Math.sin(2.4 * k)].map((c) => c * (0.3 + 0.07 * k))), q = now(), was = g.debug().p, kept = g.putDown();
    n++; if (q.off < 0) sunk++; if (!again.takeUp(kept)) { wrong++; e.eph_free(g.h); continue; } again.frame(0, 0, 0, false); const p = openMoons(again).find((o) => Math.abs(o.r - q.r) < 1e-9), by = len(sub(again.debug().p, was)); far = Math.max(far, by / q.r); const room = shipRoom(q.r), clear = q.off * q.r >= room, near = clear ? 0 : nearest(q.ship, q.shape, room / q.r) * q.r; longest = Math.max(longest, by - near); if (p.off * p.r < 0.99 * room || p.eye < 0 || (clear && by > 1e-6) || by > 1.5 * near + 0.5) wrong++; e.eph_free(g.h);
  }
  say(!wrong && sunk > 5, `left where an open moon is now: of ${n} flights ${sunk} were in its rock; ${wrong || 'none'} ${wrong === 1 ? 'is' : 'are'} still, or moved for nothing, and the farthest was moved by ${far.toFixed(2)} of its radius, and at most ${longest.toFixed(2)} km farther than to the nearest place with room`);
  e.eph_free(again.h);
}
if (picked('the version by a moon')) {
  // A game from before there were moons with a ground would take a flight up that has one about it, and stop. So that says that it is of another version, and only that
  const g = new Game(DAY), again = new Game(DAY), version = (k) => new DataView(k.buffer, k.byteOffset).getUint32(0, true), as = (k, v) => { const c = k.slice(); new DataView(c.buffer).setUint32(0, v, true); return c; };
  g.start(); let away = null; for (let i = 0; i < 60 && !(away && version(away) === 6); i++) { e.eph_warp(g.h, 9e4 * i, 3e4 * (i % 7), 2e4 * i, 0, 0, 0); run(g, 5); away = g.putDown()?.slice(); } atMoon(g, 1.02); run(g, 60); const by = g.putDown().slice();
  say(version(away) === 6 && version(by) === 206 && again.takeUp(away) && again.takeUp(by) && again.takeUp(as(by, 6)) && again.takeUp(as(by, 106)) && !again.takeUp(as(by, 7)) && !again.takeUp(as(by, 5)), `the version by a moon: ${version(by)}, and ${version(away)} elsewhere; both are taken up, and one by a moon from before it had a ground`);
  e.eph_free(g.h); e.eph_free(again.h);
}
if (!args.length) {
  // what is damaged, or of another day, changes nothing
  const g = new Game(DAY), other = new Game('20261128');
  g.start();
  run(g, 300);
  const kept = g.putDown(), before = g.putDown(), odd = [new Uint8Array(0), kept.slice(0, 20), kept.slice(0, -1), new Uint8Array(4000)];
  for (let i = 0; i < 40; i++) { const k = kept.slice(); k[Math.floor((i / 40) * k.length)] ^= 1 << i % 8; odd.push(k); }
  const taken = odd.filter((k) => g.takeUp(k)).length + (other.takeUp(kept) ? 1 : 0), untouched = same(g.putDown(), before);
  say(!taken && untouched, `${odd.length} damaged ones and one of another day: ${taken} taken up${untouched ? '' : ', and the flight at hand was harmed'}`);
  const times = [];
  for (let i = 0; i < 60; i++) { const t = performance.now(); g.putDown(); times.push(performance.now() - t); }
  console.log(`     at most ${(most / 1024).toFixed(0)} KB; putting one down takes ${times.sort((a, b) => a - b)[30].toFixed(2)} ms, taking it up at most ${longest.toFixed(0)} ms`);
}
VEINED?.l.free();
finish();
