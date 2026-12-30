// Phones link a program only if both of its shaders give a uniform the same precision.
// Desktop drivers let it pass, so nothing on a desk would show it.
import { expect, it } from 'vitest';
import { SOURCES as SPACE } from '../../public/arcade/ephemeris/shaders/space.js';
import { SOURCES as HOLE } from '../../public/arcade/ephemeris/shaders/hole.js';
import { programsOf } from '../../public/arcade/ephemeris/shaders/world.js';
import { worlds } from '../../public/arcade/ephemeris/worlds/index.js';

it('reads textures with high precision in every shader of EPHEMERIS', () => {
  const programs: [string, string[]][] = [
    ...Object.entries<string[]>({ ...SPACE, ...HOLE }),
    ...worlds.flatMap((world: object, kind: number) =>
      Object.entries<string[]>(programsOf(world)).map(([name, texts]): [string, string[]] => [`${name}:${kind}`, texts])),
  ];
  expect(programs.length).toBeGreaterThan(150);
  const low = programs.filter(([, texts]) => texts.some((text) => /uniform sampler2D\b/.test(text) && !/precision highp sampler2D;/.test(text)));
  expect(low.map(([name]) => name)).toEqual([]);
});
