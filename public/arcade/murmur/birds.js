import * as THREE from '../vendor/three.module.min.js';
import { capacity } from './flight.js';
import { wildLimit } from './flock.js';

const tau = 2 * Math.PI;
const { sin, cos } = Math;

// A single creased surface from wrist to primaries. The flexible vanes lag
// behind the shoulders on each downstroke, and glide between wingbeats.
function swallow() {
  const xyz = [],
    colors = [];
  const ivory = 0xfffce4,
    gold = 0xffbd57,
    amber = 0xdc7140;
  const shade = 0xc08c85,
    ink = 0x352b48;
  function facet(a, b, c, color) {
    xyz.push(...a, ...b, ...c);
    const rgb = new THREE.Color(color);
    for (let j = 0; j < 3; j++) colors.push(rgb.r, rgb.g, rgb.b);
  }
  for (const s of [-1, 1]) {
    const head = [0, 0.13, -0.71],
      neck = [0, 0.245, -0.36],
      back = [0, 0.12, 0.28];
    const chest = [s * 0.17, 0.04, -0.27],
      hip = [s * 0.117, -0.03, 0.29],
      belly = [0, -0.13, -0.1];
    facet(head, neck, chest, ivory);
    facet(neck, chest, back, ivory);
    facet(chest, hip, back, 0xffe0a4);
    facet(chest, hip, belly, shade);
    facet(head, chest, belly, amber);
    facet(hip, belly, [0, -0.05, 0.52], ink);
    const tail = [s * 0.385, -0.26, 1.5],
      notch = [0, -0.025, 0.64];
    facet(back, hip, tail, gold);
    facet(back, notch, tail, ivory);
    facet(hip, [s * 0.33, -0.19, 1.37], tail, ink);

    const ribs = [
      [0.09, 0.08, -0.32, 0.34],
      [0.43, 0.25, -0.52, 0.33],
      [0.82, 0.39, -0.55, 0.26],
      [1.12, 0.41, -0.49, 0.18],
      [1.38, 0.37, -0.36, 0.22],
      [1.61, 0.29, -0.18, 0.28],
      [1.82, 0.19, 0.04, 0.37],
      [1.99, 0.1, 0.29, 0.46],
      [2.29, 0.035, 0.77, 0.77],
    ];
    const edge = ([x, y, z, end], t) => [x * s, y - 0.23 * t * t, z + (end - z) * t];
    for (let j = 1; j < ribs.length; j++) {
      const a = ribs[j - 1],
        b = ribs[j];
      const left = edge(a, 0),
        right = edge(b, 0);
      const ridge = edge(a, 0.44),
        next = edge(b, j === 8 ? 0.08 : 0.44);
      facet(left, right, ridge, ivory);
      facet(right, next, ridge, j > 5 ? 0xffdf91 : 0xfff4ca);
      const feather = edge(b, j === 8 ? 0.09 : 1);
      feather[0] += s * (j < 8 ? 0.075 : 0);
      feather[1] -= j > 4 && j < 8 ? 0.05 : 0;
      facet(ridge, next, feather, j > 6 ? gold : ivory);
      facet(ridge, edge(a, 0.94), feather, j > 6 ? amber : j % 2 ? 0xffdfa2 : 0xffedbe);
      facet(edge(a, 0.94), edge(a, 1), feather, j > 5 ? ink : shade);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(xyz, 3).setUsage(THREE.DynamicDrawUsage)
  );
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const bird = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  );
  function flap(t, beat, tuck) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = xyz[i * 3],
        y = xyz[i * 3 + 1],
        z = xyz[i * 3 + 2];
      const arm = Math.max(0, Math.abs(x) - 0.17);
      if (!arm) continue;
      const angle =
        (0.1 + 0.38 * beat * sin(t * 8.4 - arm * 0.66 - z * 0.51)) * Math.min(1, arm * 2);
      // Fold the primaries back in the dive, then snap open and glide.
      pos.setXYZ(
        i,
        Math.sign(x) * (0.17 + arm * cos(angle) * (1 - 0.52 * tuck)),
        y + arm * (sin(angle) - 0.21 * tuck),
        z + arm * tuck * 0.84
      );
    }
    pos.needsUpdate = true;
  }
  return { bird, flap };
}

