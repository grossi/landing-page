import * as THREE from '../vendor/three.module.min.js';
import { radius, dashWindow } from './flight.js';

function halo(scene) {
  const uniforms = {
    time: { value: 0 },
    opacity: { value: 0 },
    pulse: { value: 0 },
    success: { value: 0 },
    blue: { value: 0 },
  };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 3.5),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 p;
      void main() {
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 p;
      uniform float time,opacity,pulse,success,blue;
      float shine(vec2 pt, float s) {
        vec2 d=abs(pt)/s;
        return max(0.,1.-(sqrt(d.x)+sqrt(d.y))*.92);
      }
      void main() {
        float d=length(p);
        float a=atan(p.y,p.x);
        float aa=min(.06,fwidth(d));
        float r=abs(1.-d);
        float edge=1.-smoothstep(.01,.027+aa,r);
        float flare=exp(-9.*r);
        float ripple=sin(3.*a+time*2.)*.036;
        float tracer=1.-smoothstep(.003,.009+aa,abs(r-.068-ripple));
        float light=.64+.36*cos(a*2.-time*3.);
        float glow=flare*.97+tracer*light*.87+edge;
        vec3 color=mix(vec3(1.,.39,.018), vec3(1.,1.,.84), min(1.,edge+flare*.45+tracer*.6));
        float spark=shine(p,.31+.04*sin(time*4.))*3.*max(0.,1.-pulse*7.);
        for (int i=0;i<4;i++) {
          float u=float(i)*1.5708 + time*.56;
          spark+=shine(p-vec2(cos(u),sin(u)),.18)*2.;
        }
        glow+=spark+.35*exp(-d*5.);
        color=mix(color,vec3(1.,1.,.88),min(1.,spark));
        color=mix(color,vec3(.43,.59,.63),smoothstep(.0,.32,pulse)*(1.-success));
        glow+=success*pulse*exp(-r*3.)*2.;
        color=mix(vec3(.75,.25,.012),color,min(1.,glow*1.18));
        if (blue > .5) {
          // A bright core and dark outer stroke stay readable over the sun.
          float band=1.-smoothstep(.03,.088+aa,r);
          float wave=.5+.5*cos(time*17.);
          glow+=flare+.65*band+.28*wave*(1.-smoothstep(.1,1.,d));
          color=mix(vec3(.008,.23,.84),vec3(.04,.9,1.),band+.2*wave);
          color=mix(color,vec3(.9,1.,1.),min(1.,edge+spark));
        }
        gl_FragColor=vec4(color,min(1.,glow)*opacity);
      }`,
    })
  );
  scene.add(mesh);
  return { mesh, uniforms };
}

function dust(scene) {
  const geo = new THREE.BufferGeometry();
  const seeds = new Float32Array(90 * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  geo.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const uniforms = { time: { value: 0 }, pulse: { value: 0 }, pixels: { value: 0 } };
  const points = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float time,pulse,pixels;
      varying float opacity;
      void main() {
        float a = position.x*6.283+time*.39;
        float r = .85+position.y*.42 + pulse*(.7+position.z);
        vec3 p = vec3(r*vec2(sin(a),cos(a)),position.z*.8-.4);
        vec4 eye = modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        opacity=(.6+.4*sin(position.x*75.+time*4.))*(1.-pulse);
        gl_PointSize=clamp(pixels*(.008+position.z*.065)/-eye.z,1.,10.);
      }`,
      fragmentShader: `
      varying float opacity;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(1.,.93,.51,opacity*(1.-smoothstep(.1,.5,d)));
      }`,
    })
  );
  points.frustumCulled = false;
  scene.add(points);
  return { points, uniforms };
}

export function createRings(scene) {
  // Reuse three slots for the vanishing ring, the target and a faint preview.
  const slots = Array.from({ length: 3 }, () => ({ ...halo(scene), dust: dust(scene) }));
  return (f, camera, time, intro, pixels, follow) => {
    for (const { mesh, dust } of slots) mesh.visible = dust.points.visible = false;
    for (let i = Math.max(f.next - 1, 0); i <= f.next + 1; i++) {
      const gate = f.gates[i];
      if (!gate) continue;
      const { mesh, uniforms, dust } = slots[i % 3];
      const distance = gate.distance - f.distance;
      const pulse = Math.max(0, -distance / 10);
      const fade = 1 - THREE.MathUtils.smoothstep(distance, 42, 63);
      if (pulse >= 1 || !fade) continue;
      // Flare the approach path outwards at distance. The ring stays near
      // its steering destination, converging exactly on the scoring plane.
      const near = Math.max(0, distance) / camera.position.z;
      const approach = THREE.MathUtils.smoothstep(distance, 0, 22);
      const x = gate.x + near * gate.x * (1 - follow) + follow * (f.x - gate.x) * approach;
      const y =
        9 +
        gate.y +
        (near * (gate.y * 0.88 - camera.position.z * 0.138) + 0.12 * (f.y - gate.y) * approach) * (1 - intro);
      mesh.visible = true;
      mesh.position.set(x, y, -distance);
      mesh.scale.setScalar(radius * (1 + pulse * 0.37 + near * 0.1));
      uniforms.time.value = time;
      uniforms.pulse.value = pulse;
      uniforms.success.value = gate.earned ? 1 : 0;
      uniforms.blue.value = gate.dash === 'blue' || (i === f.next && dashWindow(f) === 'blue') ? 1 : 0;
      uniforms.opacity.value = fade * (1 - pulse) ** 2 * (i === f.next + 1 ? 0.48 : 1);
      dust.points.visible = i === f.next || !!gate.earned;
      dust.points.position.copy(mesh.position);
      dust.points.scale.copy(mesh.scale);
      dust.uniforms.time.value = time;
      dust.uniforms.pulse.value = pulse;
      dust.uniforms.pixels.value = pixels * radius;
    }
  };
}
