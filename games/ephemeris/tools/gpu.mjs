// What a frame costs to draw, module and all, timed to the last pixel:
//   node tools/gpu.mjs [scale, default 1] [name ...]
//   node tools/gpu.mjs --parts [name ...]     what each layer adds, by leaving it out
// The budget at 1280x720 on an M2: 8 ms, so that a 1440p screen keeps 60 with
// the governor's help and a phone keeps 30; at scale 2, 16 ms.
//
// The ship is held still, or it would be timed over other ground each second. Others
// use the chip too, and it takes a while to wake: the same frame can take twice as
// long. So each view is drawn until its best times get no better, and those are said.
// (The chip's own timer will not do: what a frame draws in several passes it counts twice.)
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';
import { turn } from './turn.mjs';
import { VIEWS, put } from './views.mjs';

await turn(2);

const parts = process.argv[2] === '--parts';
const [scale, ...only] = [parts ? '1' : process.argv[2] ?? '1', ...process.argv.slice(3)];
const server = spawn(process.execPath, [fileURLToPath(new URL('../serve.mjs', import.meta.url)), '0'], { stdio: ['ignore', 'pipe', 'inherit'] });
const url = await new Promise((r) => server.stdout.once('data', (d) => r(String(d).trim())));
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: Number(scale) });
page.on("console", (m) => { if (/GL_INVALID|shader error/.test(m.text())) { console.log(m.text().slice(0, 900)); process.exit(1); } });
page.on("pageerror", (e) => { console.log(String(e).slice(0, 900)); process.exit(1); });
await page.goto(`${url}?seed=20261127`);
await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.pin(devicePixelRatio) || window.__EPHEMERIS_BLOOD?.settled(), null, { timeout: 60000, polling: 100 });
for (const [name, view] of Object.entries(VIEWS)) {
  if (only.length && !only.some((o) => name.includes(o))) continue;
  await put(page, view);
  const ms = await page.evaluate(async (parts) => {
    const b = window.__EPHEMERIS_BLOOD, gl = b.renderer.gl, px = new Uint8Array(4);
    // five frames for each wait, so that the wait itself hardly counts
    const lap = () => { const a = performance.now(); for (let k = 0; k < 5; k++) b.step(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - a) / 5; };
    /** The best times of each way to draw, taken in turns, once a while has made none of them better. */
    const best = async (ways) => {
      const times = ways.map(() => []), low = ways.map(() => Infinity), from = performance.now();
      let better = from;
      for (let now = from; now - from < 3000 || (now - better < 1500 + 250 * ways.length && now - from < 15000 + 800 * ways.length); now = performance.now()) {
        for (const [i, way] of ways.entries()) {
          b.renderer.render = way;
          lap();
          times[i].push(lap(), lap());
          // the third best, for one alone may be luck
          const third = times[i].sort((x, y) => x - y)[2] ?? Infinity;
          if (third < low[i] * 0.97) { low[i] = third; better = performance.now(); }
          await new Promise((r) => setTimeout(r));
        }
      }
      b.renderer.render = draw;
      return low;
    };
    const draw = (b.draw ??= b.renderer.render);
    if (!parts) return { all: (await best([draw]))[0] };
    const ids = new Map();
    b.renderer.render = (d, n, s) => { for (let i = 0; i < n; i++) ids.set(d[i * 112], (ids.get(d[i * 112]) ?? 0) + 1); draw(d, n, s); };
    b.step(0);
    const named = [['shadows', 1]], ways = [draw, (d, n, s) => draw(d, 0, s), (d, n, s) => draw(d, n, { ...s, ground: null })];
    for (const [id, n] of ids) {
      if (![6, 7, 8, 9, 10, 14, 15, 16, 17, 18, 23].includes(id) && id < 100) continue;
      named.push([id, n]);
      ways.push((d, count, s) => {
        const kept = new Float32Array(d.length);
        let k = 0;
        for (let i = 0; i < count; i++) if (d[i * 112] !== id) kept.set(d.subarray(i * 112, i * 112 + 112), k++ * 112);
        draw(kept, k, s);
      });
    }
    const [all, none, ...without] = await best(ways);
    return { all, none, each: named.map(([id, n], i) => [id, n, all - without[i]]).sort((x, y) => y[2] - x[2]) };
  }, parts);
  console.log(`${name.padEnd(18)} ${ms.all.toFixed(1)} ms${ms.all > (scale > 1 ? 16 : 8) ? '   over' : ''}`);
  if (parts) console.log(`    nothing drawn: ${ms.none.toFixed(1)}`);
  for (const [id, n, cost] of ms.each ?? []) if (cost > 0.3) console.log(`    ${id} x${n}: ${cost.toFixed(1)}`);
}
await browser.close();
server.kill();
