// The sun's view of the ground round the ship and of what stands on it. What the sun does not
// see lies in shadow: `shadow` in shaders/world.js looks that up.
import { MIX, UNITS, bind, filter } from './calls.js';
import { HEAD, MESH, PLANET, PROGRAM, STRIDE } from './layout.js';
import { cross, dot, largest } from './vectors.js';
import { worlds } from './worlds/index.js';

const { GROUND, SCENERY } = PROGRAM;
const SIZE = 2048, REACH = 16; // pixels, and how far to each side of the ship they go, in the world's km

/** `pen` is what gl.js draws with. */
export function createShadows(gl, { programs, meshes, drawnAs, depthOf, begin, draw }) {
  const view = gl.createTexture(), into = gl.createFramebuffer();
  const use = () => bind(gl, UNITS.sunView, gl.TEXTURE_2D, view);
  use();
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SIZE, SIZE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  filter(gl, gl.TEXTURE_2D, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, into);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, view, 0);
  gl.drawBuffers([gl.NONE]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  return {
    use,
    /** Draws it, if the ship is low enough by day. The frame `s` is told where it looks, and how dark a shadow is. */
    paint(d, count, s) {
      s.shade = 0;
      if (!s.ground || s.ground.altitude > 26 * s.ground.scale || s.dark > 0.96) return;
      // deep in a sea there is no sun to be in the way of
      let lit = 1;
      for (let at = 0; at < count * STRIDE; at += STRIDE) if (d[at] === GROUND && d[at + PLANET.tiled] > 0 && worlds[d[at + PLANET.kind]].water) lit = Math.min(1, Math.max(0, (24 - d[at + PLANET.under]) / 8));
      if (!lit) return;
      const { sun, ship, scale, slide } = s.ground;
      const n = Math.hypot(sun[2], sun[0]), right = [sun[2] / n, 0, -sun[0] / n], top = cross(sun, right);
      const reach = REACH * scale, deep = 90 * scale, texel = (2 * reach) / SIZE;
      // slide by less than a texel so that edges do not crawl as the ship moves
      const snap = [slide[0] % texel, slide[1] % texel];
      const mid = [0, 1, 2].map((i) => ship[i] - right[i] * snap[0] - top[i] * snap[1]);
      const row = (v, k) => [v[0] * k, v[1] * k, v[2] * k, -dot(v, mid) * k];
      const [x, y, z] = [row(right, 1 / reach), row(top, 1 / reach), row(sun, -1 / deep)];
      s.sunMatrix = new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, x[3], y[3], z[3], 1]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, into);
      depthOf(false);
      gl.viewport(0, 0, SIZE, SIZE);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      for (let at = 0; at < count * STRIDE; at += STRIDE) {
        const id = d[at], mesh = d[at + HEAD.mesh], m = meshes.all.get(mesh), hull = mesh === MESH.HULL, listed = d[at + HEAD.list] > 0;
        if (!m || !(hull || id === SCENERY || (id === GROUND && d[at + PLANET.tiled] > 0))) continue;
        // small things from farther off, in the cheaper of their two looks, cast none, nor do plants in the likeness they have far off
        if (id === SCENERY && listed && ((d[at + PLANET.swims] < 0 && d[at + PLANET.swims] > -4) || d[at + PLANET.span] > REACH * 1.5)) continue;
        // what stands well outside the sun's view throws nothing into it
        if (m.reach !== undefined && !listed) {
          const off = mid.map((v, i) => d[at + HEAD.place + i] - v), wide = m.reach * largest(d, at + HEAD.model) + reach;
          if (Math.abs(dot(off, right)) > wide || Math.abs(dot(off, top)) > wide) continue;
        }
        const p = programs.get(hull ? 'shadow' : `${id === GROUND ? 'shadowGround' : 'shadowScenery'}:${d[at + PLANET.kind]}`);
        if (!p) continue;
        drawnAs(p, 'shadow', MIX.NONE);
        begin(p, s);
        draw(p, d, at, s);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      depthOf(true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      s.shade = lit * (1 - Math.min(1, Math.max(0, (s.ground.altitude / scale - 14) / 12)));
    },
  };
}
