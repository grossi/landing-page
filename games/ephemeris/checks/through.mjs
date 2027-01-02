// The clouds of a planet that may be no ball stay where they are as the eye goes through their height: they were gone for one
// picture, all of them, wherever the face that it went through lay aslant. (It is some meters from that face then, and what is
// nearer than 8 m is not drawn: one sees the other side of the clouds beyond, and that side was left out. See `cloudsLaid`.)
//   node checks/through.mjs [NAME | 0..6 at home ...] [--root FOLDER] [--day 20261127] [--most 6] [--places 4]
//
// One moment, and only the eye moves: 9 m over the shell and under it, and less. Where the shell really is comes from
// its own shader, whose corners are read back: its faces lie up to a km from where the clouds would be by the sums.
import { launch, openGame, serve } from '../tools/browser.mjs';
import { args, finish, option, say } from '../tools/common.mjs';
import { near } from '../tools/planets.mjs';
import { turn } from '../tools/turn.mjs';

const root = option('--root'), day = option('--day', '20261127'), most = Number(option('--most', 6)), places = Number(option('--places', 4));
const all = near(day, 4).filter((p) => p.radius > 90 && (args.length ? args.includes(p.name) : p.make % 16 === 7 && p.sky !== 'clear')).concat(args.filter((a) => /^\d$/.test(a)).map((a) => ({ name: `world ${a}`, home: Number(a), body: 'at home' })));
// (one of every body first: how the shell lies goes by that)
const seen = new Set(), some = [...all.filter((p) => !seen.has(p.body) && seen.add(p.body)), ...all].filter((p, i, list) => list.indexOf(p) === i).slice(0, args.length || most);
if (!some.length) say(false, `no planet with clouds of that name on ${day}`);

/** In the page before its own scripts: when `__asked`, the corners of the shell as its shader puts them, from the eye, go to `__shell`. */
function listen() {
  const P = WebGL2RenderingContext.prototype, { shaderSource, attachShader, drawArrays } = P, texts = new Map(), own = new Map(), twins = new Map();
  P.shaderSource = function (s, text) { texts.set(s, text); shaderSource.call(this, s, text); };
  P.attachShader = function (p, s) { if (/vec3 raised\(\)/.test(texts.get(s)) && /eye = -world/.test(texts.get(s))) own.set(p, texts.get(s)); attachShader.call(this, p, s); };
  const twin = (gl, p) => {
    const q = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, own.get(p)], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; out vec4 c; void main() { c = vec4(1.); }']]) { const s = gl.createShader(type); shaderSource.call(gl, s, text); gl.compileShader(s); attachShader.call(gl, q, s); }
    gl.transformFeedbackVaryings(q, ['eye'], gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(q);
    if (!gl.getProgramParameter(q, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(q));
    const HOW = { [gl.FLOAT]: '1fv', [gl.FLOAT_VEC2]: '2fv', [gl.FLOAT_VEC3]: '3fv', [gl.FLOAT_VEC4]: '4fv', [gl.FLOAT_MAT3]: 'Matrix3fv', [gl.FLOAT_MAT4]: 'Matrix4fv' }, told = [];
    for (let i = 0; i < gl.getProgramParameter(q, gl.ACTIVE_UNIFORMS); i++) {
      const { name, type, size } = gl.getActiveUniform(q, i);
      for (let k = 0; k < size; k++) { const n = name.replace('[0]', `[${k}]`); told.push([gl.getUniformLocation(p, n), gl.getUniformLocation(q, n), `uniform${HOW[type] ?? '1iv'}`]); }
    }
    return { q, told, into: gl.createBuffer() };
  };
  P.drawArrays = function (mode, first, n) {
    const gl = this, p = window.__asked && gl.getParameter(gl.CURRENT_PROGRAM);
    if (p && own.has(p)) {
      if (!twins.has(p)) twins.set(p, twin(gl, p));
      const { q, told, into } = twins.get(p), values = told.map(([from]) => gl.getUniform(p, from)), out = new Float32Array(n * 3);
      gl.useProgram(q);
      told.forEach(([, to, how], i) => { const v = typeof values[i] === 'number' ? [values[i]] : values[i]; if (how.includes('Matrix')) gl[how](to, false, v); else gl[how](to, v); });
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, into);
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, out.byteLength, gl.DYNAMIC_READ);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.TRIANGLES);
      drawArrays.call(gl, mode, first, n);
      gl.endTransformFeedback();
      gl.disable(gl.RASTERIZER_DISCARD);
      // (it is not read while it is bound for that: now and then there was nothing in it)
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.bindBuffer(gl.COPY_READ_BUFFER, into);
      gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, out);
      gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      gl.useProgram(p);
      window.__shell = out;
    }
    drawArrays.call(gl, mode, first, n);
  };
}

