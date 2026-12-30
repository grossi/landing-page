// How long a player waits, and where a frame is late:
//   node tools/load.mjs [world 0..6, default 5] [URL]
// From opening the page to its first picture, and to every skin; then a slow and
// a fast way down to a world and a jump to each of the seven, every frame timed
// to its last pixel. A URL times another build, for a before and an after.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';
import { turn } from './turn.mjs';

const kind = Number(process.argv[2] ?? 5), given = process.argv[3];
await turn(2);
const server = given ? null : spawn(process.execPath, [fileURLToPath(new URL('../serve.mjs', import.meta.url)), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
const url = given ?? await new Promise((r) => server.stdout.once('data', (d) => r(String(d).trim())));
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => { console.log(String(e).slice(0, 900)); process.exit(1); });
await page.addInitScript(() => {
  const marks = (window.__marks = {}), gaps = (window.__gaps = []);
  let last = 0;
  const beat = (t) => { if (last) gaps.push(t - last); last = t; requestAnimationFrame(beat); };
  requestAnimationFrame(beat);
  const poll = () => {
    const b = window.__EPHEMERIS_BLOOD, now = Math.round(performance.now());
    if (document.querySelector('.eph-page[data-drawn=true]')) marks['first picture'] ??= now;
    if (b) {
      const home = b.planets().filter((p) => p.home), sizes = home.map((p) => b.renderer.skins.get(p.tag)?.size ?? 0);
      if (sizes.every(Boolean)) marks['a skin on every world'] ??= now;
      if (sizes.every((s) => s > 128)) marks['a fine one on every world'] ??= now;
    }
    setTimeout(poll, 8);
  };
  poll();
});
await page.goto(`${url}?seed=20261127`);
await page.waitForFunction(() => window.__marks['a fine one on every world'], null, { timeout: 60000, polling: 100 });
const { marks, gaps } = await page.evaluate(() => ({ marks: window.__marks, gaps: window.__gaps }));
console.log(Object.entries(marks).map(([k, v]) => `${k} ${v} ms`).join(', '));
console.log(`frames over 25 ms meanwhile: ${gaps.filter((g) => g > 25).map((g) => g.toFixed(0)).join(' ') || 'none'} of ${gaps.length}`);
await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.settled(), null, { timeout: 60000, polling: 100 });
const runs = await page.evaluate((kind) => {
  const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b, gl = b.renderer.gl, px = new Uint8Array(4), out = [];
  b.stop();
  const hands = (b.hands ??= e.blood_alloc(64, 16) >>> 0), state = (b.state ??= e.blood_alloc(512, 16) >>> 0);
  const frame = () => { const t = performance.now(); b.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
  const name = ['ALKMIR-1', 'CALRHO-2', 'IMBORA-3', 'ZEPHVEL-4', 'TAUALK-5', 'MIRKHE-6', 'ORACAL-7'][kind];
  for (const [what, fast] of [['a slow way down', 0], ['a fast way down', 1]]) {
    e.eph_start(game, 1, -1);
    b.step(0);
    const p = JSON.parse(b.text(4)).find((q) => q.name === name), n = Math.hypot(p.x, p.y, p.z), away = fast ? 3.4 : 2.1;
    e.eph_warp(game, p.x - (p.x / n) * p.radius * away, p.y - (p.y / n) * p.radius * away + p.radius * 0.6, p.z - (p.z / n) * p.radius * away, p.x, p.y, p.z);
    const cost = [];
    for (let i = 0; i < (fast ? 700 : 1500); i++) {
      // the host reads the hands itself, so the burn is held in the page's own way
      cost.push(frame());
      if (fast && i === 0) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
    }
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ' }));
    const s = [...cost].sort((a, b) => a - b), at = (q) => s[Math.floor(q * s.length)].toFixed(1);
    out.push(`${what}: median ${at(0.5)} ms, 99% ${at(0.99)}, worst ${s.at(-1).toFixed(1)}`);
  }
  const jumps = [];
  for (let k = 0; k < 7; k++) { const t = performance.now(); e.eph_start(game, 1, k); const own = performance.now() - t; jumps.push(`${(own + frame()).toFixed(0)}`); }
  out.push(`a jump to each world, to its first picture: ${jumps.join(' ')} ms`);
  return out;
}, kind);
console.log(runs.join('\n'));
await browser.close();
server?.kill();
process.exit(0);
