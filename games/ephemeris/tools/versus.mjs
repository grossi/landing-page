// Two builds side by side: the same spots, drawn by each in turns, so that whatever else
// the chip is doing slows both alike.
//   node tools/versus.mjs OTHER [--scale 2] [--size 1470x830] [--pictures DIR] [name ...]
// OTHER is the folder of another copy of the game, with its web/ built. With `--pictures`
// nothing is timed: each view is saved as each of them draws it, and the two are compared.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openGame, serve } from './browser.mjs';
import { args, option, picked } from './common.mjs';
import { turn } from './turn.mjs';
import { VIEWS, put } from './views.mjs';

const density = Number(option('--scale', 1)), size = option('--size', '1280x720').split('x').map(Number), pictures = option('--pictures');
const [other, ...only] = args, FOR = 3500; // ms a view is timed for
if (!other) throw new Error('usage: node tools/versus.mjs OTHER [--scale N] [--size WxH] [--pictures DIR] [name ...]');
if (pictures) mkdirSync(pictures, { recursive: true });
// (only what is timed needs the chip to itself)
await turn(pictures ? 1 : 2);
const browser = await launch();
const pages = await Promise.all([other, undefined].map(async (root) => openGame(browser, await serve(root), { size, density })));
/** The times of a few laps, ms a frame, each to the last pixel. */
const laps = (page) => page.evaluate(() => {
  const b = window.__EPHEMERIS_BLOOD, gl = b.renderer.gl, px = new Uint8Array(4);
  const lap = () => { const a = performance.now(); for (let k = 0; k < 5; k++) b.step(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - a) / 5; };
  lap();
  return [lap(), lap(), lap()];
});
const shot = (page) => page.evaluate(() => { window.__EPHEMERIS_BLOOD.step(0); return document.getElementById('view').toDataURL('image/png'); });
/** How far two pictures are from each other: in the mean, 0 to 255, and how many of a thousand pixels by more than 12. */
const apart = (page, two) => page.evaluate(async (two) => {
  const [a, b] = await Promise.all(two.map(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const c = new OffscreenCanvas(image.width, image.height).getContext('2d');
    c.drawImage(image, 0, 0);
    return c.getImageData(0, 0, image.width, image.height).data;
  }));
  let sum = 0, far = 0;
  for (let i = 0; i < a.length; i += 4) {
    const off = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
    sum += off;
    if (off > 12) far++;
  }
  return { mean: sum / (a.length / 4), far: far / (a.length / 4000) };
}, two);
for (const [name, view] of Object.entries(VIEWS)) {
  if (!picked(name, only)) continue;
  await Promise.all(pages.map((page) => put(page, view)));
  if (pictures) {
    const two = [await shot(pages[0]), await shot(pages[1])], { mean, far } = await apart(pages[0], two);
    ['before', 'after'].forEach((when, i) => writeFileSync(`${pictures}/${name.replaceAll(/\W+/g, '-')}-${when}.png`, Buffer.from(two[i].split(',')[1], 'base64')));
    console.log(`${name.padEnd(20)} ${mean.toFixed(2)} of 255 apart in the mean, ${far.toFixed(1)} of a thousand pixels by more than 12`);
    continue;
  }
  const times = [[], []], from = performance.now();
  for (let i = 0; performance.now() - from < FOR; i++) for (const k of i % 2 ? [1, 0] : [0, 1]) times[k].push(...await laps(pages[k]));
  // the third best, for one alone may be luck; and the middle, which says how calm the machine was
  const [a, b] = times.map((t) => { t.sort((x, y) => x - y); return { low: t[2], mid: t[t.length >> 1] }; });
  console.log(`${name.padEnd(20)} ${a.low.toFixed(2).padStart(6)} -> ${b.low.toFixed(2).padStart(6)} ms  ${((b.low / a.low - 1) * 100).toFixed(0).padStart(4)}%   (in the middle ${a.mid.toFixed(2)} -> ${b.mid.toFixed(2)})`);
}
await browser.close();
