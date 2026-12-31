// What happens by itself on the bare planets: the nearest place of a sort, filmed through one round.
//   node tools/events.mjs OUT_DIR [--day 20261231] [--night] [--far 34] [--high 7] [--shots 8] [--every 60] [sort ...]
// A sort is one that something happens on: 0 1 2 8 9 15 (src/worlds/7_events.blood). `--far` and `--high` are where the ship
// is, km from the place and over it; `--every` the seconds that the pictures are spread over.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openGame, serve } from './browser.mjs';
import { args, flag, option } from './common.mjs';
import { near } from './planets.mjs';
import { goThere } from './scenes.mjs';
import { turn } from './turn.mjs';
import { ripe } from './views.mjs';

const day = option('--day', '20261231'), night = flag('--night'), far = Number(option('--far', 34)), high = Number(option('--high', 7)), shots = Number(option('--shots', 8)), every = Number(option('--every', 60)), size = option('--size', '1280x720').split('x').map(Number);
const [out, ...only] = args, all = near(day, 4), sorts = only.length ? only.map(Number) : [0, 1, 2, 8, 9, 15];
mkdirSync(out, { recursive: true });
await turn(1);
const browser = await launch(), url = await serve();
async function film(sort) {
  const p = all.find((q) => q.make === 7 + 16 * sort) ?? all.find((q) => q.sort === `sort${String(sort).padStart(2, '0')}`);
  const page = await openGame(browser, url, { size, seed: day, ready: null });
  const found = await goThere(page, p, { sort, night, far, high });
  if (!found) { console.log(`sort ${sort}: nowhere near`); return; }
  await ripe(page).catch(() => console.log('not all there'));
  for (let i = 0; i < shots; i++) {
    const u = await page.evaluate((s) => { const b = window.__EPHEMERIS_BLOOD; if (s > 0) b.fly(Math.round(s * 60), [0, 0, 0, 1], { each: 60 }); window.there(); b.fly(2, [0, 0, 0, 1], { each: 1 }); b.step(0); return document.getElementById('view').toDataURL('image/jpeg', 0.88); }, i ? every / shots : 0);
    writeFileSync(`${out}/${String(sort).padStart(2, '0')}-${i}.jpg`, Buffer.from(u.split(',')[1], 'base64'));
  }
  console.log(`sort ${sort}: ${found.name}, ${found.radius.toFixed(0)} km, ${found.n} places in sight`);
  await page.context().close();
}
for (let i = 0; i < sorts.length; i += 3) await Promise.all(sorts.slice(i, i + 3).map(film));
await browser.close();
process.exit(0);