// Project a soft shadow below each bird. The same instance positions feed
// the two draws, including the moment a free bird crosses into the flock.
function shadows(scene, offset, uniforms) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('offset', offset);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
      attribute vec4 offset;
      uniform sampler2D noiseMap;
      uniform vec2 origin;
      uniform float mapSize;
      varying vec2 point;
      void main() {
        point = position.xy;
        vec2 at = offset.xz + vec2(-.26,.61)*offset.y;
        float high = texture2D(noiseMap,(at+origin)/mapSize+vec2(.5+.5/512.)).g;
        float y = max(0.,(high-.615)*26.) + .36;
        vec2 q = at + point*vec2(1.64,.98)*offset.w;
        gl_Position = projectionMatrix*viewMatrix*vec4(q.x,y,q.y,1.);
      }`,
      fragmentShader: `
      varying vec2 point;
      uniform float dusk;
      void main() {
        float mask = max(0.,1.-dot(point,point));
        gl_FragColor = vec4(.008,.045,.11,(.21-.085*dusk)*mask*mask);
      }`,
    })
  );
  mesh.material.forceSinglePass = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

// The geometry, with separate leading edges and forked tails, is shared by
// every bird in a draw. Only two vec4s change per bird, even in a large turn.
function silhouettes(scene, count, role, uniforms) {
  const geometry = new THREE.InstancedBufferGeometry();
  const shape = [],
    tones = [];
  function tri(a, b, c, tone) {
    shape.push(...a, ...b, ...c);
    tones.push(tone, tone, tone);
  }
  for (const s of [-1, 1]) {
    const head = [0, 0, -0.51],
      back = [0, 0.14, -0.23],
      rump = [0, 0.04, 0.37];
    const hip = [s * 0.135, -0.04, 0.13];
    const elbow = [s * 0.57, 0.24, -0.34],
      wrist = [s * 0.91, 0.16, -0.2];
    const inner = [s * 0.5, 0.02, 0.16],
      tip = [s * 1.22, 0.035, 0.44];
    tri(head, back, hip, 0.46);
    tri(back, hip, rump, 0.86);
    tri(hip, [s * 0.265, -0.13, 0.79], rump, 0.43);
    tri(back, elbow, hip, 1);
    tri(elbow, hip, inner, 0.68);
    tri(elbow, wrist, inner, 0.95);
    tri(wrist, inner, tip, 0.48);
    tri(wrist, [s * 1.09, 0.045, 0.119], tip, 0.09);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(shape, 3));
  geometry.setAttribute('tone', new THREE.Float32BufferAttribute(tones, 1));
  for (const name of ['offset', 'pose']) {
    geometry.setAttribute(
      name,
      new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(
        THREE.DynamicDrawUsage
      )
    );
  }
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { role: { value: role }, lightShift: uniforms?.dusk ?? { value: 0 } },
    vertexShader: `
      attribute vec4 offset, pose;
      attribute float tone;
      uniform float role, lightShift;
      varying vec3 ink;
      mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
      void main() {
        vec3 p = position;
        float arm = max(0.,abs(p.x)-.12);
        p.y += arm * pose.x * (1.13-.23*arm);
        p.x *= 1.-.36*pose.x*pose.x;
        p.z += .24*arm*abs(pose.x);
        p.xy = turn(pose.y)*p.xy;
        p.xz = turn(pose.z)*p.xz;
        float light = clamp(tone + pose.x*.13 + pose.y*.16,0.,1.);
        if (role < .5) {
          ink = mix(vec3(.035,.067,.131), vec3(.44,.32,.37),pose.w);
        } else if (role < 1.5) {
          ink = mix(vec3(.021,.038,.126),vec3(.26,.195,.283),light);
          // Broaden the sunlit edge as the bird shrinks to a few pixels.
          float rim = smoothstep(.66-.27*lightShift,.99-.26*lightShift,tone);
          ink = mix(ink,vec3(.65,.21,.22),lightShift*.62);
          ink = mix(ink,vec3(1.,.70,.34),rim*(.76+.24*pose.w));
        } else {
          ink = mix(vec3(.43,.21,.18),vec3(1.,.79,.43),smoothstep(.08,.48,light));
          ink = mix(ink,vec3(1.,1.,.94),smoothstep(.38,.9,light));
          ink = mix(ink,vec3(1.,.49,.055)+light*vec3(.21,.35,.30),pose.w);
          ink = mix(ink, vec3(.75,.91,1.), lightShift*.38*light);
        }
        gl_Position = projectionMatrix*modelViewMatrix*vec4(offset.xyz + p*offset.w,1.);
      }`,
    fragmentShader: `
      varying vec3 ink;
      void main() { gl_FragColor = vec4(ink,1.); }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const shadow = uniforms && shadows(scene, geometry.attributes.offset, uniforms);
  return {
    set(i, x, y, z, size, flap, bank, yaw, shade) {
      geometry.attributes.offset.setXYZW(i, x, y, z, size);
      geometry.attributes.pose.setXYZW(i, flap, bank, yaw, shade);
    },
    draw(n) {
      if (shadow) {
        shadow.visible = n > 0;
        shadow.geometry.instanceCount = n;
      }
      mesh.visible = n > 0;
      geometry.instanceCount = n;
      for (const attr of [geometry.attributes.offset, geometry.attributes.pose]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, n * 4);
        attr.needsUpdate = n > 0;
      }
    },
  };
}

