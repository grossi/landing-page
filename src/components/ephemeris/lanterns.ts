import * as THREE from 'three';
import type { ResourceTracker } from 'engine/render/resourceTracker';
import type { Point } from './assembly';

const effects = { lamp: 0, beacon: 1, beam: 2, ember: 3, string: 4, drop: 5 };

// Single additive pass for the lamps and the fireflies. Their positions
// are local to the basin and their motion follows the simulation clock.
export class Lanterns {
  private positions: number[] = [];
  private colors: number[] = [];
  private effects: number[] = [];
  private color = new THREE.Color();

  add(point: Point, color: number, size: number, effect: keyof typeof effects = 'lamp', phase = 0) {
    this.color.setHex(color, THREE.LinearSRGBColorSpace);
    this.positions.push(...point);
    this.colors.push(this.color.r, this.color.g, this.color.b, size);
    this.effects.push(effects[effect], phase);
  }

  lighthouse(point: Point, color: number, size: number) {
    this.add(point, color, size, 'beacon');
    // Overlapping, widening spots share the same depth test as the lamps.
    for (let i = 1; i <= 48; i++) this.add(point, color, 0.76 + 0.031 * i, 'beam', i / 48);
  }

  build(tracker: ResourceTracker, scope: string, ground: THREE.ShaderMaterial) {
    const geometry = tracker.track(new THREE.BufferGeometry(), scope);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('lantern', new THREE.Float32BufferAttribute(this.colors, 4));
    geometry.setAttribute('effect', new THREE.Float32BufferAttribute(this.effects, 2));
    const material = tracker.track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          time: ground.uniforms.time,
          unit: ground.uniforms.unit,
          lampPosition: ground.uniforms.lampPosition,
          pixels: { value: 720 },
        },
        vertexShader: /* glsl */ `
        #include <common>
        #include <logdepthbuf_pars_vertex>
        attribute vec4 lantern;
        attribute vec2 effect;
        uniform float time, unit, pixels;
        uniform vec3 lampPosition;
        varying vec4 light;
        varying float beam;
        void main() {
          vec3 pos = position;
          float t = time*.68+position.z*3.7;
          bool flutter = lantern.w < 0.;
          if (flutter) pos += vec3(.13*sin(t),.19*cos(t+.1*position.x),.14*sin(t*.77));
          float power = flutter ? .54+.42*sin(t*2.) : .91+.09*cos(t*3.);
          beam = 0.;
          if (effect.x == ${effects.beacon}. || effect.x == ${effects.beam}.) {
            float angle = time*1.16 + (pos.x>0. ? PI : 0.);
            float flash = .17 + .83*smoothstep(-.32,.91,cos(angle));
            power = 1.46*flash;
            if (effect.x == ${effects.beam}.) {
              float f = effect.y;
              pos += vec3(11.*sin(angle),-position.y*.95,11.*cos(angle))*f;
              power = .23*flash*(1.-smoothstep(.3,1.,f));
              beam = 1.;
            }
          } else if (effect.x > 0.) {
            vec3 source = (modelMatrix*vec4(pos,1.)).xyz;
            float nearShip = 1.-smoothstep(2.,12.,distance(lampPosition,source)/unit);
            float f = fract(time*.53 + effect.y);
            if (effect.x == ${effects.ember}.) {
              pos += vec3(.2*sin(t+f*4.),f*1.56,.17*cos(t*3.))*f;
            } else if (effect.x == ${effects.string}.) {
              pos.y += 2.73*f;
            } else {
              pos.y -= 3.6*f*f;
            }
            power = (.12+nearShip)*sin(PI*f);
          }
          vec4 mv = modelViewMatrix*vec4(pos,1.);
          float r = abs(lantern.w)*unit;
          float fade = 1.-smoothstep(13.,50.,length(mv.xyz)/unit);
          // Move the luminous face to the front of its housing.
          if(!flutter && beam==0.) mv.z += r*.14;
          gl_Position = projectionMatrix*mv;
          gl_PointSize = clamp(r*pixels*projectionMatrix[1][1]/max(.001,-mv.z),2.,285.);
          light = vec4(lantern.rgb,fade*power);
          #include <logdepthbuf_vertex>
        }
      `,
        fragmentShader: /* glsl */ `
        #include <logdepthbuf_pars_fragment>
        varying vec4 light;
        varying float beam;
        void main() {
          #include <logdepthbuf_fragment>
          vec2 uv = gl_PointCoord*2.-1.;
          float r = length(uv);
          float halo = exp(-r*4.8) + exp(-r*27.) + exp(-abs(uv.y)*58.-abs(uv.x)*5.)*.34;
          if (beam > 0.) halo = exp(-r*r*7.);
          gl_FragColor = vec4(light.rgb, halo*light.a*(1.-smoothstep(.7,1.,r)));
        }
      `,
      }),
      scope
    );
    const points = new THREE.Points(geometry, material);
    // A sweeping beam can reach outside the bounds of the stationary lamps.
    points.frustumCulled = false;
    points.renderOrder = 4;
    const size = new THREE.Vector2();
    points.onBeforeRender = (renderer) => {
      material.uniforms.pixels.value = renderer.getDrawingBufferSize(size).y;
    };
    return points;
  }
}
