import { expect, it } from 'vitest';
import { createKits } from '../../public/arcade/ephemeris/kits.js';
import { KIT } from '../../public/arcade/ephemeris/layout.js';

const SEA = 6, OWN = 9, FIRST = KIT.FIRST + SEA * KIT.ROOM + 512 + 28 * 4;
type Mesh = { id: number; bytes: Uint8Array };

it('has what the likes of a home world alone have, all of it again on a second visit, and none of it at home', () => {
  const have = new Set<number>();
  const asked: number[] = [];
  const kits = createKits({
    ask(kind: number, part: number, done: (meshes: Mesh[]) => void) {
      asked.push(part);
      done(part === OWN && kind === SEA ? [0, 2, 3].map((l) => ({ id: FIRST + l, bytes: new Uint8Array(8) })) : []);
    },
    renderer: () => ({
      kitMesh: (m: Mesh) => have.add(m.id),
      kitDrop: (which: (id: number, coarsest: boolean) => boolean) => { for (const id of [...have]) if (which(id, id === FIRST + 3)) have.delete(id); },
    }),
  });
  const over = (planets: object[]) => { for (let i = 0; i < 90; i++) kits.turn(planets, i / 60); return have.size; };
  const planet = (home: number) => ({ kit: SEA, home, pixels: 300 });

  expect(over([planet(1)])).toBe(0);
  expect(asked).not.toContain(OWN);
  expect(over([])).toBe(0);
  for (let visit = 0; visit < 2; visit++) {
    expect(over([planet(0)])).toBe(3);
    expect(kits.hasAll(planet(0))).toBe(true);
    expect(over([])).toBe(0);
  }
});
