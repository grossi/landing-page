// The nights of the bare planets: each has a color of its own, and in none is the stone harder to see on the ground than in the one blue light that all had.
//   node checks/nights.mjs
//
// By the numbers of web/nights.js, for the planets near home on some days: every sort in every color set, and every two lands that meet.
// And all that is drawn of a planet, its ground, its air and what grows on either of its lands, has one night.
import { near } from '../tools/planets.mjs';
import { finish, say } from '../tools/common.mjs';
import { PLANET, PROGRAM, SIGNALS, STRIDE } from '../web/layout.js';
import { nightOf, seeNights, standsOut, vivid } from '../web/nights.js';
import { Game, e } from './core.mjs';

/** So much of it has to be left at least (the rest is rounding, and what the land beside it takes), and below so many (Lab) two nights are one. */
const LEFT = 0.9, ONE = 8;
let drawn = 0, missed = 0;
const two_ = [], unpacked = (n) => [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255), sets = new Map();
for (const day of ['20261127', '20270102', '20270103', '20270107', '20270420']) {
  const g = new Game(day);
  g.start(-1);
  g.frame(0, 0, 0, false);
  for (const p of near(day, 4).filter((q) => q.make % 16 === 7)) {
    // (of two lands the second has colors of its own, and those go by the planet)
    const set = `${p.sort} ${p.hue}${/^pair/.test(p.sort) ? ` ${p.name} ${day}` : ''}`;
    if (sets.has(set)) continue;
    e.eph_warp(g.h, p.x + p.radius * 1.5, p.y, p.z, p.x, p.y, p.z);
    for (let i = 0; i < 2; i++) g.frame(0, 0, 0, false);
    const d = g.list();
    let best = null;
    for (let at = 0; at < g.draws * STRIDE; at += STRIDE) if (d[at] === PROGRAM.GROUND && d[at + PLANET.kind] === 7 && d[at + PLANET.radius] === Math.fround(p.radius)) best = d.slice(at, at + STRIDE);
    if (!best) { missed++; continue; }
    seeNights(d, g.draws);
    const land = (from) => { const [most, other, marks, stone, fire] = [0, 1, 2, 3, 4].map((i) => unpacked(best[from + i])); return { most, other, marks, stone, fire }; };
    const two = (best[SIGNALS + 18] & 15) === 7, lands = two ? [land(SIGNALS + 2), land(PLANET.params + 1)] : [land(SIGNALS + 2)], tone = nightOf(best, 0), airs = best[SIGNALS + 1];
    for (let at = 0; at < g.draws * STRIDE; at += STRIDE) if ([PROGRAM.GROUND, PROGRAM.AIR, PROGRAM.WEATHER, PROGRAM.CLOUDS, PROGRAM.SCENERY, PROGRAM.MOTES].includes(d[at]) && d[at + PLANET.kind] === 7 && d[at + PLANET.radius] === Math.fround(p.radius)) { drawn++; if (nightOf(d, at).some((v, i) => v !== tone[i])) two_.push(set); }
    sets.set(set, { name: p.name, tone, lands, left: Math.min(...lands.map((l) => standsOut(l, airs, tone) / standsOut(l, airs))), least: Math.min(...lands.map((l) => standsOut(l, airs, tone))) });
  }
  e.eph_free(g.h);
}
const all = [...sets].map(([set, it]) => ({ set, ...it })), worst = [...all].sort((a, b) => a.left - b.left), faint = [...all].sort((a, b) => a.least - b.least);
say(all.length > 300 && !missed, `${all.length} kinds of ground in their colors were looked at${missed ? `, and ${missed} planets had none` : ''}`);
say(drawn > 3 * all.length && !two_.length, `${drawn} draws of them have the night of their ground${two_.length ? `, but not ${two_.length}, as on ${two_[0]}` : ''}`);
say(worst[0].left >= LEFT, `stone stands out from the ground by night at least ${(100 * worst[0].left).toFixed(0)}% as well as it did in the light that all had (${worst[0].set}, ${worst[0].name})`);
say(faint[0].least > 1.5, `it is the faintest on ${faint.slice(0, 3).map((a) => `${a.set} (${a.least.toFixed(1)})`).join(', ')}`);
const grey = all.filter((a) => vivid(a.tone) < 0.25);
say(grey.length < 0.06 * all.length, `${grey.length} have a gray night`);
say(all.every((a) => a.tone.every((v) => v > 0 && v < 3)), 'none is black, and none is lit up');
// two of one color by day, of two sorts: how often have they one night?
const alone = all.filter((a) => a.set.startsWith('sort')), close = [];
let pairs = 0;
for (const [i, a] of alone.entries()) for (const b of alone.slice(0, i)) if (a.set.split(' ')[1] === b.set.split(' ')[1]) { pairs++; if (Math.hypot(...a.tone.map((v, k) => v - b.tone[k])) * 100 < ONE) close.push(`${a.set} and ${b.set}`); }
say(close.length < 0.05 * pairs, `of ${pairs} pairs of two sorts in one color ${close.length} have one night`);
finish();
