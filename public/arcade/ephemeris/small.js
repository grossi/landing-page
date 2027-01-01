// What is painted smaller than the picture, for nobody sees the difference, and then laid into
// it: soft effects (the veil), a flood with no sharp edges, the sky and the clouds of a world
// (the haze), and gas and tails out in space (the sheet).
import { MIX, UNITS, addPart, bind, blend, canvasOf, clearToNothing, copy, cull, filter } from './calls.js';
import { HEAD, PLANET, PROGRAM, STRIDE } from './layout.js';
import { ROWS, effectOf, isShaped, isSmall, isSoft } from './table.js';
import { dot, largest, long, spanOf } from './vectors.js';

const { WEATHER, CLOUDS } = PROGRAM;
const TILES = [2, 4]; // of the sheet
/** What share of a side to paint, to have about so many pixels in all: from `least` to `most`. */
const shareOf = ({ width, height }, pixels, least, most) => Math.min(most, Math.max(least, Math.sqrt(pixels / (width * height))));
/** How much of its tile a volume is painted on: less from inside it, where all of it is soft. */
function ofTile(d, at) {
  const place = d.subarray(at + HEAD.place);
  return [0, 4, 8].every((k) => { const way = d.subarray(at + HEAD.model + k); return Math.abs(dot(way, place)) < 0.5 * dot(way, way); }) ? 0.7 : 1;
}

/** The part of the screen that the soft effects in a list are on, as `spanOf` has it; null if they are nowhere on it.
 *  One that does not say how far it reaches (`reach`) may be anywhere. */
function spanOfSoft(d, count, s) {
  let all = null;
  for (let at = 0; at < count * STRIDE; at += STRIDE) if (isSoft(d, at)) {
    const { reach } = effectOf(d, at);
    if (!reach) return [0, 0, 1, 1];
    const place = at + HEAD.place, far = reach(d.subarray(at + PLANET.params, at + PLANET.params + 16)) * largest(d, at + HEAD.model);
    const span = spanOf(d.subarray(place, place + 3), far, s);
    if (span) all = all ? all.map((v, k) => (k < 2 ? Math.min : Math.max)(v, span[k])) : span;
  }
  return all;
}

