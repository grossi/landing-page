// The module, for whoever holds it: the page, and the checks in Node. What its exports
// take and give, and the memory that they do it in. src/root.blood is the other side.
import { MOST_DRAWS, STRIDE, TILE_FLOATS, TILE_INDEX } from './layout.js';

const encoder = new TextEncoder(), decoder = new TextDecoder();
/** How many numbers of a frame there is room for, and how many bytes of text and of a flight that is kept. */
const NUMBERS = 96, TEXT = 1 << 16, KEPT = 1 << 18, VERTS = 8 << 20, INDEX = 4 << 20, PLANETS = 200, OF_PLANET = 12, HANDS = 11; // (115 planets in range are the most of 963 places)

/** `e` are the exports of an instance that nobody has used yet. */
export function openModule(e) {
  e.__wasm_call_ctors?.();
  const take = (n) => {
    const p = e.blood_alloc(n, 16) >>> 0;
    if (!p) throw new Error('out of memory');
    return p;
  };
  const room = { hands: take(HANDS * 8), state: take(NUMBERS * 8), text: take(TEXT), draws: take(MOST_DRAWS * STRIDE * 4), planets: take(PLANETS * OF_PLANET * 8), verts: take(VERTS), index: take(INDEX), head: take(32), kept: take(KEPT) };
  // the module's memory can move when it grows, so views are made per use
  const u8 = (p, n) => new Uint8Array(e.memory.buffer, p, n), u32 = (p, n) => new Uint32Array(e.memory.buffer, p, n);
  const f32 = (p, n) => new Float32Array(e.memory.buffer, p, n), f64 = (p, n) => new Float64Array(e.memory.buffer, p, n);
  /** Calls `fn` with where each text is and how long: two numbers for each. */
  const send = (texts, fn) => {
    let at = room.text;
    const args = texts.flatMap((text) => {
      const b = encoder.encode(text), p = at;
      u8(p, b.length).set(b);
      at += b.length;
      return [p, b.length];
    });
    return fn(...args);
  };
  /** Calls `fn` with bytes that are only there for the call. */
  const lend = (bytes, fn) => {
    const n = bytes.length || 1, p = take(n);
    u8(p, bytes.length).set(bytes);
    const out = fn(p, bytes.length);
    e.blood_free(p, n);
    return out;
  };
  return {
    e, take, u8, u32, f32, f64, send,
    seedOf: (day) => send([day], (p, n) => e.eph_seed(p, n) >>> 0),
    /** A game, with the places found as they were stored; and what another page has found since. */
    open: (seed, places) => send([places], (p, n) => e.eph_new(seed, p, n)),
    learn: (game, places) => send([places], (p, n) => e.eph_learn(game, p, n)),
    /** What it says as text: see `eph_text`. */
    text: (game, what) => decoder.decode(u8(room.text, e.eph_text(game, what, room.text, TEXT))),
    /** One frame. `hands` are the numbers of input.js, and those left out are nothing; how many draws there are, and the numbers for state.js. */
    frame(game, dt, w, h, hands) {
      const held = f64(room.hands, HANDS);
      held.fill(0);
      held.set(hands);
      const count = e.eph_frame(game, dt, w, h, room.hands, HANDS, room.state, NUMBERS);
      return { count, numbers: Array.from(f64(room.state, NUMBERS)) };
    },
    /** Where the ship is and how it does, for the checks and tools: the numbers of `eph_debug`, by name. The mouth is that
     *  of the Eyelet nearest the ship, and `side` is 1 at home, 0 beyond it and 2 on the way through. */
    debug(game) {
      e.eph_debug(game, room.state, NUMBERS);
      const d = Array.from(f64(room.state, NUMBERS));
      return {
        p: d.slice(0, 3), fov: d[3], speed: d[4], altitude: d[5], planet: d[6], mouth: d.slice(7, 10), radius: d[10], side: d[11], transit: d[12], lasts: d[13],
        nose: d.slice(14, 17), crown: d.slice(17, 20), deep: d[20], sunk: !!d[21], stands: !!d[22], mercy: d[23], tide: d[24], age: d[25], trial: d[26], slowed: !!d[27],
        // of the stars: how hot it is, how black, whether one has the ship for good, and whether it could still get away
        heat: d[28], dark: d[29], kept: !!d[30], spared: !!d[31],
      };
    },
    /** The draws of the last frame. Good until the memory moves: take the meshes first. */
    list(game, count) {
      e.eph_draws(game, room.draws, MOST_DRAWS * STRIDE);
      return f32(room.draws, count * STRIDE);
    },
    /** Hands on what has changed since: `mesh(id, stride, points, faces, of)`, and of the ground
     *  `tile(slot, points)` and `seam(slot, faces)`. */
    collect(game, { mesh, tile, seam }) {
      while (e.eph_mesh_next(game, room.head, 5)) {
        const [id, stride, floats, indexes, of] = u32(room.head, 5);
        e.eph_mesh_take(game, room.verts, floats, room.index, indexes);
        mesh?.(id, stride, f32(room.verts, floats), u32(room.index, indexes), of);
      }
      for (let got; (got = e.eph_terrain(game, room.verts, TILE_FLOATS, room.index, TILE_INDEX)) >= 0;) {
        if (got & 1) seam?.(got >> 1, u32(room.index, TILE_INDEX));
        else tile?.(got >> 1, f32(room.verts, TILE_FLOATS));
      }
    },
    /** The planets in range, the largest on screen first. */
    planets(game) {
      const n = e.eph_planets(game, room.planets, PLANETS * OF_PLANET), v = f64(room.planets, n * OF_PLANET), out = [];
      for (let i = 0; i < n; i++) {
        const [tag, seed, kind, home, radius, pixels, x, y, z, high, make, kit] = v.subarray(i * OF_PLANET, (i + 1) * OF_PLANET);
        out.push({ tag, seed, kind, home, radius, pixels, way: [x, y, z], high, make, kit });
      }
      return out.sort((p, q) => q.pixels - p.pixels);
    },
    /** The flight as it is kept, or null; whether the game knows such a one; and goes on with it. */
    putDown(game) {
      const n = e.eph_put_down(game, room.kept, KEPT);
      return n > 0 && n <= KEPT ? u8(room.kept, n).slice() : null;
    },
    knows: (game, bytes) => lend(bytes, (p, n) => e.eph_knows(game, p, n)) === 1,
    takeUp: (game, bytes, gently = false) => lend(bytes, (p, n) => e.eph_take_up(game, p, n, gently ? 1 : 0)) === 1,
  };
}
