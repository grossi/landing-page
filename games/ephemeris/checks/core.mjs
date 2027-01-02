// The Blood module, wrapped just enough for Node to call.
import { readFileSync } from 'node:fs';
import { openModule } from '../web/module.js';

// EPHEMERIS_WASM flies another build
const bytes = readFileSync(process.env.EPHEMERIS_WASM ?? new URL('../web/ephemeris.wasm', import.meta.url));
const { instance } = await WebAssembly.instantiate(bytes, {});
const module = openModule(instance.exports), { f64 } = module, args = module.take(1 << 16), out = module.take(1 << 19);
export const { e, seedOf } = module;

/** Calls `fn(argPtr, argLen, outPtr, outLen)` with numbers in and out. */
export function numbers(input, size, fn) {
  f64(args, input.length).set(input);
  fn(args, input.length, out, size);
  return Array.from(f64(out, size));
}
export const string = (fn) => new TextDecoder().decode(module.u8(out, fn(out, 1 << 16)));

export class Game {
  /** `places` is a character for each, 1 where it is found. */
  constructor(label, places = '') {
    this.h = module.open(seedOf(label), places);
    this.draws = 0;
    /** Who wants the meshes and the ground, as `module.collect` takes them. */
    this.on = {};
  }
  /** What another page has stored meanwhile. */
  learn(places) { module.learn(this.h, places); }
  /** In the open, or above the first place of a home world. */
  start(world = -1) { e.eph_start(this.h, world); }
  /** `look` is how far the mouse has moved since the last frame, heights of the picture. */
  frame(dt, x, y, burn, { w = 1280, h = 720, slow = false, look = [0, 0] } = {}) {
    const { count, numbers } = module.frame(this.h, dt, w, h, [x, y, 0, 0, 0, 0, 0, burn ? 1 : 0, slow ? 1 : 0, ...look]);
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
  /** The stars in range: where each is, the radius its reach goes by, and how far out its fire is. */
  stars() {
    let n = 0;
    const v = numbers([], 1600, (a, k, o, m) => { n = e.eph_stars(this.h, o, m); });
    return Array.from({ length: n }, (_, i) => ({ at: v.slice(i * 5, i * 5 + 3), radius: v[i * 5 + 3], fire: v[i * 5 + 4] }));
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
  /** The planets in range, as the page is told of them. */
  planets() { return module.planets(this.h); }
  text(what) { return JSON.parse(module.text(this.h, what)); }
  /** The places found, as they are stored. */
  found() { return module.text(this.h, 1); }
  /** Where the ship is and how it does. */
  debug() { return module.debug(this.h); }
}
