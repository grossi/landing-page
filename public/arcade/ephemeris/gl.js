// The renderer: draws the list the Blood game hands over, and nothing else.
import { createBend } from './bend.js';
import { createBloom } from './bloom.js';
import { MIX, UNITS, blend, cull } from './calls.js';
import { createChoice } from './choice.js';
import { createClock } from './clock.js';
import { createHeavens } from './heavens.js';
import { createLooks } from './kits.js';
import { EXTRA, EYELET, HEAD, MESH, PLANET, PROGRAM, SIGNALS, STRIDE, TILE_FLOATS, TILE_INDEX, TILE_SLOTS } from './layout.js';
import { createMeshes } from './meshes.js';
import { createNoise } from './noise.js';
import { createPrograms } from './programs.js';
import { createRehearsal } from './rehearse.js';
import { createShadows } from './shadows.js';
import { createSkinMaps } from './skinmaps.js';
import { ROWS, effectOf, isSmall, isSoft, mixOf } from './table.js';
import { inView } from './vectors.js';
import { worlds } from './worlds/index.js';

const FAR = 200000, NEAR = 0.008;
const { HOLE, GROUND, FLOOD, AIR, SKY, STARS, DOTS, WEATHER, CLOUDS, STAR, SCENERY, MOTES, EFFECT } = PROGRAM;
const TILES = [2, 4]; // of the sheet that clouds and tails are painted on
// Samples to a pixel. It never changes: every shader would have to be made again for it.
const SAMPLES = 4;
// What a planet's programs are told of what its draw says: the uniform, its place, and how many numbers it is.
const TOLD = Object.entries({ seed: 1, radius: 1, unit: 1, altitude: 1, skyUp: 3, lampPosition: 3, shipAt: 3, lampDirection: 3, stretch: 1, level: 1, stuff: 1, under: 1, anchor: 3, tiled: 1,
  sunWide: 1, eyeAt: 3, shipDir: 3, minWidth: 1, addGlow: 1, stands: 3, span: 2 }).map(([name, size]) => [name, PLANET[name], size]);

