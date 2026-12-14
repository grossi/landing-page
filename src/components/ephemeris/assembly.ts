import * as THREE from 'three';
import { shadowVertex, shadowFragment } from './shadows';
import { aerial } from './weather';
import type { Terrain } from './terrain';
import { noise } from './sky';

export type Point = [number, number, number];

// Geometry templates are CPU-only triangles. The renderer only sees the
// finished batch, which is owned by the current landscape.
function vertices(geometry: THREE.BufferGeometry) {
  const pos = geometry.getAttribute('position');
  const points = Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i));
  const indices = geometry.index?.array ?? points.map((_, i) => i);
  geometry.dispose();
  return { points, indices };
}

const shapes = {
  block: vertices(new THREE.BoxGeometry()),
  pillar: vertices(new THREE.CylinderGeometry(1, 1, 1, 7)),
  column: vertices(new THREE.CylinderGeometry(0.73, 1, 1, 6)),
  peak: vertices(new THREE.ConeGeometry(1, 1, 6)),
  rock: vertices(new THREE.IcosahedronGeometry(1, 0)),
  gem: vertices(new THREE.OctahedronGeometry(1)),
  ball: vertices(new THREE.SphereGeometry(1, 12, 8)),
  wheel: vertices(new THREE.TorusGeometry(1, 0.048, 5, 40)),
  rim: vertices(new THREE.TorusGeometry(1, 0.14, 7, 28)),
  arch: vertices(new THREE.TorusGeometry(1, 0.18, 6, 15, Math.PI)),
};
const upright = new THREE.Vector3(0, 1, 0);

export class Assembly {
  // Interleave position and pigment. Retaining the primitive indices saves
  // transforming the same vertices six times on the spherical fixtures.
  private data = new Float32Array(7 * 256);
  private indices = new Uint32Array(1024);
  private used = 0;
  private count = 0;
  private color = new THREE.Color();
  private p = new THREE.Vector3();
  private size = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private angles = new THREE.Euler();

  get vertexCount() {
    return this.used / 7;
  }

  private reserve(points: number, indices: number) {
    const length = this.used + points * 7;
    if (length > this.data.length) {
      const larger = new Float32Array(Math.max(length, this.data.length * 2));
      larger.set(this.data);
      this.data = larger;
    }
    if (this.count + indices > this.indices.length) {
      const larger = new Uint32Array(Math.max(this.count + indices, this.indices.length * 2));
      larger.set(this.indices);
      this.indices = larger;
    }
    return this.used / 7;
  }

  private emit(x: number, y: number, z: number, glow: number) {
    const buf = this.data;
    buf[this.used++] = x;
    buf[this.used++] = y;
    buf[this.used++] = z;
    buf[this.used++] = this.color.r;
    buf[this.used++] = this.color.g;
    buf[this.used++] = this.color.b;
    buf[this.used++] = glow;
  }

  add(
    shape: keyof typeof shapes,
    color: number,
    at: Point,
    size: Point,
    turn?: Point | THREE.Quaternion,
    glow = 0
  ) {
    this.color.setHex(color, THREE.LinearSRGBColorSpace);
    this.size.set(...size);
    if (turn instanceof THREE.Quaternion) this.q.copy(turn);
    else if (turn) this.q.setFromEuler(this.angles.set(...turn));
    else this.q.identity();
    const { points, indices } = shapes[shape];
    const base = this.reserve(points.length, indices.length);
    for (const v of points) {
      const p = this.p.copy(v).multiply(this.size).applyQuaternion(this.q);
      this.emit(p.x + at[0], p.y + at[1], p.z + at[2], glow);
    }
    for (let i = 0; i < indices.length; i++) this.indices[this.count++] = base + indices[i];
  }

  beam(color: number, a: Point, b: Point, width: number, glow = 0) {
    const d = this.p.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = d.length();
    this.q.setFromUnitVectors(upright, d.normalize());
    this.add(
      'block',
      color,
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      [width, length, width],
      this.q,
      glow
    );
  }

