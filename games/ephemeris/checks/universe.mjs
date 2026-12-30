// The universe must stay where it is: the same names, places, sizes and seeds
// in every sector, whatever they come to look like.
//   node checks/universe.mjs [--record]
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { finish, flag, say } from '../tools/common.mjs';
import { e, seedOf, string } from './core.mjs';

const file = new URL('./universe.json', import.meta.url), now = {};
const tidy = (v) => (typeof v === 'number' ? Number(v.toPrecision(9)) : v);
for (const day of ['20261127', 'khevel']) {
  for (let x = -5; x <= 5; x++) for (let y = -1; y <= 1; y++) for (let z = -5; z <= 5; z++) {
    const cell = JSON.parse(string((p, n) => e.eph_cell(seedOf(day), x, y, z, p, n)), (_, v) => tidy(v));
    now[`${day} ${x},${y},${z} ${cell.name}`] = createHash('sha1').update(JSON.stringify(cell)).digest('hex').slice(0, 10);
  }
}
if (flag('--record')) {
  writeFileSync(file, `${JSON.stringify(now, null, 1)}\n`);
  console.log(`recorded ${Object.keys(now).length} sectors`);
} else {
  const then = JSON.parse(readFileSync(file)), moved = Object.keys(then).filter((k) => then[k] !== now[k]);
  say(!moved.length, moved.length ? `${moved.length} sectors have changed, such as ${moved.slice(0, 3).join('; ')}` : `${Object.keys(now).length} sectors are where they were`);
  finish();
}
