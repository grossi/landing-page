// Which program draws what, and which of them are made first. The making is in programs.js.
import { SOURCES as BLOOM } from './bloom.js';
import { EXTRA, EYELET, HEAD as DRAW, PLANET, PROGRAM, SIGNALS, STRIDE } from './layout.js';
import { AT_END, HEAD, fragment } from './shaders/common.js';
import { GAS } from './shaders/deep.js';
import * as eyelet from './shaders/hole.js';
import * as space from './shaders/space.js';
import { programsOf } from './shaders/world.js';
import { ROWS, looksOf } from './table.js';
import { long } from './vectors.js';
import { worlds } from './worlds/index.js';

const { GROUND, FLOOD, SCENERY, HOLE, EFFECT } = PROGRAM;
// dims the sky behind everything as day comes up over it
const HUSH = [`${HEAD}layout(location = 0) in vec3 position; void main() { gl_Position = vec4(position.xy * 2., 0., 1.); ${AT_END} }`, fragment('uniform vec4 color; void main() { pixel = color; }')];
/** What there may be of one program: the usual, for near by, for within a deep sea, and to lay what was painted small;
 *  and the first two again for a planet that has more to it than others of its kind (`fuller`), or two lands (`meets`). */
const USUAL = 0, NEAR = 1, DEEP = 2, LAID = 3, FULLER = 4, MEETS = 6, ENDS = ['', 'Near', 'Deep', 'Laid', 'Fuller', 'NearFuller', 'Meets', 'NearMeets'];

/** The programs whose first draw is short, some 10 to 30 ms on an M4 with cold shaders: `node tools/first.mjs`
 *  measures it, and says if one is not so any more. All others are heavy, up to a third of a second. */
const LIGHT = /^(air:[024578]|beamLaid|bloom(Bright|Smaller|Larger)|cloudsLaid:.|dots|effect1:[023]|effect2:[0-2]|effect3:[1-3]|effect4:[1256]|effect5:[12356]|effect[67]:[34]|hush|motes:.|plume|points|puffs|shadow|shadowGround:.|shadowScenery:.|ship|slab|softly|stars|stream|tailLaid|weather:[458]|weatherDeep:.|weatherLaid:.|whirl)$/;
const isLight = (key) => LIGHT.test(key);
/** What the first picture of a flight from home is drawn with, but for the worlds. */
const OPENING = ['sky', 'stars', 'star', 'glow', 'dots', 'points', 'ship', 'plume', 'moon', 'rock', 'piece', 'rings', 'haze', 'hole', 'flare', 'gasNoise', 'nebula', 'nebulaLaid', 'tail', 'tailLaid', 'beam', 'beamLaid', 'whirl', 'craft', 'corona', 'stream', 'bloomBright', 'bloomSmaller', 'bloomLarger', 'bloomShown', 'softly'];
/** The worlds by how soon a ship can be there from where a flight begins, home before what lies beyond. */
const NEAREST = [6, 5, 4, 3, 2, 1, 0, 7, 8];

