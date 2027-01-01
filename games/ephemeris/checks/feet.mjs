// What stands on a planet stands on the ground, and does not hang over the edge of a cliff: no boulders beside a wall, nor on a needle of rock. (Over moons `moons` looks at every foot.)
// Of what is large enough for one to see it, on one planet of each sort near home and on likes of worlds 1 and 2, fewer than one in a hundred hang by more than half a kilometer, and a
// sixth of their height. Not asked: home's own worlds and the likes of world 3, where things stand out of walls; what the land is made round (`Seat`); and caps that lie on the tables of
// canyons (sort 7), which reach over their edge, and nobody sees that.
//   node checks/feet.mjs [sort01 | like1 ...] [--day 20270102]      (about a minute)
import { args, finish, option, say } from '../tools/common.mjs';
import { feetOf } from '../tools/feet.mjs';
import { near } from '../tools/planets.mjs';

const day = option('--day', '20270102'), all = near(day, 3).filter((p) => p.make % 16 !== 8 && !/^like[36]/.test(p.sort)), had = new Map();
for (const p of all) { const n = had.get(p.sort) ?? 0; if (args.length ? args.includes(p.sort) : n < (/^like/.test(p.sort) ? 3 : 1)) had.set(p.sort, n + 1); else continue;
  const { things, free } = feetOf(p, p.dealt, { places: 4 }), asked = things.filter((t) => !t.seated && (t.foot > 0.4 || t.tall > 0.9) && !(p.sort === 'sort07' && t.tall < 0.4 * t.foot)), off = asked.map((t) => [t.hangs(true), t.tall]).filter(([h, tall]) => h > Math.max(0.5, tall / 6)), worst = Math.max(0, ...off.map(([h]) => h));
  free();
  if (asked.length) say(off.length <= Math.max(1, asked.length / 100), `${p.name}, ${p.sort}: of ${asked.length} large things ${off.length} hang over an edge${off.length ? `, the worst by ${worst.toFixed(1)} km` : ''}`);
}
say(had.size > (args.length ? 0 : 20), `${had.size} sorts of planets were looked at`);
finish();
