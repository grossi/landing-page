// Everything on the water shares one projection: pixels of the plane, from
// the middle of the screen, seen from a height `uD` with a tilt.
const VIEW = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec4 uPose; // focal length, height, sin and cos of the tilt
uniform vec2 uAt;
uniform float uTime;
`;

const PROJECT = `
vec4 project(vec2 plane, float lift) {
  vec2 p = plane - uAt;
  float up = -(uPose.y - lift) * uPose.z + p.y * uPose.w;
  float far = (uPose.y - lift) * uPose.w + p.y * uPose.z;
  return vec4(p.x * 2. * uPose.x / uSize.x, up * 2. * uPose.x / uSize.y, 0., far);
}
`;

const SUNK = `
// What the reading pages need: the light goes first where the text is.
uniform float uDive, uRead, uDusk, uNarrow, uScroll, uRatio, uHaze;
uniform vec2 uScreen;
float sunk() {
  vec2 at = gl_FragCoord.xy / uRatio / uScreen;
  float text = uNarrow > .5
    ? .3 + .64 * smoothstep(.1, .5, 1. - at.y + uScroll * .9)
    : .3 + .62 * smoothstep(.12, .42, at.x);
  return max(uHaze, uDive * clamp(text + uScroll * .3, 0., .955));
}
`;

export const WATER_VERTEX = `#version 300 es
in vec2 aCorner;
void main() { gl_Position = vec4(aCorner * 2. - 1., 0., 1.); }`;

export const WATER_FRAGMENT = `${VIEW}
${SUNK}
uniform float uHorizon, uUnder;
uniform sampler2D uWater, uNear, uNext;
// Where each project's picture lies: left, top, width, height on the screen.
uniform vec4 uNearBox, uNextBox;
uniform float uWipe, uShow;
uniform vec4 uRings[12]; // x, y, age, strength
out vec4 color;

const vec3 DEEP = vec3(.012, .149, .18);

vec3 painting(vec2 p, vec2 dx, vec2 dy) {
  // Two copies of the painting drift and take turns, so its crests travel.
  float turn = uTime / 9. + .32 * sin(p.x * 2.3 + 1.7 * sin(p.y * 1.9)) + .21 * sin(p.y * 3.1 + 2.);
  float a = fract(turn), b = fract(turn + .5);
  vec2 along = vec2(.105, .018);
  vec3 one = textureGrad(uWater, p - along * (a - .5), dx, dy).rgb;
  vec3 two = textureGrad(uWater, p - along * (b - .5) + vec2(.37, 0.), dx, dy).rgb;
  float k = abs(2. * a - 1.);
  return mix(one, two, k * k * (3. - 2. * k));
}

vec3 shore(sampler2D art, vec4 box, vec2 at) {
  vec2 uv = (at - box.xy) / box.zw;
  return textureLod(art, vec2(1. - abs(1. - mod(uv.x, 2.)), clamp(uv.y, .02, .98)), 1.6).rgb;
}