/** In the page: how much cloud there is in the picture (in the mean, of 255) at some heights over the shell, in some places over `p`, looking three ways. */
async function pass([p, places, heights]) {
  const { HEAD, PLANET, PROGRAM, STRIDE } = await import('/arcade/ephemeris/layout.js'), b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b, r = b.renderer, gl = r.gl, whole = r.render, [W, H] = [gl.drawingBufferWidth, gl.drawingBufferHeight];
  const far = (q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2], cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], less = (a, c) => a.map((v, i) => v - c[i]), unit = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); };
  b.stop();
  e.eph_start(game, -1);
  b.fly(2);
  // (the sun is the first of the list, and the seven of home come after it)
  if (p.home !== undefined) Object.assign(p, JSON.parse(b.text(2))[p.home + 1]);
  e.eph_warp(game, p.x + p.radius * 1.3, p.y, p.z, p.x, p.y, p.z);
  b.fly(2);
  const { x, y, z, radius } = JSON.parse(b.text(2)).filter((q) => q.name === p.name).sort((a, c) => far(a) - far(c))[0], middle = [x, y, z], small = Math.min(1, radius / 620);
  let list = null;
  const draw = (rows) => { whole(rows, rows.length / STRIDE, list.s); };
  /** The eye's place is the ship's here, near enough: `high` is put right by what the shell's shader says. */
  const put = async (d, high, way) => {
    const from = middle.map((v, i) => v + d[i] * (radius + high * small));
    e.eph_warp(game, ...from, ...from.map((v, i) => v + 1000 * way[i]));
    list = null;
    r.render = (d, n, s) => { list = { d: d.slice(0, n * STRIDE), s: { ...s } }; };
    // (the page draws nothing while it waits for a shader or a model)
    for (let i = 0; i < 500; i++) { b.step(0); if (list) break; r.warm(8); await new Promise((f) => setTimeout(f, 30)); }
    r.render = whole;
  };
  /** How far over the face that is over or under it the eye is, km, and which way that one looks. */
  const over = () => {
    if (!list) return null;
    window.__shell = null; window.__asked = true; draw(list.d); window.__asked = false;
    const row = [...Array(list.d.length / STRIDE).keys()].map((i) => list.d.subarray(i * STRIDE, (i + 1) * STRIDE)).find((q) => q[0] === PROGRAM.CLOUDS), v = window.__shell;
    if (!row || !v) return null;
    const down = unit([...row.subarray(HEAD.model + 12, HEAD.model + 15)]);
    let best = null;
    for (let i = 0; i < v.length; i += 9) {
      const [a, c, d] = [0, 3, 6].map((k) => [-v[i + k], -v[i + k + 1], -v[i + k + 2]]), s = less(c, a), t = less(d, a), q = cross(down, t), det = dot(s, q);
      if (!det) continue;
      const u = -dot(a, q) / det, w = cross(a.map((n) => -n), s), m = dot(down, w) / det;
      if (u < -1e-6 || m < -1e-6 || u + m > 1.000001) continue;
      const off = dot(t, w) / det;
      if (!best || Math.abs(off) < Math.abs(best.off)) best = { off, face: unit(cross(s, t)) };
    }
    return best && { off: best.off / row[PLANET.unit], slant: Math.hypot(...cross(best.face, down)) };
  };
  const shown = (rows) => { draw(rows); const c = new Uint8Array(W * H * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, c); return c; };
  const clouds = () => {
    const rows = []; for (let at = 0; at < list.d.length; at += STRIDE) if (list.d[at] !== PROGRAM.CLOUDS) rows.push(...list.d.subarray(at, at + STRIDE));
    const as = shown(list.d), none = shown(new Float32Array(rows));
    let sum = 0; for (let i = 0; i < as.length; i += 4) sum += Math.max(Math.abs(as[i] - none[i]), Math.abs(as[i + 1] - none[i + 1]), Math.abs(as[i + 2] - none[i + 2]));
    return sum / (W * H);
  };
  for (let i = 0; i < 300; i++) { await put([0.6, 0.64, 0.48], 16, [1, 0, 0]); if (over()) break; await new Promise((f) => setTimeout(f, 40)); }
  const out = [];
  for (let i = 0; i < places; i++) {
    const h = 1 - (2 * i + 1) / places, a = i * 2.399963, t = Math.sqrt(1 - h * h), d = [t * Math.cos(a), h, t * Math.sin(a)], side = unit(cross(d, [0.31, 0.83, 0.46])), ahead = cross(d, side);
    for (const turn of [0, 2.1, 4.2]) {
      const way = unit(d.map((v, k) => side[k] * Math.cos(turn) + ahead[k] * Math.sin(turn) + 0.1 * v));
      let high = 16, at = null;
      for (let k = 0; k < 9; k++) { await put(d, high, way); at = over(); if (!at || Math.abs(at.off) < 0.0003) break; high -= at.off; }
      if (!at || Math.abs(at.off) > 0.0003) continue;
      const much = [];
      // (real meters, on a small planet too: what is not drawn is as near there)
      for (const m of heights) { await put(d, high + m / 1000 / small, way); much.push(list ? clouds() : 0); }
      out.push({ slant: at.slant, much });
    }
  }
  return out;
}

