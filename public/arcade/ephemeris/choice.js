// Which program draws what, and which of them are made first. The making is in programs.js.
import { SOURCES as BLOOM } from './bloom.js';
import { EXTRA, EYELET, HEAD as DRAW, PLANET, PROGRAM, SIGNALS, STRIDE } from './layout.js';
import { AT_END, HEAD, fragment } from './shaders/common.js';
import { GAS } from './shaders/deep.js';
import * as eyelet from './shaders/hole.js';
import * as space from './shaders/space.js';
import { programsOf } from './shaders/world.js';
import { ROWS } from './table.js';
import { long } from './vectors.js';
import { worlds } from './worlds/index.js';

const { GROUND, SCENERY, HOLE, EFFECT } = PROGRAM;
// dims the sky behind everything as day comes up over it
const HUSH = [`${HEAD}layout(location = 0) in vec3 position; void main() { gl_Position = vec4(position.xy * 2., 0., 1.); ${AT_END} }`, fragment('uniform vec4 color; void main() { pixel = color; }')];
/** What there may be of one program: the usual, for near by, for within a deep sea, and to lay what was painted small;
 *  and the first two again for a planet that has more to it than others of its kind (`fuller`), or two lands (`meets`). */
const USUAL = 0, NEAR = 1, DEEP = 2, LAID = 3, FULLER = 4, MEETS = 6, ENDS = ['', 'Near', 'Deep', 'Laid', 'Fuller', 'NearFuller', 'Meets', 'NearMeets'];

export function createChoice(programs) {
  programs.declare({ gasNoise: GAS, ...space.SOURCES, ...eyelet.SOURCES, hush: HUSH, ...BLOOM });
  const ofWorld = (kind) => [...programs.keys()].filter((key) => key.endsWith(`:${kind}`));
  // a world whole is seen from afar long before what is on it
  const whole = (kind) => ['ground', 'air', 'flood', 'clouds', 'cloudsLaid'].map((name) => `${name}:${kind}`);
  const kinds = [6, 0, 1, 2, 3, 4, 5, 7, 8];
  for (const kind of kinds) programs.declare(Object.fromEntries(Object.entries(programsOf(worlds[kind])).map(([name, source]) => [`${name}:${kind}`, source])));
  programs.want(kinds.flatMap(whole));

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
    const usual = id === GROUND && d[at + PLANET.tiled] > 0 ? NEAR : USUAL, fuller = id === GROUND ? worlds[kind].fuller : undefined;
    const has = fuller === undefined ? 0 : d[at + SIGNALS + fuller];
    return deep || nameOf(id, kind, has > 0 ? (has === worlds[kind].meets ? MEETS : FULLER) + usual : usual);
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
      return missing.filter((key) => !far || !key.includes(':') || /^(ground(Near)?(Fuller|Meets)?|air|flood):/.test(key));
    },
    /** The shaders of these worlds first. */
    hurry: (kinds) => programs.want(kinds.flatMap((kind) => [...whole(kind), ...ofWorld(kind)])),
    /** True once every shader of these worlds, or of all, is ready. */
    has: (kinds) => [...programs.keys()].every((key) => programs.get(key) || (kinds && key.includes(':') && !kinds.includes(Number(key.split(':')[1])))),
    /** How far along they are for one world, 0 to 1: all of it, or what is seen of it from afar. */
    madeOf(kind, all) {
      const keys = (all ? ofWorld(kind) : whole(kind)).filter(programs.has);
      return keys.filter(programs.get).length / keys.length;
    },
  };
}
