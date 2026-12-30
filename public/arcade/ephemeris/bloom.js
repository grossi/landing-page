// What is too bright for the screen spills over, as it does in an eye or on
// film: the bright parts of the finished picture, blurred wide and laid back on
// it. Only out in space. In a world's own air the haze does this already.
import { HEAD as DRAW, PLANET, PROGRAM, STRIDE } from './layout.js';
import { HEAD, NOISE } from './shaders/common.js';
import { long } from './vectors.js';

const WHOLE = `${HEAD}out vec2 at; void main() { at = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(at * 2. - 1., 0., 1.); }`;
const paint = (text) => `${HEAD}in vec2 at; out vec4 pixel; uniform sampler2D from; uniform vec2 texel;\n${text}`;
export const SOURCES = Object.fromEntries(Object.entries({
  // what is bright, a quarter the size. One white dot counts for little, or
  // every star would throb as it crosses the pixels
  Bright: paint(`
vec3 spill(vec2 p) {
  vec3 c = texture(from, p).rgb;
  float v = max(c.r, max(c.g, c.b)), over = smoothstep(.58, 1., v);
  // the picture stops at white, and what made it white did not
  return c * over * (.35 + 2.4 * pow(v, 6.));
}
void main() {
  vec3 sum = vec3(0.);
  float whole = 0.;
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
    vec3 c = spill(at + texel * (vec2(x, y) * 2. - 1.));
    float w = 1. / (1. + max(c.r, max(c.g, c.b)) * 1.5);
    sum += c * w;
    whole += w;
  }
  pixel = vec4(sum / whole, 1.);
}`),
  Smaller: paint(`
void main() {
  vec3 mid = vec3(0.), out_ = vec3(0.);
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
    vec2 o = vec2(x, y) * 2. - 1.;
    mid += texture(from, at + texel * o).rgb;
    out_ += texture(from, at + texel * o * 2.).rgb + texture(from, at + texel * vec2(o.x, 0.) * 2.).rgb * .5 + texture(from, at + texel * vec2(0., o.y) * 2.).rgb * .5;
  }
  pixel = vec4(mid * .125 + (out_ * .0625 + texture(from, at).rgb * .125) * (.5 / .625), 1.);
}`),
  Larger: paint(`
uniform float weight;
void main() {
  vec3 c = texture(from, at).rgb * 4.;
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(i & 1, i >> 1) * 2. - 1.;
    c += texture(from, at + texel * o).rgb + (texture(from, at + texel * vec2(o.x, 0.)).rgb + texture(from, at + texel * vec2(0., o.y)).rgb);
  }
  pixel = vec4(c / 16. * weight, 1.);
}`),
  // the picture, its light, and near a star the air shaking with heat
  Shown: paint(`${NOISE}
uniform sampler2D light; uniform float strength, heat, time;
void main() {
  vec2 p = at;
  if (heat > 0.) {
    vec3 q = vec3(at * vec2(26., 15.) + vec2(0., -time * 1.9), time * 1.1);
    vec2 shake = vec2(grain(q), grain(q + 31.)) - .5;
    q = q * 2.9 + 7.;
    shake += (vec2(grain(q), grain(q + 13.)) - .5) * .6;
    p = clamp(p + shake * heat * .0065, texel * .5, 1. - texel * .5);
  }
  vec3 c = texture(from, p).rgb, l = texture(light, p).rgb * strength;
  c += l * (1. - c * .55);
  // a grain no one can see hides the steps between one dark and the next
  pixel = vec4(c + (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) - .5) / 255., 1.);
}`),
}).map(([name, text]) => [`bloom${name}`, [WHOLE, text]]));
// texture units: 13 and 14 are bend.js's too, and each binds its own when it needs them
const LEVELS = 5, FROM = 13;

/** How large the sunlit side of a planet stands in the view, about 0..1. */
function dayside(d, at) {
  const [x, y, z] = d.subarray(at + DRAW.place), [u, v, w] = d.subarray(at + PLANET.sunDirection), far = Math.max(1, Math.hypot(x, y, z));
  return (d[at + PLANET.radius] / far) * Math.max(0, 0.5 - (0.5 * (x * u + y * v + z * w)) / far) ** 1.5;
}

