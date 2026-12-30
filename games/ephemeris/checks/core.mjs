// The Blood module, wrapped just enough for Node to call.
import { readFileSync } from 'node:fs';
import { openModule } from '../web/module.js';

// EPHEMERIS_WASM flies another build
const bytes = readFileSync(process.env.EPHEMERIS_WASM ?? new URL('../web/ephemeris.wasm', import.meta.url));
const { instance } = await WebAssembly.instantiate(bytes, {});
const module = openModule(instance.exports), { f64 } = module, args = module.take(1 << 16), out = module.take(1 << 16);
export const { e, seedOf } = module;

/** Calls `fn(argPtr, argLen, outPtr, outLen)` with numbers in and out. */
export function numbers(input, size, fn) {
  f64(args, input.length).set(input);
  fn(args, input.length, out, size);
  return Array.from(f64(out, size));
}
export const string = (fn) => new TextDecoder().decode(module.u8(out, fn(out, 1 << 16)));

export class Game {
  /** `atlas` is a character for each place, 1 where it is known. */
  constructor(label, log = '', atlas = '') {
    this.h = module.open(seedOf(label), log, atlas);
    this.draws = 0;
    /** Who wants the meshes and the ground, as `module.collect` takes them. */
    this.on = {};
  }
  /** What another page has stored meanwhile. */
  learn(log, atlas) { module.learn(this.h, log, atlas); }
  start(mode, route = -1) { e.eph_start(this.h, mode, route); }
  act(what) { return e.eph_act(this.h, what); }
  frame(dt, x, y, burn, w = 1280, h = 720) {
    const { count, numbers } = module.frame(this.h, dt, w, h, [x, y, 0, 0, 0, 0, 0, burn ? 1 : 0]);
    this.draws = count;
    module.collect(this.h, this.on);
    return numbers;
  }
  /** The draws of the last frame, for as long as the memory does not move. */
  list() { return module.list(this.h, this.draws); }
  solids() {
    let n = 0;
    const v = numbers([], 1600, (a, k, o, m) => { n = e.eph_solids(this.h, o, m); });
    return Array.from({ length: n }, (_, i) => v.slice(i * 4, i * 4 + 4));
  }
  park(...at) { e.eph_park(this.h, ...at); }
  /** A place of a home world as it is now, absolute, and the way into its frame, local km. */
  place(kind, i) {
    const v = numbers([], 24, (a, n, o, m) => e.eph_place(this.h, kind, i, o, m));
    const row = (k) => v.slice(k * 3, k * 3 + 3), foot = row(1), axes = [row(3), row(2), row(4)], scale = v[15];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return {
      goal: row(0), foot, up: axes[1], scale, reach: v[16], from: v[17], until: v[18], radius: v[19],
      local: (p) => axes.map((x) => dot(p.map((c, j) => c - foot[j]), x) / scale),
      world: (q) => foot.map((c, j) => c + scale * (q[0] * axes[0][j] + q[1] * axes[1][j] + q[2] * axes[2][j])),
    };
  }
  /** The flight as it is kept, all of it; and goes on with one. */
  putDown() { return module.putDown(this.h); }
  takeUp(bytes, gently = false) { return module.takeUp(this.h, bytes, gently); }
  text(what) { return JSON.parse(module.text(this.h, what)); }
  /** All that eph_debug says, as it says it. */
  raw() { return numbers([], 96, (a, n, o, m) => e.eph_debug(this.h, o, m)); }
  debug() {
    const d = this.raw();
    return {
      p: d.slice(0, 3), q: d.slice(3, 7), up: d.slice(7, 10), fov: d[10], speed: d[11], timeLeft: d[12], scan: d[13], logged: d[14],
      signal: d[15], strength: d[16], dist: d[17], offNose: d[18], angle: d[19], altitude: d[20], planet: d[21], scanId: d[22], bodySpeed: d[23], tooFast: d[24],
      mouth: d.slice(52, 55), side: d[55], bell: d[56], nose: d.slice(57, 60), crown: d.slice(60, 63),
      bellEnds: d[64], gate: [d[65], d[66]], light: [d[67], d[68]], bellAt: [d[69], d[70]],
      deep: d[71], waiting: !!d[72], mercy: d[73], tide: d[74], age: d[75], local: d.slice(76, 79), sunk: !!d[79], hover: !!d[80],
      finds: [0, 1, 2, 3, 4].map((i) => ({ x: d[32 + i * 4], y: d[33 + i * 4], z: d[34 + i * 4], listening: !!d[35 + i * 4] })),
    };
  }
}
