// Draws with a new program once in every way it will be drawn with, where nobody sees it
// (programs.js says why), and tells of a draw in a way that was not tried.
import { MIX, addPart, blend } from './calls.js';
import { looksOf } from './table.js';

/** `depth` is the format of the picture's depth, `samples` how many it has to a pixel, `light` the format bloom.js paints in. */
export function createRehearsal(gl, { depth, samples, light }) {
  const scraps = new Map(), strangers = new Set();
  /** Binds a pixel or so of a kind of picture that is painted here. */
  function scrap(kind) {
    if (scraps.has(kind)) return gl.bindFramebuffer(gl.FRAMEBUFFER, scraps.get(kind));
    const into = gl.createFramebuffer(), COLOR = gl.COLOR_ATTACHMENT0, DEPTH = gl.DEPTH_ATTACHMENT;
    scraps.set(kind, into);
    gl.bindFramebuffer(gl.FRAMEBUFFER, into);
    // its parts, their formats, and samples to a pixel
    const parts = {
      picture: [[COLOR, gl.RGB8, samples], [DEPTH, depth, samples]],
      small: [[COLOR, gl.RGBA8, 4], [DEPTH, depth, 4]],
      plain: [[COLOR, gl.RGBA8, 0]],
      light: [[COLOR, light, 0]],
      sheet: [[COLOR, gl.RGBA8, 0], [gl.COLOR_ATTACHMENT1, gl.RGBA8, 0]],
      pair: [[COLOR, gl.RGBA8, 0], [gl.COLOR_ATTACHMENT1, gl.RGBA8, 0]],
      shadow: [[DEPTH, gl.DEPTH_COMPONENT24, 0]],
    }[kind];
    for (const [at, format, many] of parts) addPart(gl, at, gl.createRenderbuffer(), many, format, 4, 4);
    if (parts.length > 1 && parts[1][0] !== DEPTH) gl.drawBuffers([COLOR, gl.COLOR_ATTACHMENT1]);
    if (kind === 'shadow') gl.drawBuffers([gl.NONE]);
  }
  return {
    /** Draws a point's worth with a program that is new. */
    rehearse(p) {
      gl.useProgram(p.program);
      gl.bindVertexArray(null);
      gl.viewport(0, 0, 1, 1);
      gl.disable(gl.CULL_FACE);
      for (const [into, mix] of looksOf(p.key)) {
        p.looks[into] |= 1 << mix;
        if (into === 'screen') gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        else scrap(into);
        blend(gl, mix);
        if (mix === MIX.COVER) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      }
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    /** How to blend a draw that asks for `mix`: one that is solid, with a program that is always
     *  blended, is blended too. Its alpha is 1, and that covers all. */
    wayOf: (p, mix) => (mix === MIX.NONE && !(p.looks.picture & (1 << MIX.NONE)) && p.looks.picture & (1 << MIX.OVER) ? MIX.OVER : mix),
    /** To be said of every draw: with what, into what kind of picture, and how blended. */
    drawnAs(p, into, mix) {
      if (p.looks[into] & (1 << mix)) return;
      p.looks[into] |= 1 << mix;
      strangers.add(`${p.key} in ${into} ${mix}`);
    },
    /** The draws that nobody foresaw. */
    strangers,
  };
}
