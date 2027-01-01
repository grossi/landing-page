// What a thing is painted with stays where it is on the thing, whoever flies past.
//   node checks/held.mjs [world 0..6, or sort00..sort15 ...] [--all] [--root FOLDER]
//
// The ship is put low over a world, with no time going by, and then moved a little: some
// centimeters, a meter, some tens of them. Each kind of thing near it is drawn by its own
// shaders, corner by corner as the game does, but laid flat: a pixel here is one spot of the
// thing, wherever the eye is. So what is painted there must not move from one of these
// pictures to the next. How far it has moved is found by laying one over the other. (On the
// Dial and Redwater it once went along with the ship: it was read at the point as the eye has it.)
//
// Two worlds are not asked by themselves: on the ice of 3 one sees much that is mirrored in it,
// which moves by right, and on 2 this finds no face it can compare.
// (The second spot of 6 is under water, by night, for the light that runs through what grows there. The
// ship's own lamp is left out: that goes along with it by right.)
// --all tells of every spot, --root checks another copy of the game.
import { launch, openGame, serve } from '../tools/browser.mjs';
import { args, finish, flag, option, say } from '../tools/common.mjs';
import { longTold } from '../tools/long.mjs';
import { near } from '../tools/planets.mjs';
import { turn } from '../tools/turn.mjs';
import { ripe, stand } from '../tools/views.mjs';

const all = flag('--all'), root = option('--root'), DAY = '20261127';
/** Fainter than this it is not seen; and how alike two pictures of a spot have to be. */
const FAINT = 0.008, ALIKE = 0.9;
/** Low over each home world, beside what stands there: latitude, longitude, height, heading, pitch; and for a light
 *  that comes and goes, how many seconds into the flight it is there. */
const HOME = [[[0, 8, 18, 3, -80, -5]], [[1, 21.8, -26.9, 2, 90, 0]], [[2, 21.8, -26.9, 2, 90, 0]], [[3, 21.8, -26.9, 2, 90, 0]], [[4, -10.4, -28.6, 2, 90, 0]], [[5, 14.864, -58.792, 2, 44, 0], [5, 19.5, -48, 2, 44, 0], [5, 29.638, -36.096, 2, 69, 0]], [[6, 8.26, -5.65, 1, 60, -6], [6, 4.04, 152.1, -12, 80, 6, 16]]];
const STEPS = [0.02, 0.1, 0.5, 2, 10, 50]; // m, one after another from the first place
/** Such a light is in broad waves: the ship goes so far, m, and it may differ by no more than this share. */
const AFAR = 500, OTHER = 0.02;
// (where a stone skipped all crowns are of glass, with nothing painted on them)
const strangers = near(DAY, 5).filter((p) => p.sort !== 'sort10' || longTold(p)?.kind !== 4), asked = args.length ? args : ['5', '1', '0', '6', 'sort03', 'sort10'];

