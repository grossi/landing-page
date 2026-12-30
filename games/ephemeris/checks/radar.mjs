// Flies as somebody who only follows the radar: at its bracket, or toward its arrow,
// and on the burn while the bracket is ahead. It shows whether the radar can be
// trusted: it must lead from the open to a world and to the first place there, and on
// every world to its first, and never into the sun.
//   node checks/radar.mjs [open|0..6 ...]
//   V=1 prints what the radar points to as it changes
import { WORLDS, finish, picked, say } from '../tools/common.mjs';
import { read } from '../web/state.js';
import { Game } from './core.mjs';
import { DT } from './gates.mjs';

/** Follows the radar for some seconds. Says when each place was found, when the ship was hurt, and how long the bracket was lost. */
function follow(g, seconds, until = () => false) {
  g.act(1);
  let s = read(g.frame(DT, 0, 0, false)), found = g.found();
  const out = { places: [], hurts: [], lost: 0 };
  for (let i = 0; i < seconds * 60 && !until(out); i++) {
    const { marker } = s, close = marker.locked && Math.hypot(marker.x, marker.y) < 0.25;
    const [x, y] = marker.locked ? [marker.x * 2.2, marker.y * 2.2] : marker.strength > 0 ? [Math.sin(marker.angle), Math.cos(marker.angle)] : [0, 0];
    s = read(g.frame(DT, Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)), close));
    const now = g.found();
    if (now !== found) out.places.push({ at: i * DT, which: [...now].findIndex((c, k) => c !== found[k]) });
    found = now;
    if (s.hurt) out.hurts.push(g.text(0).ping);
    if (!marker.shown) out.lost += DT;
    if (process.env.V && i % 120 === 0) console.log((i * DT).toFixed(0), g.text(0).label, '|', g.text(0).ping);
  }
  return out;
}
const times = (places) => places.map(({ at, which }) => `${which < 35 ? `${Math.floor(which / 5)}.${which % 5}` : `${(which - 35) >> 1}.${5 + ((which - 35) % 2)}`} at ${at.toFixed(0)} s`).join(', ') || 'nothing';

if (picked('open')) for (const day of ['20261127', '20270103', '20270110', '20270214']) {
  const g = new Game(day);
  g.start();
  const { places, hurts, lost } = follow(g, 180, ({ places }) => places.length);
  say(places[0]?.which < 35 && places[0].which % 5 === 0 && !hurts.some((why) => /SUN|STAR/.test(why)) && !lost, `${day}, from the open: ${times(places)}${hurts.length ? `; hurt: ${hurts.join(', ')}` : ''}`);
}
for (const [k] of WORLDS.entries()) {
  if (!picked(String(k))) continue;
  const g = new Game('20261127');
  g.start(k);
  const { places, hurts } = follow(g, 100);
  say(places[0]?.which === k * 5 && !hurts.some((why) => /SUN|STAR/.test(why)), `world ${k}, down its glide path: ${times(places)}${hurts.length ? `; hurt: ${hurts.join(', ')}` : ''}`);
}
finish();
