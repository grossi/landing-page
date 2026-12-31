// Every program there is, a row for each: which draws ask for it, what kind of picture it is
// painted into (rehearse.js knows them), and in which ways it is blended there. A way that is
// missing here is made in the middle of a flight, and is felt: `node tools/tour.mjs` finds it.
import { MIX } from './calls.js';
import { EXTRA, PROGRAM as P } from './layout.js';
import { worlds } from './worlds/index.js';

const { NONE, OVER, ADD, LAID, COVER, VEIL, SUM } = MIX;
// `laid`: it is painted small first, and that is laid into the picture by the program that has
// Laid after its name. `bent`: it stands in the sky that the hole bends, so that a world behind the
// eye is seen round it as well: worlds, their air and rings, suns, moons, and what is built.
const SHARED = [
  { id: P.GLOW, name: 'glow', bent: true, picture: [ADD] },
  { id: P.POINTS, name: 'points', picture: [OVER, ADD] },
  { id: P.DOTS, name: 'dots', picture: [OVER] },
  { id: P.SKY, name: 'sky', picture: [NONE] },
  { id: P.STARS, name: 'stars', picture: [ADD] },
  { id: P.RINGS, name: 'rings', bent: true, picture: [OVER] },
  { id: P.PIECE, name: 'piece', picture: [COVER] },
  { id: P.STAR, name: 'star', bent: true, picture: [NONE, OVER] },
  { id: P.MOON, name: 'moon', bent: true, picture: [NONE, OVER] },
  { id: P.HOLE, name: 'hole', picture: [OVER] },
  { name: 'holeNear', picture: [OVER] },
  { id: P.ROCK, name: 'rock', bent: true, picture: [NONE, OVER] },
  { id: P.SLAB, name: 'slab', bent: true, picture: [NONE, OVER] },
  { id: P.CRAFT, name: 'craft', bent: true, picture: [NONE, OVER] },
  // clouds and tails: each on a tile of one sheet. (More of them than there are tiles for are drawn as they are)
  { id: P.NEBULA, name: 'nebula', laid: true, sheet: [NONE], picture: [OVER] },
  { name: 'nebulaLaid', picture: [OVER] },
  { id: P.TAIL, name: 'tail', laid: true, sheet: [NONE], picture: [ADD] },
  { name: 'tailLaid', picture: [OVER, ADD] },
  { id: P.BEAM, name: 'beam', laid: true, sheet: [NONE], picture: [ADD] },
  { name: 'beamLaid', picture: [OVER, ADD] },
  { id: P.FLARE, name: 'flare', picture: [OVER, ADD] },
  { id: P.HAZE, name: 'haze', picture: [OVER, ADD] },
  { id: P.WHIRL, name: 'whirl', picture: [OVER, ADD] },
  { id: P.SHIP, name: 'ship', picture: [NONE] },
  { id: P.PLUME, name: 'plume', picture: [ADD] },
  { id: P.STREAM, name: 'stream', picture: [OVER, ADD] },
  { id: P.CORONA, name: 'corona', picture: [ADD] },
  { id: P.JAR, name: 'jar', bent: true, picture: [NONE, OVER, ADD] },
  { id: P.PUFFS, name: 'puffs', picture: [OVER] },
  { id: P.HUSH, name: 'hush', picture: [OVER] },
  // what no draw asks for: the small paintings laid into the picture, the ship as the sun sees it, and bloom.js
  { name: 'softly', picture: [LAID] },
  { name: 'floodLaid', picture: [LAID] },
  { name: 'shadow', shadow: [NONE] },
  { name: 'bloomBright', light: [NONE] },
  { name: 'bloomSmaller', light: [NONE] },
  { name: 'bloomLarger', light: [SUM] },
  { name: 'bloomShown', screen: [NONE] },
];
/** Of these each world has its own. */
const OWN = [
  { id: P.GROUND, name: 'ground', bent: true, picture: [NONE, OVER] },
  { name: 'groundNear', picture: [NONE] },
  { name: 'groundDeep', picture: [NONE, OVER] },
  { name: 'groundFuller', picture: [NONE, OVER] },
  { name: 'groundNearFuller', picture: [NONE] },
  { name: 'groundMeets', picture: [NONE, OVER] },
  { name: 'groundNearMeets', picture: [NONE] },
  // (`small` instead, on a world that says so: that is one for the whole screen, and floodLaid lays it)
  { id: P.FLOOD, name: 'flood', small: [NONE], picture: [NONE, OVER] },
  { name: 'floodDeep', picture: [NONE, OVER] },
  { id: P.AIR, name: 'air', bent: true, picture: [ADD] },
  { id: P.WEATHER, name: 'weather', laid: true, plain: [LAID] },
  { name: 'weatherDeep', plain: [LAID] },
  { name: 'weatherLaid', picture: [LAID] },
  { id: P.CLOUDS, name: 'clouds', laid: true, plain: [LAID] },
  { name: 'cloudsLaid', picture: [LAID] },
  { id: P.SCENERY, name: 'scenery', picture: [COVER] },
  { name: 'sceneryDeep', picture: [COVER] },
  { id: P.MOTES, name: 'motes', picture: [OVER] },
  { name: 'shadowGround', shadow: [NONE] },
  { name: 'shadowScenery', shadow: [NONE] },
];
const TABLE = [...SHARED, ...OWN.map((row) => ({ ...row, own: true }))];
/** The rows that draws ask for, by the id they do it with. */
export const ROWS = [];
for (const row of TABLE) if (row.id) ROWS[row.id] = row;

/** What a world's effect says of itself, if a draw is one: `soft` ones are painted small, all on one veil. */
export const effectOf = (d, at) => (d[at] > P.EFFECT ? worlds[d[at + EXTRA]].effects[d[at] - P.EFFECT - 1] : null);
export const isSoft = (d, at) => !!effectOf(d, at)?.soft;
/** Whether it is a flood that is painted small. */
export const isSmall = (d, at) => d[at] === P.FLOOD && !!worlds[d[at + EXTRA]].small;
/** How a draw is blended. (A sky brings its own share, so that the sun can add to it.) */
export const mixOf = (effect, asked = OVER) => (effect?.over ? LAID : effect?.add ? ADD : asked);

/** Every way the program of that key is drawn: what into, and how blended. */
export function looksOf(key) {
  const [name, kind] = key.split(':'), world = worlds[kind], effect = name.startsWith('effect') && world.effects[name.slice(6) - 1];
  if (effect) return effect.soft ? [['plain', VEIL]] : [['picture', mixOf(effect)]];
  const row = TABLE.find((r) => r.name === name) ?? {}, into = row.small && world.small ? ['small'] : ['sheet', 'picture', 'plain', 'shadow', 'light', 'screen'];
  return into.flatMap((what) => (row[what] ?? []).map((mix) => [what, mix]));
}
