import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { SOURCES as SPACE } from '../../public/arcade/ephemeris/shaders/space.js';
import { SOURCES as HOLE } from '../../public/arcade/ephemeris/shaders/hole.js';
import { programsOf } from '../../public/arcade/ephemeris/shaders/world.js';
import { worlds } from '../../public/arcade/ephemeris/worlds/index.js';

const programs: [string, string[]][] = [
  ...Object.entries<string[]>({ ...SPACE, ...HOLE }),
  ...worlds.flatMap((world: object, kind: number) =>
    Object.entries<string[]>(programsOf(world)).map(([name, texts]): [string, string[]] => [`${name}:${kind}`, texts])),
];

// A card may work out beforehand what hangs on uniforms alone, by another sine than its
// own, and do so in one frame and not in the next. `fract(sin(x) * 43758.5)` is then
// another number altogether: a giant changed its colors and bands while one looked at it.
// What a thing chooses for itself is drawn in whole numbers, in Blood or by `roll`.
it('draws no number of a planet or a star from a sine', () => {
  const own = String.raw`(seed|own\[|told\[|params\[|signals\[)`;
  const drawn = new RegExp(String.raw`fract\(sin\([^;]*\b${own}[^;]*43758|\bhash\([^;()]*\b${own}`);
  expect(programs.filter(([, texts]) => texts.some((text) => drawn.test(text))).map(([name]) => name)).toEqual([]);
  // (all that a star's arches are made of hangs on uniforms, by way of other names)
  expect(SPACE.corona[1].replace(/float hash\([^\n]*/, '')).not.toMatch(/\bhash\(/);
});

// Phones link a program only if both of its shaders give a uniform the same precision.
// Desktop drivers let it pass, so nothing on a desk would show it.
it('reads textures with high precision in every shader of EPHEMERIS', () => {
  expect(programs.length).toBeGreaterThan(150);
  const low = programs.filter(([, texts]) => texts.some((text) => /uniform sampler2D\b/.test(text) && !/precision highp sampler2D;/.test(text)));
  expect(low.map(([name]) => name)).toEqual([]);
});

// The lane between the slabs is open by the sum in src/deep.blood; where they are drawn is by the shader's.
it('sets a slab as far aside as the rules do', () => {
  const rule = /fn slab_half\(.*max\(0\.5 \* wide, 0(\.\d+) \* wide \+ 0(\.\d+) \* deep\)/.exec(readFileSync('games/ephemeris/src/deep.blood', 'utf8'));
  const drawn = /max\(size\.x \* \.5, (\.\d+) \* size\.x \+ (\.\d+) \* size\.z\)/.exec(SPACE.slab[0]);
  expect(rule?.slice(1)).toHaveLength(2);
  expect(drawn?.slice(1)).toEqual(rule?.slice(1));
});
