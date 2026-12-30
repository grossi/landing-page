// What a player has: a real window, as sharp as their screen, the governor at work, and
// a hand on the keys. Says of each way of flying how long its frames take, how many are
// late and what was going on in those, and what the governor makes of it.
//   node tools/live.mjs [--root DIR] [--size 1470x830] [--density 2] [--seconds 7] [--slow 1] [--log FILE] [--window] [way ...]
// Ways: title, loop, orbit, and for each world 0 to 6 `down 3`, `low 3`, `turn 3`.
// `--root` flies another copy of the game, `--window` shows it on the screen. `--slow 2`
// draws each picture twice, for a chip half as fast as this one: an M2 takes about two and
// a half times as long as an M4. `--log` keeps every frame's times, to try a governor on.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';
import { turn } from './turn.mjs';

const args = process.argv.slice(2), option = (name, usual) => { const i = args.indexOf(name); return i < 0 ? usual : args.splice(i, 2)[1]; };
const root = resolve(option('--root', fileURLToPath(new URL('..', import.meta.url)))), [width, height] = option('--size', '1470x830').split('x').map(Number);
const density = Number(option('--density', 2)), seconds = Number(option('--seconds', 7)), slow = Number(option('--slow', 1)), log = option('--log', null), kept = {}, shown = args.includes('--window') && args.splice(args.indexOf('--window'), 1);
const NAMES = ['ALKMIR-1', 'CALRHO-2', 'IMBORA-3', 'ZEPHVEL-4', 'TAUALK-5', 'MIRKHE-6', 'ORACAL-7'];
const ways = args.length ? args : ['title', 'loop', 'orbit', 'down 5', 'low 5', 'turn 5'];
await turn(2);
const server = spawn(process.execPath, [join(root, 'serve.mjs'), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
const url = await new Promise((r) => server.stdout.once('data', (d) => r(String(d).trim())));
const browser = await launch([], !!shown);
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: density });
page.on('pageerror', (e) => { console.log(String(e).slice(0, 900)); process.exit(1); });
await page.addInitScript(() => {
  // what each frame did: ms of work by its name, and since when
  const log = (window.__log = { beats: [], sharp: [], doing: [], took: [], long: [] });
  let last = 0, now = {};
  window.__did = (what, ms) => { now[what] = (now[what] ?? 0) + ms; };
  const beat = (t) => {
    const b = window.__EPHEMERIS_BLOOD;
    if (last) { log.beats.push(t - last); log.sharp.push(b?.pace.level.ratio ?? 0); log.doing.push(now); log.took.push(b?.renderer.took ?? null); }
    now = {};
    last = t;
    requestAnimationFrame(beat);
  };
  requestAnimationFrame(beat);
  try {
    new PerformanceObserver((list) => { for (const e of list.getEntries()) log.long.push({ ms: e.duration, blocked: e.blockingDuration, style: e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0, by: e.scripts.map((s) => `${s.invoker} ${s.duration.toFixed(0)}`).join(', ') }); }).observe({ type: 'long-animation-frame' });
  } catch { /* not told */ }
});
const opened = performance.now();
await page.goto(`${url}?seed=20261127`);
await page.waitForSelector('.eph-page[data-drawn=true]', { timeout: 60000 });
await page.evaluate((slow) => {
  const { renderer: r } = window.__EPHEMERIS_BLOOD;
  if (slow > 1) {
    // (one reading of the GPU's clock over all of them)
    const draw = r.render, { gl } = r;
    r.render = (d, n, now) => {
      let open = null;
      gl.endQuery = (what) => { open = what; };
      draw(d, n, now);
      for (let i = 1; i < slow; i++) draw(d, n, { ...now, frame: 1 });
      delete gl.endQuery;
      if (open !== null) gl.endQuery(open);
    };
  }
  for (const name of ['render', 'tile', 'stitch', 'nearBlock', 'skinFace', 'skinDone', 'kitMesh', 'upload', 'warm']) {
    const own = r[name];
    r[name] = (...a) => { const t = performance.now(), out = own(...a); window.__did(name, performance.now() - t); return out; };
  }
}, slow);
const clear = () => page.evaluate(() => { for (const list of Object.values(window.__log)) list.length = 0; });
/** Starts a drift, and puts the ship so many radii from a world, looking at it. */
const warp = (world, away) => page.evaluate(([name, away]) => {
  const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b;
  e.eph_start(game, 1, -1);
  b.step(0);
  const p = JSON.parse(b.text(4)).find((q) => q.name === name), n = Math.hypot(p.x, p.y, p.z), k = 1 - (p.radius * away) / n;
  e.eph_warp(game, p.x * k, p.y * k + p.radius * 0.5, p.z * k, p.x, p.y, p.z);
}, [NAMES[world], away]);
const land = (world) => page.evaluate((k) => { const b = window.__EPHEMERIS_BLOOD; b.exports.eph_start(b.game, 1, k); b.step(0); }, world);
const wait = (s) => page.waitForTimeout(s * 1000);
const FLY = {
  async title() { await wait(seconds); },
  async loop() { await page.click('#begin'); await page.waitForFunction(() => document.getElementById('loading').dataset.open === 'false', null, { timeout: 60000 }); await clear(); await page.keyboard.down('Space'); await wait(seconds); await page.keyboard.up('Space'); },
  async orbit() { await warp(6, 2.4); await clear(); await page.keyboard.down('KeyD'); await wait(seconds); await page.keyboard.up('KeyD'); },
  async down(world) { await warp(world, 2.1); await clear(); await page.keyboard.down('Space'); await wait(seconds * 1.6); await page.keyboard.up('Space'); },
  async low(world) { await land(world); await clear(); await page.keyboard.down('Space'); await wait(seconds); await page.keyboard.up('Space'); },
  async turn(world) { await land(world); await clear(); for (const key of ['KeyA', 'KeyD']) { await page.keyboard.down(key); await wait(seconds / 2); await page.keyboard.up(key); } },
};
const at = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(q * list.length))] ?? 0;
console.log(`first picture after ${((performance.now() - opened) / 1000).toFixed(1)} s; ${width}x${height} at ${density}${slow > 1 ? `, each picture drawn ${slow} times` : ''}`);
for (const way of ways) {
  const [how, world] = way.split(' ');
  await clear();
  if (how !== 'title' && how !== 'loop') await page.waitForFunction(() => window.__EPHEMERIS_BLOOD.renderer.has(), null, { timeout: 60000 });
  await FLY[how](Number(world));
  const { beats, sharp, doing, took, long } = await page.evaluate(() => window.__log);
  kept[way] = { beats, took, sharp };
  const due = Math.max(16.7, at(beats, 0.2)), late = beats.map((v, i) => [v, i]).filter(([v]) => v > due * 1.5), changes = sharp.filter((v, i) => i && v !== sharp[i - 1]).length;
  // (while the GPU is behind, or a new size waits for it, a frame shows the last picture again)
  const left = doing.filter((d) => d.render === undefined).length;
  const settled = sharp.findLastIndex((v, i) => i && v !== sharp[i - 1]), sum = beats.reduce((a, b) => a + b, 0);
  console.log(`${way.padEnd(8)} ${(1000 * beats.length / sum).toFixed(0).padStart(3)} fps, 99% ${at(beats, 0.99).toFixed(0)} ms, worst ${Math.max(...beats).toFixed(0)}, late ${late.length} of ${beats.length}${left ? `, ${left} pictures left out` : ''}; GPU ${at(took.filter(Boolean), 0.5).toFixed(1)} ms, 95% ${at(took.filter(Boolean), 0.95).toFixed(1)}; ${sharp.at(-1).toFixed(2)} pixels to a point after ${changes} changes${changes ? `, the last at ${(beats.slice(0, settled).reduce((a, b) => a + b, 0) / 1000).toFixed(1)} s (${[...new Set(sharp.map((v) => v.toFixed(2)))].join(' ')})` : ''}`);
  // what the page did in the late ones and the one before each, against what it does in any
  const work = (list) => { const sums = {}; for (const d of list) for (const [k, v] of Object.entries(d)) sums[k] = (sums[k] ?? 0) + v; return Object.entries(sums).map(([k, v]) => [k, v / list.length]).filter(([, v]) => v > 0.15).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '); };
  if (late.length) console.log(`         late: ${late.slice(0, 14).map(([v, i]) => `${v.toFixed(0)}@${(beats.slice(0, i).reduce((a, b) => a + b, 0) / 1000).toFixed(1)}`).join(' ')}\n         ms of work in those: ${work(late.flatMap(([, i]) => [doing[i], doing[i - 1] ?? {}])) || 'none'}; in any: ${work(doing)}`);
  if (long.length) console.log(`         long: ${long.sort((a, b) => b.ms - a.ms).slice(0, 4).map((l) => `${l.ms.toFixed(0)} ms (${l.by || 'no script'}; from layout on ${l.style.toFixed(0)})`).join('; ')}`);
}
if (log) writeFileSync(log, JSON.stringify(kept));
await browser.close();
server.kill();
process.exit(0);
