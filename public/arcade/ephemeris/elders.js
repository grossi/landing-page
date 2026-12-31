// What a tile of the ground hands down to its corners, worked out as it goes to the GPU, so that
// none moves when a tile gives way to four finer ones, or four to one (src/tiles.blood).
//
// A tile has every other corner of its parent. The rest lie, for the parent, in the middle between
// two of those: how far off that is, is `gap`, and the game hands it over for all but the border. But
// the parent may itself still be on its way from the shape of its own parent, along a border that it
// shares with a tile that has just been split: then some of its corners are not yet where they
// belong, and how far off is the second gap. (Two corners of a tile lie between one border and another:
// they have a third.) The shader (`settled` in shaders/world.js) says how
// much of either there is, by when the tile and its neighbours trade places.
import { TILE_FLOATS } from './layout.js';

const SIDE = 13, LAST = SIDE - 1, FLOATS = TILE_FLOATS / (SIDE * SIDE), GAP = 7, WIDTH = 8;
const number = new Float32Array(1), bits = new Uint32Array(number.buffer);
/** A number as the 16 bits of a half float. */
export function half(v) {
  number[0] = v;
  const b = bits[0], sign = (b >>> 16) & 0x8000, e = ((b >>> 23) & 255) - 112, m = b & 0x7fffff;
  if (e <= 0) return e < -10 ? sign : sign | ((((m | 0x800000) >>> (13 - e)) + 1) >>> 1);
  return e >= 31 ? sign | 0x7bff : sign | (((e << 10) | (m >>> 13)) + ((m >>> 12) & 1));
}
const out = new Float32Array(TILE_FLOATS), words = new Uint32Array(out.buffer), far = new Float64Array(SIDE * SIDE), second = new Float64Array(SIDE * SIDE);
/** Of a corner, on or beside a border: the way along that border, or 0 where it is neither. (The same rule as in the shader.) */
export function besides(x, y) {
  if (x === 0 || x === LAST) return SIDE;
  if (y === 0 || y === LAST) return 1;
  return x === 1 || x === LAST - 1 ? SIDE : y === 1 || y === LAST - 1 ? 1 : 0;
}
/** The share that a parent's corner `j` has of the second gap, if it is on a border that runs that way. */
const onBorder = (j, along) => { const x = j % SIDE, y = (j / SIDE) | 0; return along === SIDE ? x === 0 || x === LAST : along === 1 && (y === 0 || y === LAST); };
/** The two corners that one lies between, for the parent, or null if it has that one itself. */
const between = (x, y, k) => (x % 2 && y % 2 ? [k + 1 - SIDE, k - 1 + SIDE] : x % 2 ? [k - 1, k + 1] : y % 2 ? [k - SIDE, k + SIDE] : null);

/** The tile as the GPU has it: the two gaps as two halves in place of the one, and with its width which face of the
 *  cube it is on, and the third gap. Good until the next. */
export function handDown(v) {
  out.set(v.length === TILE_FLOATS ? v : v.subarray(0, TILE_FLOATS));
  const mid = ((SIDE * SIDE) >> 1) * FLOATS, m = [out[mid], out[mid + 1], out[mid + 2]], a = m.map(Math.abs), axis = a[2] >= a[0] && a[2] >= a[1] ? 2 : a[0] >= a[1] ? 0 : 1;
  const side = Math.sign(m[axis]) || 1, face = (axis === 2 ? 0 : axis === 0 ? 2 : 4) + (side > 0 ? 0 : 1), width = out[WIDTH];
  // where its middle is on the face, as `cube_point` has it, and which of its parent's four it is
  const on = axis === 2 ? [m[0] * side, m[1]] : axis === 0 ? [m[1] * side, m[2]] : [m[2] * side, m[0]], nth = on.map((c) => Math.round((c / a[axis] + 1) / width - 0.5) & 1);
  const middle = (i, j) => { let s = 0; for (let c = 0; c < 3; c++) s += (out[i * FLOATS + c] + out[j * FLOATS + c]) ** 2; return Math.sqrt(s) / 2; };
  for (let k = 0; k < SIDE * SIDE; k++) { const i = k * FLOATS; far[k] = Math.hypot(out[i], out[i + 1], out[i + 2]); }
  // the parent's own corners along its border, where it is still on its way: every fourth from the second on
  second.fill(0);
  for (let i = 2; i < SIDE; i += 4) for (const [k, step, outer] of [[i, 1, !nth[1]], [i + LAST * SIDE, 1, nth[1]], [i * SIDE, SIDE, !nth[0]], [i * SIDE + LAST, SIDE, nth[0]]]) if (outer) second[k] = middle(k - 2 * step, k + 2 * step) - far[k];
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
    const k = y * SIDE + x, two = between(x, y, k), along = besides(x, y);
    // (of the two it lies between only what is on the border that it is beside itself; and what is on the other)
    const share = (way) => (two ? two.reduce((sum, j) => sum + (onBorder(j, way) ? second[j] : 0), 0) / 2 : 0);
    words[k * FLOATS + GAP] = (half(two ? middle(two[0], two[1]) - far[k] : 0) | (half(two ? share(along) : second[k]) << 16)) >>> 0;
    out[k * FLOATS + WIDTH] = width * (1 + face / 8);
    if (along === SIDE && x === y) words[k * FLOATS + WIDTH] |= half(share(1));
  }
  return out;
}
