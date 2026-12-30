// The pictures of the planets on the GPU: a skin for each, in two cube maps, and the finer
// ones of the ground near the ship (near.js). skins.js has them made, and hands them over.
import { UNITS, bind, filter } from './calls.js';
import { PLANET } from './layout.js';
import { BLOCK, LEVELS, MIPS, createNear } from './near.js';
import { FADE } from './skins.js';

const halves = (bytes) => new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);

/** `mips` says whether half floats can have smaller likenesses made of them, `across` how many blocks wide the pictures near the ship are. */
export function createSkinMaps(gl, { mips, across }) {
  const CUBE = gl.TEXTURE_CUBE_MAP, ARRAY = gl.TEXTURE_2D_ARRAY, aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const slanted = (kind) => { if (aniso) gl.texParameterf(kind, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); };
  const cube = () => {
    const t = gl.createTexture();
    bind(gl, UNITS.skinA, CUBE, t);
    filter(gl, CUBE, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
    slanted(CUBE);
    return t;
  };
  const blank = cube();
  for (let f = 0; f < 6; f++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.generateMipmap(CUBE);
  // by their planet; and those of which some faces are still to come
  const skins = new Map(), coming = new Map();
  const forget = (made) => { if (made) { gl.deleteTexture(made.a); gl.deleteTexture(made.b); } };
  const sharpen = (k, now) => {
    if (!k.coarser) return;
    const least = k.coarser * Math.max(0, 1 - (now - k.came) / FADE);
    for (const t of [k.a, k.b]) {
      gl.bindTexture(CUBE, t);
      gl.texParameterf(CUBE, gl.TEXTURE_MIN_LOD, least);
    }
    if (least === 0) k.coarser = 0;
  };

  const near = createNear(across), nearAt = new Float32Array(LEVELS * 4), nearAxes = new Float32Array(LEVELS * 9), nearTexel = new Float32Array(LEVELS);
  for (const [unit, format] of [[UNITS.nearA, gl.RGBA8], [UNITS.nearB, gl.RG16F]]) {
    bind(gl, unit, ARRAY, gl.createTexture());
    gl.texStorage3D(ARRAY, MIPS, format, across * BLOCK, across * BLOCK, LEVELS);
    filter(gl, ARRAY, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT);
    slanted(ARRAY);
  }
  return {
    skins, near,
    /** One face of a baked planet, `size` x `size` x 4 bytes twice. They come one to a
     *  frame: six at once are 12 MB, and are felt. */
    skinFace(tag, size, f, a, b) {
      let made = coming.get(tag);
      if (made?.size !== size) {
        forget(made);
        made = { size, a: cube(), b: cube() };
        coming.set(tag, made);
      }
      bind(gl, UNITS.skinA, CUBE, made.a);
      gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, a);
      gl.bindTexture(CUBE, made.b);
      gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RG16F, size, size, 0, gl.RG, gl.HALF_FLOAT, halves(b));
    },
    /** All six are there. A finer skin starts as blurred as the last was, and sharpens. */
    skinDone(tag, now) {
      const made = coming.get(tag), old = skins.get(tag);
      if (!made) return;
      coming.delete(tag);
      bind(gl, UNITS.skinA, CUBE, made.b);
      if (mips) gl.generateMipmap(CUBE);
      else gl.texParameteri(CUBE, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.bindTexture(CUBE, made.a);
      gl.generateMipmap(CUBE);
      forget(old);
      skins.set(tag, { ...made, born: old ? old.born : now, came: now, coarser: old ? Math.log2(made.size / old.size) : 0 });
    },
    dropSkin(tag) {
      for (const some of [skins, coming]) {
        forget(some.get(tag));
        some.delete(tag);
      }
    },
    /** Puts one block of the ground near the ship in its place, with its smaller likenesses. */
    nearBlock({ layer, column, row }, a, b) {
      for (const [unit, format, type, data, wide] of [[UNITS.nearA, gl.RGBA, gl.UNSIGNED_BYTE, a, 4], [UNITS.nearB, gl.RG, gl.HALF_FLOAT, halves(b), 2]]) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        for (let m = 0, size = BLOCK, from = 0; m < MIPS; from += size * size * wide, m++, size /= 2) gl.texSubImage3D(ARRAY, m, column * size, row * size, layer, size, size, 1, format, type, data, from);
      }
    },
    /** Tells the program of a planet's draw what the planet looks like: its skin, or none yet, and the ground near the ship. */
    tell(u, d, at, s) {
      const tag = d[at + PLANET.tag], k = skins.get(tag);
      if (u.nearAt) {
        near.told(s.plain ? null : tag, nearAxes, nearAt, nearTexel);
        gl.uniform4fv(u.nearAt, nearAt);
        gl.uniformMatrix3fv(u.nearAxes, false, nearAxes);
        gl.uniform1fv(u.nearTexel, nearTexel);
      }
      gl.uniform1f(u.skinned, k ? Math.min(1, (s.now - k.born) / 0.6) : 0);
      gl.uniform1f(u.texel, k ? (1.5708 * d[at + PLANET.stretch]) / k.size : 1);
      gl.activeTexture(gl.TEXTURE0 + UNITS.skinA);
      if (k) sharpen(k, s.now);
      gl.bindTexture(CUBE, k ? k.a : blank);
      bind(gl, UNITS.skinB, CUBE, k ? k.b : blank);
    },
  };
}