void main() {
  vec2 screen = gl_FragCoord.xy / uRatio;
  vec2 q = screen - uSize * .5;
  float y = uSize.y - screen.y;
  float slope = uPose.x * uPose.w - q.y * uPose.z;
  if (slope <= .0001 * uPose.x) discard;
  float t = uPose.y / slope;
  vec2 plane = uAt + vec2(q.x, uPose.x * uPose.z + q.y * uPose.w) * t;
  float below = y - uHorizon;
  float graze = smoothstep(.62, 1., uPose.z) * exp(-below / (uSize.y * .16));

  // Swell, and rings from the koi and from a touch.
  vec2 bend = 2.6 * vec2(sin(plane.y * .021 + uTime * .9) + .6 * sin(plane.y * .043 - uTime * 1.3 + plane.x * .01),
                         cos(plane.x * .017 + uTime * .7) + .6 * sin(plane.x * .031 + uTime * 1.1));
  float shine = 0.;
  if (t < 4.) for (int i = 0; i < 12; i++) {
    vec4 ring = uRings[i];
    if (ring.w <= 0.) continue;
    vec2 d = plane - ring.xy;
    float r = length(d) + .001;
    float front = r - ring.z * 74.;
    float width = 9. + ring.z * 13.;
    float wave = sin(front / width * 3.1) * exp(-front * front / (width * width * 2.2));
    float power = ring.w * exp(-ring.z * 1.5) * smoothstep(0., .22, ring.z);
    bend += d / r * wave * power * 11.;
    shine += max(0., wave) * power;
  }

  vec2 span = vec2(uSize.x, uSize.y) * 1.02;
  vec2 uv = vec2(.5, .5) + vec2(plane.x, -plane.y) / span;
  vec2 dx = vec2(t, 0.) / span / uRatio;
  vec2 dy = vec2(0., t * max(1., .35 * t)) / span / uRatio;
  vec3 water = painting(uv + bend * vec2(1., -1.) / span, dx, dy);
  float light = dot(water, vec3(.2, .5, .3));
  water += vec3(.62, .82, .68) * shine * .32;
  // Slow shafts of light wander over the pond.
  water *= 1. + .16 * sin(plane.x * .0042 + plane.y * .006 + uTime * .31) * sin(plane.y * .0051 - uTime * .23);
  // Beyond the painting the water grows calm and evenly deep.
  water = mix(water, vec3(.02, .24, .27), smoothstep(1.6, 9., t) * .8);

  if (uDusk > 0.) {
    // Evening comes with the whole tilt, never in one step of it.
    water = mix(water, mix(DEEP * .9, water * .34, .5), uDusk);
    // The far shore, upside down and broken up by the swell.
    float slip = (light - .3) * (22. + below * .5) + bend.x * (1. + below * .012);
    vec2 at = vec2(screen.x + slip, uHorizon - below * 1.55 - (light - .3) * below * .4 - 3.);
    float edge = uWipe + (q.x + slip) / uSize.x;
    vec3 scene = shore(uNear, uNearBox, at);
    if (uWipe > -1.) scene = mix(scene, shore(uNext, uNextBox, at), smoothstep(-.17, .17, edge));
    float mirror = uShow * smoothstep(.84, .995, uPose.z);
    vec3 calm = mix(water, scene * (.62 + light), (.84 * graze + .16 * exp(-below / (uSize.y * .3))) * uShow);
    // A little glitter where the picture is bright.
    calm += scene * smoothstep(.46, .74, light) * .3 * uShow * exp(-below / (uSize.y * .2));
    water = mix(water, calm, mirror);
    float deep = below / (uSize.y - uHorizon);
    // On an upright tablet the titles stand on the water itself.
    water = mix(water, DEEP, uDusk * (uUnder > .5 ? .34 + .54 * smoothstep(.02, .3, deep) : .36 + .5 * smoothstep(0., .8, deep)));
  }

  water = mix(water, DEEP * (1. + .1 * light), sunk());

  float mist = smoothstep(0., 2.5, below);
  color = vec4(water * mist, mist);
}`;

export const KOI_VERTEX = `${VIEW}
uniform vec2 uShift;
in vec4 aSpine;
in vec3 aUv; // along, across, half the width of the body
out vec2 vUv;
out float vFar;
${PROJECT}
void main() {
  vec2 p = aSpine.xy + aSpine.zw * aUv.y * aUv.z;
  p += 1.6 * vec2(sin(p.y * .03 + uTime * 1.4), cos(p.x * .026 + uTime * 1.1));
  gl_Position = project(vec2(p.x, -p.y) + uShift, 0.);
  vUv = vec2(aUv.x, aUv.y * .5 + .5);
  vFar = gl_Position.w / uPose.x;
}`;

export const KOI_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uSkin;
${SUNK}
uniform float uShade, uSoft, uSeen;
in vec2 vUv;
in float vFar;
out vec4 color;
void main() {
  // The skins are premultiplied.
  vec4 skin = textureLod(uSkin, vUv, uSoft);
  if (uSoft <= 0.) skin = texture(uSkin, vUv);
  float near = uSeen * (1. - smoothstep(2.4, 5., vFar));
  // No fish behind text: they go down into the dark before it is there.
  vec2 at = gl_FragCoord.xy / uRatio / uScreen;
  float text = uNarrow > .5 ? smoothstep(.2, .27, 1. - at.y + uScroll) : smoothstep(.31, .37, at.x);
  near *= 1. - text * smoothstep(0., .24, uRead);
  float dim = max(sunk(), uDusk * .5);
  if (uShade > 0.) { color = vec4(0., .075, .1, 1.) * skin.a * uShade * near * (1. - sunk()); return; }
  color = vec4(mix(skin.rgb, skin.a * vec3(.012, .149, .18), dim), skin.a) * near;
}`;