await turn(1);
const browser = await launch(), page = await openGame(browser, await serve(root), { size: [320, 180], seed: day, ready: null, before: (page) => page.addInitScript(listen) });
await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.renderer, null, { timeout: 60000 });
/** Heights over the shell, m: the first two are just out of reach of what is not drawn. (Not farther off: the nearest shreds fade as the eye comes up to
 * them, and over a small planet 20 m are enough for a third of all there is.) There are clouds to speak of from `LEAST` of 255 on, and no less than `LEFT`
 * of them may be there in between. */
const HEIGHTS = [9, -9, 5, 1, 0.05, -1, -5], LEAST = 0.15, LEFT = 0.6;
let ways = 0;
for (const p of some) {
  const all = await page.evaluate(pass, [p, places, HEIGHTS]), with_ = all.filter(({ much: [a, b] }) => Math.min(a, b) > LEAST), share = ({ much: [a, b, ...rest] }) => Math.min(...rest) / Math.min(a, b), gone = with_.filter((w) => share(w) < LEFT).sort((a, b) => share(a) - share(b));
  ways += with_.length;
  say(all.length > places && with_.length > 0 && !gone.length, `${p.name} (${p.body ?? 'a ball'}, ${Math.round(p.radius ?? 620)} km): of ${with_.length} ways through its clouds with some to be seen ${gone.length ? `${gone.length} lose them for a moment, down to ${(100 * share(gone[0])).toFixed(0)}% where they lie ${((Math.asin(Math.min(1, gone[0].slant)) * 180) / Math.PI).toFixed(0)} degrees aslant (${HEIGHTS.slice(2).map((m, i) => `${gone.filter(({ much }) => much[i + 2] < LEFT * Math.min(much[0], much[1])).length} at ${m} m`).join(', ')})` : 'none loses them for a moment'}${all.length > places ? '' : ` (but the eye came to the shell ${all.length} times of ${places * 3}, which proves nothing)`}`);
}
if (!args.length) say(ways > 20, `${ways} ways through were looked at`);
await browser.close();
finish();