/** In the page: the things near the ship, and how what is painted on them moves as the eye does. */
async function measure([STEPS, FAINT]) {
  const b = window.__EPHEMERIS_BLOOD, { exports: e, game } = b, gl = b.renderer.gl, SIZE = 96, CLOSE = 0.12, MOST = 4;
  gl.getExtension('EXT_color_buffer_float');
  // ---- the game's own shaders, with a corner put where its spot is in the picture ----
  const made = (b.held ??= new Map());
  const flat = (program) => {
    if (made.has(program)) return made.get(program);
    const p = gl.createProgram();
    for (const s of gl.getAttachedShaders(program)) {
      const type = gl.getShaderParameter(s, gl.SHADER_TYPE);
      let text = gl.getShaderSource(s);
      if (type === gl.VERTEX_SHADER) text = text.replace(/}\s*$/, '  if (gl_VertexID % 3 == 0) gl_Position = vec4(corner_[0], 0., 1.); else if (gl_VertexID % 3 == 1) gl_Position = vec4(corner_[1], 0., 1.); else gl_Position = vec4(corner_[2], 0., 1.);\n}').replace('void main()', 'uniform vec2 corner_[3];\nvoid main()');
      else text = text.replace('cover_ = shareOut(there)', 'cover_ = 1.').replace('float sunny = shadow(from, n);', `pixel = vec4(c${/vec3 through\(/.test(text) ? ' + through(c, n, from, 1.)' : ''}, g); return; float sunny = shadow(from, n);`).replace('color * beamed(from, n)', 'vec3(0.)').replace(/\bwriteDepth\(\);/g, '');
      const n = gl.createShader(type);
      gl.shaderSource(n, text);
      gl.compileShader(n);
      if (!gl.getShaderParameter(n, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(n));
      gl.attachShader(p, n);
    }
    gl.transformFeedbackVaryings(p, ['from', 'color', 'glow', 'come_'], gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    made.set(program, p);
    return p;
  };
  const SET = { [gl.FLOAT]: 'uniform1fv', [gl.FLOAT_VEC2]: 'uniform2fv', [gl.FLOAT_VEC3]: 'uniform3fv', [gl.FLOAT_VEC4]: 'uniform4fv', [gl.INT]: 'uniform1iv' };
  /** All that a program was told, told to the other. */
  const tell = (from, to) => {
    for (let i = 0; i < gl.getProgramParameter(from, gl.ACTIVE_UNIFORMS); i++) {
      const { name, type, size } = gl.getActiveUniform(from, i), base = name.replace(/\[0\]$/, '');
      const at = gl.getUniformLocation(to, name);
      if (!at) continue;
      if (type === gl.FLOAT_MAT4 || type === gl.FLOAT_MAT3) { gl[type === gl.FLOAT_MAT4 ? 'uniformMatrix4fv' : 'uniformMatrix3fv'](at, false, gl.getUniform(from, gl.getUniformLocation(from, name))); continue; }
      const v = [];
      for (let k = 0; k < size; k++) { const one = gl.getUniform(from, gl.getUniformLocation(from, size > 1 ? `${base}[${k}]` : name)); if (typeof one === 'number') v.push(one); else v.push(...one); }
      if (SET[type]) gl[SET[type]](at, v); else gl.uniform1i(at, v[0]);
    }
  };
  const page = gl.createTexture(), into = gl.createFramebuffer(), back = gl.createBuffer();
  gl.activeTexture(gl.TEXTURE15);
  gl.bindTexture(gl.TEXTURE_2D, page);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, SIZE, SIZE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, into);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, page, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  /** Calls `fn` for each thing that is drawn of the next picture, right after it was. */
  const eachDraw = (fn) => {
    const own = { drawArrays: gl.drawArrays, drawArraysInstanced: gl.drawArraysInstanced };
    let busy = false;
    const seen = (points, many) => {
      if (busy) return;
      const program = gl.getParameter(gl.CURRENT_PROGRAM);
      if (!program || !gl.getUniformLocation(program, 'stands') || !gl.getUniformLocation(program, 'addGlow')) return;
      busy = true;
      fn(program, points, many);
      busy = false;
    };
    gl.drawArrays = function (mode, first, n) { own.drawArrays.call(gl, mode, first, n); seen(n, 0); };
    gl.drawArraysInstanced = function (mode, first, n, many) { own.drawArraysInstanced.call(gl, mode, first, n, many); seen(n, many); };
    try { b.step(0); } finally { delete gl.drawArrays; delete gl.drawArraysInstanced; }
  };
  /** The arrays of what was drawn, for its instance `one` alone. */
  const arrays = (one) => {
    const parts = [];
    for (let i = 0; i < 9; i++) if (gl.getVertexAttrib(i, gl.VERTEX_ATTRIB_ARRAY_ENABLED)) {
      const g = (what) => gl.getVertexAttrib(i, what), divisor = g(gl.VERTEX_ATTRIB_ARRAY_DIVISOR), stride = g(gl.VERTEX_ATTRIB_ARRAY_STRIDE);
      parts.push([i, g(gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING), g(gl.VERTEX_ATTRIB_ARRAY_SIZE), g(gl.VERTEX_ATTRIB_ARRAY_TYPE), g(gl.VERTEX_ATTRIB_ARRAY_NORMALIZED), stride, gl.getVertexAttribOffset(i, gl.VERTEX_ATTRIB_ARRAY_POINTER) + (divisor ? one * stride : 0), divisor]);
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    for (const [i, buffer, size, type, norm, stride, at, divisor] of parts) { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, norm, stride, at); gl.vertexAttribDivisor(i, divisor); }
    return vao;
  };
  const rootsOf = (many) => {
    const v = new Float32Array(many * 8);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.getVertexAttrib(4, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING));
    gl.getBufferSubData(gl.ARRAY_BUFFER, 0, v);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return v;
  };
  /** Where the corners of a thing are from the eye, and their color, glow and how much of it is there. */
  const corners = (first, n) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, back);
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, n * 32, gl.DYNAMIC_READ);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.TRIANGLES);
    gl.drawArraysInstanced(gl.TRIANGLES, first, n, 1);
    gl.endTransformFeedback();
    gl.disable(gl.RASTERIZER_DISCARD);
    const v = new Float32Array(n * 8);
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, v);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    return v;
  };
  const sub = (a, c) => a.map((v, i) => v - c[i]), dot = (a, c) => a.reduce((s, v, i) => s + v * c[i], 0), long = (a) => Math.hypot(...a);
  const cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
  const uniform = (p, name) => gl.getUniform(p, gl.getUniformLocation(p, name));
  /** Runs `fn` with the GPU as it is needed here, and puts back what it was. */
  const aside = (fn) => {
    const was = { vao: gl.getParameter(gl.VERTEX_ARRAY_BINDING), program: gl.getParameter(gl.CURRENT_PROGRAM), frame: gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), view: gl.getParameter(gl.VIEWPORT), on: [gl.DEPTH_TEST, gl.CULL_FACE, gl.BLEND, gl.SAMPLE_ALPHA_TO_COVERAGE].filter((w) => gl.isEnabled(w)) };
    was.on.forEach((w) => gl.disable(w));
    try { return fn(was.program); } finally {
      gl.bindVertexArray(was.vao); gl.useProgram(was.program); gl.bindFramebuffer(gl.FRAMEBUFFER, was.frame); gl.viewport(...was.view); was.on.forEach((w) => gl.enable(w)); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    }
  };
  /** The spots to look at: of each thing at hand the largest face of each of its materials. */
  const spots = new Map();
  const survey = (within) => (program, points, many) => aside(() => {
    const listed = many > 0, unit = uniform(program, 'unit'), M = uniform(program, 'model');
    let one = 0, root = null;
    if (listed) {
      const r = rootsOf(many);
      let best = Infinity;
      for (let i = 0; i < many; i++) { const w = [0, 1, 2].map((k) => M[k] * r[i * 8] + M[4 + k] * r[i * 8 + 1] + M[8 + k] * r[i * 8 + 2] + M[12 + k]), d = long(w) / unit; if (d < best && d > 0.03) { best = d; one = i; } }
      if (best > within * 1.5) return;
      root = [r[one * 8], r[one * 8 + 1], r[one * 8 + 2]];
    } else if (long([M[12], M[13], M[14]]) / unit > within + 60) return;
    const p = flat(program);
    gl.useProgram(p);
    tell(program, p);
    const vao = arrays(one), v = corners(0, points), by = new Map();
    gl.deleteVertexArray(vao);
    for (let i = 0; i + 2 < points; i += 3) {
      const c = [0, 1, 2].map((k) => Array.from(v.subarray((i + k) * 8, (i + k) * 8 + 8))), at = c.map((x) => x.slice(0, 3)), n = cross(sub(at[1], at[0]), sub(at[2], at[0])), area = long(n) / 2;
      const mid = [0, 1, 2].map((k) => (at[0][k] + at[1][k] + at[2][k]) / 3), away = long(mid) / unit;
      if (!(area > 0) || c[0][7] < 0.02 || away < 0.02 || away > within) continue;
      const wide = Math.sqrt(area) / unit, score = Math.min(1, wide / (within > 1 ? 0.03 : away * 0.1)) / away, what = `${c[0].slice(3, 6).map((x) => Math.round(x * 5)).join('')} ${Math.round(c[0][6] * 4)}`;
      if (!(by.get(what)?.score > score)) by.set(what, { score, first: i, away, mid: mid.map((x) => x / unit), out: n.map((x) => (x / (area * 2)) * (dot(n, mid) > 0 ? -1 : 1)) });
    }
    for (const [what, s] of [...by].sort((x, y) => y[1].score - x[1].score)  .slice(0, within > 1 ? 4 : 2)) spots.set(`${root ? `grown ${root.map((x) => x.toFixed(2))}` : 'built'} ${points} ${what}`, { ...s, points, root, what, listed });
  });
  /** What is painted about spot `s`, SIZE pixels each way, as large as the eye sees them from the first place. */
  const paint = (s, program) => {
    const p = flat(program);
    gl.useProgram(p);
    tell(program, p);
    let one = 0;
    if (s.root) { const many = s.many, r = rootsOf(many); one = -1; for (let i = 0; i < many; i++) if (r[i * 8] === s.root[0] && r[i * 8 + 1] === s.root[1] && r[i * 8 + 2] === s.root[2]) one = i; if (one < 0) return null; }
    const vao = arrays(one), v = corners(s.first, 3), unit = uniform(program, 'unit');
    if (!s.corner) {
      const at = [0, 8, 16].map((k) => [v[k], v[k + 1], v[k + 2]].map((x) => x / unit)), x = sub(at[1], at[0]), n = cross(x, sub(at[2], at[0])), y = cross(n, x), ux = x.map((q) => q / long(x)), uy = y.map((q) => q / long(y)), mid = [0, 1, 2].map((k) => (at[0][k] + at[1][k] + at[2][k]) / 3);
      s.pixel = s.fine ?? Math.max(long(mid), 0.02) / 935; // local km across a pixel, of 1080
      s.corner = at.flatMap((c) => { const d = sub(c, mid); return [dot(d, ux), dot(d, uy)].map((q) => q / s.pixel / (SIZE / 2)); });
    }
    gl.uniform2fv(gl.getUniformLocation(p, 'corner_'), s.corner);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into);
    gl.viewport(0, 0, SIZE, SIZE);
    gl.clearBufferfv(gl.COLOR, 0, [-1, -1, -1, -1]);
    gl.drawArraysInstanced(gl.TRIANGLES, s.first, 3, 1);
    const px = new Float32Array(SIZE * SIZE * 4);
    gl.readPixels(0, 0, SIZE, SIZE, gl.RGBA, gl.FLOAT, px);
    gl.deleteVertexArray(vao);
    return px;
  };
  const light = (px) => { const g = new Float32Array(SIZE * SIZE); for (let i = 0; i < g.length; i++) g[i] = px[i * 4] < 0 ? NaN : px[i * 4] * 0.3 + px[i * 4 + 1] * 0.5 + px[i * 4 + 2] * 0.2; return g; };
  /** How alike two are, with one moved by so many pixels: 1 is the same. */
  const alike = (a, c, dx, dy) => {
    let n = 0, sa = 0, sc = 0, aa = 0, cc = 0, ac = 0;
    for (let y = Math.max(0, -dy); y < SIZE - Math.max(0, dy); y++) for (let x = Math.max(0, -dx); x < SIZE - Math.max(0, dx); x++) {
      const p = a[y * SIZE + x], q = c[(y + dy) * SIZE + x + dx];
      if (p !== p || q !== q) continue;
      n++; sa += p; sc += q; aa += p * p; cc += q * q; ac += p * q;
    }
    if (n < 600) return -1;
    const va = aa - (sa * sa) / n, vc = cc - (sc * sc) / n;
    return va > 1e-9 && vc > 1e-9 ? (ac - (sa * sc) / n) / Math.sqrt(va * vc) : va <= 1e-9 && vc <= 1e-9 ? 1 : 0;
  };
  const shift = (a, c) => {
    let best = [-2, 0, 0];
    for (let r = 0; r <= 30 && best[0] < 0.985; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x += Math.abs(y) === r ? 1 : Math.max(1, 2 * r)) { const v = alike(a, c, x, y); if (v > best[0] + 1e-4) best = [v, x, y]; }
    const [v, x, y] = best, peak = (l, r) => { const k = l + r - 2 * v; return k < -1e-6 ? (l - r) / (2 * k) : 0; };
    return { alike: v, px: Math.hypot(x + peak(alike(a, c, x - 1, y), alike(a, c, x + 1, y)), y + peak(alike(a, c, x, y - 1), alike(a, c, x, y + 1))) };
  };

  // ---- the ship, and where it is moved to ----
  const d = b.module.debug(game), up = d.crown, right = cross(d.nose, up), home = d.p, ahead = d.nose.map((v) => v * 1e5);
  const place = (m) => { const v = m / 1000 * scale, to = home.map((q, i) => q + (right[i] * 0.8 + d.nose[i] * 0.55 + up[i] * 0.23) * v); e.eph_warp(game, ...to, ...to.map((q, i) => q + ahead[i])); b.step(0); };
  let scale = 1;
  // (another planet may be in view: this is the one at hand)
  let least = Infinity;
  eachDraw((program) => { const M = uniform(program, 'model'), off = long([M[12], M[13], M[14]]); if (off < least) { least = off; scale = uniform(program, 'unit'); } });
  let began = null, list = [], first = new Map(), results = [];
  const take = (m) => {
    place(m);
    const moved = long(sub(b.module.debug(game).p, began)) / scale * 1000;
    const got = new Set();
    eachDraw((program, points, many) => aside(() => list.forEach((s, i) => {
      if (got.has(i) || s.points !== points || s.listed !== many > 0) return;
      gl.bindVertexArray(gl.getParameter(gl.VERTEX_ARRAY_BINDING));
      s.many = many;
      const was = gl.getParameter(gl.VERTEX_ARRAY_BINDING), px = paint(s, program);
      gl.bindVertexArray(was);
      if (!px) return;
      got.add(i);
      const g = light(px), r = results[i];
      if (!first.has(i)) { first.set(i, g); r.pixel = s.pixel * 1e6; const ok = [...g].filter((v) => v === v), mean = ok.reduce((x, y) => x + y, 0) / ok.length; r.contrast = ok.length < 600 ? 0 : Math.sqrt(ok.reduce((x, y) => x + (y - mean) ** 2, 0) / ok.length) / Math.max(mean, 1e-6); return; }
      const f = first.get(i);
      let sum = 0, n = 0, mean = 0;
      for (let k = 0; k < g.length; k++) if (g[k] === g[k] && f[k] === f[k]) { sum += (g[k] - f[k]) ** 2; mean += f[k]; n++; }
      r.steps.push({ moved, same: alike(f, g, 0, 0), changed: Math.sqrt(sum / n) / Math.max(mean / n, 1e-6), ...shift(f, g) });
    })));
  };
  place(0);
  for (let i = 0; i < 4; i++) b.step(0);
  eachDraw(survey(40));
  // (one of each material, the nearest first; then the eye is put CLOSE to each)
  const kinds = new Map(), start = home.slice(), done = [];
  for (const s of [...spots.values()].sort((x, y) => x.away - y.away)) { const k = `${s.listed} ${s.what}`; if (!kinds.has(k)) kinds.set(k, s); }
  // (of most there is nothing to see but their color: those that have a pattern go first)
  const looks = [...kinds.values()].slice(0, 40);
  for (const s of looks) { s.fine = 0.00015; s.rich = -1; }
  eachDraw((program, points, many) => { for (const s of looks) if (s.rich < 0 && s.points === points && s.listed === many > 0) aside(() => {
    s.many = many;
    const px = paint(s, program);
    if (!px) return;
    const ok = [...light(px)].filter((v) => v === v), mean = ok.reduce((x, y) => x + y, 0) / ok.length;
    s.rich = ok.length > 600 ? Math.sqrt(ok.reduce((x, y) => x + (y - mean) ** 2, 0) / ok.length) / Math.max(mean, 1e-6) : 0;
  }); });
  for (const s of looks.sort((x, y) => y.rich - x.rich).filter((s) => s.rich > 0.004)) {
    if (done.filter((r) => r.contrast > FAINT).length >= MOST) break;
    // (what it is like changes as one comes near, and the camera swings: aim again from there)
    let it = s;
    home.splice(0, 3, ...start);
    for (let lap = 0; lap < 4 && it && (!lap || it.away > CLOSE * 2); lap++) {
      home.splice(0, 3, ...home.map((v, i) => v + (it.mid[i] + it.out[i] * CLOSE) * scale));
      place(0);
      for (let i = 0; i < 4; i++) b.step(0);
      spots.clear();
      eachDraw(survey(40));
      const same = [...spots.values()].filter((q) => q.listed === s.listed && q.what === s.what);
      it = same.find((q) => String(q.root) === String(s.root)) ?? same.sort((x, y) => x.away - y.away)[0];
    }
    if (!it || it.away > 1.5) continue;
    began = b.module.debug(game).p;
    list = [it];
    first = new Map();
    results = list.map((q) => ({ what: `${q.listed ? 'grown' : 'built'} ${q.points} points, ${q.what}`, away: q.away * 1000, steps: [] }));
    for (const m of [0, ...STEPS]) take(m);
    done.push(...results);
  }
  results = done;
  gl.deleteTexture(page); gl.deleteFramebuffer(into); gl.deleteBuffer(back);
  return { scale, error: gl.getError(), altitude: d.altitude / scale, results, seen: looks.map((s) => `${s.listed ? 'grown' : 'built'} ${s.points} ${s.what} ${s.away.toFixed(1)} km: ${s.rich.toFixed(3)}`) };
}

