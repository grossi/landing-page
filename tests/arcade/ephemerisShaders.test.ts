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

// The ship over a moon is lit by its planet in Blood (`planet_much`), the ground in the shader
// (`beside`). The places are those of the Blood test, and the sum is the shader's own text.
it('gives the ground of a moon as much of its planet\'s light as the ship', () => {
  const places = [...readFileSync('games/ephemeris/src/worlds/7_strange.blood', 'utf8').split('const SHONE')[1].split('\n]')[0].matchAll(/\(\[(.+?)\], \[(.+?)\], \[(.+?)\], ([\d.]+)\)/g)];
  const shader = readFileSync('public/arcade/ephemeris/worlds/7_strange.js', 'utf8').split('vec3 beside(vec3 n, vec3 up, vec3 shone) {')[1];
  const day = /float day = (.+);/.exec(shader)?.[1], much = /\* 1\.7 \* (.+?) \* max\(0\., \(dot\(n, to\)/.exec(shader)?.[1];
  type V = number[];
  const dot = (a: V, b: V) => a.reduce((s, c, i) => s + c * b[i], 0), unit = (a: V) => a.map((c) => c / Math.sqrt(dot(a, a)));
  const mix = (a: number, b: number, t: number) => a + (b - a) * t, smoothstep = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const sum = new Function('dot', 'mix', 'smoothstep', 'sun', 'up', 'to', `const day = ${day}; return ${much};`);
  expect(places.length).toBe(6);
  for (const [, sun, up, to, told] of places) expect(sum(dot, mix, smoothstep, ...[sun, up, to].map((v) => unit(v.split(',').map(Number))))).toBeCloseTo(Number(told), 3);
});