/** `pen` is what gl.js draws with. */
export function createSmall(gl, { canvas, picture, depth, programs, choice, meshes, drawnAs, depths, frame, begin, tell, draw }) {
  const FLAT = gl.TEXTURE_2D, INTO = gl.FRAMEBUFFER;
  /** Draws over all of what is painted on, with the program in use. */
  const cover = () => { gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  // with a copy of the picture's depth to stop at
  const veil = { depth: gl.createTexture(), depthTo: gl.createFramebuffer(), paint: gl.createTexture(), into: gl.createFramebuffer(), size: '', w: 0, h: 0 };
  // painted with four samples to a texel, so that its edges have a slope to them
  const flood = { paint: gl.createTexture(), depth: gl.createTexture(), into: gl.createFramebuffer(), colors: gl.createRenderbuffer(), depths: gl.createRenderbuffer(), many: gl.createFramebuffer(), w: 0, h: 0 };
  const haze = { into: gl.createFramebuffer(), of: new Map([[WEATHER, gl.createTexture()], [CLOUDS, gl.createTexture()]]), cloudy: gl.createFramebuffer(), away: gl.createTexture(), w: 0, h: 0 };
  const sheet = { paint: gl.createTexture(), far: gl.createTexture(), into: gl.createFramebuffer(), w: 0, h: 0 };
  return {
    /** Paints every soft effect in the list, and lays them over the picture. */
    paintVeil(d, count, s) {
      const { width, height } = canvas, span = spanOfSoft(d, count, s);
      if (!span) return;
      // Only there, and `more` pixels round it: the same picture, and most of what this costs is by the pixel
      const only = (w, h, more) => {
        const [x, y] = [Math.max(0, Math.floor(span[0] * w) - more), Math.max(0, Math.floor(span[1] * h) - more)];
        gl.scissor(x, y, Math.min(w, Math.ceil(span[2] * w) + more) - x, Math.min(h, Math.ceil(span[3] * h) + more) - y);
      };
      if (veil.size !== picture.size) {
        const k = shareOf(canvas, 300000, 0.4, 0.5);
        Object.assign(veil, { size: picture.size, w: Math.ceil(width * k), h: Math.ceil(height * k) });
        for (const [t, unit, format, w, h, how, into, at] of [[veil.depth, UNITS.depthSeen, depth, width, height, gl.NEAREST, veil.depthTo, gl.DEPTH_ATTACHMENT], [veil.paint, UNITS.layer, gl.RGBA8, veil.w, veil.h, gl.LINEAR, veil.into, gl.COLOR_ATTACHMENT0]]) {
          bind(gl, unit, FLAT, t);
          canvasOf(gl, format, w, h, how);
          gl.bindFramebuffer(INTO, into);
          gl.framebufferTexture2D(INTO, at, FLAT, t, 0);
        }
      }
      gl.enable(gl.SCISSOR_TEST);
      // (what is laid in looks at the depth of its neighbours, at most three pixels of the small one off)
      only(width, height, 12);
      copy(gl, picture.into, veil.depthTo, width, height, gl.DEPTH_BUFFER_BIT);
      bind(gl, UNITS.layer, FLAT, null);
      gl.bindFramebuffer(INTO, veil.into);
      gl.viewport(0, 0, veil.w, veil.h);
      only(veil.w, veil.h, 3);
      gl.disable(gl.DEPTH_TEST);
      clearToNothing(gl);
      blend(gl, MIX.VEIL);
      let current = null;
      for (let at = 0; at < count * STRIDE; at += STRIDE) {
        const p = isSoft(d, at) && choice.find(d, at);
        if (!p) continue;
        if (p !== current) {
          drawnAs(p, 'plain', MIX.VEIL);
          begin(p, s);
          gl.uniform2f(p.at.across, veil.w, veil.h);
          current = p;
        }
        cull(gl, d[at + HEAD.cull]);
        draw(p, d, at, s);
      }
      gl.bindFramebuffer(INTO, picture.into);
      gl.viewport(0, 0, width, height);
      only(width, height, 4);
      const p = programs.get('softly');
      drawnAs(p, 'picture', MIX.LAID);
      bind(gl, UNITS.layer, FLAT, veil.paint);
      gl.useProgram(p.program);
      depths(p, false);
      gl.uniform2f(p.at.across, width, height);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.CULL_FACE);
      cover();
      gl.disable(gl.SCISSOR_TEST);
      gl.enable(gl.DEPTH_TEST);
    },

    /** Paints the flood, if there is one that is soft enough for it. */
    paintFlood(d, count, s) {
      let at = 0;
      while (at < count * STRIDE && !isSmall(d, at)) at += STRIDE;
      const p = at < count * STRIDE ? choice.find(d, at) : null;
      if (!p) return;
      drawnAs(p, 'small', MIX.NONE);
      const k = shareOf(canvas, 300000, 0.42, 1), w = Math.ceil(canvas.width * k), h = Math.ceil(canvas.height * k);
      if (flood.w !== w || flood.h !== h) {
        Object.assign(flood, { w, h });
        gl.bindFramebuffer(INTO, flood.into);
        for (const [t, unit, part, format] of [[flood.paint, UNITS.floodPaint, gl.COLOR_ATTACHMENT0, gl.RGBA8], [flood.depth, UNITS.floodDepth, gl.DEPTH_ATTACHMENT, depth]]) {
          bind(gl, unit, FLAT, t);
          canvasOf(gl, format, w, h, gl.NEAREST);
          gl.framebufferTexture2D(INTO, part, FLAT, t, 0);
        }
        gl.bindFramebuffer(INTO, flood.many);
        addPart(gl, gl.COLOR_ATTACHMENT0, flood.colors, 4, gl.RGBA8, w, h);
        addPart(gl, gl.DEPTH_ATTACHMENT, flood.depths, 4, depth, w, h);
      }
      gl.bindFramebuffer(INTO, flood.many);
      gl.viewport(0, 0, w, h);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      clearToNothing(gl, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      begin(p, s);
      cull(gl, d[at + HEAD.cull]);
      draw(p, d, at, s);
      copy(gl, flood.many, flood.into, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.bindFramebuffer(INTO, null);
    },
    layFlood() {
      const p = programs.get('floodLaid');
      drawnAs(p, 'picture', MIX.LAID);
      gl.useProgram(p.program);
      gl.uniform2f(p.at.across, canvas.width, canvas.height);
      blend(gl, MIX.LAID);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(true);
      cover();
    },

    /** Paints the sky and the clouds of the world at hand at half size, each by itself. */
    paintHaze(d, count, s) {
      const w = Math.ceil(canvas.width / 2), h = Math.ceil(canvas.height / 2);
      gl.activeTexture(gl.TEXTURE0 + UNITS.layer);
      if (haze.w !== w || haze.h !== h) {
        Object.assign(haze, { w, h });
        for (const t of haze.of.values()) {
          gl.bindTexture(FLAT, t);
          canvasOf(gl, gl.RGBA8, w, h, gl.LINEAR);
        }
        bind(gl, UNITS.layerAway, FLAT, haze.away);
        canvasOf(gl, gl.RGBA8, w, h, gl.NEAREST);
        gl.bindFramebuffer(INTO, haze.cloudy);
        [haze.of.get(CLOUDS), haze.away].forEach((t, k) => gl.framebufferTexture2D(INTO, gl.COLOR_ATTACHMENT0 + k, FLAT, t, 0));
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        gl.activeTexture(gl.TEXTURE0 + UNITS.layer);
      }
      for (let at = 0; at < count * STRIDE; at += STRIDE) {
        const t = haze.of.get(d[at]), p = t && choice.find(d, at);
        if (!p) continue;
        bind(gl, UNITS.layer, FLAT, null);
        gl.bindFramebuffer(INTO, d[at] === CLOUDS ? haze.cloudy : haze.into);
        if (d[at] !== CLOUDS) gl.framebufferTexture2D(INTO, gl.COLOR_ATTACHMENT0, FLAT, t, 0);
        gl.viewport(0, 0, w, h);
        gl.disable(gl.DEPTH_TEST);
        clearToNothing(gl);
        // (where there are none they are as far off as can be)
        if (d[at] === CLOUDS) gl.clearBufferfv(gl.COLOR, 1, [1, 1, 1, 1]);
        drawnAs(p, d[at] === CLOUDS ? 'pair' : 'plain', MIX.LAID);
        blend(gl, MIX.LAID);
        cull(gl, d[at + HEAD.cull]);
        begin(p, s);
        draw(p, d, at, s);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.bindFramebuffer(INTO, null);
    },
    /** Lays one of them into the picture with `p`, on the side of its ball that is seen first. */
    layHaze(p, d, at, s) {
      gl.useProgram(p.program);
      drawnAs(p, 'picture', MIX.LAID);
      blend(gl, MIX.LAID);
      // over the clouds it is the outside, under them and in the sky the inside
      const deck = long(d, at + HEAD.model) + Math.max(0, d[at + PLANET.level] - 13) * d[at + PLANET.unit], out = d[at] === CLOUDS && long(d, at + HEAD.place) > deck;
      // (`cloudsLaid` of a world that may be no ball leaves out the other side by itself)
      cull(gl, d[at] === CLOUDS && isShaped(d, at) ? 0 : out ? 1 : 2);
      gl.depthMask(false);
      bind(gl, UNITS.layer, FLAT, haze.of.get(d[at]));
      frame(p, s);
      tell(p, d, at, s);
      gl.uniform2f(p.at.across, canvas.width, canvas.height);
      meshes.draw(d, at);
    },

    /** Gives a program the clouds, and how far off they are. */
    lendClouds() {
      bind(gl, UNITS.layer, FLAT, haze.of.get(CLOUDS));
      bind(gl, UNITS.layerAway, FLAT, haze.away);
    },

    /** Paints the nearest volumes. Returns the tile of each, by its place in the list. */
    paintSheet(d, count, s) {
      // as many pixels on a phone as on a wide screen: a quarter of 1280 x 720
      const tiles = new Map(), k = shareOf(canvas, 230400, 0, 1), w = Math.ceil(canvas.width * k), h = Math.ceil(canvas.height * k);
      for (let at = (count - 1) * STRIDE; at >= 0 && tiles.size < TILES[0] * TILES[1]; at -= STRIDE) if (ROWS[d[at]]?.sheet) tiles.set(at, tiles.size);
      if (!tiles.size) return tiles;
      gl.bindFramebuffer(INTO, sheet.into);
      if (sheet.w !== w || sheet.h !== h) {
        Object.assign(sheet, { w, h });
        [sheet.paint, sheet.far].forEach((t, k) => {
          bind(gl, UNITS.sheet + k, FLAT, t);
          gl.texImage2D(FLAT, 0, gl.RGBA8, w * TILES[0], h * TILES[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          filter(gl, FLAT, k ? gl.NEAREST : gl.LINEAR);
          gl.framebufferTexture2D(INTO, gl.COLOR_ATTACHMENT0 + k, FLAT, t, 0);
        });
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      }
      clearToNothing(gl);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      cull(gl, 2);
      for (const [at, n] of tiles) {
        const p = choice.find(d, at), part = ofTile(d, at);
        drawnAs(p, 'sheet', MIX.NONE);
        gl.useProgram(p.program);
        gl.viewport((n % TILES[0]) * w, Math.floor(n / TILES[0]) * h, Math.round(w * part), Math.round(h * part));
        frame(p, s);
        tell(p, d, at, s);
        gl.uniform1f(p.at.small, 1);
        meshes.draw(d, at);
        gl.uniform1f(p.at.small, 0);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.bindFramebuffer(INTO, null);
      return tiles;
    },
    /** Tells the program that lays a volume which tile it is on, and how much of that. */
    tellTile(u, n, d, at) {
      const part = ofTile(d, at), { w, h } = sheet;
      gl.uniform4f(u.tile, n % TILES[0], Math.floor(n / TILES[0]), Math.round(w * part) / w, Math.round(h * part) / h);
      gl.uniform2f(u.across, canvas.width, canvas.height);
    },
  };
}
