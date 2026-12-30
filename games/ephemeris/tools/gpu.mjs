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
import { launch, openGame, serve } from './browser.mjs';
import { args, flag, picked } from './common.mjs';
import { turn } from './turn.mjs';
import { VIEWS, put } from './views.mjs';

await turn(2);

const parts = flag('--parts'), scale = parts ? 1 : Number(args.shift() ?? 1);
const browser = await launch(), page = await openGame(browser, await serve(), { density: scale });
for (const [name, view] of Object.entries(VIEWS)) {
  if (!picked(name)) continue;
  await put(page, view);
  const ms = await page.evaluate(async (parts) => {
    const b = window.__EPHEMERIS_BLOOD, gl = b.renderer.gl, px = new Uint8Array(4), { PROGRAM: P, STRIDE } = await import('/arcade/ephemeris/layout.js');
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
    b.renderer.render = (d, n, s) => { for (let i = 0; i < n; i++) ids.set(d[i * STRIDE], (ids.get(d[i * STRIDE]) ?? 0) + 1); draw(d, n, s); };
    b.step(0);
    const named = [['shadows', 1]], ways = [draw, (d, n, s) => draw(d, 0, s), (d, n, s) => draw(d, n, { ...s, ground: null })];
    for (const [id, n] of ids) {
      if (![P.SKY, P.STARS, P.GROUND, P.FLOOD, P.AIR, P.WEATHER, P.CLOUDS, P.SCENERY, P.MOTES, P.HOLE, P.NEBULA].includes(id) && id < P.EFFECT) continue;
      named.push([id, n]);
      ways.push((d, count, s) => {
        const kept = new Float32Array(d.length);
        let k = 0;
        for (let i = 0; i < count * STRIDE; i += STRIDE) if (d[i] !== id) kept.set(d.subarray(i, i + STRIDE), k++ * STRIDE);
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