  quad(color: number, a: Point, b: Point, c: Point, d: Point, glow = 0) {
    this.color.setHex(color, THREE.LinearSRGBColorSpace);
    const i = this.reserve(4, 6);
    for (const p of [a, b, c, d]) this.emit(p[0], p[1], p[2], glow);
    this.indices.set([i, i + 1, i + 2, i + 2, i + 3, i], this.count);
    this.count += 6;
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    const data = new THREE.InterleavedBuffer(this.data.subarray(0, this.used), 7);
    geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(data, 3, 0));
    geometry.setAttribute('pigment', new THREE.InterleavedBufferAttribute(data, 4, 3));
    geometry.setIndex(new THREE.BufferAttribute(this.indices.subarray(0, this.count), 1));
    return geometry;
  }
}

// Flat faces catch the local sun, with the same aerial perspective as the
// ground. Luminous inlays are visible even on the night side.
export function sceneryMaterial(terrain: Terrain, motion = '') {
  const ground = terrain.body.surface as THREE.ShaderMaterial;
  return new THREE.ShaderMaterial({
    uniforms: {
      ...ground.uniforms,
      lit: { value: new THREE.Vector3() },
    },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      ${shadowVertex}
      attribute vec4 pigment;
      #ifdef JOINT_COUNT
        attribute float joint;
        uniform mat4 joints[JOINT_COUNT];
      #endif
      varying vec4 tint;
      varying vec3 eye, local;
      uniform float unit, distanceLimit, time;
      void main(){
        tint = pigment;
        vec4 p = vec4(position,1.);
        #ifdef JOINT_COUNT
          if (joint > 0.) p = joints[int(joint)-1]*p;
        #endif
        #ifdef USE_INSTANCING
          vec3 base = (modelMatrix*instanceMatrix[3]).xyz;
          float grow = 1.-smoothstep(.70, .94, length(cameraPosition-base)/distanceLimit);
          ${motion}
          p.xyz *= grow;
          p = instanceMatrix*p;
          #ifdef USE_INSTANCING_COLOR
            tint.rgb *= instanceColor;
          #endif
        #endif
        solar = (solarView*modelMatrix*p).xyz;
        local = p.xyz;
        eye = cameraPosition - (modelMatrix*p).xyz;
        gl_Position = projectionMatrix*modelViewMatrix*p;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <logdepthbuf_pars_fragment>
      varying vec4 tint;
      varying vec3 eye, local;
      uniform vec3 air, sun, lit;
      uniform float time;
      ${noise}
      ${aerial}
      ${shadowFragment}
      void main() {
        #include <logdepthbuf_fragment>
        float dist = length(eye);
        vec3 face = normalize(cross(dFdx(eye),dFdy(eye)));
        float diffuse = max(0.,dot(sun,face));
        float day = smoothstep(-.5,.48,dot(skyUp,sun));
        float top = .5+.5*dot(skyUp,face);
        vec3 color = tint.rgb * (.18+vec3(.14,.21,.31)*top+vec3(1.,.93,.76)*(.28+.72*day)*(.14+.77*diffuse));
        float glow = tint.w;
        float shelter = 0.;
        #ifdef SCATTERED
          float band = grain(local * vec3(1.,1.8,1.) / unit);
          float grit = grain(local*12./unit) + grain(local*3./unit)*.5;
          color *= .76+.13*band+.22*grit;
          color += vec3(.08,.054,.021)*smoothstep(.64,.9,band);
        #else
          float cave = (1.-smoothstep(6.5,9.,abs(local.z))) * (1.-smoothstep(2.4,4.3,local.y));
          shelter = cave;
          color *= .98-.65*cave;
          color += .14*cave*air*(.25+top);
          if (glow < 0.) {
            float found = local.z>9. ? lit.x : (local.z < -9. ? lit.z : lit.y);
            color = mix(tint.rgb,vec3(.47,1.,.88),found);
            glow = .6 + .45*found;
          }
          color *= .83+.21*grain(local*3.)+.08*grain(local*26.);
        #endif
        color *= 1.-.52*shadow(diffuse);
        color += landingLight(eye,face,shelter) * (.09+.83*tint.rgb);
        if (glow > 0.) color += tint.rgb*glow*(.88+.12*sin(time*2.4+local.y));
        gl_FragColor = vec4(mix(color,horizon(-eye/dist),veil(dist)),1.);
      }
    `,
  });
}
