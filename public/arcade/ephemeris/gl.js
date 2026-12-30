// The renderer: draws the list the Blood game hands over, and nothing else.
import { createBend } from './bend.js';
import { SOURCES as BLOOM, createBloom } from './bloom.js';
import * as eyelet from './shaders/hole.js';
import * as space from './shaders/space.js';
import { GAS } from './shaders/deep.js';
import { createLooks } from './kits.js';
import { BLOCK, LEVELS, MIPS, createNear } from './near.js';
import { createPrograms } from './programs.js';
import { FADE } from './skins.js';
import { DIVED, programsOf } from './shaders/world.js';
import { AT_END, HEAD, fragment } from './shaders/common.js';
import { worlds } from './worlds/index.js';

const FAR = 200000, NEAR = 0.008;
const STRIDE = 112, EXTRA = 28, SIGNALS = 80;
// Program ids, as src/world.blood numbers them. From 8 on, each world has its own.
const SHARED = { 1: 'flat', 3: 'glow', 4: 'points', 5: 'dots', 6: 'sky', 7: 'stars', 11: 'rings', 12: 'star', 13: 'moon',
  20: 'rock', 21: 'slab', 22: 'craft', 23: 'nebula', 24: 'tail', 25: 'beam', 26: 'flare', 27: 'ripple', 28: 'haze', 29: 'whirl', 30: 'ship', 31: 'plume', 32: 'stream', 33: 'corona', 34: 'jar', 18: 'hole', 40: 'puffs', 41: 'hush' };
const OWN = { 8: 'ground', 9: 'flood', 10: 'air', 14: 'weather', 15: 'clouds', 16: 'scenery', 17: 'motes' };
// How each is blended when it is drawn: 0 not at all, 1 over, 2 added, 3 over and already
// multiplied. A look that is not here is made in the middle of a flight, and is felt.
const LOOKS = { flat: [0, 1], glow: [2], points: [1, 2], dots: [1], sky: [0], stars: [2], rings: [1], star: [0], moon: [0, 1], rock: [0, 1], slab: [0, 1], craft: [0, 1],
  nebulaLaid: [1], tailLaid: [1, 2], beamLaid: [1, 2], flare: [1, 2], ripple: [1, 2], haze: [1, 2], whirl: [1, 2], ship: [0], plume: [2], stream: [1, 2], corona: [2], jar: [0, 1, 2], hole: [1], holeNear: [1],
  puffs: [1], hush: [1], softly: [3], floodLaid: [3], ground: [0, 1], groundNear: [0], flood: [0, 1], air: [2], weatherLaid: [3], cloudsLaid: [3], scenery: [0], motes: [1], groundDeep: [0, 1], floodDeep: [0, 1] };
// The sky and the clouds are painted at half size too, before the picture is, and laid into it.
const LAID = { 14: 'weatherLaid', 15: 'cloudsLaid' };
const HOLE = 18, GROUND = 8, FLOOD = 9, AIR = 10, SKY = 6, STARS = 7, DOTS = 5, WEATHER = 14, CLOUDS = 15, STAR = 12, SCENERY = 16;
// Clouds and tails are painted small, each on a tile of one sheet, then laid over the picture.
const SOFT = { 23: 'nebulaLaid', 24: 'tailLaid', 25: 'beamLaid' }, TILES = [2, 4];
// What of space is painted into the sky that the hole bends, so that a world behind the
// eye is seen round it as well: worlds, their air and rings, suns, moons, and what is built.
const ROUND = new Set([3, 8, 10, 11, 12, 13, 20, 21, 22, 34]);
const M_HULL = 19, M_TERRAIN = 28, TILE_FLOATS = 1859, TILE_INDEX = 864, TILE_SLOTS = 900, GROUND_STRIDE = 11;
const EACH_FRAME = new Set([23, 24, 41, 42, 43]); // meshes the game sends afresh every frame: dust, dots, the wake, the ship's two ribbons
// Samples to a pixel. It never changes: every shader would have to be made again for it.
const SAMPLES = 4;
const SHADOW = 2048, SHADOW_REACH = 16;
const PLANTED = 7; // the stride of a list of plants
// What the numbers in a planet's draw mean: name, place among its extras, size.
const PLANET = [['seed', 1, 1], ['radius', 2, 1], ['unit', 3, 1], ['altitude', 4, 1], ['skyUp', 5, 3], ['lampPosition', 8, 3], ['shipAt', 8, 3], ['lampDirection', 11, 3],
  ['stretch', 14, 1], ['level', 15, 1], ['stuff', 16, 1], ['under', 17, 1], ['anchor', 18, 3], ['tiled', 21, 1], ['sunWide', 23, 1], ['eyeAt', 24, 3], ['shipDir', 31, 3], ['minWidth', 34, 1], ['addGlow', 36, 1], ['stands', 31, 3], ['span', 34, 2]];

// dims the sky behind everything as day comes up over it
const HUSH = [`${HEAD}layout(location = 0) in vec3 position; void main() { gl_Position = vec4(position.xy * 2., 0., 1.); ${AT_END} }`, fragment('uniform vec4 color; void main() { pixel = color; }')];

