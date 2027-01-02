// What every shader here shares. Models come relative to the camera, so the
// eye is always the origin.
//
// Depth has to tell 8 m from 200,000 km. Where the browser can (EXT_clip_control)
// it is a float that is 1 near the eye and 0 far off, which the GPU works out
// before it shades: whatever a hill hides costs nothing. The renderer then
// defines REVERSED at the top of each shader. Elsewhere it is a logarithm that
// every fragment writes for itself: the same picture, slower.
//
// Under a world's sky, what is out in space is given depths of its own, all of
// them behind the world's: see `depths` in gl.js.

export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp samplerCube; precision highp sampler2DShadow; precision highp sampler2DArray;
`;

/** The vertex stage: `body` runs with `world` (the point from the camera) at hand. */
export const vertex = (body, decl = '', place = 'position') => `${HEAD}
layout(location = 0) in vec3 position;
layout(location = 1) in vec4 extra;
uniform mat4 model; uniform mat3 view; uniform vec4 lens; uniform vec2 depth;
out float reach;
${decl}
vec4 project(vec3 p) {
  vec3 v = view * p;
  return vec4(v.x * lens.x + v.z * lens.z, v.y * lens.y + v.z * lens.w, v.z * depth.x + depth.y, -v.z);
}
void main() {
  vec3 at = ${place};
  vec3 world = (model * vec4(at, 1.)).xyz;
  gl_Position = project(world);
  ${body}
  reach = 1. + gl_Position.w;
}`;

export const fragment = (text) => `${HEAD}out vec4 pixel;\n${text}`;
/** How far off the clouds of a world are goes in two bytes beside their color, up to so many of its km. */
export const CLOUDS_AWAY = '64.';
/** What the clouds lay over a point of the ship, its flames and its trails, \`away\` in front of the eye: their color, which
 *  is multiplied already, and how much they hide. They are a shell with no thickness, and the ship flies some km ahead
 *  of the eye: so they close over it bit by bit, as it goes on behind them, and not at a stroke. They have to be done by
 *  half the way from it to the eye, for by then they thin out round that. \`beyond\`: what one pixel is of the picture;
 *  a km of that world here, 0 where no cloud can be in the way; and how far off the ship is. */
export const CLOUDED = `uniform sampler2D layer, layerAway; uniform vec4 beyond;
vec4 cloudsOver(float away) {
  if (beyond.z <= 0.) return vec4(0.);
  vec2 at = gl_FragCoord.xy * beyond.xy, far = texture(layerAway, at).rg;
  away /= beyond.z;
  return texture(layer, at) * smoothstep(0., clamp(.5 * away, .5, 4.), away - (far.x + far.y / 255.) * ${CLOUDS_AWAY});
}`;
const DEPTH_AT = `in float reach; uniform float depthBy;
#ifdef REVERSED
float depthAt(float away) { return min(1., depthBy / max(away, 1e-9)); }
#else
uniform float depthFrom;
float depthAt(float away) { return depthFrom + log2(1. + away) * depthBy; }
#endif
`;
/** \`depthAt(away)\` is the depth of a point \`away\` planet km in front of the eye.
 *  A shader writes gl_FragDepth only if it moves its surface. */
export const DEPTH = `${DEPTH_AT}
#ifdef REVERSED
#define writeDepth()
#else
void writeDepth() { gl_FragDepth = depthAt(reach - 1.); }
#endif
`;
/** The same for a surface that may write itself farther off than its mesh, never nearer. */
export const DEPTH_FARTHER = `
#ifdef CONSERVATIVE
layout(depth_less) out highp float gl_FragDepth;
#endif
${DEPTH_AT}
void writeDepth() { gl_FragDepth = depthAt(reach - 1.); }`;
/** For what is painted small and laid over the picture later. It has no depth of
 *  its own: \`room()\` is how far its ray goes, in local km, before something solid. */
export const DEPTH_SEEN = `${DEPTH_AT}
uniform sampler2D depthSeen; uniform vec2 across;
#ifdef REVERSED
float awayAt(float depth) { return depthBy / max(depth, 1e-12); }
#else
float awayAt(float depth) { return exp2((depth - depthFrom) / depthBy) - 1.; }
#endif
`;
/** For a vertex as far off as can be. */
export const AT_END = `
#ifdef REVERSED
  gl_Position.z = 0.;
#else
  gl_Position.z = gl_Position.w;
#endif
`;

/** A number from a whole one, or from the bits of one that was handed over: the same everywhere and always. */
export const ROLL = `
float roll(uint n) {
  n = (n ^ 61u ^ (n >> 16)) * 9u;
  n = (n ^ (n >> 4)) * 0x27d4eb2du;
  return float((n ^ (n >> 15)) >> 8) / 16777216.;
}`;

/** Smooth volume noise, 0..1, from one small texture. */
export const NOISE = `
uniform sampler2D atlas;
float grain(vec3 p) {
  vec3 cell = floor(p), f = fract(p);
  f *= f * (3. - 2. * f);
  vec2 uv = cell.xy + vec2(37., 17.) * cell.z + f.xy + .5;
  vec2 slices = textureLod(atlas, uv / 256., 0.).rg; // (there are no smaller copies of it; and where a slope is asked for, Direct3D writes out every loop)
  return mix(slices.x, slices.y, f.z);
}
// five octaves of it
float mist(vec3 p) {
  return .51 * grain(p) + .26 * grain(p * 2.07 + 13.) + .14 * grain(p * 4.21) + .065 * grain(p * 8.63) + .025 * grain(p * 18.);
}
// A number for each spot of a surface. The last bit of the sine counts here, so chips do not
// agree on it, and one chip not with itself where all of it hangs on uniforms: it may work
// that out beforehand in one frame, by another sine, and not in the next. There, use roll
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
${ROLL}
`;