export const PAD_VERTEX = `${VIEW}
uniform vec4 uBox; // corner x, y, width, height
uniform vec3 uSway; // pivot, angle
in vec2 aCorner;
out vec2 vUv;
out float vFar;
${PROJECT}
void main() {
  vec2 p = (aCorner - uSway.xy) * uBox.zw;
  float c = cos(uSway.z), s = sin(uSway.z);
  p = mat2(c, s, -s, c) * p + uSway.xy * uBox.zw + uBox.xy;
  gl_Position = project(vec2(p.x, -p.y), 0.);
  vUv = aCorner;
  vFar = gl_Position.w / uPose.x;
}`;

export const PAD_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uSkin;
${SUNK}
uniform float uFlip, uSeen;
in vec2 vUv;
in float vFar;
out vec4 color;
void main() {
  vec4 skin = texture(uSkin, vec2(mix(vUv.x, 1. - vUv.x, uFlip), vUv.y));
  color = vec4(mix(skin.rgb, skin.a * vec3(.012, .149, .18), max(sunk(), uDusk * .5)), skin.a) * uSeen * (1. - smoothstep(3., 6., vFar));
}`;

// Petals (odd) and glints in the shape of the star (even).
export const DRIFT_VERTEX = `${VIEW}
uniform float uScale, uTall;
in vec2 aCorner;
in vec4 aSeed;
out vec2 vP;
out float vKind, vLight;
${PROJECT}
void main() {
  float i = aSeed.z;
  float phase = uTime * .72 + i * 1.41;
  vKind = mod(i, 2.);
  vec2 at = (aSeed.xy - vec2(.5, .5)) * vec2(1.16, 2.6) * uSize + vec2(0., uSize.y * .78);
  // Petals travel with the water; one that leaves comes in again.
  float wide = uSize.x * 1.16;
  at.x = mod(at.x + uTime * (vKind > .5 ? 9. + aSeed.w * 8. : 3.) + wide * .5, wide) - wide * .5;
  at += (vKind > .5 ? vec2(16., 10.) : vec2(6., 4.)) * uScale * vec2(sin(phase), cos(phase * 1.3));
  float size;
  vec2 p = aCorner * 2. - 1.;
  if (vKind > .5) {
    size = (5. + mod(i * 7., 9.)) * uScale;
    float turn = phase * .16 + sin(phase) * .6 + i;
    float c = cos(turn), s = sin(turn);
    vP = p * 1.15;
    p = mat2(c, s, -s, c) * vec2(p.x, p.y * .8);
    vLight = 1.;
  } else {
    float twinkle = .5 + .5 * cos(phase * 1.93);
    size = (1.5 + 5.2 * twinkle) * uScale * 3.;
    vP = p * 3.;
    vLight = twinkle * .94;
  }
  // Nothing drifts across the name.
  vec2 clear = abs(at) / uSize / vec2(uTall > .5 ? .47 : .31, uTall > .5 ? .13 : .15);
  if (max(clear.x, clear.y) < 1.) vLight *= smoothstep(.86, 1., max(clear.x, clear.y));
  gl_Position = project(at + p * size, 0.);
  vLight *= (1. - smoothstep(2.6, 5., gl_Position.w / uPose.x));
}`;

export const DRIFT_FRAGMENT = `#version 300 es
precision highp float;
${SUNK}
in vec2 vP;
in float vKind, vLight;
uniform float uSeen;
out vec4 color;
void main() {
  float a; vec3 c;
  if (vKind > .5) {
    float body = abs(vP.y) - .5 * (1. - vP.x * vP.x) * (.82 + .18 * vP.x);
    a = 1. - smoothstep(-.09, .03, body);
    a *= smoothstep(-1.02, -.94, vP.x) * (1. - smoothstep(.86, .95, vP.x + .5 * max(0., .16 - abs(vP.y))));
    c = mix(vec3(1., .835, .796), vec3(1., .596, .682), smoothstep(-.02, .22, vP.y));
  } else {
    // The Hoshi star: four points joined by hollow curves.
    vec2 q = abs(vP) / vec2(.86, 1.);
    float star = pow(q.x + .0001, .56) + pow(q.y + .0001, .56);
    float core = 1. - smoothstep(.9, 1.08, star);
    float glow = .5 * max(0., 1. - length(vP) / 2.9);
    a = max(core, glow * glow * 1.6);
    c = mix(vec3(1., .906, .663), vec3(1., .976, .827), core);
  }
  color = vec4(c, 1.) * a * vLight * uSeen * (1. - sunk());
}`;
