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

// A world that gives the slope of its relief (`leans`) is not asked for its height, and the other way about: whatever
// were said the wrong way would be gone from the picture, and nothing would tell.
it('asks the ground of each world for its relief in the way that it gives it', () => {
  for (const world of worlds as { leans?: boolean; surface: string }[]) {
    expect(/\bk\.bump\b/.test(world.surface) && !!world.leans).toBe(false);
    expect(/\bk\.leans \+=|\bleant\(/.test(world.surface)).toBe(!!world.leans);
    const [, ground] = (programsOf(world) as Record<string, string[]>).ground, main = ground.slice(ground.lastIndexOf('vec3 up = turn * s.up, from = -eye;'));
    expect(/\bk\.leans\b/.test(main)).toBe(!!world.leans);
    expect(/\bk\.bump\b/.test(main)).toBe(!world.leans);
  }
});

// Phones link a program only if both of its shaders give a uniform the same precision.
// Desktop drivers let it pass, so nothing on a desk would show it.
it('reads textures with high precision in every shader of EPHEMERIS', () => {
  expect(programs.length).toBeGreaterThan(150);
  const low = programs.filter(([, texts]) => texts.some((text) => /uniform sampler2D\b/.test(text) && !/precision highp sampler2D;/.test(text)));
  expect(low.map(([name]) => name)).toEqual([]);
});

// The lane between the slabs is open by the sum in src/deep.blood; where they are drawn is by the shader's. How much
// of a slab goes to the side follows from how the shader leans it there.
it('sets a slab as far aside as it reaches, in the rules and in its shader', () => {
  const rules = readFileSync('games/ephemeris/src/deep.blood', 'utf8'), number = (text: string, of: RegExp) => Number(of.exec(text)?.[1]);
  const wide = number(rules, /const SLAB_WIDE: f64 = ([\d.]+)/), deep = number(rules, /const SLAB_DEEP: f64 = ([\d.]+)/);
  const [, side, along] = (/look = -across \* side \* ([\d.]+) - home \* ([\d.]+)/.exec(SPACE.slab[0]) ?? []).map(Number), long = Math.hypot(side, along);
  // (rounded up, by less than a thousandth: half of it is on each side of its middle)
  for (const [share, half] of [[wide, along / long / 2], [deep, side / long / 2]]) {
    expect(share).toBeGreaterThanOrEqual(half);
    expect(share - half).toBeLessThan(0.001);
  }
  expect(rules).toMatch(/fn slab_half\(.*max\(0\.5 \* wide, SLAB_WIDE \* wide \+ SLAB_DEEP \* deep\)/);
  const drawn = /max\(size\.x \* \.5, ([\d.]+) \* size\.x \+ ([\d.]+) \* size\.z\)/.exec(SPACE.slab[0]);
  expect(drawn?.slice(1).map(Number)).toEqual([wide, deep]);
});
