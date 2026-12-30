// A flight that is put down in the middle of anything, and taken up again by a game
// that was just opened, must go on as the first does: with the same hands, to the
// last bit, for as long as is watched. And what is not such a flight is refused.
//   node checks/keep.mjs [part of a name ...]
import { Game, e } from './core.mjs';
import { DT, add, sub, toward, unit } from './gates.mjs';

const DAY = '20261127', SECONDS = 12;
/** Somebody who flies about: the same every time. */
const about = (i) => [0.5 * Math.sin(i / 47), 0.35 * Math.sin(i / 31 + 1), i % 170 < 90];
/** The same, but low: mostly off the burn, and never up for long. */
const low = (i) => [0.4 * Math.sin(i / 53), -0.12 + 0.2 * Math.sin(i / 29), i % 220 < 30];
const run = (g, frames, hands = about, from = 0) => { for (let i = from; i < from + frames; i++) { const [x, y, burn, act] = hands(i, g); if (act) g.act(act); g.frame(DT, x, y, burn); } };
const at = (g, name) => g.text(4).find((p) => p.name.includes(name));
/** Down over a world of home, some seconds into the loop. */
const over = (kind, lat, lon, high, seconds, look = 0) => (g) => {
  g.start(0);
  run(g, seconds * 60, () => [0, 0, false]);
  // (`park` is for free flight: put there by hand, a loop goes on)
  const w = g.place(kind, 99), a = lat / 57.29578, b = lon / 57.29578, d = [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)];
  const p = w.world(d.map((v) => (v * w.radius) / w.scale + v * high)), ahead = w.world(d.map((v, k) => (v * w.radius) / w.scale + v * (high + look) + [30, 0, 5][k]));
  e.eph_warp(g.h, ...p, ...ahead);
};
/** So many radii from the nearest mouth, looking at it, or past it by `aside` radii. */
const beside = (g, far, aside = 0) => { const m = g.debug().mouth, R = g.raw()[81]; e.eph_warp(g.h, m[0] + far * R, m[1] + 0.13 * far * R, m[2], m[0], m[1], m[2] + aside * R); };
const fall = (g) => beside(g, 2.2);
const until = (g, test, hands = () => [0, 0, false], most = 3000) => { for (let i = 0; i < most && !test(g.debug()); i++) run(g, 1, hands, i); };
/** Toward something that is named, on the burn. */
const to = (name) => (i, g) => { const p = at(g, name), s = toward(g.debug(), [p.x, p.y, p.z]); return [s.x, s.y, s.off < 0.4]; };

const len3 = (v) => Math.hypot(...v);
const MOMENTS = {
  'on the way to the relay': (g) => { g.start(0); run(g, 200, () => [0, 0, true]); },
  'among the worlds': (g) => { g.start(0); run(g, 1500); },
  'on the burn at a world, before its air': (g) => { g.start(0); run(g, 900, to('TAUALK')); },
  'low over Cinder Sound': (g) => { over(0, 7, 30, 6, 40)(g); run(g, 500, low); },
  'over the Sunken Dial, nose down at the sand': (g) => { over(1, 30, -20, 5, 60, -20)(g); run(g, 300, () => [0.1, -0.5, false]); },
  'sowing on the Seed Library': (g) => { g.start(1, 2); run(g, 1300, low); },
  'at a spire of the Blue Choir': (g) => { g.start(1, 3); run(g, 900, low); },
  'in a funnel of Storm Anchorage': (g) => { over(4, -9, -34, 9, 30)(g); run(g, 700, low); },
  'in a canyon of Redwater as the sea comes': (g) => { over(5, 14, -58, 1.5, 58)(g); run(g, 500, low); },
  'under the Listening Sea': (g) => { over(6, 8, -8, 2, 20, -30)(g); run(g, 420, () => [0.05, -0.7, false]); },
  'burned by the sun, and thrown': (g) => { g.start(0); const s = at(g, 'THE SUN'); e.eph_warp(g.h, s.x, s.y + 1400, s.z, s.x, s.y, s.z + 100); until(g, (d) => d.mercy > 0, () => [0, 0, true]); run(g, 20, () => [0, 0, true]); },
  'waiting, with the clock running fast': (g) => { g.start(0); run(g, 120); g.act(2); run(g, 90, () => [0, 0, false]); },
  'while the relay is logged': (g) => { g.start(0); until(g, (d) => d.scan > 0.3, (i, h) => { const f = h.debug().finds[0], s = toward(h.debug(), [f.x, f.y, f.z]); return [s.x, s.y, h.debug().dist > 1300 && s.off < 0.3]; }); },
  'where the hole pulls': (g) => { g.start(0); beside(g, 6, 5); run(g, 60); },
  'on an orbit that H holds': (g) => { g.start(0); beside(g, 5); run(g, 2, () => [0, 0, false]); g.act(2); run(g, 500, () => [0, 0, false]); },
  'thrown by the spin, on the way out': (g) => { g.start(1, -1); beside(g, 13, -5.6); until(g, (d) => len3(d.p.map((v, k) => v - d.mouth[k])) < 10.5 * 4400, () => [0, 0, true]); until(g, (d) => len3(d.p.map((v, k) => v - d.mouth[k])) > 12 * 4400, () => [0, 0, false]); },
  'just let go of, with H asked for': (g) => { g.start(1, -1); fall(g); until(g, (d) => d.side === 2); until(g, (d) => d.side !== 2); g.act(2); run(g, 3, () => [0, 0, false]); },
  'at the start of the passage': (g) => { g.start(0); fall(g); until(g, (d) => d.side === 2); run(g, 30, () => [0, 0, false]); },
  'in the dark of the hole': (g) => { g.start(0); fall(g); until(g, (d) => d.side === 2); run(g, 215, () => [0, 0, false]); },
  'while the other side is a point': (g) => { g.start(0); fall(g); until(g, (d) => d.side === 2); run(g, 310, () => [0, 0, false]); },
  'far into the passage': (g) => { g.start(0); fall(g); until(g, (d) => d.side === 2); run(g, 460, () => [0, 0, false]); },
  'beyond the hole, at the wreck': (g) => { g.start(0); fall(g); until(g, (d) => d.side === 2); until(g, (d) => d.side === 0); run(g, 200); },
  'before a marvel, on the second fall of a drift': (g) => { g.start(1, -1); for (let n = 0; n < 3; n++) { fall(g); until(g, (d) => d.side === 2); until(g, (d) => d.side !== 2); run(g, 120); } run(g, 600); },
  'over a planet nobody has named': (g) => { g.start(1, -1); e.eph_warp(g.h, 90000, 3000, 54000, 0, 0, 0); run(g, 20); const w = g.text(4).find((p) => /-\d/.test(p.name) && p.solid && Math.hypot(p.x, p.y, p.z) > 40000 && p.radius > 200); const p = [w.x, w.y, w.z]; e.eph_warp(g.h, ...add(p, unit([1, 0.2, 0.3]), w.radius * 1.05), ...add(p, unit([1, 0.4, 0]), w.radius)); run(g, 400); },
  'in the dark, near the end': (g) => { over(3, 40, 10, 5, 30)(g); run(g, 60 * 178, low); },
  'far out in the open': (g) => { g.start(1, -1); e.eph_warp(g.h, 200000, 30000, -90000, 0, 0, 0); run(g, 900, () => [0.1, 0.05, true]); },
};