export function createChoice(programs) {
  programs.declare({ gasNoise: GAS, ...space.SOURCES, ...eyelet.SOURCES, hush: HUSH, ...BLOOM }, isLight);
  const ofWorld = (kind) => [...programs.keys()].filter((key) => key.endsWith(`:${kind}`));
  // a world is seen from afar, all of it, long before what is on it
  const whole = (kind) => ['ground', 'air', ...(kind === 7 ? ['groundMeets', 'groundFuller'] : kind === 8 ? ['groundFuller'] : [])].map((name) => `${name}:${kind}`);
  // (what is never drawn is not made)
  for (const kind of NEAREST) programs.declare(Object.fromEntries(Object.entries(programsOf(worlds[kind])).map(([name, source]) => [`${name}:${kind}`, source]).filter(([key]) => looksOf(key).length)), isLight);
  // first what the first picture needs; then what would hold one up, the nearest world's before the
  // others'; and last what can be made in the middle of a flight
  programs.want([...OPENING, ...NEAREST.flatMap(whole), ...[...programs.keys()].filter((key) => !isLight(key))].filter((key, i, all) => programs.has(key) && all.indexOf(key) === i));

  // (each is put together once: this is asked for every draw)
  const names = new Map();
  /** The key of a program, or null if there is none. */
  function nameOf(id, kind, end) {
    const own = id > EFFECT || ROWS[id]?.own, at = ((own ? kind : 0) * 8 + end) * 256 + id;
    if (!names.has(at)) {
      const key = `${id > EFFECT ? `effect${id - EFFECT}` : ROWS[id]?.name}${ENDS[end]}${own ? `:${kind}` : ''}`;
      names.set(at, programs.has(key) ? key : null);
    }
    return names.get(at);
  }
  /** The key of what a draw asks for. */
  function keyOf(d, at) {
    const id = d[at], kind = d[at + EXTRA];
    // from near the hole its shadow is a window
    if (id === HOLE) return nameOf(id, kind, d[at + EYELET.within] >= 0 || long(d, at + DRAW.place) < eyelet.SHOWS * d[at + EYELET.radius] ? NEAR : USUAL);
    // within a deep sea there are shaders of its own, and the tiles of the world at hand have one too
    const deep = ROWS[id]?.own && d[at + PLANET.under] > 0 && nameOf(id, kind, DEEP);
    const usual = id === GROUND && d[at + PLANET.tiled] > 0 ? NEAR : USUAL, fuller = id === GROUND || (id === FLOOD && worlds[kind].plain) ? worlds[kind].fuller : undefined;
    const has = fuller === undefined ? 0 : d[at + SIGNALS + fuller];
    // (above its last four bits that number tells of more)
    return deep || nameOf(id, kind, has > 0 ? ((has & 15) === worlds[kind].meets ? MEETS : FULLER) + usual : usual);
  }
  /** The program for a draw, or null while it is not ready. */
  const find = (d, at) => programs.get(keyOf(d, at));
  /** The one that lays into the picture what this draw painted small. */
  const layer = (d, at) => programs.get(nameOf(d[at], d[at + EXTRA], LAID));

  return {
    find, layer,
    /** The list without what cannot be drawn yet, and how many are left. */
    drawable(d, count) {
      if (programs.done === programs.of) return [d, count];
      const out = new Float32Array(count * STRIDE);
      let n = 0;
      for (let at = 0; at < count * STRIDE; at += STRIDE) if (find(d, at) && (!ROWS[d[at]]?.laid || layer(d, at))) out.set(d.subarray(at, at + STRIDE), n++ * STRIDE);
      return [out, n];
    },
    /** What of this frame cannot be drawn yet, as keys; those are made next. What
     *  stands on a world, or blows about it, may still be missing `far` from it. */
    lacks(d, count, far) {
      if (programs.done === programs.of) return [];
      const need = new Set(['gasNoise', 'softly', 'floodLaid', 'shadow', ...Object.keys(BLOOM)]);
      for (let at = 0; at < count * STRIDE; at += STRIDE) {
        const id = d[at], kind = d[at + EXTRA], key = keyOf(d, at);
        if (!key) continue;
        need.add(key);
        if (ROWS[id]?.laid) need.add(nameOf(id, kind, LAID));
        // on the way in there is no time to wait for the other
        if (id === HOLE) need.add('holeNear');
        if (id === GROUND && !far) need.add(`shadowGround:${kind}`);
        if (id === SCENERY) need.add(`shadowScenery:${kind}`);
      }
      const missing = [...need].filter((key) => !programs.get(key));
      if (missing.length) programs.want(missing);
      return missing.filter((key) => !far || !key.includes(':') || /^(ground(Near)?(Fuller|Meets)?|air|flood(Fuller)?):/.test(key));
    },
    /** The shaders of these worlds first. */
    hurry: (kinds) => programs.want(kinds.flatMap((kind) => [...whole(kind), ...ofWorld(kind)])),
    /** True once a flight can begin: every heavy shader is ready, and all of the world it begins at, if it is at one. */
    fit: (kind = -1) => programs.fit(kind < 0 ? [] : ofWorld(kind)),
    /** True once every shader of these worlds, or of all, is ready. */
    has: (kinds) => [...programs.keys()].every((key) => programs.get(key) || (kinds && key.includes(':') && !kinds.includes(Number(key.split(':')[1])))),
    /** How far along they are for one world, 0 to 1: all of it, or what is seen of it from afar. */
    madeOf(kind, all) {
      const keys = (all ? ofWorld(kind) : whole(kind)).filter(programs.has);
      return keys.filter(programs.get).length / keys.length;
    },
  };
}
