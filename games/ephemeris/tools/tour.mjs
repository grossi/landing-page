// Goes everywhere and lists the draws nobody foresaw: a program drawn in a way that
// it was not tried in before is made again in the middle of a flight, and is felt
// (web/programs.js). It must list none.
//   node tools/tour.mjs [URL]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';
import { turn } from './turn.mjs';

const server = process.argv[2] ? null : spawn(process.execPath, [fileURLToPath(new URL('../serve.mjs', import.meta.url)), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
const url = process.argv[2] ?? await new Promise((r) => server.stdout.once('data', (d) => r(String(d).trim())));
let bad = 0;
await turn(1);
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => { bad++; console.log(String(e).slice(0, 700)); });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message \(OpenGL, Performance/.test(m.text())) { bad++; console.log(m.text().slice(0, 500)); } });
await page.goto(`${url}?seed=20261127`);
await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.settled(), null, { timeout: 60000, polling: 50 });
const out = await page.evaluate(async () => {
  const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b, gl = b.renderer.gl; b.stop();
  for (let k = 0; k < 7; k++) for (let i = 0; i < 7; i++) for (const up of [0.6, 9, 90, 700, ...(k === 6 ? [-4, -30, -110] : [])]) { // (and down the sea)
    e.eph_start(game, 1, k);
    const lat = [8, 10, -14, 34, 20, -30, 50][i], lon = [-8, -40, 150, 30, -26, 19, -60][i];
    e.eph_park(game, k, lat, lon, up, 30, -10);
    for (let n = 0; n < 5; n++) b.step(1 / 30);
    if (i % 3 === 0) await new Promise((r) => setTimeout(r));
  }
  e.eph_start(game, 1, -1); b.step(0);
  for (const p of JSON.parse(b.text(4))) for (const far of [1.3, 3, 12]) { e.eph_warp(game, p.x + p.radius * far, p.y + p.radius * 0.3, p.z, p.x, p.y, p.z); for (let n = 0; n < 4; n++) b.step(1 / 30); }
  for (let i = 0; i < 40; i++) { const x = (i + 4) * 36000; e.eph_warp(game, x, 3000, x * 0.6, 0, 0, 0); for (let n = 0; n < 5; n++) b.step(1 / 30); }
  // in at the one end of the Eyelet and out at the other, drawing all the way
  e.eph_start(game, 1, -1); b.step(0);
  const hole = JSON.parse(b.text(4)).find((p) => p.name === 'THE EYELET');
  e.eph_warp(game, hole.x + hole.radius * 3, hole.y + hole.radius * 0.4, hole.z, hole.x, hole.y, hole.z);
  for (let n = 0; n < 260; n++) { b.step(1 / 30); if (n % 20 === 0) await new Promise((r) => setTimeout(r)); }
  return { strangers: [...b.renderer.strangers], error: gl.getError() };
});
for (const what of out.strangers) console.log(`FAIL not tried before it was drawn: ${what}`);
if (out.error) console.log(`FAIL WebGL error ${out.error}`);
if (!out.strangers.length && !out.error && !bad) console.log('ok   every program was tried in every way it is drawn');
await browser.close();
server?.kill();
process.exit(out.strangers.length || out.error || bad ? 1 : 0);