const only = process.argv.slice(2), same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i] || (Number.isNaN(v) && Number.isNaN(b[i])));
let bad = 0, most = 0, longest = 0;
for (const [name, go] of Object.entries(MOMENTS)) {
  if (only.length && !only.some((o) => name.includes(o))) continue;
  const g = new Game(DAY);
  g.frame(DT, 0, 0, false);
  go(g);
  const hands = g.debug().altitude < 1e8 ? low : about, w = g.text(6), kept = g.putDown(), again = new Game(DAY), wrong = [];
  // as the page does: it has drawn its title, and perhaps flown somewhere else
  run(again, 5, () => [0, 0, false]);
  const began = performance.now();
  if (!again.takeUp(kept)) wrong.push('refused');
  longest = Math.max(longest, performance.now() - began);
  most = Math.max(most, kept.length);
  if (!wrong.length && !same(again.putDown(), kept)) wrong.push('not the same as it was put down');
  let apart = 0;
  for (let i = 0; i < SECONDS * 60 && !wrong.length; i++) {
    const [x, y, burn] = hands(i);
    if (i === 400) { g.act(2); again.act(2); }
    const a = g.frame(DT, x, y, burn), b = again.frame(DT, x, y, burn);
    if (!same(a.slice(0, 32).concat(a.slice(37)), b.slice(0, 32).concat(b.slice(37)))) { apart = i + 1; wrong.push(`apart after ${apart} frames, in number ${a.findIndex((v, k) => v !== b[k] && (k < 32 || k > 36))}`); }
    if (i % 6 === 0 && JSON.stringify(g.text(0)) !== JSON.stringify(again.text(0))) wrong.push(`says something else after ${i} frames: ${g.text(0).ping} | ${again.text(0).ping}`);
  }
  if (!wrong.length && !same(g.putDown(), again.putDown())) wrong.push('the same to see, but something kept of it is not');
  if (wrong.length) bad++;
  console.log(`${wrong.length ? 'FAIL' : 'ok  '} ${name}: ${w.place}${w.clock ? `, ${w.clock} left` : ''}, ${(kept.length / 1024).toFixed(0)} KB${wrong.length ? `; ${wrong.join('; ')}` : ''}`);
  e.eph_free(g.h);
  e.eph_free(again.h);
}
if (!only.length) {
  // what is damaged, or of another day, changes nothing
  const g = new Game(DAY), other = new Game('20261128');
  g.start(0);
  run(g, 300);
  const kept = g.putDown(), before = g.putDown(), odd = [new Uint8Array(0), kept.slice(0, 20), kept.slice(0, -1), new Uint8Array(4000)];
  for (let i = 0; i < 40; i++) { const k = kept.slice(); k[Math.floor((i / 40) * k.length)] ^= 1 << i % 8; odd.push(k); }
  const taken = odd.filter((k) => g.takeUp(k)).length + (other.takeUp(kept) ? 1 : 0), untouched = same(g.putDown(), before);
  if (taken || !untouched) bad++;
  console.log(`${taken || !untouched ? 'FAIL' : 'ok  '} ${odd.length} damaged ones and one of another day: ${taken} taken up${untouched ? '' : ', and the flight at hand was harmed'}`);
  const times = [];
  for (let i = 0; i < 60; i++) { const t = performance.now(); g.putDown(); times.push(performance.now() - t); }
  console.log(`     at most ${(most / 1024).toFixed(0)} KB; putting one down takes ${times.sort((a, b) => a - b)[30].toFixed(2)} ms, taking it up at most ${longest.toFixed(0)} ms`);
}
process.exit(bad ? 1 : 0);