await turn(1);
const browser = await launch(), url = await serve(root);
const queue = asked.map(String);
async function tour() {
  const page = await openGame(browser, url, { size: [640, 360], seed: DAY, ready: null });
  await page.waitForFunction(() => window.__EPHEMERIS_BLOOD?.renderer, null, { timeout: 60000 });
  await page.evaluate(() => { const b = window.__EPHEMERIS_BLOOD; b.stop(); b.pin(1); b.exports.eph_start(b.game, -1); });
  for (let what = queue.shift(); what; what = queue.shift()) await look(page, what);
}
async function look(page, what) {
  const spots = /^\d$/.test(what) ? HOME[what] : [null];
  let found = 0, bad = 0;
  for (const park of spots) {
    if (park) {
      await page.evaluate((park) => { const b = window.__EPHEMERIS_BLOOD; b.exports.eph_start(b.game, park[0]); b.fly((park[6] ?? 1 / 3) * 60, [], { each: 5 }); b.exports.eph_park(b.game, ...park.slice(0, 6)); b.fly(3, [], { each: 1, dt: 0 }); }, park);
    } else {
      const p = strangers.find((q) => q.sort === what && !q.star) ?? strangers.find((q) => q.sort === what);
      if (!p || !(await stand(page, p, 'near'))) { say(false, `${what}: not there`); continue; }
    }
    await ripe(page);
    const steps = park?.[6] ? [...STEPS, AFAR] : STEPS, { scale, error, altitude, results, seen } = await page.evaluate(measure, [steps, FAINT]);
    // (one that is too faint, or was not there every time, says nothing)
    const sure = results.filter((r) => r.contrast > FAINT && r.steps.length === steps.length);
    found += sure.length;
    if (!sure.length) say(false, `${what}: nothing to compare${park ? ` at ${park.slice(1, 3)}` : ''}`);
    if (all) console.log(`-- ${what}: ${altitude.toFixed(2)} km up, a world of ${scale.toFixed(3)} its size (${seen.join('; ')})`);
    if (error) say(false, `${what}: GL error ${error}`);
    for (const r of all ? results.filter((r) => r.steps.length) : sure) {
      const slid = sure.includes(r) && (r.steps.some((s) => s.same < ALIKE) || (park?.[6] && r.steps.at(-1).changed > OTHER));
      if (slid) bad++;
      if (all || slid) console.log(`   ${r.what}, ${r.away.toFixed(0)} m off, a pixel ${r.pixel.toFixed(0)} mm, contrast ${r.contrast.toFixed(3)}\n      ${r.steps.map((s) => `${s.moved < 1 ? s.moved.toFixed(2) : s.moved.toFixed(0)} m: ${s.px.toFixed(1)} px (${s.same.toFixed(2)} alike, ${s.alike.toFixed(2)} if moved back, ${(s.changed * 100).toFixed(1)}% other)`).join('  ')}`);
    }
  }
  if (found) say(!bad, `${what}: what is painted on ${found} things near the ship ${bad ? `goes along with the ship on ${bad} of them` : 'stays where it is'}`);
}
await Promise.all([tour(), tour()]);
await browser.close();
finish();
