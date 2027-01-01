// The universe must stay where it is: the same names, places, sizes and seeds
// in every sector, whatever they come to look like. The moons of planets beyond home may
// change their size and way, but not their names or how many there are: a flight that is kept
// counts on the list. Those have a record of their own, and a change of it is said apart.
// (the one moon a day that has a ground has a seed too, and is in that record with it)
//   node checks/universe.mjs [--record]
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { finish, flag, say } from '../tools/common.mjs';
import { e, seedOf, string } from './core.mjs';

const file = new URL('./universe.json', import.meta.url), now = {}, moons = {};
const tidy = (v) => (typeof v === 'number' ? Number(v.toPrecision(9)) : v);
for (const day of ['20261127', 'khevel']) {
  for (let x = -5; x <= 5; x++) for (let y = -1; y <= 1; y++) for (let z = -5; z <= 5; z++) {
    const cell = JSON.parse(string((p, n) => e.eph_cell(seedOf(day), x, y, z, p, n)), (_, v) => tidy(v));
    const key = `${day} ${x},${y},${z} ${cell.name}`, hash = (v) => createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 10), isMoon = (p) => / · \d+$/.test(p.name);
    now[key] = hash({ ...cell, pois: cell.pois.map((p) => (isMoon(p) ? { name: p.name } : p)) });
    if (cell.pois.some(isMoon)) moons[key] = hash(cell.pois.filter(isMoon));
  }
}
if (flag('--record')) {
  writeFileSync(file, `${JSON.stringify({ sectors: now, moons }, null, 1)}\n`);
  console.log(`recorded ${Object.keys(now).length} sectors`);
} else {
  const then = JSON.parse(readFileSync(file)), other = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]), moved = other(then.sectors, now), gone = other(then.moons, moons);
  say(!moved.length, moved.length ? `${moved.length} sectors have changed, such as ${moved.slice(0, 3).join('; ')}` : `${Object.keys(now).length} sectors are where they were`);
  say(!gone.length, gone.length ? `the moons of ${gone.length} sectors have changed, such as those of ${gone.slice(0, 3).join('; ')}` : `and the moons of ${Object.keys(moons).length} of them`);
  finish();
}
