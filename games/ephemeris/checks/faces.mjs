// A planet and a star have one face, on every graphics card and in every frame. What they
// choose for themselves is made in whole numbers; a shader that draws it from the last bits
// of a sine gives another one on another card, and one card has more than one way to take a
// sine: a giant changed its colors and its bands from frame to frame.
//   node checks/faces.mjs [OUT_DIR]
// Draws the same spots twice: as they are, and as a card would that comes to other bits.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openGame, serve } from '../tools/browser.mjs';
import { args, finish, say } from '../tools/common.mjs';
import { turn } from '../tools/turn.mjs';

// by name: where the ship is, and what it looks at
const SPOTS = {
  'a giant': [2400, 9000, 24000, 6482, 6535, 27995],
  'another': [-14300, 23600, 8100, -18769, 20615, 3584],
  'the edge of the sun': [0, 1500, 0, 830, 0, 0],
};
const [out] = args;
await turn(1);
const browser = await launch(), url = await serve();
async function pictures(other) {
  const page = await openGame(browser, url, { size: [640, 360], seed: '20261230', before: (page) => page.addInitScript((other) => {
    // no time goes by, or the two would not be of the same moment
    const next = window.requestAnimationFrame;
    window.requestAnimationFrame = (then) => next(() => then(0));
    if (!other) return;
    const own = WebGL2RenderingContext.prototype.shaderSource;
    WebGL2RenderingContext.prototype.shaderSource = function (shader, text) { own.call(this, shader, text.replace(/(fract\(sin\([^;]*?\* [\d.]+)\)/g, (all, sum) => { window.changed = (window.changed ?? 0) + 1; return `${sum} + .37)`; })); };
  }, other) });
  if (other && !(await page.evaluate(() => window.changed > 100))) throw new Error('no sine to change: how are the shaders written now?');
  const taken = await page.evaluate(async (spots) => {
    const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b, view = document.getElementById('view'), gl = b.renderer.gl;
    const { PROGRAM, STRIDE, EXTRA } = await import('/arcade/ephemeris/layout.js'), r = b.renderer, own = r.render;
    let drawn = null;
    r.render = (d, count, s) => { drawn = d.slice(0, count * STRIDE); return own(d, count, s); };
    b.stop();
    b.pin(1);
    e.eph_start(game, 1, -1);
    const all = [];
    for (const spot of spots) {
      e.eph_warp(game, ...spot);
      for (let i = 0; i < 6; i++) { drawn = null; b.step(0); }
      // what the picture shows, if there is one
      const shows = { giant: false, star: false };
      for (let at = 0; at < (drawn?.length ?? 0); at += STRIDE) { if (drawn[at] === PROGRAM.GROUND && drawn[at + EXTRA] === 8) shows.giant = true; if (drawn[at] === PROGRAM.CORONA) shows.star = true; }
      const px = new Uint8Array(view.width * view.height * 4);
      gl.readPixels(0, 0, view.width, view.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
      all.push({ shows, px: Array.from(px), url: view.toDataURL() });
    }
    return all;
  }, Object.values(SPOTS));
  await page.context().close();
  return taken;
}
const [mine, theirs] = [await pictures(false), await pictures(true)];
if (out) mkdirSync(out, { recursive: true });
Object.keys(SPOTS).forEach((name, i) => {
  const a = mine[i].px, b = theirs[i].px, there = [mine, theirs].every((of) => of[i].shows[name.includes('sun') ? 'star' : 'giant']);
  let far = 0, lit = 0;
  for (let k = 0; k < a.length; k += 4) {
    // (of a giant only the giant, in the middle: what else is there has a line of its own, or none yet)
    const x = (k / 4) % 640;
    if (!name.includes('sun') && (x < 220 || x > 420)) continue;
    if (a[k] + a[k + 1] + a[k + 2] > 60) lit++;
    if (Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1]), Math.abs(a[k + 2] - b[k + 2])) > 12) far++;
  }
  say(there && lit > 5000 && far < 0.002 * (a.length / 4), `${name} has one face, whatever a card makes of a sine: ${((400 * far) / a.length).toFixed(2)}% of the picture differs`);
  if (out) for (const [what, of] of [['one', mine], ['other', theirs]]) writeFileSync(`${out}/${name.replaceAll(' ', '-')}-${what}.png`, Buffer.from(of[i].url.split(',')[1], 'base64'));
});
await browser.close();
finish();
