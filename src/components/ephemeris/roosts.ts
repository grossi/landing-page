import { Assembly, type Point } from './assembly';
import { glowColor } from './cavern';

const basalt = 0x283644;
const brass = 0xe3a366;
const light = 0xffe4a1;

// A light on a high terrace. The wide foot sinks into the ground even on a
// steep hillside. Gliders orbit just above the lens, visible from a distance.
export const LENS_HEIGHT = 1.95;

export function roost(type: number) {
  const m = new Assembly();
  const hue = glowColor[type];
  const cliff = [0x442134, 0x9f5137, 0x185547, 0x82bedd, 0x75405c, 0xb24a2c, 0x254956][type];
  const cap = [0x9f4331, 0xe9a654, 0x76be56, 0xd2f5ff, 0xe07693, 0xf7955a, 0x519958][type];
  m.add('rock', cliff, [0, -0.45, 0], [1.27, 1.52, 1.13]);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      y = 0.45 + 0.17 * Math.cos(i * 1.9);
    const x = 0.67 * Math.cos(a),
      z = 0.59 * Math.sin(a);
    m.add('column', cliff, [x, y * 0.5 - 0.49, z], [0.42, 1 + y, 0.39], [0, a, 0.12 * x]);
    m.add('rock', cap, [x, y, z], [0.36, 0.09, 0.37], [0, a, 0.06]);
    if (i % 3 === 0) continue;
    const r = i % 2 === 0 ? 0.13 : 0.18;
    m.add('column', basalt, [x, y + r, z], [r, 2 * r, r]);
    m.add('pillar', light, [x, y + 1.85 * r, z], [r * 0.9, r * 0.44, r * 0.9], undefined, 0.91);
    m.add('peak', brass, [x, y + 2.65 * r, z], [1.35 * r, r * 1.3, r * 1.35]);
  }
  m.add('column', basalt, [0, 0.86, 0], [0.34, 1.8, 0.34]);
  for (let i = 0; i < 4; i++) {
    const y = 0.84 + 0.26 * i;
    m.add('pillar', i === 3 ? brass : cliff, [0, y, 0], [0.38, 0.115, 0.38]);
    m.add('pillar', i === 3 ? light : hue, [0, y + 0.065, 0], [0.39, 0.037, 0.39], undefined, 0.79);
  }
  m.add('gem', hue, [0, LENS_HEIGHT, 0], [0.14, 0.27, 0.14], undefined, 1.44);
  m.add('wheel', brass, [0, LENS_HEIGHT, 0], [0.34, 0.34, 0.34], [0, 0, 0.15], 0.4);
  m.add('wheel', hue, [0, LENS_HEIGHT, 0], [0.35, 0.35, 0.35], [0.68, 1.3, 0], 0.77);
  return m.build();
}

// The body faces -Z. The two wings share a raised leading edge, a membrane
// and a luminous hem. A forked ribbon trails the turn of the body.
export function gliders(type: number) {
  const m = new Assembly();
  const hue = glowColor[type];
  const back = [0xbd4725, 0xcb7c3e, 0x239c76, 0x68aed4, 0xc6658c, 0xe17642, 0x21879b][type];
  const span = [1.17, 1.39, 1.03, 1.53, 1.32, 1.01, 1.46][type];
  const sweep = [0.68, 0.48, 0.17, 0.79, 0.38, 0.75, 0.52][type];
  for (let i = 0; i < 4; i++) {
    // The slot lives in the local Y coordinate, decoded before projection.
    const y = i * 4;
    m.add('gem', back, [0, y, 0], [0.24, 0.16, 0.87]);
    m.add('gem', light, [0, y - 0.06, -0.037], [0.165, 0.094, 0.65], undefined, 0.32);
    for (const sign of [-1, 1]) {
      const p = (w: number, t: number): Point => {
        const width = (1 - w ** 1.6) * (1.06 + 0.2 * Math.sin(5 * w));
        return [sign * w * span, y + 0.09 * Math.sin(t * Math.PI) - 0.04 * w, -0.62 + w * sweep + t * width];
      };
      for (let k = 0; k < 6; k++) {
        const a = k / 6,
          b = (k + 1) / 6;
        for (const [near, far, color, glow] of [
          [0, 0.08, hue, 0.69],
          [0.08, 0.37, back, 0.12],
          [0.37, 0.78, back, 0],
          [0.78, 1, hue, 0.41],
        ]) {
          m.quad(color, p(a, near), p(a, far), p(b, far), p(b, near), glow);
        }
        const t = (v: number, edge: number): Point => [
          sign * (0.054 + v * 0.19 + edge * (0.047 - 0.031 * v)),
          y - 0.022,
          0.35 + v * (1.25 + type * 0.13),
        ];
        m.quad(hue, t(a, 0), t(a, 1), t(b, 1), t(b, 0), 0.8);
      }
      m.add('gem', light, [sign * 0.12, y + 0.04, -0.46], [0.062, 0.044, 0.09], undefined, 1.1);
    }
  }
  return m.build();
}

// One instance per roost, one uniform clock shared with the planet. Banking
// and wing motion are evaluated on the GPU. The flock gains height as the
// pilot comes close and settles again when the ship leaves.
export const soar = /* glsl */ `
  float slot = floor((p.y+1.)*.25);
  p.y -= slot*4.;
  float phase = .63*time + dot(instanceMatrix[3].xyz,vec3(.31,.17,.43));
  float t = phase + slot*1.22;
  float nearShip = 1.-smoothstep(1.5,6.,length(cameraPosition-base)/unit);
  float size = slot==0. ? .55 : .215 + slot*.044;
  float wing = abs(p.x);
  p.y += .31*wing*wing*sin(t*3.1-wing*1.67-p.z);
  p.y -= .23*p.x;
  p.x += .13*p.z*sin(t*2.36-p.z*2.4)*smoothstep(.6,1.6,p.z);
  p.y += .09*p.z*cos(t*3.-p.z*1.4);
  p.xyz *= size;
  float ring = 1.84 + .33*cos(slot*4.2) + nearShip*.56;
  p.x += ring;
  p.xz = mat2(cos(t),-sin(t),sin(t),cos(t)) * p.xz;
  p.y += 2.90 + slot*.36 + .34*sin(t*2.1) + nearShip*1.52;
`;
