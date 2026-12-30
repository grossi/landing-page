// What the Blood of EPHEMERIS and its page tell each other by position is written on
// both sides. This reads the sources, and compares.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { HEAD, KIT, PLANET, PROGRAM, STRIDE, TILE_SLOTS } from '../../public/arcade/ephemeris/layout.js';

const src = new URL('../../games/ephemeris/src/', import.meta.url);
const blood = readdirSync(src).filter((file) => file.endsWith('.blood')).map((file) => readFileSync(new URL(file, src), 'utf8')).join('\n');
const constant = (name: string) => Number(new RegExp(`^(?:pub )?const ${name}: \\w+ = (\\d+)$`, 'm').exec(blood)?.[1]);

it('numbers the programs as the game does', () => {
  const here = Object.fromEntries(Object.keys(PROGRAM).map((name) => [name, constant(`P_${name}`)]));
  expect(here).toEqual(PROGRAM);
});

it('has the sizes of the game', () => {
  expect([constant('DRAW_FLOATS'), constant('TILE_SLOTS'), constant('M_KIT'), constant('KIT_ROOM')]).toEqual([STRIDE, TILE_SLOTS, KIT.FIRST, KIT.ROOM]);
});

it('finds in a draw what the game puts there', () => {
  // (each line of `ground_extra` that says which number it is)
  for (const [name, value] of Object.entries({ kind: 'gr.kind', seed: 'gr.number', radius: 'b.radius', unit: 'gr.scale', stretch: 'gr.stretch', level: 'flood.level' }))
    expect(blood, name).toContain(`e[${PLANET[name as keyof typeof PLANET] - 28}] = ${value}.to_f32()`);
  expect(HEAD.alpha + 1).toBe(28);
});
