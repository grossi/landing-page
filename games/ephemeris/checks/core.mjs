// The Blood module, wrapped just enough for Node to call.
import { readFileSync } from 'node:fs';

// EPHEMERIS_WASM flies another build
const bytes = readFileSync(process.env.EPHEMERIS_WASM ?? new URL('../web/ephemeris.wasm', import.meta.url));
const { instance } = await WebAssembly.instantiate(bytes, {});
export const e = instance.exports;
e.__wasm_call_ctors?.();

const take = (n) => {
  const p = e.blood_alloc(n, 16) >>> 0;
  if (!p) throw new Error('out of memory');
  return p;
};
const TEXT = 1 << 16;
const text = take(TEXT), args = take(1 << 16), out = take(1 << 16);
// one set for all games: each is done with before the next call
const scratch = { v: take(8 << 20), i: take(4 << 20) }, kept = take(1 << 20);
const f64 = (p, n) => new Float64Array(e.memory.buffer, p, n);

/** Calls `fn(argPtr, argLen, outPtr, outLen)` with numbers in and out. */
export function numbers(input, size, fn) {
  f64(args, input.length).set(input);
  fn(args, input.length, out, size);
  return Array.from(f64(out, size));
}
export function string(fn) {
  const n = fn(text, TEXT);
  return new TextDecoder().decode(new Uint8Array(e.memory.buffer, text, n));
}
export function withText(value, fn) {
  const b = new TextEncoder().encode(value);
  new Uint8Array(e.memory.buffer, text, b.length).set(b);
  return fn(text, b.length);
}
const stored = (log, atlas, fn) => { const n = new TextEncoder().encode(log).length; return withText(log + atlas, (p, all) => fn(p, n, p + n, all - n)); };
export const seedOf = (label) => withText(label, (p, n) => e.eph_seed(p, n) >>> 0);

export class Game {
  /** `atlas` is a character for each place, 1 where it is known. */
  constructor(label, log = '', atlas = '') {
    const seed = seedOf(label);
    this.h = stored(log, atlas, (...both) => e.eph_new(seed, ...both));
    this.draws = 0;
  }
  /** What another page has stored meanwhile. */
  learn(log, atlas) { stored(log, atlas, (...both) => e.eph_learn(this.h, ...both)); }
  start(mode, route = -1) { e.eph_start(this.h, mode, route); }
  act(what) { return e.eph_act(this.h, what); }
  frame(dt, x, y, burn, w = 1280, h = 720) {
    const state = numbers([x, y, 0, 0, 0, 0, 0, burn ? 1 : 0], 96, (a, n, o, m) => { this.draws = e.eph_frame(this.h, dt, w, h, a, n, o, m); });
    this.drain();
    return state;
  }
  solids() {
    let n = 0;
    const v = numbers([], 1600, (a, k, o, m) => { n = e.eph_solids(this.h, o, m); });
    return Array.from({ length: n }, (_, i) => v.slice(i * 4, i * 4 + 4));
  }
  /** Takes the meshes a host would upload. */
  drain() {
    const head = out;
    this.uploaded = 0;
    while (e.eph_mesh_next(this.h, head, 5)) {
      const [id, stride, nv, ni, of] = new Uint32Array(e.memory.buffer, head, 5);
      this.onMesh?.(id, stride, nv, of);
      e.eph_mesh_take(this.h, scratch.v, nv, scratch.i, ni);
      this.uploaded += nv + ni;
    }
    while (e.eph_terrain(this.h, scratch.v, 1859, scratch.i, 864) >= 0);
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
  putDown() {
    return new Uint8Array(e.memory.buffer, kept, e.eph_put_down(this.h, kept, 1 << 20)).slice();
  }
  takeUp(bytes, gently = false) {
    new Uint8Array(e.memory.buffer, kept, bytes.length).set(bytes);
    return e.eph_take_up(this.h, kept, bytes.length, gently ? 1 : 0) === 1;
  }
  text(what) { return JSON.parse(string((p, n) => e.eph_text(this.h, what, p, n))); }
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