// The distant migration follows a rolling wave, thickening in the turns.
// Sample its cross section once so each individual keeps its place in the curl.
function migration(scene) {
  const count = 1050;
  const wild = silhouettes(scene, count, 0);
  const samples = Array.from({ length: count }, (_, i) => {
    const a = Math.random() * tau,
      r = Math.random() ** 0.68;
    return {
      u: i / count,
      v: r * cos(a),
      w: r * sin(a),
      scale: 0.4 + Math.random() * 0.8,
      phase: Math.random() * tau,
    };
  });
  return (t, camera, intro) => {
    if (intro < 0.01) return wild.draw(0);
    const aspect = camera.aspect;
    const width = Math.min(1, aspect * 0.87);
    for (let i = 0; i < count; i++) {
      const { u, v, w, scale, phase } = samples[i];
      const p = u * 9 - t * 0.42;
      const twist = v * cos(p) + w * sin(p);
      const bend = 0.065 * sin(p) + 0.033 * sin(p * 1.7 + t * 0.26);
      const depth = 63 + 16 * cos(p) + w * 10;
      const x = (u - 0.68) * 1.56 + 0.067 * sin(p * 1.3) + v * 0.07;
      const height = 0.112 + bend * 0.83 + twist * (0.056 + 0.038 * sin(p * 1.36));
      const size = 0.0045 * scale * depth * Math.min(1, u * 10, (1 - u) * 9);
      wild.set(
        i,
        x * depth * width,
        camera.position.y + height * depth,
        camera.position.z - depth,
        size * intro,
        0.69 * sin(12 * t + phase),
        0.44 * cos(p) + twist * 0.34,
        0.8 + 0.35 * sin(p),
        0.25 + 0.22 * w
      );
    }
    wild.draw(count);
  };
}

// The leading edges catch the light on each downstroke. A ripple travels
// from the front to the back on a pickup, making the whole flock light up.
export function createBirds(scene, uniforms) {
  const { bird, flap } = swallow();
  const sky = migration(scene);
  const free = silhouettes(scene, wildLimit, 1, uniforms);
  const flock = silhouettes(scene, capacity, 2, uniforms);
  scene.add(bird);

  function drawBird(mesh, i, a, t, height, size, glow) {
    const beat = 0.28 + 0.72 * Math.max(0, sin(t * 1.84 + a.phase));
    const wing = 0.68 * beat * sin(t * 11.3 + a.phase * 3.1);
    mesh.set(i, a.x, height + a.h, -a.y, a.size * size, wing, a.roll, a.yaw, glow);
  }

  return function update(f, camera, t, intro, sincePickup) {
    sky(t, camera, intro);
    const members = f.flock.members;
    const first = members[0];
    // Beyond this distance the original swallow is just one more member.
    bird.visible = f.span < 34;
    if (bird.visible) {
      const detail = 1 - THREE.MathUtils.smoothstep(f.span, 11.8, 34);
      const beat = 0.16 + 0.78 * Math.max(0, sin(t * 1.42));
      bird.scale.setScalar(0.54 + 0.34 * detail + 0.28 * intro);
      bird.position.set(first.x, f.altitude + first.h + 0.065 * sin(t * 3), -first.y);
      bird.rotation.set(
        0.035 * sin(t * 3) - 0.14 * Math.exp(-f.time * 2) * (1 - intro),
        -Math.atan2(f.dx, f.dy),
        f.bank + 0.036 * sin(t * 2),
        'YXZ'
      );
      flap(t, beat, Math.abs(f.bank) * 0.42);
    }
    let n = 0;
    for (let i = bird.visible ? 1 : 0; i < members.length; i++) {
      const a = members[i];
      const pulse = Math.max(0, 1 - Math.abs(sincePickup * 1.15 - a.u) * 6);
      drawBird(flock, n++, a, t, f.altitude, 1, Math.max(0.62 * pulse, 1 - a.age * 1.6));
    }
    flock.draw(n);
    n = 0;
    for (const group of f.schools) {
      const fade = f.fullAt ? Math.max(0, 1 - (f.time - f.fullAt) / 1.4) : 1;
      const size =
        Math.min(1, group.age * 2.2) * (1 - intro) * fade * (1 + uniforms.dusk.value * 0.16);
      if (!size) continue;
      for (const a of group.birds) {
        drawBird(free, n++, a, t, f.altitude, size, 0.5 + 0.5 * sin(3 * t + a.phase));
      }
    }
    free.draw(n);
  };
}
