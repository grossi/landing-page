import * as THREE from 'three';
import type { ResourceTracker } from 'engine/render/resourceTracker';
import type { Terrain } from './terrain';
import { noise } from './sky';

// Terrain, banks of cloud and local objects meet the same band of light.
// This is evaluated along the sightline, so the sunset moves as you fly.
export const aerial = /* glsl */ `
  uniform float unit, altitude;
  uniform vec3 skyUp;
  uniform vec3 lampPosition, lampDirection;
  // Soft light on the next few kilometres of ground when it is too dark
  // to see the relief. Its aim follows the ship even when hovering.
  vec3 landingLight(vec3 eyeVector, vec3 face, float shelter) {
    float amount = max(.63*shelter,1.-smoothstep(-.36,.18,dot(skyUp,sun)));
    if (amount <= 0. || altitude > 6.*unit) return vec3(0.);
    vec3 path = ((cameraPosition-lampPosition)-eyeVector)/unit;
    float r = length(path);
    vec3 ray = path / max(r,.001);
    float beam = smoothstep(.66,.96,dot(ray,lampDirection));
    float diffuse = .24+.76*max(0.,dot(face,-ray));
    float falloff = (1.-smoothstep(2.,6.,r))/(1.+.38*r*r);
    return vec3(1.,.84,.58)*amount*beam*diffuse*falloff * (1.-smoothstep(4.,6.,altitude/unit));
  }
  vec3 horizon(vec3 ray) {
    float day = smoothstep(-.48,.52,dot(skyUp,sun));
    float light = max(0.,dot(ray,sun));
    vec3 cold = mix(vec3(.048,.088,.16),air*.66+vec3(.23,.22,.17),day);
    float dawn = 1.-smoothstep(.05,.55,abs(dot(skyUp,sun)));
    return cold + (dawn+.15)*vec3(.95,.45,.2)*(.28+.72*light)
      + vec3(.45,.31,.20)*pow(light,6.)*day;
  }
  float pressure() { return 1.-smoothstep(9.,152.,altitude/unit); }
  float veil(float distanceKm) {
    float thickness = max(0.,distanceKm/unit-1.1)/(32. + max(0.,altitude/unit)*2.35);
    return pressure()*(1.-exp(-thickness*1.15));
  }
`;

const vertexShader = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 local, eye;
  void main(){
    local = position;
    eye = cameraPosition - (modelMatrix * vec4(position,1.)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    #include <logdepthbuf_vertex>
  }
`;
const airHeader = /* glsl */ `
  #include <logdepthbuf_pars_fragment>
  varying vec3 local, eye;
  uniform vec3 air, sun;
  uniform float seed, time;
  ${noise}
  ${aerial}
`;

export function createWeather(tracker: ResourceTracker) {
  const sky = new THREE.Mesh(
    tracker.track(new THREE.SphereGeometry(1, 40, 30)),
    tracker.track(
      new THREE.ShaderMaterial({
        vertexShader,
        transparent: true,
        side: THREE.BackSide,
        depthWrite: false,
        fragmentShader: /* glsl */ `
        ${airHeader}
        void main() {
          #include <logdepthbuf_fragment>
          vec3 ray = -normalize(eye);
          float h = max(0.,dot(skyUp,ray));
          float d = smoothstep(-.44,.52,dot(skyUp,sun));
          float l = max(0.,dot(sun,ray));
          vec3 noon = air * vec3(.20,.46,.66) + vec3(.016,.036,.089);
          vec3 color = mix(horizon(ray),mix(vec3(.016,.028,.105),noon,d),pow(h,.58));
          color += vec3(1.,.84,.58)*(pow(l,36.)*.52 + 1.5*smoothstep(.9988,.9993,l));
          float opacity = mix(.38+.53*d,1.,1.-smoothstep(.015,.28,h));
          gl_FragColor = vec4(color,opacity * pressure());
        }
      `,
      })
    )
  );
  // Draw the veil over distant stars, rings and neighbouring worlds. A
  // planet's own terrain still occludes it via the logarithmic depth buffer.
  sky.name = 'Sky light';
  sky.renderOrder = 2;
  sky.frustumCulled = false;
  const clouds = new THREE.Mesh(
    tracker.track(new THREE.SphereGeometry(1, 112, 72)),
    tracker.track(
      new THREE.ShaderMaterial({
        vertexShader,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        fragmentShader: /* glsl */ `
        ${airHeader}
        void main() {
          #include <logdepthbuf_fragment>
          vec3 ray = -normalize(eye);
          float range = length(eye)/unit;
          vec3 p = local/unit;
          vec3 q = p*.044 + vec3(time*.014,seed,0.);
          float wisp = grain(q*.62);
          float cloud = mist(q + wisp*2.);
          float puff = grain(p*.46+cloud*2.+time*.024);
          float d = smoothstep(-.35,.65,dot(skyUp,sun));
          float light = clamp(dot(sun,ray),0.,1.);
          float cover = smoothstep(.52,.73,cloud+.115*(puff-.4));
          float opacity = cover * smoothstep(.3,3.,range) * (1.-smoothstep(75.,185.,altitude/unit));
          vec3 lit = vec3(1.,.94,.81)*(.65+puff*.36+light*.27) + air*.14;
          vec3 base = mix(vec3(.08,.095,.21),lit,d);
          vec3 color = mix(base,horizon(ray),smoothstep(36.,178.,range));
          gl_FragColor = vec4(color,opacity*.86);
        }
      `,
      })
    )
  );
  clouds.name = 'Cloud banks';
  clouds.renderOrder = 3;
  clouds.frustumCulled = false;
  const normal = new THREE.Vector3();
  let current: Terrain | null = null;
  function reset() {
    current = null;
    sky.removeFromParent();
    clouds.removeFromParent();
  }
  function update(terrain: Terrain, camera: THREE.Camera) {
    if (current !== terrain) {
      current = terrain;
      const ground = terrain.body.surface as THREE.ShaderMaterial;
      Object.assign(sky.material.uniforms, ground.uniforms);
      Object.assign(clouds.material.uniforms, ground.uniforms);
      terrain.body.anchor.add(sky, clouds);
      // The moving deck follows the broad relief but clears the mountains.
      const vertices = clouds.geometry.getAttribute('position');
      for (let i = 0; i < vertices.count; i++) {
        normal.fromBufferAttribute(vertices, i).normalize();
        normal.multiplyScalar(terrain.continent(normal) + 16 * terrain.scale);
        vertices.setXYZ(i, normal.x, normal.y, normal.z);
      }
      vertices.needsUpdate = true;
      sky.scale.setScalar(terrain.radius * 0.65);
    }
    sky.position.copy(camera.position);
    terrain.body.anchor.worldToLocal(sky.position);
  }
  return { reset, update, sky, clouds };
}