/** `kept` is the geometry of a renderer whose context was lost, to go on with. */
export function createRenderer(canvas, kept = new Map(), phone = false) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL 2 is not available');
  // how depth is kept: see shaders/common.js. `?depth=log` asks for the slow way
  const clip = /[?&]depth=log/.test(location.search) ? null : gl.getExtension('EXT_clip_control');
  const farther = clip && gl.getExtension('EXT_conservative_depth');
  const PROLOGUE = clip ? '#version 300 es\n#define REVERSED\n' : '#version 300 es\n';
  const prologue = (text) => (farther && text.includes('CONSERVATIVE') ? `${PROLOGUE}#extension GL_EXT_conservative_depth : require\n#define CONSERVATIVE\n` : PROLOGUE);
  const DEPTH = clip ? gl.DEPTH_COMPONENT32F : gl.DEPTH_COMPONENT24;
  // a height is a half float, and what is not drawn on has no mipmaps made of it
  const mips = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));

  const noise = createNoise(gl);
  const { rehearse, drawnAs, strangers } = createRehearsal(gl, { depth: DEPTH, samples: SAMPLES, light: mips ? gl.RGBA16F : gl.RGBA8 });
  const programs = createPrograms(gl, { prologue, units: UNITS, rehearse: (p) => (p.key === 'gasNoise' ? noise.paintBlock(p) : rehearse(p)) });
  const choice = createChoice(programs), { find } = choice;

  const meshes = createMeshes(gl, kept), skins = createSkinMaps(gl, { mips, across: phone ? 8 : 14 }), clock = createClock(gl, programs);

  // ---- the picture: painted with a few samples to a pixel, then shown ----
  const picture = { into: gl.createFramebuffer(), color: gl.createRenderbuffer(), depth: gl.createRenderbuffer(), size: '' };
  function begun() {
    const size = `${canvas.width}x${canvas.height}`;
    gl.bindFramebuffer(gl.FRAMEBUFFER, picture.into);
    if (size === picture.size) return;
    picture.size = size;
    for (const [part, at, format] of [[picture.color, gl.COLOR_ATTACHMENT0, gl.RGB8], [picture.depth, gl.DEPTH_ATTACHMENT, DEPTH]]) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, part);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, SAMPLES, format, canvas.width, canvas.height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, part);
    }
  }
  /** Copies the picture so far to the screen, or into another buffer. */
  function show(into = null) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, picture.into);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, into);
    gl.blitFramebuffer(0, 0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    if (!into) gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into ? picture.into : null);
  }
  // half-size, for soft volumes, with a copy of the picture's depth to stop at
  const veil = { depth: gl.createTexture(), depthTo: gl.createFramebuffer(), paint: gl.createTexture(), into: gl.createFramebuffer(), size: '', w: 0, h: 0 };
  /** Paints every soft effect in the list small, then lays them over the picture. */
  function paintVeil(d, count, s) {
    const { width, height } = canvas;
    if (veil.size !== picture.size) {
      const k = Math.min(0.5, Math.max(0.4, Math.sqrt(300000 / (width * height))));
      Object.assign(veil, { size: picture.size, w: Math.ceil(width * k), h: Math.ceil(height * k) });
      for (const [t, unit, format, w, h, filter, into, at] of [[veil.depth, 9, DEPTH, width, height, gl.NEAREST, veil.depthTo, gl.DEPTH_ATTACHMENT], [veil.paint, 10, gl.RGBA8, veil.w, veil.h, gl.LINEAR, veil.into, gl.COLOR_ATTACHMENT0]]) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        if (unit === 9) gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, gl.DEPTH_COMPONENT, clip ? gl.FLOAT : gl.UNSIGNED_INT, null);
        else gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        for (const [key, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, v);
        gl.bindFramebuffer(gl.FRAMEBUFFER, into);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, at, gl.TEXTURE_2D, t, 0);
      }
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, picture.into);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, veil.depthTo);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.activeTexture(gl.TEXTURE10);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, veil.into);
    gl.viewport(0, 0, veil.w, veil.h);
    gl.disable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.clearColor(0, 0, 0, 1);
    blend(gl, MIX.VEIL);
    let current = null;
    for (let i = 0; i < count; i++) {
      const at = i * STRIDE;
      if (!isSoft(d, at)) continue;
      const p = find(d, at);
      if (!p) continue;
      if (p !== current) {
        drawnAs(p, 'plain', MIX.VEIL);
        gl.useProgram(p.program);
        frameUniforms(p, s);
        gl.uniform2f(p.at.across, veil.w, veil.h);
        current = p;
      }
      cull(gl, d[at + HEAD.cull]);
      drawUniforms(p, d, at, s);
      meshes.draw(d, at);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, picture.into);
    gl.viewport(0, 0, width, height);
    const p = programs.get('softly');
    drawnAs(p, 'picture', MIX.LAID);
    gl.activeTexture(gl.TEXTURE10);
    gl.bindTexture(gl.TEXTURE_2D, veil.paint);
    gl.useProgram(p.program);
    depths(p, false);
    gl.uniform2f(p.at.across, width, height);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
  }

  // painted with four samples to a texel, so that its edges have a slope to them
  const small = { paint: gl.createTexture(), depth: gl.createTexture(), into: gl.createFramebuffer(), colors: gl.createRenderbuffer(), depths: gl.createRenderbuffer(), many: gl.createFramebuffer(), w: 0, h: 0 };
  /** Paints a flood that is soft enough for it at half size. True if there is one. */
  function paintFlood(d, count, s) {
    let at = -1;
    for (let i = 0; i < count && at < 0; i++) if (isSmall(d, i * STRIDE)) at = i * STRIDE;
    const p = at < 0 ? null : find(d, at);
    if (!p) return;
    drawnAs(p, 'small', MIX.NONE);
    const k = Math.min(1, Math.max(0.42, Math.sqrt(300000 / (canvas.width * canvas.height)))), w = Math.ceil(canvas.width * k), h = Math.ceil(canvas.height * k);
    if (small.w !== w || small.h !== h) {
      Object.assign(small, { w, h });
      gl.bindFramebuffer(gl.FRAMEBUFFER, small.into);
      for (const [t, unit, part] of [[small.paint, 11, gl.COLOR_ATTACHMENT0], [small.depth, 12, gl.DEPTH_ATTACHMENT]]) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        if (unit === 11) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        else gl.texImage2D(gl.TEXTURE_2D, 0, DEPTH, w, h, 0, gl.DEPTH_COMPONENT, clip ? gl.FLOAT : gl.UNSIGNED_INT, null);
        for (const [key, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, v);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, part, gl.TEXTURE_2D, t, 0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, small.many);
      for (const [part, at, format] of [[small.colors, gl.COLOR_ATTACHMENT0, gl.RGBA8], [small.depths, gl.DEPTH_ATTACHMENT, DEPTH]]) {
        gl.bindRenderbuffer(gl.RENDERBUFFER, part);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, format, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, part);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, small.many);
    gl.viewport(0, 0, w, h);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.clearColor(0, 0, 0, 1);
    gl.useProgram(p.program);
    frameUniforms(p, s);
    cull(gl, d[at + HEAD.cull]);
    drawUniforms(p, d, at, s);
    meshes.draw(d, at);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, small.many);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, small.into);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  const haze = { into: gl.createFramebuffer(), of: new Map([[WEATHER, gl.createTexture()], [CLOUDS, gl.createTexture()]]), w: 0, h: 0 };
  /** Paints the sky and the clouds of the world at hand at half size, each by itself. */
  function paintHaze(d, count, s) {
    const w = Math.ceil(canvas.width / 2), h = Math.ceil(canvas.height / 2);
    gl.activeTexture(gl.TEXTURE10);
    if (haze.w !== w || haze.h !== h) {
      Object.assign(haze, { w, h });
      for (const t of haze.of.values()) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        for (const [key, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, v);
      }
    }
    for (let i = 0; i < count; i++) {
      const at = i * STRIDE, t = haze.of.get(d[at]), p = t && find(d, at);
      if (!p) continue;
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, haze.into);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.clearColor(0, 0, 0, 1);
      drawnAs(p, 'plain', MIX.LAID);
      blend(gl, MIX.LAID);
      cull(gl, d[at + HEAD.cull]);
      gl.useProgram(p.program);
      frameUniforms(p, s);
      drawUniforms(p, d, at, s);
      meshes.draw(d, at);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** Lays one of them into the picture, on the side of its ball that is seen first. */
  function layHaze(p, d, at, s) {
    gl.useProgram(p.program);
    drawnAs(p, 'picture', MIX.LAID);
    blend(gl, MIX.LAID);
    // over the clouds it is the outside, under them and in the sky the inside
    const deck = Math.hypot(d[at + 8], d[at + 9], d[at + 10]) + Math.max(0, d[at + EXTRA + 15] - 13) * d[at + EXTRA + 3], out = d[at] === CLOUDS && Math.hypot(d[at + 20], d[at + 21], d[at + 22]) > deck;
    gl.enable(gl.CULL_FACE);
    gl.cullFace(out ? gl.BACK : gl.FRONT);
    gl.depthMask(false);
    gl.activeTexture(gl.TEXTURE10);
    gl.bindTexture(gl.TEXTURE_2D, haze.of.get(d[at]));
    frameUniforms(p, s);
    drawUniforms(p, d, at, s);
    gl.uniform2f(p.at.across, canvas.width, canvas.height);
    meshes.draw(d, at);
  }

  /** Which way depth runs: the sun's view keeps the usual one. */
  function depthOf(eye) {
    const reversed = clip && eye;
    if (clip) clip.clipControlEXT(clip.LOWER_LEFT_EXT, reversed ? clip.ZERO_TO_ONE_EXT : clip.NEGATIVE_ONE_TO_ONE_EXT);
    gl.depthFunc(reversed ? gl.GEQUAL : gl.LEQUAL);
    gl.clearDepth(reversed ? 0 : 1);
  }

  // ---- a frame ----
  function frameUniforms(p, s) {
    const u = p.at;
    if (u.lens) gl.uniform4f(u.lens, s.lens[0], s.lens[1], s.lens[2], s.lens[3]);
    if (u.view) gl.uniformMatrix3fv(u.view, false, s.view);
    if (u.density) gl.uniform1f(u.density, s.density);
    if (u.time) gl.uniform1f(u.time, s.time);
    if (u.tide) gl.uniform1f(u.tide, s.tide);
    if (u.dark) gl.uniform1f(u.dark, s.dark);
    if (u.ratio) gl.uniform1f(u.ratio, s.ratio);
    if (u.samples) gl.uniform1f(u.samples, SAMPLES);
    if (u.screen) gl.uniform1f(u.screen, s.half ?? canvas.height * 0.5);
    if (u.sunMatrix) gl.uniformMatrix4fv(u.sunMatrix, false, s.sunMatrix ?? new Float32Array(16));
    if (u.shade) gl.uniform1f(u.shade, s.shade ?? 0);
  }
  const isOut = (d, at) => d[at + 2] >= 8;
  /** How far off a program takes its things to be. What is out in space, seen from
   *  under a world's sky, is behind all of that world, however near the next one is;
   *  and `nearer` is a share of its way that a thing is brought closer. */
  function depths(p, out, nearer = 0) {
    const u = p.at, key = out ? -1 - nearer : nearer;
    if (p.depths === key) return;
    p.depths = key;
    if (clip) {
      const by = NEAR * (out ? 1e-4 : 1) * (1 + nearer);
      if (u.depth) gl.uniform2f(u.depth, 0, by);
      if (u.depthBy) gl.uniform1f(u.depthBy, by);
      return;
    }
    const by = 1 / Math.log2(FAR + 1);
    if (u.depth) gl.uniform2f(u.depth, -(FAR + NEAR) / (FAR - NEAR), (-2 * FAR * NEAR) / (FAR - NEAR));
    if (u.depthBy) gl.uniform1f(u.depthBy, by * (out ? 0.1 : 0.9));
    if (u.depthFrom) gl.uniform1f(u.depthFrom, out ? (nearer ? 0.8 : 0.9) : by * 0.9 * Math.log2(1 - nearer));
  }
  function drawUniforms(p, d, at, s) {
    const u = p.at, x = at + EXTRA;
    // one look of the ground laid over the other stands a little in front of it,
    // and in a sky the sun before the planets: nothing here would dim for an eclipse
    const out = isOut(d, at);
    depths(p, out, d[at] === GROUND || d[at] === SCENERY ? d[at + HEAD.size] : out && d[at] === STAR ? 1000 : 0);
    if (u.model) gl.uniformMatrix4fv(u.model, false, d, at + HEAD.model, 16);
    if (u.color) gl.uniform4fv(u.color, d, at + HEAD.color, 4);
    if (u.alpha) gl.uniform1f(u.alpha, d[at + HEAD.alpha]);
    if (u.size) gl.uniform1f(u.size, d[at + HEAD.size] * (d[at] === DOTS ? s.ratio : 1));
    if (u.sun) gl.uniform3fv(u.sun, d, at + PLANET.sunDirection, 3);
    if (u.listed) gl.uniform1f(u.listed, d[at + HEAD.list] > 0 ? 1 : 0);
    if (u.own) gl.uniform1fv(u.own, d, x, d[at] === HOLE ? 50 : 8);
    if (u.told) gl.uniform4fv(u.told, d, x, 52);
    if (ROWS[d[at]] && !ROWS[d[at]].own) return;
    for (const [name, k, size] of TOLD) {
      if (!u[name]) continue;
      if (size === 3) gl.uniform3fv(u[name], d, at + k, 3);
      else if (size === 2) gl.uniform2f(u[name], d[at + k], d[at + k + 1]);
      else gl.uniform1f(u[name], d[at + k]);
    }
    if (u.signals) gl.uniform1fv(u.signals, d, at + SIGNALS, 32);
    if (u.params) gl.uniform1fv(u.params, d, at + PLANET.params, 16);
    if (u.skinA) skins.tell(u, d, at, s);
    if (u.drift) {
      const m = worlds[d[x]].motes ?? {};
      gl.uniform3fv(u.drift, m.drift ?? [0, 0, 0]);
      gl.uniform1f(u.moteSize, m.size ?? 0.004);
    }
  }
  const scene = gl.createTexture(), sceneTo = gl.createFramebuffer();
  let sceneSize = '';
  function copyScene() {
    const size = `${canvas.width}x${canvas.height}`;
    gl.activeTexture(gl.TEXTURE8);
    gl.bindTexture(gl.TEXTURE_2D, scene);
    if (size !== sceneSize) {
      sceneSize = size;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, canvas.width, canvas.height, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneTo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scene, 0);
    }
    show(sceneTo);
  }

  const sheet = { paint: gl.createTexture(), far: gl.createTexture(), into: gl.createFramebuffer(), w: 0, h: 0 };
  /** How much of its tile a volume is painted on: less from inside it, where all of it is soft. */
  const share = (d, at) => ([8, 12, 16].every((k) => {
    const [x, y, z] = d.subarray(at + k, at + k + 3);
    return Math.abs(x * d[at + 20] + y * d[at + 21] + z * d[at + 22]) < 0.5 * (x * x + y * y + z * z);
  }) ? 0.7 : 1);
  /** Paints the nearest volumes small. Returns the tile of each, by its place in the list. */
  function soften(d, count, s) {
    // as many pixels on a phone as on a wide screen: a quarter of 1280 x 720
    const tile = new Map(), k = Math.min(1, Math.sqrt(230400 / (canvas.width * canvas.height))), w = Math.ceil(canvas.width * k), h = Math.ceil(canvas.height * k);
    for (let i = count - 1; i >= 0 && tile.size < TILES[0] * TILES[1]; i--) if (ROWS[d[i * STRIDE]]?.sheet) tile.set(i, tile.size);
    if (!tile.size) return tile;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.into);
    if (sheet.w !== w || sheet.h !== h) {
      Object.assign(sheet, { w, h });
      [sheet.paint, sheet.far].forEach((t, k) => {
        gl.activeTexture(gl.TEXTURE5 + k);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w * TILES[0], h * TILES[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, k ? gl.NEAREST : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, k ? gl.NEAREST : gl.LINEAR);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, gl.TEXTURE_2D, t, 0);
      });
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.clearColor(0, 0, 0, 1);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    for (const [i, n] of tile) {
      const p = find(d, i * STRIDE);
      drawnAs(p, 'sheet', MIX.NONE);
      gl.useProgram(p.program);
      const part = share(d, i * STRIDE);
      gl.viewport((n % TILES[0]) * w, Math.floor(n / TILES[0]) * h, Math.round(w * part), Math.round(h * part));
      frameUniforms(p, s);
      drawUniforms(p, d, i * STRIDE, s);
      gl.uniform1f(p.at.small, 1);
      meshes.draw(d, i * STRIDE);
      gl.uniform1f(p.at.small, 0);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return tile;
  }

  /** Goes on with a program for the draws of this frame. */
  const begin = (p, s) => { gl.useProgram(p.program); frameUniforms(p, s); };
  const draw = (p, d, at, s) => { drawUniforms(p, d, at, s); meshes.draw(d, at); };
  // what the others draw with
  const pen = { depth: DEPTH, samples: SAMPLES, programs, choice, meshes, drawnAs, depthOf, begin, tell: drawUniforms, draw };
  const sun = createShadows(gl, pen), heavens = createHeavens(gl, pen);
  const looks = createLooks(meshes.all);
  const bend = createBend(gl), bloom = createBloom(gl, programs, drawnAs);
  gl.enable(gl.DEPTH_TEST);
  depthOf(true);
  gl.clearColor(0, 0, 0, 1);

  /** Draws `count` entries of the list. `s` holds the frame's lens, view and weather. */
  const render = (d, count, s) => clock.timed(s.frame, () => paint(...choice.drawable(d, count), s));
  function paint(given, many, s) {
    meshes.ground.indexes = s.terrain;
    const { list: d, count, hidden } = looks.unfold(given, many, s, canvas.height);
    noise.use();
    sun.paint(d, count, s);
    heavens.paint(d, count, s);
    gl.disable(gl.BLEND);
    const tile = soften(d, count, s);
    sun.use();
    paintFlood(d, count, s);
    paintHaze(d, count, s);
    begun();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const seen = new Set();
    let current = null, mixed = -1, culled = -1, soft = -1, shared = false;
    for (let i = 0; i < count; i++) if (isSoft(d, i * STRIDE)) soft = i;
    for (let i = 0; i < count; i++) {
      const at = i * STRIDE, id = d[at];
      if (i <= soft && isSoft(d, at)) {
        if (i === soft) {
          gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
          shared = false;
          paintVeil(d, count, s);
          current = null;
          mixed = culled = -1;
        }
        continue;
      }
      if (id === HOLE) { copyScene(); bend.behind(picture.into, canvas.width, canvas.height, DEPTH); }
      if (isSmall(d, at)) {
        const p = programs.get('floodLaid');
        drawnAs(p, 'picture', MIX.LAID);
        gl.useProgram(p.program);
        gl.uniform2f(p.at.across, canvas.width, canvas.height);
        blend(gl, MIX.LAID);
        gl.disable(gl.CULL_FACE);
        gl.depthMask(true);
        gl.bindVertexArray(null);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        current = null;
        mixed = culled = -1;
        continue;
      }
      if (hidden[i]) continue;
      // (a world that is behind the eye has up to 40,000 points all the same; its air goes an eighth farther out)
      if ((id === GROUND || id === AIR) && d[at + 1] !== MESH.TERRAIN && !inView(d.subarray(at + 20, at + 23), d[at + EXTRA + 2] * 1.15, s)) continue;
      if (id === WEATHER || id === CLOUDS) {
        const p = choice.layer(d, at);
        if (!p || !find(d, at)) continue;
        if (shared) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        shared = false;
        layHaze(p, d, at, s);
        current = null;
        mixed = culled = -1;
        continue;
      }
      const m = meshes.all.get(d[at + 1]), p = m && (tile.has(i) ? choice.layer(d, at) : find(d, at));
      if (!p) continue;
      if (p !== current) {
        gl.useProgram(p.program);
        current = p;
        if (!seen.has(p)) {
          seen.add(p);
          frameUniforms(p, s);
        }
      }
      const mix = mixOf(effectOf(d, at), d[at + HEAD.blend]);
      drawnAs(p, 'picture', id === SCENERY ? MIX.COVER : mix);
      if (mix !== mixed) blend(gl, mixed = mix);
      if (d[at + HEAD.cull] !== culled) cull(gl, culled = d[at + HEAD.cull]);
      // the sea is seen through but still stands in front of what is behind it
      gl.depthMask((mixed === MIX.NONE && id !== SKY) || id === FLOOD || id === HOLE || id === GROUND);
      drawUniforms(p, d, at, s);
      if ((id === SCENERY) !== shared) {
        shared = id === SCENERY;
        if (shared) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        else gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      }
      if (id === HOLE) bend.tell(p.at, d, at);
      if (tile.has(i)) {
        const part = share(d, at), { w, h } = sheet;
        gl.uniform4f(p.at.tile, tile.get(i) % TILES[0], Math.floor(tile.get(i) / TILES[0]), Math.round(w * part) / w, Math.round(h * part) / h);
        gl.uniform2f(p.at.across, canvas.width, canvas.height);
      }
      meshes.draw(d, at, id === MOTES ? worlds[d[at + EXTRA]].motes?.count ?? 0 : undefined);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    const light = bloom.needs(d, count, s.ground);
    if (light.strength > 0) { copyScene(); bloom.show(scene, canvas.width, canvas.height, light, s.time); } else show();
  }
  return {
    near: skins.near, nearBlock: skins.nearBlock,
    gl, kept, picture, sizes: meshes.sizes, kitMesh: meshes.kitMesh, kitDrop: meshes.kitDrop, upload: meshes.upload,
    /** Another eye on the list, for whoever measures what is put on it. */
    looksAnew: () => createLooks(meshes.all), tile: meshes.tile, stitch: meshes.stitch, noise: noise.take, render, skinFace: skins.skinFace, skinDone: skins.skinDone, skins: skins.skins, dropSkin: skins.dropSkin, lacks: choice.lacks, owe: clock.owe, behind: clock.behind, queued: clock.queued, strangers,
    /** True when something large can be uploaded without the page having to wait. */
    get open() { return !programs.busy && !clock.behind(); },
    /** Goes on with the shaders, before a frame; `most` as in programs.js. True when all are ready. */
    warm(most) {
      programs.turn(most);
      return programs.done === programs.of;
    },
    hurry: choice.hurry, has: choice.has, madeOf: choice.madeOf,
    /** How far along they are, 0 to 1. */
    get made() { return programs.done / programs.of; },
    /** ms the GPU took for a frame lately, or null where it does not say. */
    get took() { return clock.took; },
    /** What the hole bends: for the checks. */
    get skies() { return heavens.skies; },
  };
}
