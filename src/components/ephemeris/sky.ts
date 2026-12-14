import * as THREE from 'three';
import { mulberry32 } from 'engine/core/rng';
import type { ResourceTracker } from 'engine/render/resourceTracker';

// Two adjacent slices per texel. Hardware bilinear filtering and one mix
// give continuous volume noise without seams at a sphere's poles or UV wrap.
export function noiseAtlas() {
  const rand = mulberry32(0x17ea);
  const size = 256;
  const data = new Uint8Array(size * size * 2);
  for (let i = 0; i < data.length; i += 2) data[i] = rand() * 256;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      data[(y * size + x) * 2 + 1] = data[(((y + 17) % size) * size + ((x + 37) % size)) * 2];
    }
  }
  const map = new THREE.DataTexture(data, size, size, THREE.RGFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const noise = /* glsl */ `
  uniform sampler2D atlas;
  float grain(vec3 p) {
    vec3 cell = floor(p), f = fract(p);
    f *= f * (3.0 - 2.0 * f);
    vec2 uv = cell.xy + vec2(37.,17.) * cell.z + f.xy + .5;
    vec2 slices = texture2D(atlas, uv / 256.).rg;
    return mix(slices.x, slices.y, f.z);
  }
  float mist(vec3 p) {
    return .51*grain(p) + .26*grain(p*2.07+13.) + .14*grain(p*4.21) +
           .065*grain(p*8.63) + .025*grain(p*18.);
  }
`;

export function makeSky(tracker: ResourceTracker, atlas: THREE.Texture, seed: number) {
  const sky = new THREE.Group();
  const light = { value: 1 };
  const dome = tracker.track(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { atlas: { value: atlas }, light },
      vertexShader: /* glsl */ `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        gl_Position.z = gl_Position.w;
      }
    `,
      fragmentShader: /* glsl */ `
      varying vec3 ray;
      uniform float light;
      ${noise}
      void main() {
        vec3 d = normalize(ray);
        float wisp = mist(d * 5.6 + 3.);
        float band = abs(dot(d, normalize(vec3(-.48,1.,.08))) + (wisp-.5)*.35);
        float streak = exp(-4.8*band);
        float smoke = mist(d*17. + wisp*4.);
        float dust = mist(d*65. + smoke*4.);
        float glow = streak * (.24 + 2. * pow(max(0.,smoke + dust*.35 - .26),2.));
        vec3 color = mix(vec3(.013,.023,.055), vec3(.05,.113,.17), wisp*wisp*1.7);
        vec3 gas = mix(vec3(.035,.37,.47),vec3(.66,.28,.23),smoothstep(.36,.76,wisp));
        color += glow * gas + pow(streak,4.) * max(0.,dust-.5) * .36;
        color += (fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)*.016;
        gl_FragColor = vec4(color * light,1.);
      }
    `,
    })
  );
  const shell = new THREE.Mesh(tracker.track(new THREE.SphereGeometry(50000, 32, 20)), dome);
  shell.renderOrder = -100;
  sky.add(shell);

  const rand = mulberry32(seed ^ 0x51ab);
  const positions = [],
    stars = [];
  for (let i = 0; i < 11500; i++) {
    const z = rand() * 2 - 1,
      angle = rand() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    positions.push(r * Math.cos(angle) * 45000, z * 45000, r * Math.sin(angle) * 45000);
    stars.push(rand(), rand());
  }
  const field = tracker.track(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  field.setAttribute('star', new THREE.Float32BufferAttribute(stars, 2));
  const points = tracker.track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { light },
      vertexShader: /* glsl */ `
      attribute vec2 star;
      varying vec2 tint;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        gl_Position.z = gl_Position.w;
        gl_PointSize = 2. + 3.*pow(star.x,5.) + 20.*pow(star.x,55.);
        tint = star;
      }
    `,
      fragmentShader: /* glsl */ `
      uniform float light;
      varying vec2 tint;
      void main() {
        vec2 p = abs(gl_PointCoord*2.-1.);
        float r = length(p);
        float flare = exp(-min(p.x,p.y)*40.)*max(0.,1.-r);
        float a = exp(-r*4.) + exp(-r*15.) + flare * smoothstep(.94,1.,tint.x);
        vec3 color = mix(vec3(.48,.78,1.),vec3(1.,.72,.46),tint.y);
        gl_FragColor = vec4(color, light*a*(.38+1.5*tint.x));
      }
    `,
    })
  );
  const pinpricks = new THREE.Points(field, points);
  pinpricks.renderOrder = -99;
  sky.add(pinpricks);
  return { sky, light };
}
