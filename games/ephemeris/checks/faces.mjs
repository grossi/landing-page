// A planet and a star have one face, on every graphics card and in every frame. What they
// choose for themselves is made in whole numbers; a shader that draws it from the last bits
// of a sine gives another one on another card, and one card has more than one way to take a
// sine: a giant changed its colors and its bands from frame to frame.
//   node checks/faces.mjs [OUT_DIR]
// Draws the same spots twice: as they are, and as a card would that comes to other bits.
// Then the wells of some giants: the card has to read out of two whole numbers what the rules do.
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, openGame, serve } from '../tools/browser.mjs';
import { args, finish, say } from '../tools/common.mjs';
import { wellOf } from '../tools/hall.mjs';
import { near } from '../tools/planets.mjs';
import { turn } from '../tools/turn.mjs';

const DAY = '20261230', SUN = [-0.790231, 0.597492, 0.134917];
// by name: where the ship is, what it looks at, and the kind and radius of what has to be there.
// (Planets that are alone, for those of a star move. The bare ones are of sorts that are each painted in a way of their own)
const alone = near(DAY, 5).filter((p) => !p.star), one = (sort, n = 0) => alone.filter((p) => p.sort === sort)[n];
const of = (p) => ({ at: [p.x, p.y, p.z].map((c, i) => c + SUN[i] * p.radius * 3).concat(p.x, p.y, p.z), kind: p.make % 16, radius: p.radius });
const SPOTS = {
  'a giant': of(one('giant')), 'another giant': of(one('giant', 1)),
  'a struck one': of(one('sort00')), 'a frozen one': of(one('sort01')), 'a burning one': of(one('sort02')), 'a layered one': of(one('sort03')), 'one with springs': of(one('sort09')), 'one of glass': of(one('sort10')),
  'the edge of the sun': { at: [0, 1500, 0, 830, 0, 0] },
};
const [out] = args;
await turn(1);
const browser = await launch(), url = await serve();
async function pictures(other) {
  const page = await openGame(browser, url, { size: [640, 360], seed: DAY, before: (page) => page.addInitScript((other) => {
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
      e.eph_warp(game, ...spot.at);
      // (a ball is made a few thousand points a frame, the largest first)
      for (let i = 0; i < 40; i++) { drawn = null; b.step(0); }
      // what the picture shows, if there is one
      let shows = false;
      for (let at = 0; at < (drawn?.length ?? 0); at += STRIDE) shows ||= spot.kind ? drawn[at] === PROGRAM.GROUND && drawn[at + EXTRA] === spot.kind && Math.abs(drawn[at + EXTRA + 2] - spot.radius) < 1 : drawn[at] === PROGRAM.CORONA;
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
  const a = mine[i].px, b = theirs[i].px, there = [mine, theirs].every((of) => of[i].shows);
  let far = 0, lit = 0;
  for (let k = 0; k < a.length; k += 4) {
    // (of a planet only the planet, in the middle: what else is there has a line of its own, or none yet)
    const x = (k / 4) % 640;
    if (!name.includes('sun') && (x < 220 || x > 420)) continue;
    if (a[k] + a[k + 1] + a[k + 2] > 60) lit++;
    if (Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1]), Math.abs(a[k + 2] - b[k + 2])) > 12) far++;
  }
  say(there && lit > 5000 && far < 0.002 * (a.length / 4), `${name} has one face, whatever a card makes of a sine: ${((400 * far) / a.length).toFixed(2)}% of the picture differs`);
  if (out) for (const [what, of] of [['one', mine], ['other', theirs]]) writeFileSync(`${out}/${name.replaceAll(' ', '-')}-${what}.png`, Buffer.from(of[i].url.split(',')[1], 'base64'));
});

