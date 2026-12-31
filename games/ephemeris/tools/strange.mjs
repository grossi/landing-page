// Pictures of the planets beyond home, by what they are: from orbit, on the way down, and
// low over the ground.
//   node tools/strange.mjs OUT_DIR [--day 20261231] [--size 1920x1080] [--each 1] [--views orbit,down,low,near] [sort ...]
//   node tools/strange.mjs OUT_DIR --nearest 16       those nearest home instead, in their order
//   ... --views edge14,edge20,edge30             the edge of each against the sky, without the ship
//   node tools/strange.mjs OUT_DIR --marks --views mark20,marked,marklow,markin,cliff [basin rift peak half crown tower meet, or a pair: pair07]   landmarks
//   ... --root FOLDER                                 as another copy of the game draws them
// A sort is a number (src/worlds/7_strange.blood); like1, like2, like3, like6 and giant are the rest. A planet's own name will do too,
// though more than one may have it, and like1.2 or giant.5 is one of that form.
// `--each` is how many planets of each. Where a planet is seen from hangs on nothing but its place.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openGame, serve } from './browser.mjs';
import { args, flag, option } from './common.mjs';
import { MARKS, near, sortName } from './planets.mjs';
import { turn } from './turn.mjs';
import { ripe, stand } from './views.mjs';

const day = option('--day', '20261231'), size = option('--size', '1920x1080').split('x').map(Number), each = Number(option('--each', 1)), nearest = Number(option('--nearest', 0));
const views = option('--views', 'orbit,down,low,near').split(','), jpeg = flag('--jpeg'), marks = flag('--marks'), root = option('--root'), [out, ...only] = args;
if (!out) throw new Error('usage: node tools/strange.mjs OUT_DIR [sort ...]');
mkdirSync(out, { recursive: true });
const all = near(day, only.some((o) => /^[A-Z]/.test(o)) ? 6 : 4), want = [], done = new Set();
if (marks) for (const mark of only.length ? only : MARKS.slice(1)) want.push(...all.filter((p) => (p.mark === mark || p.sort === mark) && p.mark !== 'none' && !(done.has(p.sort + mark)) && done.add(p.sort + mark)).map((p) => ({ ...p, file: `${mark}-${p.sort}` })));
else if (nearest) want.push(...all.slice(0, nearest).map((p, i) => ({ ...p, file: `${String(i).padStart(2, '0')}${root ? '' : `-${p.sort}`}` })));
else for (const sort of only.length ? only.map(sortName) : [...new Set(all.map((p) => p.sort))].sort()) want.push(...all.filter((p) => p.sort === sort || p.name === sort || (p.make % 16 !== 7 && `${p.sort}.${(p.make >> 4) % 8}` === sort)).slice(0, each).map((p, i) => ({ ...p, file: `${sort}-${i}` })));
await turn(1);
const url = await serve(root), browser = await launch();
const queue = [...want], lit = {};
/** One page that goes from planet to planet. */
async function tour() {
  const page = await openGame(browser, url, { size, seed: day, trouble: (t) => { console.log('page:', t.slice(0, 1500)); process.exit(1); }, ready: null });
  await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.renderer, null, { timeout: 60000 });
  await page.addStyleTag({ content: '.eph-flight, .eph-menu, .eph-shade, .eph-loading { display: none !important; }' });
  await page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD; b.stop(); b.pin(1); b.exports.eph_start(b.game, -1); });
  for (let p = queue.shift(); p; p = queue.shift()) {
    // (of a landmark `each` that lie by day)
    if ((lit[p.mark] ?? 0) >= each && marks) continue;
    let seen = false;
    for (const view of views) {
      const found = await stand(page, p, view);
      if (!found) { if (marks) break; console.log(`${p.file} ${view}: not there, or by night`); continue; }
      seen = true;
      // (of an edge nothing may hide a part)
      await page.evaluate((hide) => {
        const r = window.__EPHEMERIS_BLOOD.renderer, draw = (r.whole ??= r.render), SHIP = [30, 31, 32], STRIDE = 112;
        r.render = !hide ? draw : (d, n, s) => { const kept = new Float32Array(d.length); let k = 0; for (let i = 0; i < n * STRIDE; i += STRIDE) if (!SHIP.includes(d[i])) kept.set(d.subarray(i, i + STRIDE), k++ * STRIDE); draw(kept, k, s); };
      }, view.startsWith('edge'));
      await ripe(page).catch(() => console.log(`${p.file} ${view}: not all there`));
      await page.waitForTimeout(700);
      await page.evaluate(() => window.__EPHEMERIS_BLOOD.step(0));
      const url_ = await page.evaluate((jpeg) => { const b = window.__EPHEMERIS_BLOOD; b.step(0); return document.getElementById('view').toDataURL(jpeg ? 'image/jpeg' : 'image/png', 0.9); }, jpeg);
      writeFileSync(`${out}/${p.file}-${view}.${jpeg ? 'jpg' : 'png'}`, Buffer.from(url_.split(',')[1], 'base64'));
    }
    if (!seen) continue;
    lit[p.mark] = (lit[p.mark] ?? 0) + 1;
    console.log(`${p.file}: ${p.name}, ${Math.round(p.radius)} km, ${p.mark}, ${p.sky}`);
  }
  await page.context().close();
}
await Promise.all(Array.from({ length: Math.min(2, want.length) }, tour));
await browser.close();
process.exit(0);
