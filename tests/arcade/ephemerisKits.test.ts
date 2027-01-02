import { expect, it } from 'vitest';
import { createKits, createLooks } from '../../public/arcade/ephemeris/kits.js';
import { HEAD, KIT, PLANET, PROGRAM, STRIDE } from '../../public/arcade/ephemeris/layout.js';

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

it('has a piece of a long thing there as much as its planet says, and eases in all else that is new', () => {
  const mesh = KIT.FIRST + 20 * KIT.ROOM + 512 + 112 * 4;
  const looks = createLooks(new Map([[mesh, { born: 0, reach: 1, cell: 0 }]]));
  const scene = { now: 0, lens: [1, 1.8, 0, 0], view: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
  /** How much of it is drawn in the frame it is first told of. */
  const first = (now: number, alpha: number, own: number) => {
    const draw = new Float32Array(STRIDE);
    draw[0] = PROGRAM.SCENERY; draw[HEAD.mesh] = mesh; draw[HEAD.alpha] = alpha; draw[PLANET.unit] = 1; draw[PLANET.params + 2] = own;
    for (const axis of [0, 5, 10]) draw[HEAD.model + axis] = 1;
    draw[HEAD.place + 2] = -5;
    const { list, count } = looks.unfold(draw, 1, { ...scene, now }, 1080);
    return count ? list[HEAD.alpha] : 0;
  };
  looks.unfold(new Float32Array(STRIDE), 0, scene, 1080);
  expect(first(10, 0.6, 1)).toBeCloseTo(0.6);
  expect(first(20, 0.6, 0)).toBeLessThan(0.01);
});

it.each([
  ['each piece of a row on a bare planet', KIT.FIRST + 20 * KIT.ROOM + 512 + 117 * 4, 27, [148, 124, 100]],
  ['each of two like arches on a Sea', KIT.FIRST + SEA * KIT.ROOM + 512 + 124 * 4, 222, [350, 160]],
  ['each of two like pillars under the clouds of a giant', KIT.FIRST + 8 * KIT.ROOM + 512 + 112 * 4, 130, [180, 90]],
])('knows %s by its place, so that none goes out when another comes onto the list before it', (_, mesh, reach, stand) => {
  const looks = createLooks(new Map([[mesh, { born: 0, reach, cell: 0 }]]));
  /** How much is drawn of each that stands so far off: nearer to each other than one of them reaches. */
  const drawn = (now: number, far: number[]) => {
    const list = new Float32Array(far.length * STRIDE);
    far.forEach((z, i) => {
      const at = i * STRIDE;
      list[at] = PROGRAM.SCENERY; list[at + HEAD.mesh] = mesh; list[at + HEAD.alpha] = 1; list[at + PLANET.unit] = 1; list[at + PLANET.params + 2] = 1;
      for (const axis of [0, 5, 10]) list[at + HEAD.model + axis] = 1;
      list[at + HEAD.place + 2] = -z;
    });
    const out = looks.unfold(list, far.length, { now, lens: [1, 1.8, 0, 0], view: [1, 0, 0, 0, 1, 0, 0, 0, 1] }, 1080);
    return Array.from({ length: out.count }, (_, i) => [-out.list[i * STRIDE + HEAD.place + 2], out.list[i * STRIDE + HEAD.alpha]]);
  };
  for (let i = 0; i <= 60; i++) drawn(10 + i / 60, stand.slice(1));
  const now = new Map(drawn(11 + 1 / 60, stand) as [number, number][]);
  for (const z of stand.slice(1)) expect(now.get(z)).toBeCloseTo(1);
});

it('waits for the models of a bare planet that a flight goes on over, which has one of many kits', () => {
  const asked: number[] = [], BARE = 7, kit = 23;
  const kits = createKits({ ask: (kind: number) => { asked.push(kind); }, renderer: () => ({ kitMesh() {}, kitDrop() {} }) });
  kits.hurry(BARE);
  kits.turn([{ kind: 8, kit: 8, pixels: 40 }, { kind: BARE, kit, pixels: 30 }], performance.now() / 1000);
  expect(asked).toContain(kit);
  expect(kits.waits).toBe(true);
});