// by the giant's own shader: where its well is, how it lies, how long and how wide it is, and how far out its edge is at 72 places
const LARGE = 2 ** 23, wells = ['20270317', '20270519', '20270204'].flatMap((day) => near(day, 3).map((p) => ({ ...p, day, well: p.sort === 'giant' && wellOf(p) })).filter((p) => p.well)), told = [];
for (const day of new Set(wells.map((p) => p.day))) {
  const page = await openGame(browser, url, { size: [320, 180], seed: day });
  told.push(...await page.evaluate(async (all) => {
    const b = window.__EPHEMERIS_BLOOD, e = b.exports, { PLANET, PROGRAM, SIGNALS, STRIDE } = await import('/arcade/ephemeris/layout.js'), own = b.renderer.render;
    let drawn = null;
    b.renderer.render = (d, count, s) => { drawn = d.slice(0, count * STRIDE); own(d, count, s); };
    b.stop();
    e.eph_start(b.game, -1);
    const { default: giant } = await import('/arcade/ephemeris/worlds/8_giant.js'), from = giant.wave.indexOf('#ifndef WELL');
    // (to the end that belongs to it: there are others in it)
    let open = 0, end = from;
    for (const m of giant.wave.slice(from).matchAll(/#(if|endif)/g)) if (!(open += m[1] === 'if' ? 1 : -1)) { end = from + m.index + 6; break; }
    const well = giant.wave.slice(from, end);
    const c = new OffscreenCanvas(3, 1).getContext('webgl2'), program = c.createProgram(), to = (type, text) => { const s = c.createShader(type); c.shaderSource(s, `#version 300 es\n${text}`); c.compileShader(s); if (!c.getShaderParameter(s, c.COMPILE_STATUS)) throw new Error(c.getShaderInfoLog(s)); c.attachShader(program, s); };
    to(c.VERTEX_SHADER, `precision highp float; precision highp int; uniform float signals[32], stretch, time;\n${well}\nout vec4 at_, a_, b_; void main() { wellKnow_(); at_ = vec4(wellAt_, wellIs_.x); a_ = vec4(wellA_, wellIs_.y); float a = float(gl_VertexID) * .0872664626; b_ = vec4(wellB_, 1. / wellOff(normalize(wellAt_ + wellA_ * wellIs_.y * cos(a) * wellIs_.x + wellB_ * wellIs_.y * sin(a) / wellIs_.x))); gl_Position = vec4(0., 0., 0., 1.); }`);
    to(c.FRAGMENT_SHADER, 'precision highp float; out vec4 c; void main() { c = vec4(1.); }');
    c.transformFeedbackVaryings(program, ['at_', 'a_', 'b_'], c.INTERLEAVED_ATTRIBS); c.linkProgram(program); c.useProgram(program);
    const back = c.createBuffer(), got = new Float32Array(12 * 72); c.bindBuffer(c.TRANSFORM_FEEDBACK_BUFFER, back); c.bufferData(c.TRANSFORM_FEEDBACK_BUFFER, 48 * 72, c.STREAM_READ); c.bindBufferBase(c.TRANSFORM_FEEDBACK_BUFFER, 0, back); c.enable(c.RASTERIZER_DISCARD);
    return all.map((p) => {
      e.eph_warp(b.game, p.x + 3 * p.radius, p.y, p.z, p.x, p.y, p.z);
      let signals = null;
      for (let i = 0; i < 40 && !signals; i++) { b.step(0); for (let at = 0; at < (drawn?.length ?? 0); at += STRIDE) if (drawn[at] === PROGRAM.GROUND && Math.abs(drawn[at + PLANET.radius] - p.radius) < 1 && drawn[at + SIGNALS + 30] > 0) signals = drawn.slice(at + SIGNALS, at + SIGNALS + 32); }
      if (!signals) return null;
      c.uniform1fv(c.getUniformLocation(program, 'signals'), signals); c.uniform1f(c.getUniformLocation(program, 'stretch'), p.well.R);
      c.beginTransformFeedback(c.POINTS); c.drawArrays(c.POINTS, 0, 72); c.endTransformFeedback(); c.getBufferSubData(c.TRANSFORM_FEEDBACK_BUFFER, 0, got);
      return { shape: signals[31], got: Array.from(got) };
    });
  }, wells.filter((p) => p.day === day).map(({ x, y, z, radius, well: { R } }) => ({ x, y, z, radius, well: { R } }))));
  await page.context().close();
}
const off = told.map((t, i) => { if (!t) return 1e9; const w = wells[i].well, g = t.got; return w.R * Math.max(Math.abs(g[7] - w.wide), Math.abs(g[3] - w.long) * w.wide, ...[0, 1, 2].flatMap((k) => [Math.abs(g[k] - w.at[k]), w.wide * Math.abs(g[4 + k] - w.a[k]), w.wide * Math.abs(g[8 + k] - w.b[k])]), ...w.edge.map((c, k) => w.wide * Math.abs(g[k * 12 + 11] - c))); });
const worst = off.indexOf(Math.max(...off)), hard = told.filter((t) => t?.shape > LARGE && t.shape % 2).length;
if (process.env.SAY) wells.forEach((p, i) => console.log('  ', p.day, p.name, told[i]?.shape, `${(p.well.wide * p.well.R).toFixed(1)} km by the rules, ${told[i] ? (told[i].got[7] * p.well.R).toFixed(1) : '-'} by the card`));
say(wells.length > 9 && hard > 1 && off[worst] < 1, `the wells of ${wells.length} giants, ${hard} of them odd numbers past 2^23, lie for a card where the rules have them, to ${off[worst].toFixed(2)} km (${wells[worst].name})`);
await browser.close();
finish();
