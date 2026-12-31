// The halls of the bare planets (src/worlds/7_halls.blood), from outside and from inside:
//   node tools/halls.mjs OUT_DIR [--day 20261231] [--night] [--which 0] [--views far,over,...] [sort ...]
// Writes SORT-VIEW.jpg. A view is an eye and what it looks at, in the measure of the hall's model; null is the sun.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openGame, serve } from './browser.mjs';
import { args, flag, option } from './common.mjs';
import { near } from './planets.mjs';
import { goThere } from './scenes.mjs';
import { turn } from './turn.mjs';
import { ripe } from './views.mjs';

/** The crop that the halls of a sort are. */
export const HALL_CROP = { 12: 2, 13: 2, 14: 2, 15: 4 };
const VIEWS = {
  12: { far: [[0, 0.5, 3.4], [0, 0, 0]], outside: [[0, 0.45, 1.7], [0, 0, 0]], over: [[0.1, 0.85, 0.6], [0.12, 0, 0]], door: [[0.12, 0.3, 0.12], [0.12, -0.4, -0.1]], in: [[0.1, -0.22, 0.42], [0.1, -0.2, -0.4]], aside: [[0, -0.25, 0], [0.5, -0.12, 0.3]], up: [[0, -0.55, 0.32], [0.12, 0.2, -0.05]], sun: [[0.3, -0.25, 0.3], null] },
  13: { far: [[1.6, 0.6, 3.6], [0, 0.2, 0]], outside: [[0.8, 0.4, 2], [0, 0.2, 0]], door: [[0, 0.22, 1.35], [0, 0.22, 0]], in: [[0, 0.22, 0.6], [0, 0.24, -0.6]], aside: [[0, 0.22, 0], [0.5, 0.2, 0.2]], up: [[0, 0.12, 0.2], [0.02, 0.6, -0.25]], sun: [[0, 0.2, 0], null] },
  14: { far: [[1, 1, 4.5], [0, 0.6, 0]], outside: [[0.6, 0.6, 2.3], [0, 0.6, 0]], door: [[0, 0.65, 1.5], [0, 0.62, 0]], in: [[0, 0.7, 0.5], [0, 0.62, -0.6]], aside: [[0, 0.7, 0], [0.7, 0.8, -0.2]], up: [[0, 0.45, 0.3], [0, 1.4, -0.2]], sun: [[0, 0.62, 0], null] },
  15: { far: [[1.4, 0.5, 3.6], [0, 0.15, 0]], outside: [[0.7, 0.35, 2.1], [0, 0.15, 0]], door: [[0, 0.16, 1.7], [0, 0.16, 0]], in: [[0, 0.16, 0.8], [0, 0.17, -0.6]], aside: [[0, 0.16, 0], [0.4, 0.2, -0.3]], up: [[0, 0.1, 0.3], [0, 0.36, -0.1]], sun: [[0, 0.13, 0.1], null] },
};
const day = option('--day', '20261231'), night = flag('--night'), which = Number(option('--which', 0)), size = option('--size', '1280x720').split('x').map(Number), views = option('--views', ''), [out, ...only] = args, sorts = only.length ? only.map(Number) : [12, 13, 14, 15], all = near(day, 5);
mkdirSync(out, { recursive: true });
await turn(1);
const browser = await launch(), url = await serve();
await Promise.all(sorts.map(async (sort) => {
  const p = all.find((q) => q.make === 7 + 16 * sort), page = await openGame(browser, url, { size, seed: day, ready: null });
  await page.addStyleTag({ content: '.eph-flight, .eph-menu, .eph-shade, .eph-loading { display: none !important; }' });
  const it = await goThere(page, p, { sort, night, hall: HALL_CROP[sort], which });
  if (!it) { console.log(`sort ${sort}: no hall near`); return; }
  for (const [name, [eye, to]] of Object.entries(VIEWS[sort])) {
    if (views && !views.split(',').includes(name)) continue;
    await page.evaluate(([eye, to]) => { const b = window.__EPHEMERIS_BLOOD; for (let i = 0; i < 4; i++) { window.within(eye, to ?? window.sunward(eye)); b.fly(60, [0, 0, 0, 1], { each: 20 }); } }, [eye, to]);
    await ripe(page).catch(() => console.log('not all there'));
    const u = await page.evaluate(([eye, to]) => { const b = window.__EPHEMERIS_BLOOD; window.within(eye, to ?? window.sunward(eye)); b.fly(8, [0, 0, 0, 1], { each: 2 }); b.step(0); return document.getElementById('view').toDataURL('image/jpeg', 0.9); }, [eye, to]);
    writeFileSync(`${out}/${sort}-${name}.jpg`, Buffer.from(u.split(',')[1], 'base64'));
  }
  console.log(`sort ${sort}: ${p.name}, ${p.radius.toFixed(0)} km, ${it.n} halls within some 700 km, this one ${it.off.toFixed(0)} km off, one unit is ${it.wide.toFixed(1)} km`);
}));
await browser.close();
process.exit(0);
