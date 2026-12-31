// What the Blood of EPHEMERIS and its page tell each other by position is written on
// both sides. This reads the sources, and compares.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { KINDS } from '../../public/arcade/ephemeris/kits.js';
import { HEAD, KIT, MESH, PLANET, PROGRAM, STRIDE, TILE_SLOTS } from '../../public/arcade/ephemeris/layout.js';
import { ROWS } from '../../public/arcade/ephemeris/table.js';

const src = new URL('../../games/ephemeris/src/', import.meta.url);
const blood = readdirSync(src).filter((file) => file.endsWith('.blood')).map((file) => readFileSync(new URL(file, src), 'utf8')).join('\n');
const constant = (name: string) => Number(new RegExp(`^(?:pub )?const ${name}: \\w+ = (\\d+)$`, 'm').exec(blood)?.[1]);

it('numbers the programs as the game does', () => {
  const here = Object.fromEntries(Object.keys(PROGRAM).map((name) => [name, constant(`P_${name}`)]));
  expect(here).toEqual(PROGRAM);
  // the renderer knows what to do with each (an effect says it of itself)
  const unknown = Object.entries(PROGRAM).filter(([name, id]) => name !== 'EFFECT' && !(ROWS as object[])[id]);
  expect(unknown).toEqual([]);
});

it('numbers the meshes that it knows as the game does', () => {
  expect(Object.fromEntries(Object.keys(MESH).map((name) => [name, constant(`M_${name}`)]))).toEqual(MESH);
});

it('has the sizes of the game', () => {
  expect([constant('DRAW_FLOATS'), constant('TILE_SLOTS'), constant('M_KIT'), constant('KIT_ROOM')]).toEqual([STRIDE, TILE_SLOTS, KIT.FIRST, KIT.ROOM]);
});

it('has room for the models of every kind, sort, pair of sorts and second family', () => {
  const read = (file: string) => readFileSync(new URL(`worlds/${file}`, src), 'utf8');
  const sorts = Number(/^pub const STRANGE_SORTS: u32 = (\d+)$/m.exec(read('7_strange.blood'))?.[1]), pairs = Number(/^const PAIRS: \[\(u32, u32\); (\d+)\]/m.exec(read('7_meets.blood'))?.[1]);
  const second = Number(/^const SECOND: \[\(u32, u64\); (\d+)\]/m.exec(read('7_second.blood'))?.[1]);
  expect(KINDS).toBe(9 + sorts + pairs + second);
});

it('finds in a draw what the game puts there', () => {
  // (each line of `ground_extra` that says which number it is)
  for (const [name, value] of Object.entries({ kind: 'gr.kind', seed: 'gr.number', radius: 'b.radius', unit: 'gr.scale', stretch: 'gr.stretch', level: 'flood.level' }))
    expect(blood, name).toContain(`e[${PLANET[name as keyof typeof PLANET] - 28}] = ${value}.to_f32()`);
  expect(HEAD.alpha + 1).toBe(28);
});
