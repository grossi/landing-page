// What a tile of EPHEMERIS' ground hands down to its corners, held against its parent and the parent of that, each
// laid out by itself. If one of these is off, the ground jumps where tiles trade places, or a seam opens.
import { expect, it } from 'vitest';
import { handDown, half } from '../../public/arcade/ephemeris/elders.js';
import { TILE_FLOATS } from '../../public/arcade/ephemeris/layout.js';

const SIDE = 13, FLOATS = TILE_FLOATS / (SIDE * SIDE), RADIUS = 620;
type Vec = [number, number, number];
const length = (v: number[]) => Math.hypot(...v);
/** As `cube_point` in src/tiles.blood. */
const onCube = (face: number, x: number, y: number): Vec => {
  const side = face % 2 ? -1 : 1;
  return face < 2 ? [x * side, y, side] : face < 4 ? [side, x * side, y] : [y, side, x * side];
};
/** Rough ground: where it is on the way to a point of the cube. */
const ground = (p: Vec): Vec => {
  const n = length(p), d = p.map((c) => c / n), high = RADIUS + 3 * Math.sin(d[0] * 90) + 2 * Math.cos(d[1] * 140 + d[2] * 60);
  return d.map((c) => c * high) as Vec;
};
/** Corner (i, j) of the tile round (u, v) on that face. */
const corner = (face: number, u: number, v: number, width: number, i: number, j: number) => ground(onCube(face, u + width * (i / 12 - 0.5), v + width * (j / 12 - 0.5)));
const middle = (a: Vec, b: Vec) => length(a.map((c, i) => (c + b[i]) / 2));

function tile(face: number, u: number, v: number, width: number) {
  const out = new Float32Array(TILE_FLOATS);
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { const k = (j * SIDE + i) * FLOATS; out.set(corner(face, u, v, width, i, j), k); out[k + 8] = width; }
  return out;
}
const wide = (h: number) => { const e = (h >> 10) & 31, m = h & 1023; return (h & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * (m / 1024)); };
/** What the GPU would read of it. */
function read(told: Float32Array) {
  const words = new Uint32Array(told.buffer, told.byteOffset, told.length);
  return (i: number, j: number) => { const k = (j * SIDE + i) * FLOATS; return { far: length([told[k], told[k + 1], told[k + 2]]), first: wide(words[k + 7] & 0xffff), second: wide(words[k + 7] >>> 16), third: wide(words[k + 8] & 0xffff), face: (words[k + 8] >>> 20) & 7, exponent: (words[k + 8] >>> 23) - 127 }; };
}

it('writes a number as a half float', () => {
  for (const v of [0, 1, -2.5, 0.333, 1e-4, 5e-6, -3e-7, 1234.5]) expect(Math.abs(wide(half(v)) - v)).toBeLessThanOrEqual(Math.max(Math.abs(v) / 2000, 6e-8));
});

const CHILDREN = [0, 1, 2, 3, 4, 5].flatMap((face) => [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => [face, i, j]));
it.each(CHILDREN)('hands down where the parent has each corner, and where that is still on its way: face %i, child %i %i', (face, ci, cj) => {
  const width = 1 / 32, parent = [0.25 + width, -0.5 + width], child = [parent[0] + (ci - 0.5) * width, parent[1] + (cj - 0.5) * width];
  const at = read(handDown(tile(face, child[0], child[1], width)));
  expect(at(4, 7).face).toBe(face);
  expect(2 ** at(4, 7).exponent).toBe(width);
  const own = (i: number, j: number) => corner(face, child[0], child[1], width, i, j), far = (i: number, j: number) => length(own(i, j));
  // how far off the parent's own parent has a corner, on the border between two of its children: on the one that runs
  // up and down, and on the other. (The other two borders of a child lie within its parent)
  const upright = (i: number, j: number) => (i === 12 * ci && j % 4 === 2 ? middle(own(i, j - 2), own(i, j + 2)) - far(i, j) : 0);
  const level = (i: number, j: number) => (j === 12 * cj && i % 4 === 2 ? middle(own(i - 2, j), own(i + 2, j)) - far(i, j) : 0);
  let handed = 0;
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
    const here = at(i, j), odd = [i % 2, j % 2];
    // the two it lies between (the other way across for one in the middle of four: that is how the parent's squares are cut)
    const two = odd[0] && odd[1] ? [[i + 1, j - 1], [i - 1, j + 1]] : odd[0] ? [[i - 1, j], [i + 1, j]] : odd[1] ? [[i, j - 1], [i, j + 1]] : null;
    const first = two ? middle(own(two[0][0], two[0][1]), own(two[1][0], two[1][1])) - far(i, j) : 0;
    const of = (gap: typeof level) => (two ? (gap(two[0][0], two[0][1]) + gap(two[1][0], two[1][1])) / 2 : gap(i, j));
    expect(Math.abs(here.first - first)).toBeLessThan(0.004);
    // (the third is only for those that lie between one border and the other)
    const corners = i === j && (i === 1 || i === 11);
    expect(Math.abs(here.second + (corners ? here.third : 0) - of(upright) - of(level))).toBeLessThan(0.004);
    if (corners) expect(Math.abs(here.third - of(level))).toBeLessThan(0.004);
    if (here.second) handed++;
  }
  expect(handed).toBeGreaterThan(20);
});