/** `kept` is the geometry of a renderer whose context was lost, to go on with. */
export function createRenderer(canvas, kept = new Map(), phone = false) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL 2 is not available');
  // how depth is kept: see shaders/common.js. `?depth=log` asks for the slow way
  const clip = /[?&]depth=log/.test(location.search) ? null : gl.getExtension('EXT_clip_control');
  const farther = clip && gl.getExtension('EXT_conservative_depth');
  const PROLOGUE = clip ? '#version 300 es\n#define REVERSED\n' : '#version 300 es\n';
  const prologue = (text) => (farther && text.includes('CONSERVATIVE') ? `${PROLOGUE}#extension GL_EXT_conservative_depth : require\n#define CONSERVATIVE\n` : PROLOGUE);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  // a height is a half float, and what is not drawn on has no mipmaps made of it
  const mips = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');

  // ---- programs: see programs.js ----
  const UNITS = { atlas: 0, skinA: 1, skinB: 2, sunView: 3, gas: 4, sheet: 5, sheetDepth: 6, heavensAt: 7, scene: 8, depthSeen: 9, layer: 10, floodPaint: 11, floodDepth: 12, nearA: 13, nearB: 14, otherAt: 10 };
  const programs = createPrograms(gl, { prologue, units: UNITS, rehearse });
  programs.declare({ gasNoise: GAS, ...space.SOURCES, ...eyelet.SOURCES, hush: HUSH, ...BLOOM });
  const ofWorld = (kind) => [...programs.keys()].filter((key) => key.endsWith(`:${kind}`));
  // a world whole is seen from afar long before what is on it
  const whole = (kind) => ['ground', 'air', 'flood', 'clouds', 'cloudsLaid'].map((name) => `${name}:${kind}`);
  const kinds = [6, 0, 1, 2, 3, 4, 5, 7, 8];
  for (const kind of kinds) programs.declare(Object.fromEntries(Object.entries(programsOf(worlds[kind])).map(([name, source]) => [`${name}:${kind}`, source])));
  programs.want(kinds.flatMap(whole));
  /** The key of what a draw asks for. */
  const names = new Map();
  function keyOf(id, kind, d, o) {
    // from near the hole its shadow is a window
    if (id === HOLE && d && (d[o + EXTRA + 6] >= 0 || Math.hypot(d[o + 20], d[o + 21], d[o + 22]) < eyelet.SHOWS * d[o + EXTRA])) return 'holeNear';
    if (SHARED[id]) return SHARED[id];
    // within a deep sea a shader of its own, and the tiles of the world at hand have one too
    if (d && worlds[kind]?.water && d[o + EXTRA + 17] > 0 && DIVED.includes(OWN[id])) return `${OWN[id]}Deep:${kind}`;
    if (id === GROUND && d && d[o + EXTRA + 21] > 0) return `groundNear:${kind}`;
    const at = id * 16 + kind;
    if (!names.has(at)) {
      const key = id > 100 ? `effect${id - 100}:${kind}` : `${OWN[id]}:${kind}`;
      names.set(at, programs.has(key) ? key : null);
    }
    return names.get(at);
  }
  const find = (id, kind, d, at) => programs.get(keyOf(id, kind, d, at));
  /** Tells of a draw in a way that `rehearse` did not try. */
  const strangers = new Set();
  function drawnAs(p, into, mix) {
    const look = `${into} ${mix}`;
    if (!p.looks.has(look)) { p.looks.add(look); strangers.add(`${p.key} in ${look}`); }
  }
  // a pixel or so of every kind of picture that is painted here
  const scraps = new Map();
  function scrap(what) {
    if (scraps.has(what)) return gl.bindFramebuffer(gl.FRAMEBUFFER, scraps.get(what));
    const into = gl.createFramebuffer();
    scraps.set(what, into);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into);
    const paint = (format, at, many) => {
      const part = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, part);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, format, 4, 4);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, part);
    };
    const far = clip ? gl.DEPTH_COMPONENT32F : gl.DEPTH_COMPONENT24;
    if (what === 'picture') { paint(gl.RGB8, gl.COLOR_ATTACHMENT0, SAMPLES); paint(far, gl.DEPTH_ATTACHMENT, SAMPLES); }
    if (what === 'small') { paint(gl.RGBA8, gl.COLOR_ATTACHMENT0, 4); paint(far, gl.DEPTH_ATTACHMENT, 4); }
    if (what === 'plain') paint(gl.RGBA8, gl.COLOR_ATTACHMENT0, 0);
    if (what === 'light') paint(mips ? gl.RGBA16F : gl.RGBA8, gl.COLOR_ATTACHMENT0, 0);
    if (what === 'sheet') { paint(gl.RGBA8, gl.COLOR_ATTACHMENT0, 0); paint(gl.RGBA8, gl.COLOR_ATTACHMENT1, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); }
    if (what === 'shadow') { paint(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT, 0); gl.drawBuffers([gl.NONE]); }
  }
  /** Every way a program is drawn: what into, and how blended. 4 is with the picture's samples covered in part, 5 as the veil is. */
  function looksOf(key) {
    const [name, kind] = key.split(':'), w = worlds[kind];
    if (name.startsWith('shadow')) return [['shadow', 0]];
    if (Object.hasOwn(BLOOM, name)) return [name === 'bloomShown' ? ['screen', 0] : ['light', name === 'bloomLarger' ? 6 : 0]];
    // (more of them than there are tiles for are drawn as they are)
    if (Object.values(SOFT).includes(`${name}Laid`)) return [['sheet', 0], ['picture', name === 'nebula' ? 1 : 2]];
    if (name.startsWith('effect')) {
      const e = w.effects[name.slice(6) - 1];
      return [e.soft ? ['plain', 5] : ['picture', e.over ? 3 : e.add ? 2 : 1]];
    }
    if (name === 'flood' && w.small) return [['small', 0]];
    if (name === 'weather' || name === 'weatherDeep' || name === 'clouds') return [['plain', 3]];
    if (name === 'scenery' || name === 'sceneryDeep') return [['picture', 4]];
    const looks = (LOOKS[name] ?? []).map((mix) => ['picture', mix]);
    return looks;
  }
  function blendAs(mix) {
    if (mix === 0 || mix === 4) return gl.disable(gl.BLEND);
    gl.enable(gl.BLEND);
    if (mix === 5) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    else gl.blendFunc(mix === 3 || mix === 6 ? gl.ONE : gl.SRC_ALPHA, mix === 2 || mix === 6 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
  }
  /** Draws a point's worth with a new program in every way it will be drawn, before the frame is. */
  function rehearse(p) {
    if (p.key === 'gasNoise') return cloud(p);
    gl.useProgram(p.program);
    gl.bindVertexArray(null);
    gl.viewport(0, 0, 1, 1);
    gl.disable(gl.CULL_FACE);
    for (const [into, mix] of looksOf(p.key)) {
      p.looks.add(`${into} ${mix}`);
      if (into === 'screen') gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      else scrap(into);
      blendAs(mix);
      if (mix === 4) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** What of this frame cannot be drawn yet, as keys; those are made next. What
   *  stands on a world, or blows about it, may still be missing `far` from it. */
  function lacks(d, count, far) {
    if (programs.done === programs.of) return [];
    const need = new Set(['gasNoise', 'softly', 'floodLaid', 'shadow', ...Object.keys(BLOOM)]);
    for (let i = 0; i < count; i++) {
      const id = d[i * STRIDE], kind = d[i * STRIDE + EXTRA], key = keyOf(id, kind, d, i * STRIDE);
      if (!key) continue;
      need.add(key);
      if (SOFT[id]) need.add(SOFT[id]);
      // on the way in there is no time to wait for the other
      if (id === HOLE) need.add('holeNear');
      if (id === GROUND && !far) need.add(`shadowGround:${kind}`);
      if (id === SCENERY) need.add(`shadowScenery:${kind}`);
      if (LAID[id]) need.add(`${LAID[id]}:${kind}`);
    }
    const missing = [...need].filter((key) => !programs.get(key));
    if (missing.length) programs.want(missing);
    return missing.filter((key) => !far || !key.includes(':') || /^(ground|groundNear|air|flood):/.test(key));
  }

  // ---- meshes ----
  const meshes = new Map();
  const layouts = {
    // attribute, floats, offset in floats
    3: [[0, 3, 0]], 4: [[0, 3, 0], [1, 1, 3]], 5: [[0, 3, 0], [1, 2, 3]], 8: [[0, 3, 0], [1, 3, 3], [2, 2, 6]],
    11: [[0, 3, 0], [1, 3, 3], [2, 'normal', 6], [3, 2, 7], [4, 'normal', 9], [5, 'pair', 10]],
    // a model of a world's kit
    kit: [[0, 3, 0], [1, 'color', 3], [2, 2, 4]],
  };
  function attributes(kept, stride = kept) {
    for (const [at, size, from] of layouts[kept]) {
      gl.enableVertexAttribArray(at);
      if (size === 'normal') gl.vertexAttribPointer(at, 4, gl.INT_2_10_10_10_REV, true, stride * 4, from * 4);
      else if (size === 'pair') gl.vertexAttribPointer(at, 2, gl.UNSIGNED_SHORT, true, stride * 4, from * 4);
      else if (size === 'color') gl.vertexAttribPointer(at, 4, gl.UNSIGNED_BYTE, true, stride * 4, from * 4);
      else gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, from * 4);
    }
  }
  /** Takes one mesh from the game; a stride of 0 frees it, 16 is a list of instances, 7 one of plants (src/scatter.blood). */
  function upload(id, stride, verts, index, indexOf) {
    let m = meshes.get(id);
    if (stride === 0) {
      kept.delete(id);
      if (m) {
        // what was drawn for each of a list has a vertex array for the two of
        // them, which goes with whichever goes first
        for (const [list, vao] of m.lists) {
          gl.deleteVertexArray(vao);
          meshes.get(list)?.shapes.delete(m);
        }
        for (const shape of m.shapes) {
          gl.deleteVertexArray(shape.lists.get(id));
          shape.lists.delete(id);
        }
        if (m.vao) gl.deleteVertexArray(m.vao);
        gl.deleteBuffer(m.vbo);
        if (m.own) gl.deleteBuffer(m.ibo);
        meshes.delete(id);
      }
      return;
    }
    // how far from its middle a list of things goes
    let reach = 0;
    if (stride === 16) for (let i = 0; i + 11 < verts.length; i += 16) reach = Math.max(reach, Math.hypot(verts[i + 9], verts[i + 10], verts[i + 11]) + Math.max(Math.hypot(verts[i], verts[i + 1], verts[i + 2]), Math.hypot(verts[i + 3], verts[i + 4], verts[i + 5]), Math.hypot(verts[i + 6], verts[i + 7], verts[i + 8])));
    if (!m) {
      m = { vao: null, vbo: gl.createBuffer(), ibo: null, own: false, indexes: 0, points: 0, stride, lists: new Map(), shapes: new Set() };
      meshes.set(id, m);
      if (stride !== 16 && stride !== PLANTED) {
        m.vao = gl.createVertexArray();
        gl.bindVertexArray(m.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
        attributes(stride);
        if (index.length) {
          m.ibo = gl.createBuffer();
          m.own = true;
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
          m.indexes = index.length;
        } else if (indexOf) {
          const from = meshes.get(indexOf);
          m.ibo = from.ibo;
          m.indexes = from.indexes;
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
        }
        gl.bindVertexArray(null);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);
    m.points = verts.length / (stride === PLANTED ? 8 : stride);
    m.spread = reach;
    if (!EACH_FRAME.has(id)) kept.set(id, [stride, verts.slice(), index.slice(), indexOf]);
  }
  /** Takes a piece of one of a world's models (kits.js). It is there once all of it is. */
  function kitMesh({ id, bytes, reach, cell }, from, some, now) {
    let m = meshes.get(id);
    if (!m) {
      m = { vao: gl.createVertexArray(), vbo: gl.createBuffer(), ibo: null, own: false, indexes: 0, points: bytes.byteLength / 24, stride: 'kit', lists: new Map(), shapes: new Set(), reach, cell, born: -1 };
      meshes.set(id, m);
      sizes.set(id, reach);
      gl.bindVertexArray(m.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, bytes.byteLength, gl.STATIC_DRAW);
      attributes('kit', 6);
      gl.bindVertexArray(null);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, from, bytes, from, some);
    if (from + some >= bytes.byteLength) m.born = now;
  }
  /** Lets go of those that `which(id, whether it is the coarsest)` picks. */
  function kitDrop(which) {
    for (const [id, m] of [...meshes]) if (m.reach !== undefined && which(id, ![1, 2, 3].some((l) => (id % 4) + l < 4 && meshes.has(id + l)))) {
      upload(id, 0);
      sizes.delete(id);
    }
  }
  const sizes = new Map();
  /** A mesh drawn once for each of a list. */
  function listed(m, id) {
    const list = meshes.get(id);
    if (!list) return null;
    let vao = m.lists.get(id);
    if (!vao) {
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
      attributes(m.stride, m.stride === 'kit' ? 6 : m.stride);
      gl.bindBuffer(gl.ARRAY_BUFFER, list.vbo);
      const wide = list.stride === PLANTED ? 32 : 64;
      for (const [at, size, from, type = gl.FLOAT] of list.stride === PLANTED ? [[4, 3, 0], [5, 2, 3, gl.HALF_FLOAT], [6, 1, 4], [7, 4, 5, gl.SHORT], [8, 4, 7, gl.UNSIGNED_BYTE]] : [[4, 3, 0], [5, 3, 3], [6, 3, 6], [7, 3, 9], [8, 4, 12]]) {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, size, type, type === gl.SHORT || type === gl.UNSIGNED_BYTE, wide, from * 4);
        gl.vertexAttribDivisor(at, 1);
      }
      m.lists.set(id, vao);
      list.shapes.add(m);
    }
    return vao;
  }

  // the ground: one buffer of tiles, each refilled only when it changes
  const ground = { vao: gl.createVertexArray(), vbo: gl.createBuffer(), ibo: gl.createBuffer(), indexes: 0, points: 0, stride: GROUND_STRIDE, lists: new Map(), shapes: new Set() };
  gl.bindVertexArray(ground.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, ground.vbo);
  gl.bufferData(gl.ARRAY_BUFFER, TILE_SLOTS * TILE_FLOATS * 4, gl.DYNAMIC_DRAW);
  attributes(GROUND_STRIDE);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ground.ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, TILE_SLOTS * TILE_INDEX * 4, gl.DYNAMIC_DRAW);
  gl.bindVertexArray(null);
  meshes.set(M_TERRAIN, ground);
  for (const [id, [stride, verts, index, indexOf]] of [...kept]) upload(id, stride, verts, index, indexOf);
  const tile = (slot, verts) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, ground.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, slot * TILE_FLOATS * 4, verts);
  };
  const stitch = (slot, index) => {
    gl.bindVertexArray(ground.vao);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, slot * TILE_INDEX * 4, index);
    gl.bindVertexArray(null);
  };

  // ---- textures ----
  const atlas = gl.createTexture();
  /** The noise every shader reads: two neighbouring slices in each texel. */
  function noise(values) {
    const size = 256, data = new Uint8Array(size * size * 2);
    for (let i = 0; i < size * size; i++) data[i * 2] = values[i] * 256;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data[(y * size + x) * 2 + 1] = data[(((y + 17) % size) * size + ((x + 37) % size)) * 2];
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, size, size, 0, gl.RG, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  /** A block of noise for whatever is cloudy, painted slice by slice. */
  function cloud(p) {
    const size = 96, into = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE4);
    const block = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, block);
    gl.texStorage3D(gl.TEXTURE_3D, 7, gl.RGBA8, size, size, size);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.useProgram(p.program);
    gl.uniform1f(p.at.across, size);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into);
    gl.viewport(0, 0, size, size);
    for (let z = 0; z < size; z++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, block, 0, z);
      gl.uniform1f(p.at.slice, z + 0.5);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(into);
    gl.generateMipmap(gl.TEXTURE_3D);
  }
  const cube = () => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, v);
    if (aniso) gl.texParameterf(gl.TEXTURE_CUBE_MAP, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return t;
  };
  const blank = cube();
  for (let f = 0; f < 6; f++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
  const skins = new Map();
  const halves = (bytes) => new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
  // skins of which some faces are still to come, by their planet
  const coming = new Map();
  const forget = (made) => { if (made) { gl.deleteTexture(made.a); gl.deleteTexture(made.b); } };
  /** One face of a baked planet, `size` x `size` x 4 bytes twice. They come one to a
   *  frame: six at once are 12 MB, and are felt. */
  function skinFace(tag, size, f, a, b) {
    let made = coming.get(tag);
    if (made?.size !== size) {
      forget(made);
      made = { size, a: cube(), b: cube() };
      coming.set(tag, made);
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, made.a);
    gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, a);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, made.b);
    gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RG16F, size, size, 0, gl.RG, gl.HALF_FLOAT, halves(b));
  }
  /** All six are there. A finer skin starts as blurred as the last was, and sharpens. */
  function skinDone(tag, now) {
    const made = coming.get(tag), old = skins.get(tag);
    if (!made) return;
    coming.delete(tag);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, made.b);
    if (mips) gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    else gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, made.a);
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    forget(old);
    skins.set(tag, { ...made, born: old ? old.born : now, came: now, coarser: old ? Math.log2(made.size / old.size) : 0 });
  }
  const dropSkin = (tag) => {
    forget(skins.get(tag));
    forget(coming.get(tag));
    skins.delete(tag);
    coming.delete(tag);
  };
  const sharpen = (k, now) => {
    if (!k.coarser) return;
    const least = k.coarser * Math.max(0, 1 - (now - k.came) / FADE);
    for (const t of [k.a, k.b]) {
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
      gl.texParameterf(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_LOD, least);
    }
    if (least === 0) k.coarser = 0;
  };

  // The ground near the ship, in pictures one inside the other: see near.js
  const near = createNear(phone ? 8 : 14), nearSize = near.across * BLOCK, nearAt = new Float32Array(LEVELS * 4), nearAxes = new Float32Array(LEVELS * 9), nearTexel = new Float32Array(LEVELS);
  for (const [unit, format] of [[13, gl.RGBA8], [14, gl.RG16F]]) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, MIPS, format, nearSize, nearSize, LEVELS);
    for (const [key, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, key, v);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }
  /** Puts one block in its place, with its smaller likenesses. */
  function nearBlock({ layer, column, row }, a, b) {
    for (const [unit, format, type, data] of [[13, gl.RGBA, gl.UNSIGNED_BYTE, a], [14, gl.RG, gl.HALF_FLOAT, halves(b)]]) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      const wide = unit === 13 ? 4 : 2;
      for (let m = 0, size = BLOCK, from = 0; m < MIPS; from += size * size * wide, m++, size /= 2) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, m, column * size, row * size, layer, size, size, 1, format, type, data, from);
    }
  }

  // the sun's view of the ground round the ship
  const sunView = gl.createTexture(), sunBuffer = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, sunView);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
  for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, sunBuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sunView, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  // ---- the picture: painted with a few samples to a pixel, then shown ----
  const picture = { into: gl.createFramebuffer(), color: gl.createRenderbuffer(), depth: gl.createRenderbuffer(), size: '' };
  function begun() {
    const size = `${canvas.width}x${canvas.height}`;
    gl.bindFramebuffer(gl.FRAMEBUFFER, picture.into);
    if (size === picture.size) return;
    picture.size = size;
    for (const [part, at, format] of [[picture.color, gl.COLOR_ATTACHMENT0, gl.RGB8], [picture.depth, gl.DEPTH_ATTACHMENT, clip ? gl.DEPTH_COMPONENT32F : gl.DEPTH_COMPONENT24]]) {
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
      for (const [t, unit, format, w, h, filter, into, at] of [[veil.depth, 9, clip ? gl.DEPTH_COMPONENT32F : gl.DEPTH_COMPONENT24, width, height, gl.NEAREST, veil.depthTo, gl.DEPTH_ATTACHMENT], [veil.paint, 10, gl.RGBA8, veil.w, veil.h, gl.LINEAR, veil.into, gl.COLOR_ATTACHMENT0]]) {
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
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    let current = null;
    for (let i = 0; i < count; i++) {
      const at = i * STRIDE;
      if (!isSoft(d, at)) continue;
      const p = find(d[at], d[at + EXTRA], d, at), m = meshes.get(d[at + 1]);
      if (!p) continue;
      if (p !== current) {
        drawnAs(p, 'plain', 5);
        gl.useProgram(p.program);
        frameUniforms(p, s);
        gl.uniform2f(p.at.across, veil.w, veil.h);
        current = p;
      }
      if (d[at + 4] === 0) gl.disable(gl.CULL_FACE);
      else { gl.enable(gl.CULL_FACE); gl.cullFace(d[at + 4] === 1 ? gl.BACK : gl.FRONT); }
      drawUniforms(p, d, at, s);
      drawMesh(m, d, at);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, picture.into);
    gl.viewport(0, 0, width, height);
    const p = programs.get('softly');
    drawnAs(p, 'picture', 3);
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
  const isSoft = (d, at) => d[at] > 100 && worlds[d[at + EXTRA]].effects[d[at] - 101].soft;

  // painted with four samples to a texel, so that its edges have a slope to them
  const small = { paint: gl.createTexture(), depth: gl.createTexture(), into: gl.createFramebuffer(), colors: gl.createRenderbuffer(), depths: gl.createRenderbuffer(), many: gl.createFramebuffer(), w: 0, h: 0 };
  /** Paints a flood that is soft enough for it at half size. True if there is one. */
  function paintFlood(d, count, s) {
    let at = -1;
    for (let i = 0; i < count && at < 0; i++) if (isSmall(d, i * STRIDE)) at = i * STRIDE;
    const p = at < 0 ? null : find(FLOOD, d[at + EXTRA], d, at);
    if (!p) return;
    drawnAs(p, 'small', 0);
    const k = Math.min(1, Math.max(0.42, Math.sqrt(300000 / (canvas.width * canvas.height)))), w = Math.ceil(canvas.width * k), h = Math.ceil(canvas.height * k);
    if (small.w !== w || small.h !== h) {
      Object.assign(small, { w, h });
      gl.bindFramebuffer(gl.FRAMEBUFFER, small.into);
      for (const [t, unit, part] of [[small.paint, 11, gl.COLOR_ATTACHMENT0], [small.depth, 12, gl.DEPTH_ATTACHMENT]]) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        if (unit === 11) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        else gl.texImage2D(gl.TEXTURE_2D, 0, clip ? gl.DEPTH_COMPONENT32F : gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, clip ? gl.FLOAT : gl.UNSIGNED_INT, null);
        for (const [key, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, v);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, part, gl.TEXTURE_2D, t, 0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, small.many);
      for (const [part, at, format] of [[small.colors, gl.COLOR_ATTACHMENT0, gl.RGBA8], [small.depths, gl.DEPTH_ATTACHMENT, clip ? gl.DEPTH_COMPONENT32F : gl.DEPTH_COMPONENT24]]) {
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
    if (d[at + 4] === 0) gl.disable(gl.CULL_FACE);
    else { gl.enable(gl.CULL_FACE); gl.cullFace(d[at + 4] === 1 ? gl.BACK : gl.FRONT); }
    drawUniforms(p, d, at, s);
    drawMesh(meshes.get(d[at + 1]), d, at);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, small.many);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, small.into);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  const isSmall = (d, at) => d[at] === FLOOD && worlds[d[at + EXTRA]].small;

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
      const at = i * STRIDE, t = haze.of.get(d[at]), p = t && find(d[at], d[at + EXTRA], d, at);
      if (!p) continue;
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, haze.into);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.clearColor(0, 0, 0, 1);
      drawnAs(p, 'plain', 3);
      blendAs(3);
      if (d[at + 4] === 0) gl.disable(gl.CULL_FACE);
      else { gl.enable(gl.CULL_FACE); gl.cullFace(d[at + 4] === 1 ? gl.BACK : gl.FRONT); }
      gl.useProgram(p.program);
      frameUniforms(p, s);
      drawUniforms(p, d, at, s);
      drawMesh(meshes.get(d[at + 1]), d, at);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** Lays one of them into the picture, on the side of its ball that is seen first. */
  function layHaze(p, d, at, s) {
    gl.useProgram(p.program);
    drawnAs(p, 'picture', 3);
    blendAs(3);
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
    drawMesh(meshes.get(d[at + 1]), d, at);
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
    depths(p, out, d[at] === GROUND || d[at] === SCENERY ? d[at + 5] : out && d[at] === STAR ? 1000 : 0);
    if (u.model) gl.uniformMatrix4fv(u.model, false, d.subarray(at + 8, at + 24));
    if (u.color) gl.uniform4fv(u.color, d.subarray(at + 24, at + 28));
    if (u.alpha) gl.uniform1f(u.alpha, d[at + 27]);
    if (u.size) gl.uniform1f(u.size, d[at] === DOTS ? d[at + 5] * s.ratio : d[at + 5]);
    if (u.sun) gl.uniform3fv(u.sun, d.subarray(x + 28, x + 31));
    if (u.listed) gl.uniform1f(u.listed, d[at + 6] > 0 ? 1 : 0);
    if (u.own) gl.uniform1fv(u.own, d.subarray(x, x + (d[at] === HOLE ? 50 : 8)));
    if (u.told) gl.uniform4fv(u.told, d.subarray(x, x + 52));
    if (d[at] < 8 || SHARED[d[at]]) return;
    for (const [name, k, size] of PLANET) {
      if (!u[name]) continue;
      if (size === 3) gl.uniform3fv(u[name], d.subarray(x + k, x + k + 3));
      else if (size === 2) gl.uniform2f(u[name], d[x + k], d[x + k + 1]);
      else gl.uniform1f(u[name], d[x + k]);
    }
    if (u.signals) gl.uniform1fv(u.signals, d.subarray(at + SIGNALS, at + SIGNALS + 32));
    if (u.params) gl.uniform1fv(u.params, d.subarray(x + 36, x + 52));
    if (u.skinA) {
      const k = skins.get(d[x + 22]);
      if (u.nearAt) {
        near.told(s.plain ? null : d[x + 22], nearAxes, nearAt, nearTexel);
        gl.uniform4fv(u.nearAt, nearAt);
        gl.uniformMatrix3fv(u.nearAxes, false, nearAxes);
        gl.uniform1fv(u.nearTexel, nearTexel);
      }
      gl.uniform1f(u.skinned, k ? Math.min(1, (s.now - k.born) / 0.6) : 0);
      gl.uniform1f(u.texel, k ? (1.5708 * d[x + 14]) / k.size : 1);
      gl.activeTexture(gl.TEXTURE1);
      if (k) sharpen(k, s.now);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, k ? k.a : blank);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, k ? k.b : blank);
    }
    if (u.drift) {
      const m = worlds[d[x]].motes ?? {};
      gl.uniform3fv(u.drift, m.drift ?? [0, 0, 0]);
      gl.uniform1f(u.moteSize, m.size ?? 0.004);
    }
  }
  function drawMesh(m, d, at, count) {
    const mode = [gl.TRIANGLES, gl.LINES, gl.POINTS][d[at + 2] & 3];
    if (d[at + 6] > 0) {
      const vao = listed(m, d[at + 6]);
      if (!vao) return;
      gl.bindVertexArray(vao);
      gl.drawArraysInstanced(mode, 0, m.points, Math.min(d[at + 7], meshes.get(d[at + 6]).points));
      return;
    }
    gl.bindVertexArray(m.vao);
    if (m.ibo) gl.drawElements(mode, m.indexes, gl.UNSIGNED_INT, 0);
    else gl.drawArrays(mode, 0, count ?? m.points);
  }

  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /** Draws the ground and what stands on it as the sun sees them. */
  function shadows(d, count, s) {
    const V = (k) => [d[k], d[k + 1], d[k + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    s.shade = 0;
    if (!s.ground || s.ground.altitude > 26 * s.ground.scale || s.dark > 0.96) return;
    // deep in a sea there is no sun to be in the way of
    let lit = 1;
    for (let i = 0; i < count; i++) if (d[i * STRIDE] === GROUND && d[i * STRIDE + EXTRA + 21] > 0 && worlds[d[i * STRIDE + EXTRA]].water) lit = Math.min(1, Math.max(0, (24 - d[i * STRIDE + EXTRA + 17]) / 8));
    if (!lit) return;
    const { sun, ship, scale, slide } = s.ground;
    const n = Math.hypot(sun[2], sun[0]), right = [sun[2] / n, 0, -sun[0] / n], top = cross(sun, right);
    const reach = SHADOW_REACH * scale, deep = 90 * scale, texel = (2 * reach) / SHADOW;
    // slide by less than a texel so that edges do not crawl as the ship moves
    const snap = [slide[0] % texel, slide[1] % texel];
    const at = [0, 1, 2].map((i) => ship[i] - right[i] * snap[0] - top[i] * snap[1]);
    const row = (v, k) => [v[0] * k, v[1] * k, v[2] * k, -(v[0] * at[0] + v[1] * at[1] + v[2] * at[2]) * k];
    const [x, y, z] = [row(right, 1 / reach), row(top, 1 / reach), row(sun, -1 / deep)];
    s.sunMatrix = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, x[3], y[3], z[3], 1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sunBuffer);
    depthOf(false);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 2);
    for (let i = 0; i < count; i++) {
      const o = i * STRIDE, id = d[o], m = meshes.get(d[o + 1]), kind = d[o + EXTRA];
      // (small things from farther off, in the cheaper of their two looks, cast none)
      if (id === SCENERY && d[o + 6] > 0 && d[o + EXTRA + 37] < 0 && d[o + EXTRA + 37] > -4) continue;
      const casts = (id === 8 && d[o + EXTRA + 21] > 0) || id === SCENERY || d[o + 1] === M_HULL;
      if (!casts || !m) continue;
      // (nor do plants in the likeness they have far off)
      if (id === SCENERY && d[o + 6] > 0 && d[o + EXTRA + 34] > SHADOW_REACH * 1.5) continue;
      // (what stands well outside the sun's view throws nothing into it)
      if (m.reach !== undefined && !(d[o + 6] > 0)) {
        const off = V(o + 20).map((v, i) => v - at[i]), wide = m.reach * Math.max(Math.hypot(...V(o + 8)), Math.hypot(...V(o + 12)), Math.hypot(...V(o + 16))) + reach;
        if (Math.abs(dot(off, right)) > wide || Math.abs(dot(off, top)) > wide) continue;
      }
      const hull = d[o + 1] === M_HULL;
      const p = programs.get(hull ? 'shadow' : `${id === 8 ? 'shadowGround' : 'shadowScenery'}:${kind}`);
      if (!p) continue;
      drawnAs(p, 'shadow', 0);
      gl.useProgram(p.program);
      frameUniforms(p, s);
      drawUniforms(p, d, o, s);
      drawMesh(m, d, o);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    depthOf(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    s.shade = lit * (1 - Math.min(1, Math.max(0, (s.ground.altitude / scale - 14) / 12)));
  }

  // ---- what the black hole bends: the sky all round, and the scene so far ----
  const heavensTo = gl.createFramebuffer(), HEAVENS = 1024;
  // two skies: this side's, and the one that is seen through the hole. A ship that
  // goes through finds the other already painted. Each is known by what the sky's
  // draw says of it, and the one longer out of use gives way
  const skies = [0, 1].map(() => ({ at: null, told: null, painted: 0, used: -1, faces: [], peopled: false, wash: 0 }));
  const alike = (a, b) => a.reduce((sum, v, k) => sum + (k < 20 ? Math.abs(v - b[k]) : 0), 0) < 0.2;
  function skyOf(told, frame) {
    let sky = skies.find((k) => k.told && alike(told, k.told));
    if (!sky) {
      sky = skies[0].used <= skies[1].used ? skies[0] : skies[1];
      sky.painted = 0;
      sky.wash = 0;
      sky.faces = [];
      sky.peopled = false;
    }
    if (!sky.at) {
      sky.at = gl.createTexture();
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, sky.at);
      gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 11, gl.RGB8, HEAVENS, HEAVENS);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }
    sky.told = told;
    sky.used = frame;
    return sky;
  }
  const scene = gl.createTexture(), sceneTo = gl.createFramebuffer();
  let sceneSize = '';
  // the faces of a cube as WebGL looks at them: ahead, and up
  const FACES = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]];
  // a side is painted on a canvas just like the picture's own, so that no program has
  // to be made ready for another, and then copied to its place
  const one = new Float32Array(STRIDE);
  let board = null;
  function easel() {
    if (board) return board;
    board = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, board);
    for (const [format, at] of [[gl.RGB8, gl.COLOR_ATTACHMENT0], [clip ? gl.DEPTH_COMPONENT32F : gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) {
      const part = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, part);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, SAMPLES, format, HEAVENS, HEAVENS);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, part);
    }
    return board;
  }
  /** Paints one face of a sky, and `round` on it: places in the list, far before near.
   *  `grown` is how large those are, 0 to 1. */
  function paintFace(sky, k, round, grown, d, count, s) {
    const [ahead, up] = FACES[k], right = cross(ahead, up);
    const mine = { ...s, shade: 0, half: HEAVENS / 2, lens: [1, 1, 0, 0], view: new Float32Array([right[0], up[0], -ahead[0], right[1], up[1], -ahead[1], right[2], up[2], -ahead[2]]) };
    gl.bindFramebuffer(gl.FRAMEBUFFER, easel());
    gl.viewport(0, 0, HEAVENS, HEAVENS);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST);
    for (let i = 0; i < count; i++) {
      const o = i * STRIDE;
      if (d[o] !== SKY && d[o] !== STARS) continue;
      const p = find(d[o], 0), mix = d[o] === SKY ? 0 : 2;
      drawnAs(p, 'picture', mix);
      blendAs(mix);
      gl.useProgram(p.program);
      frameUniforms(p, mine);
      drawUniforms(p, d, o, mine);
      if (d[o] === SKY && p.at.told) gl.uniform4fv(p.at.told, sky.told);
      drawMesh(meshes.get(d[o + 1]), d, o);
    }
    gl.enable(gl.DEPTH_TEST);
    let near = Infinity;
    for (const o of round) {
      const t = d.subarray(o + 20, o + 23), away = Math.hypot(...t), wide = d[o] === GROUND || d[o] === STAR ? d[o + EXTRA + 2] || 700 : Math.max(1.1 * Math.max(d[o + 5], Math.hypot(d[o + 8], d[o + 9], d[o + 10])), d[o + 6] > 0 ? (meshes.get(d[o + 6])?.spread ?? 0) * Math.hypot(d[o + 8], d[o + 9], d[o + 10]) : 0);
      // not on this side of the sky at all
      if (dot3(t, ahead) < 0.57 * away - 1.3 * wide) continue;
      const p = find(d[o], d[o + EXTRA], d, o), m = meshes.get(d[o + 1]);
      if (!p || !m) continue;
      one.set(d.subarray(o, o + STRIDE));
      if (grown < 1) for (const j of [5, 8, 9, 10, 12, 13, 14, 16, 17, 18]) one[j] *= grown;
      const mix = one[3];
      drawnAs(p, 'picture', mix);
      blendAs(mix);
      if (one[4] === 0) gl.disable(gl.CULL_FACE);
      else { gl.enable(gl.CULL_FACE); gl.cullFace(one[4] === 1 ? gl.BACK : gl.FRONT); }
      gl.depthMask(mix === 0);
      gl.useProgram(p.program);
      frameUniforms(p, mine);
      drawUniforms(p, one, 0, mine);
      drawMesh(m, one, 0);
      near = Math.min(near, Math.max(0.3 * away, away - wide));
    }
    gl.depthMask(true);
    // whose place it was painted from, and how near the nearest thing on it is
    sky.faces[k] = { from: sky.told.slice(20, 23), near };
    sky.painted++;
    if (near < Infinity) sky.peopled = true;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, easel());
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, heavensTo);
    gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + k, sky.at, 0);
    gl.blitFramebuffer(0, 0, HEAVENS, HEAVENS, 0, 0, HEAVENS, HEAVENS, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function mipped(sky) {
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, sky.at);
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
  }
  /** Whether any of a ball is on the screen. */
  function inView(c, r, s) {
    const v = [0, 1, 2].map((k) => s.view[k] * c[0] + s.view[k + 3] * c[1] + s.view[k + 6] * c[2]), [fx, fy, sx, sy] = s.lens;
    // how far it is past each side of the view; that leans by where the lens looks
    const past = (a, f, lean, way) => (way * a * f + v[2] * (1 - way * lean)) / Math.hypot(f, 1 - way * lean);
    return past(v[0], fx, -sx, 1) < r && past(v[0], fx, -sx, -1) < r && past(v[1], fy, -sy, 1) < r && past(v[1], fy, -sy, -1) < r;
  }
  const crossed = { over: false, here: null };
  /** The skies the nearest hole needs: this one at once, the other a face a frame. */
  function heavens(d, count, s) {
    let hole = -1, own = null;
    for (let i = 0; i < count; i++) {
      const at = i * STRIDE;
      if (d[at] === SKY) own = d.slice(at + EXTRA, at + EXTRA + 24);
      // (the ship's own hole is the one that says what is behind it)
      if (d[at] === HOLE && (hole < 0 || d[at + EXTRA + 32] || d[at + EXTRA + 35])) hole = at;
    }
    if (hole < 0 || !own) return;
    const c = d.subarray(hole + 20, hole + 23), off = Math.hypot(...c), radii = off / d[hole + EXTRA];
    // nothing of it on the screen, nothing to paint for it
    if (radii > 11.4 && !inView(c, 11.4 * d[hole + EXTRA], s)) return;
    const over = d[hole + EXTRA + 45] > 0.5, told = d.slice(hole + EXTRA + 8, hole + EXTRA + 32), side = d.subarray(hole + EXTRA + 32, hole + EXTRA + 36);
    // over the edge, what was this side a frame ago is the other now, whatever is said
    // of it from there: it is kept, and the worlds on it with it
    if (over && !crossed.over && crossed.here?.told && s.frame - crossed.here.used < 30 && !alike(own, crossed.here.told)) Object.assign(crossed.here, { told, used: s.frame });
    const here = skyOf(own, s.frame);
    Object.assign(crossed, { over, here });
    // what stands before the hole is not bent by it; what is behind the eye, or beside it,
    // is. (Under a world's sky there is too much in the way for any of it, and from afar
    // the hole is too small to see them round it)
    const grown = side.some((v) => v) ? d[hole + EXTRA + 46] : 1, near = radii < 14, round = [];
    if (near && !(s.ground?.altitude < 200 * s.ground?.scale) && grown > 0.01) for (let i = 0; i < count; i++) {
      const o = i * STRIDE, t = d.subarray(o + 20, o + 23);
      if (ROUND.has(d[o]) && (Math.hypot(...t) > off || dot3(t, c) < 0.5 * off * Math.hypot(...t))) round.push(o);
    }
    // solid things first, for they hide the rest
    round.sort((a, b) => (d[a + 3] > 0) - (d[b + 3] > 0) || Math.hypot(...d.subarray(b + 20, b + 23)) - Math.hypot(...d.subarray(a + 20, a + 23)));
    // each side is painted again by how far things on it have moved, or in its turn
    const stale = (k) => {
      const f = here.faces[k], moved = Math.hypot(...f.from.map((v, j) => v - own[20 + j]));
      return Math.max((moved * 120000) / f.near / 0.012, moved / 0.002);
    };
    let faces = here.painted < 6 ? [0, 1, 2, 3, 4, 5].slice(here.painted) : near ? [0, 1, 2, 3, 4, 5].filter((k) => stale(k) > 1).sort((a, b) => stale(b) - stale(a)).slice(0, 1) : [];
    if (!faces.length && (s.frame % 6 === 0 || (s.frame % 2 === 0 && grown > 0.01 && grown < 1))) faces = [here.painted % 6];
    for (const k of faces) paintFace(here, k, round, grown, d, count, s);
    if (faces.length) mipped(here);
    let other = here;
    if (told.some((v) => v)) {
      other = skyOf(told, s.frame);
      // a place not gone to yet is seen without what stands there, as it will be at first:
      // that is painted over a side at a time, and seen meanwhile
      if (other.peopled && !over) { other.wash = 6; other.peopled = false; }
      if (other.painted < 6 || other.wash) {
        const k = other.painted < 6 ? other.painted : --other.wash;
        paintFace(other, k, [], 1, d, count, s);
        if (other.painted >= 6) mipped(other);
      }
      // no window on what was never painted
      if (other.painted < 6 && d[hole + EXTRA + 6] < 0) side.fill(0);
    }
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, here.at);
    gl.activeTexture(gl.TEXTURE10);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, other.at);
  }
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
    for (let i = count - 1; i >= 0 && tile.size < TILES[0] * TILES[1]; i--) if (SOFT[d[i * STRIDE]]) tile.set(i, tile.size);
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
      const p = find(d[i * STRIDE]);
      drawnAs(p, 'sheet', 0);
      gl.useProgram(p.program);
      const part = share(d, i * STRIDE);
      gl.viewport((n % TILES[0]) * w, Math.floor(n / TILES[0]) * h, Math.round(w * part), Math.round(h * part));
      frameUniforms(p, s);
      drawUniforms(p, d, i * STRIDE, s);
      gl.uniform1f(p.at.small, 1);
      drawMesh(meshes.get(d[i * STRIDE + 1]), d, i * STRIDE);
      gl.uniform1f(p.at.small, 0);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return tile;
  }

  const looks = createLooks(meshes);
  const bend = createBend(gl), bloom = createBloom(gl, programs, drawnAs);
  gl.enable(gl.DEPTH_TEST);
  depthOf(true);
  gl.clearColor(0, 0, 0, 1);

  // ---- what a frame takes, by the GPU's own clock ----
  const asked = [];
  let took = null;
  /** Times one frame in three, and reads what is ready of those before. */
  function timed(frame, work) {
    if (!timer) return work();
    while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = asked.shift();
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) took = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 || null;
      gl.deleteQuery(q);
    }
    if (frame % 3 || asked.length > 4) return work();
    const q = gl.createQuery();
    gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
    work();
    gl.endQuery(timer.TIME_ELAPSED_EXT);
    asked.push(q);
  }

  /** How large the sunlit side of a planet stands in the view, about 0..1. */
  function dayside(d, at) {
    const [x, y, z] = d.subarray(at + 20, at + 23), [u, v, w] = d.subarray(at + EXTRA + 28, at + EXTRA + 31), far = Math.max(1, Math.hypot(x, y, z));
    return (d[at + EXTRA + 2] / far) * Math.max(0, 0.5 - (0.5 * (x * u + y * v + z * w)) / far) ** 1.5;
  }
  /** Draws `count` entries of the list. `s` holds the frame's lens, view and weather. */
  /** The list without what cannot be drawn yet. */
  function drawable(d, count) {
    const out = new Float32Array(count * STRIDE);
    let n = 0;
    for (let i = 0; i < count; i++) {
      const at = i * STRIDE, id = d[at];
      if (find(id, d[at + EXTRA], d, at) && (!SOFT[id] || programs.get(SOFT[id])) && (!LAID[id] || programs.get(`${LAID[id]}:${d[at + EXTRA]}`))) out.set(d.subarray(at, at + STRIDE), n++ * STRIDE);
    }
    return [out, n];
  }
  const render = (d, count, s) => timed(s.frame, () => paint(...(programs.done === programs.of ? [d, count] : drawable(d, count)), s));
  function paint(given, many, s) {
    ground.indexes = s.terrain;
    const { list: d, count, hidden } = looks.unfold(given, many, s, canvas.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, atlas);
    shadows(d, count, s);
    heavens(d, count, s);
    gl.disable(gl.BLEND);
    const tile = soften(d, count, s);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, sunView);
    paintFlood(d, count, s);
    paintHaze(d, count, s);
    begun();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const seen = new Set();
    let current = null, blend = -1, cull = -1, soft = -1, shared = false;
    for (let i = 0; i < count; i++) if (isSoft(d, i * STRIDE)) soft = i;
    for (let i = 0; i < count; i++) {
      const at = i * STRIDE, id = d[at];
      if (i <= soft && isSoft(d, at)) {
        if (i === soft) {
          gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
          shared = false;
          paintVeil(d, count, s);
          current = null;
          blend = cull = -1;
        }
        continue;
      }
      if (id === HOLE) { copyScene(); bend.behind(picture.into, canvas.width, canvas.height, clip ? gl.DEPTH_COMPONENT32F : gl.DEPTH_COMPONENT24); }
      if (isSmall(d, at)) {
        const p = programs.get('floodLaid');
        drawnAs(p, 'picture', 3);
        gl.useProgram(p.program);
        gl.uniform2f(p.at.across, canvas.width, canvas.height);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.CULL_FACE);
        gl.depthMask(true);
        gl.bindVertexArray(null);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        current = null;
        blend = cull = -1;
        continue;
      }
      if (hidden[i]) continue;
      // (a world that is behind the eye has up to 40,000 points all the same; its air goes an eighth farther out)
      if ((id === GROUND || id === AIR) && d[at + 1] !== M_TERRAIN && !inView(d.subarray(at + 20, at + 23), d[at + EXTRA + 2] * 1.15, s)) continue;
      if (LAID[id]) {
        const p = programs.get(`${LAID[id]}:${d[at + EXTRA]}`);
        if (!p || !find(id, d[at + EXTRA], d, at)) continue;
        if (shared) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        shared = false;
        layHaze(p, d, at, s);
        current = null;
        blend = cull = -1;
        continue;
      }
      const m = meshes.get(d[at + 1]), p = m && (tile.has(i) ? programs.get(SOFT[id]) : find(id, d[at + EXTRA], d, at));
      if (!p) continue;
      if (p !== current) {
        gl.useProgram(p.program);
        current = p;
        if (!seen.has(p)) {
          seen.add(p);
          frameUniforms(p, s);
        }
      }
      // (the sky brings its own share, so that the sun can add to it)
      const effect = id > 100 && worlds[d[at + EXTRA]].effects[id - 101];
      const mix = effect.over ? 3 : effect.add ? 2 : d[at + 3];
      drawnAs(p, 'picture', id === SCENERY ? 4 : mix);
      if (mix !== blend) blendAs(blend = mix);
      if (d[at + 4] !== cull) {
        cull = d[at + 4];
        if (cull === 0) gl.disable(gl.CULL_FACE);
        else {
          gl.enable(gl.CULL_FACE);
          gl.cullFace(cull === 1 ? gl.BACK : gl.FRONT);
        }
      }
      // the sea is seen through but still stands in front of what is behind it
      gl.depthMask((blend === 0 && id !== SKY) || id === FLOOD || id === HOLE || id === GROUND);
      drawUniforms(p, d, at, s);
      if ((id === SCENERY) !== shared) {
        shared = id === SCENERY;
        if (shared) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        else gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      }
      if (id === HOLE) bend.tell(p.at, d.subarray(at + EXTRA, at + EXTRA + 8), d.subarray(at + 20, at + 23));
      if (tile.has(i)) {
        const part = share(d, at), { w, h } = sheet;
        gl.uniform4f(p.at.tile, tile.get(i) % TILES[0], Math.floor(tile.get(i) / TILES[0]), Math.round(w * part) / w, Math.round(h * part) / h);
        gl.uniform2f(p.at.across, canvas.width, canvas.height);
      }
      drawMesh(m, d, at, id === 17 ? worlds[d[at + EXTRA]].motes?.count ?? 0 : undefined);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    const light = bloom.needs(d, count, STRIDE, 3, GROUND, dayside, s.ground);
    if (light.strength > 0) { copyScene(); bloom.show(scene, canvas.width, canvas.height, light, s.time); } else show();
  }
  // ---- pictures handed over and not painted yet ----
  const owed = [];
  /** Marks the end of a frame. Only for frames the browser asks for: a fence is not
   *  seen to pass before the page has gone back to it. */
  function owe() {
    owed.push({ fence: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), since: performance.now() });
  }
  /** True while the GPU is stuck on something, this page's or another's. More
   *  work would only pile up, and the page would have to wait for room. */
  function behind() {
    while (owed.length && gl.getSyncParameter(owed[0].fence, gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(owed.shift().fence);
    return programs.busy > 30 || (owed.length > 1 && performance.now() - owed[0].since > 120);
  }
  /** How many pictures are on their way. */
  function queued() { behind(); return owed.length; }
  return {
    near, nearBlock,
    gl, kept, picture, sizes, kitMesh, kitDrop, upload,
    /** Another eye on the list, for whoever measures what is put on it. */
    looksAnew: () => createLooks(meshes), tile, stitch, noise, render, skinFace, skinDone, skins, dropSkin, lacks, owe, behind, queued, strangers,
    /** True when something large can be uploaded without the page having to wait. */
    get open() { return !programs.busy && !behind(); },
    /** Goes on with the shaders, before a frame; `most` as in programs.js. True when all are ready. */
    warm(most) {
      programs.turn(most);
      return programs.done === programs.of;
    },
    /** The shaders of these worlds first. */
    hurry: (kinds) => programs.want(kinds.flatMap((kind) => [...whole(kind), ...ofWorld(kind)])),
    /** True once every shader of these worlds, or of all, is ready. */
    has: (kinds) => [...programs.keys()].every((key) => programs.get(key) || (kinds && key.includes(':') && !kinds.includes(Number(key.split(':')[1])))),
    /** How far along they are, 0 to 1. */
    get made() { return programs.done / programs.of; },
    /** The same for one world: all of it, or what is seen of it from afar. */
    madeOf(kind, all) {
      const keys = (all ? ofWorld(kind) : whole(kind)).filter(programs.has);
      return keys.filter(programs.get).length / keys.length;
    },
    /** ms the GPU took for a frame lately, or null where it does not say. */
    get took() { return took; },
    /** What the hole bends: for the checks. */
    get skies() { return skies; },
  };
}
