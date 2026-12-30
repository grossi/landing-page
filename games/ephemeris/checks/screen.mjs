// Plays the game as somebody who has read nothing and does what the screen
// says: steers at the bracket or the arrow, burns, comes off the burn when told
// to, presses H when told to, and answers an order a third of a second late. It
// shows whether the instruments can be trusted: a bracket that leads through a
// world or into the sun, orders that flip, messages that are gone too soon.
//   node checks/screen.mjs [--loops N] [day ...]    each day, loop after loop, and then as a run
//   V=1 prints every message and every label as it comes
import { args, finish, option, say as verdict } from '../tools/common.mjs';
import { read } from '../web/state.js';
import { Game } from './core.mjs';
import { DT, through } from './gates.mjs';

const LATE = 20;

/** One loop, start to end. */
export function obey(g, { late = LATE, knows = true, say = () => {} } = {}) {
  g.start(0);
  const out = { logged: [], lost: [], flips: 0, low: 0, moved: 0 }, seen = [], brief = new Map();
  let s = read(g.frame(DT, 0, 0, false)), was = {}, wait = 0, gate = null, tried = false, logging = '', before = 0, left = 0;
  for (let i = 0; i < 300 * 60 && s.phase === 'survey'; i++) {
    const hud = g.text(0), d = g.debug(), clock = (240 - d.timeLeft).toFixed(1), ping = s.ping > 0.05 ? hud.ping : '';
    if (i === 0) before = +hud.contacts.match(/\d/)[0];
    // what came up, how long it stood, and what was logged by it
    if (ping !== was.ping) {
      // (what a world does to the ship is short, and the next of it may follow
      // soon; and a danger does not wait)
      if (was.ping && !(ping && hud.alarm) && i - was.since < 60 * Math.min(2.4, 0.4 + was.ping.length * 0.025)) brief.set(was.ping, (i - was.since) / 60); else brief.delete(was.ping);
      if (ping) say(`${clock} [${hud.clock}] ${ping}   (${hud.body}, ${hud.speed})`);
      Object.assign(was, { ping, since: i });
    }
    const count = +hud.contacts.match(/\d/)[0];
    if (count > before) out.logged.push(`${logging} ${(+clock).toFixed(0)}`);
    before = count;
    logging = hud.label.match(/^LOGGING · (.*)/)?.[1] ?? logging;
    if (hud.lost && hud.lost !== was.lost) out.lost.push(`${hud.lost} at ${(+clock).toFixed(0)}: ${ping.split(' ·')[0]}`);
    was.lost = hud.lost;
    const label = hud.label, plain = label.replace(/[\d,.:]+/g, '#').replace(/[▮▯]+/, '|');
    if (plain !== was.label) { out.flips++; say(`${clock} [${hud.clock}]        ${label}`); was.label = plain; }
    // led down to a world on the way to something that is not there
    const down = d.planet >= 0 && d.altitude < 60, other = /^(PASSENGER|RELAY|WRECK)/.test(label);
    if (down && !was.down) was.led = other;
    was.down = down;
    if (down && was.led && other) out.low += DT;
    if (/WAITING|HOVER/.test(hud.speed) && d.speed > 60) out.moved += DT;
    // the hands: what was read a moment ago
    seen.push(label);
    const told = seen[Math.max(0, seen.length - 1 - late)], { marker } = s;
    let x = 0, y = 0, burn = false, act = 0;
    const close = marker.locked && Math.hypot(marker.x, marker.y) < 0.25;
    if (marker.locked) { x = marker.x * 2.2; y = marker.y * 2.2; } else if (marker.strength > 0) { x = Math.sin(marker.angle); y = Math.cos(marker.angle); }
    burn = close && !/COME OFF|LOGGING|SLOWING/.test(told);
    if (/TOO SLOW|BURN TO/.test(told)) burn = true;
    // who has been told the rule of a gate, and is at it, plays by it
    const at = d.light, near = Math.hypot(...['x', 'y', 'z'].map((k, n) => d.finds[4][k] - d.p[n])) / (g.place(...at).scale || 1);
    if (knows && /LAST LIGHT/.test(label) && near < 60 && !/COME OFF/.test(told)) {
      gate ??= through(g, ...at, tried);
      tried = true;
      ({ x, y, burn, act } = gate(d));
    } else {
      if (near > 90) gate = null;
      if (/CLIMB/.test(told) && !d.hover) { x = 0; y = wait++ < 90 ? 1 : 0.1; burn = true; } else wait = 0;
      if (/PRESS H|HOVER TO/.test(told) && !/CLIMB/.test(told)) { [x, y, burn] = [0, 0, false]; if (!d.waiting && i - left > 60) { act = 2; left = i; } } else if (d.hover && !burn && !/PRESS H|HOVER TO/.test(label)) burn = marker.locked;
      if (d.waiting && /SHUT/.test(label)) [x, y, burn] = [0, 0, false];
    }
    if (act) g.act(act);
    s = read(g.frame(DT, Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)), burn));
  }
  out.end = g.text(1);
  // (what a warning cut off, and came back after it, was there to be read)
  out.short = [...brief].filter(([text]) => text !== was.ping).map(([text, stood]) => `${stood.toFixed(1)} s "${text}"`);
  // the last one ends the loop before it can be read
  if (out.end.now.length > out.logged.length) out.logged.push(`${out.end.now.at(-1)} ${out.end.time}`);
  for (let i = 0; i < 200; i++) g.frame(DT, 0, 0, false);
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const loops = +option('--loops', 4), say = process.env.V ? console.log : undefined;
  for (const day of args.length ? args : ['20270103', '20270110', '20270129', '20270207']) {
    const g = new Game(day);
    g.frame(DT, 0, 0, false);
    for (let k = 1, charted = false; k <= loops; k++) {
      const run = charted, r = obey(g, { say, late: +(process.env.LATE ?? LATE), knows: !process.env.STRAIGHT });
      charted ||= r.end.charted;
      const wrong = [k === 1 && r.logged.length < 3 && 'the first three were not found',
        r.lost.some((l) => /SUN|STAR/.test(l)) && 'burned', r.low > 3 && `${r.low.toFixed(0)} s low over a world on the way to something else`, r.moved > 1 && 'said to hold still while it moved', r.short.length && `gone too soon: ${r.short.join(', ')}`].filter(Boolean);
      verdict(!wrong.length, `${day} ${run ? 'run   ' : `loop ${k}`}: ${r.logged.join(', ') || 'nothing'}; light lost ${r.lost.join(', ') || 'none'}; ${r.flips} labels${wrong.length ? `\n       ${wrong.join('\n       ')}` : ''}`);
      if (!run) console.log(`       "${r.end.next}"`);
      if (run) break;
    }
  }
  finish();
}
