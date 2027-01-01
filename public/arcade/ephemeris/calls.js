// Runs of WebGL calls that are made in more than one place, and what goes with them.

/** Which texture lies on which unit, by the name the shaders have for it. (bend.js and
 *  bloom.js use some of them for their own, and bind each when they need it.) */
export const UNITS = { atlas: 0, skinA: 1, skinB: 2, sunView: 3, gas: 4, sheet: 5, sheetDepth: 6, heavensAt: 7, scene: 8, depthSeen: 9, layer: 10, floodPaint: 11, floodDepth: 12, nearA: 13, nearB: 14, otherAt: 10, layerAway: 15 };
export const bind = (gl, unit, kind, texture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, texture); };

/** How a program's color is laid on what is there. A draw asks for one of the first three. LAID
 *  is over, by a color that is already multiplied; COVER covers a part of a pixel's samples. */
export const MIX = { NONE: 0, OVER: 1, ADD: 2, LAID: 3, COVER: 4, VEIL: 5, SUM: 6 };
export function blend(gl, mix) {
  if (mix === MIX.NONE || mix === MIX.COVER) return gl.disable(gl.BLEND);
  gl.enable(gl.BLEND);
  if (mix === MIX.VEIL) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  else gl.blendFunc(mix === MIX.LAID || mix === MIX.SUM ? gl.ONE : gl.SRC_ALPHA, mix === MIX.ADD || mix === MIX.SUM ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
}

/** Which side of a mesh is left out, as a draw says it: 0 none, 1 its back, 2 its front. */
export function cull(gl, side) {
  if (side === 0) return gl.disable(gl.CULL_FACE);
  gl.enable(gl.CULL_FACE);
  gl.cullFace(side === 1 ? gl.BACK : gl.FRONT);
}

/** Clears to nothing at all. The picture itself is cleared to black. */
export function clearToNothing(gl, what = gl.COLOR_BUFFER_BIT) {
  gl.clearColor(0, 0, 0, 0);
  gl.clear(what);
  gl.clearColor(0, 0, 0, 1);
}

/** How the texture that is bound is read: smaller and larger than it is, and past its edge. */
export function filter(gl, kind, smaller, larger = smaller, edge = null) {
  gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, smaller);
  gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, larger);
  if (!edge) return;
  gl.texParameteri(kind, gl.TEXTURE_WRAP_S, edge);
  gl.texParameteri(kind, gl.TEXTURE_WRAP_T, edge);
}
/** Makes the texture that is bound an empty picture, to be painted on and then read with `how`. */
export function canvasOf(gl, format, w, h, how) {
  const [parts, each] = { [gl.RGB8]: [gl.RGB, gl.UNSIGNED_BYTE], [gl.RGBA16F]: [gl.RGBA, gl.HALF_FLOAT], [gl.DEPTH_COMPONENT32F]: [gl.DEPTH_COMPONENT, gl.FLOAT], [gl.DEPTH_COMPONENT24]: [gl.DEPTH_COMPONENT, gl.UNSIGNED_INT] }[format] ?? [gl.RGBA, gl.UNSIGNED_BYTE];
  gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, parts, each, null);
  filter(gl, gl.TEXTURE_2D, how, how, gl.CLAMP_TO_EDGE);
}
/** Gives the framebuffer that is bound a part nobody reads as a texture, `many` samples to a pixel. */
export function addPart(gl, at, buffer, many, format, w, h) {
  gl.bindRenderbuffer(gl.RENDERBUFFER, buffer);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, format, w, h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, buffer);
}
/** Copies all of what is painted in one framebuffer to another of the same size. */
export function copy(gl, from, to, w, h, what) {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to);
  gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, what, gl.NEAREST);
}