/** `programs` has made what is in SOURCES; `drawnAs` is told how they are drawn. */
export function createBloom(gl, programs, drawnAs) {
  const wide = gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float');
  function use(name) {
    const p = programs.get(`bloom${name}`);
    drawnAs(p, name === 'Shown' ? 'screen' : 'light', name === 'Larger' ? 6 : 0);
    gl.useProgram(p.program);
    return p.at;
  }
  const levels = Array.from({ length: LEVELS }, () => ({ paint: gl.createTexture(), into: gl.createFramebuffer(), w: 0, h: 0 }));
  const bind = (t, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
  let size = '';
  const draw = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  return {
    /** How strongly light spills in this frame, and how hot it is: from what is
     *  drawn. 0 near the ground of a world. */
    needs(d, count, ground) {
      const strength = ground ? Math.min(1, Math.max(0, (ground.altitude / ground.scale - 40) / 160)) : 1;
      let heat = 0, blind = 0, lit = 0;
      for (let i = 0, at = 0; i < count; i++, at += STRIDE) {
        // a world by day is bright, but no lamp: before one the eye shuts too
        if (d[at] === PROGRAM.GROUND) lit = Math.max(lit, dayside(d, at));
        if (d[at] !== PROGRAM.GLOW || d[at + DRAW.size] < 400) continue;
        // a glow is eight radii of its star wide
        const away = long(d, at + DRAW.place) / (d[at + DRAW.size] / 8);
        heat = Math.max(heat, Math.min(1, Math.max(0, (1.4 - away) / 0.36)));
        blind = Math.max(blind, Math.min(1, 3 / (away * Math.sqrt(away))));
      }
      // an eye that looks into a star shuts
      return { strength: strength * (1 - 0.75 * blind) * (1 - 0.92 * Math.min(1, Math.max(0, (lit - 0.06) / 0.24))), heat };
    },
    /** Shows `picture`, a texture of the whole screen, with its light. */
    show(picture, width, height, { strength, heat }, time) {
      if (size !== `${width}x${height}`) {
        size = `${width}x${height}`;
        levels.forEach((l, i) => {
          l.w = Math.max(2, Math.ceil(width / (4 << i)));
          l.h = Math.max(2, Math.ceil(height / (4 << i)));
          bind(l.paint, FROM);
          gl.texImage2D(gl.TEXTURE_2D, 0, wide ? gl.RGBA16F : gl.RGBA8, l.w, l.h, 0, gl.RGBA, wide ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
          gl.bindFramebuffer(gl.FRAMEBUFFER, l.into);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, l.paint, 0);
        });
      }
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
      const pass = (name, from, w, h, to) => {
        const u = use(name);
        bind(from, FROM);
        gl.uniform1i(u.from, FROM);
        gl.uniform2f(u.texel, 1 / w, 1 / h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.into);
        gl.viewport(0, 0, to.w, to.h);
        return u;
      };
      pass('Bright', picture, width, height, levels[0]);
      draw();
      for (let i = 1; i < LEVELS; i++) { pass('Smaller', levels[i - 1].paint, levels[i - 1].w, levels[i - 1].h, levels[i]); draw(); }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = LEVELS - 1; i > 0; i--) {
        const u = pass('Larger', levels[i].paint, levels[i].w, levels[i].h, levels[i - 1]);
        gl.uniform1f(u.weight, 0.82);
        draw();
      }
      gl.disable(gl.BLEND);
      const u = pass('Shown', picture, width, height, { into: null, w: width, h: height });
      bind(levels[0].paint, FROM + 1);
      gl.uniform1i(u.light, FROM + 1);
      gl.uniform1i(u.atlas, 0);
      gl.uniform1f(u.strength, strength * 0.18);
      gl.uniform1f(u.heat, heat);
      gl.uniform1f(u.time, time);
      draw();
      gl.enable(gl.DEPTH_TEST);
    },
  };
}
