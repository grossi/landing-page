import * as THREE from '../vendor/three.module.min.js';
import { rings, rushAt } from './flight.js';

const tau = 2 * Math.PI;
const { sin, cos } = Math;

// A single creased surface from wrist to primaries. The flexible vanes lag
// behind the shoulders on each downstroke, and glide between wingbeats.
function swallow() {
  const xyz = [],
    colors = [],
    tips = [];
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
      if (j === ribs.length - 1) tips.push(xyz.length / 3 - 1);
      facet(ridge, edge(a, 0.94), feather, j > 6 ? amber : j % 2 ? 0xffdfa2 : 0xffedbe);
      facet(edge(a, 0.94), edge(a, 1), feather, j > 5 ? ink : shade);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const bird = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  );
  function flap(t, beat, surge) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = xyz[i * 3],
        y = xyz[i * 3 + 1],
        z = xyz[i * 3 + 2];
      const arm = Math.max(0, Math.abs(x) - 0.17);
      if (!arm) continue;
      const angle = (0.1 + 0.38 * beat * sin(t * 8.4 - arm * 0.66 - z * 0.51)) * Math.min(1, arm * 2);
      // Fold the primaries back in the dive, then snap open and glide.
      pos.setXYZ(
        i,
        Math.sign(x) * (0.17 + arm * cos(angle) * (1 - 0.52 * surge)),
        y + arm * (sin(angle) - 0.21 * surge),
        z + arm * surge * 0.84
      );
    }
    pos.needsUpdate = true;
  }
  return { bird, flap, tips };
}

// One draw per flock. Each instance carries a wing phase and its own attitude.
function silhouettes(scene, count, distant) {
  const geometry = new THREE.InstancedBufferGeometry();
  const shape = [];
  for (const s of [-1, 1]) {
    shape.push(
      0,
      0,
      -0.36,
      s * 0.49,
      0.17,
      -0.27,
      0,
      0,
      0.16,
      0,
      0,
      0.16,
      s * 0.49,
      0.17,
      -0.27,
      s * 0.58,
      0.055,
      0.09,
      s * 0.49,
      0.17,
      -0.27,
      s * 1.08,
      0,
      0.28,
      s * 0.58,
      0.055,
      0.09,
      0,
      0.01,
      -0.1,
      s * 0.15,
      -0.04,
      0.08,
      s * 0.22,
      -0.16,
      0.6
    );
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(shape, 3));
  for (const name of ['offset', 'pose']) {
    geometry.setAttribute(
      name,
      new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)
    );
  }
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: `
      attribute vec4 offset, pose;
      varying float shade, rim;
      mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
      void main() {
        vec3 p = position;
        p.y += abs(p.x) * pose.x;
        p.x *= 1.-.38*pose.x*pose.x;
        p.xy = turn(pose.y)*p.xy;
        p.xz = turn(pose.z)*p.xz;
        shade = pose.w;
        rim = smoothstep(.18,.9,abs(position.x));
        gl_Position = projectionMatrix*modelViewMatrix*vec4(offset.xyz + p*offset.w,1.);
      }`,
    fragmentShader: `
      varying float shade, rim;
      void main() {
        gl_FragColor = vec4(${
          distant
            ? 'mix(vec3(.035,.067,.131), vec3(.44,.32,.37),shade)'
            : 'mix(vec3(.025,.055,.15),vec3(1.,.85,.5),shade+.34*rim*rim)'
        },1.);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    set(i, x, y, z, size, flap, bank, yaw, shade) {
      geometry.attributes.offset.setXYZW(i, x, y, z, size);
      geometry.attributes.pose.setXYZW(i, flap, bank, yaw, shade);
    },
    draw(n) {
      geometry.instanceCount = n;
      geometry.attributes.offset.needsUpdate = geometry.attributes.pose.needsUpdate = true;
    },
  };
}

// The distant migration follows a rolling wave, thickening in the turns.
// Sample its cross section once so each individual keeps its place in the curl.
function migration(scene) {
  const count = 1050;
  const wild = silhouettes(scene, count, true);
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
  return (t, aspect) => {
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
        11 + height * depth,
        14 - depth,
        size,
        0.69 * sin(12 * t + phase),
        0.44 * cos(p) + twist * 0.34,
        0.8 + 0.35 * sin(p),
        0.25 + 0.22 * w
      );
    }
    wild.draw(count);
  };
}

function companions(scene) {
  const flock = silhouettes(scene, rings * 10, false);
  const birds = [];
  function join(gate, n) {
    for (let j = 0; j < n; j++) {
      const side = birds.length % 2 === 0 ? 1 : -1;
      const angle = (j / n - 0.4) * 1.8;
      birds.push({
        pos: new THREE.Vector3(gate.x + side * 1.8 * cos(angle), 9 + gate.y + 1.8 * sin(angle), -0.25),
        vel: new THREE.Vector3(side * 8, 4 * sin(angle), 1.7),
        force: new THREE.Vector3(),
        side,
        age: 0,
        phase: Math.random() * tau,
        size: 0.18 + Math.random() * 0.12,
      });
    }
  }

  function update(f, t, dt, aspect) {
    const span = Math.min(1, aspect * 0.92);
    for (let i = 0; i < birds.length; i++) {
      const a = birds[i];
      a.age += dt;
      const u = i / Math.max(12, birds.length);
      const sweep = u * 5 + a.side * 0.8 - t * 1.7;
      const reach = 2.15 + span * (u * 5 + sin(sweep) * 0.83) * (1 - 0.6 * f.surge);
      // A low pressure lane down the middle keeps the target in view.
      const x = f.x * 0.83 + a.side * reach;
      const y =
        f.y * 0.8 +
        8.35 +
        sin(sweep) * (0.5 + u * 1.6) +
        0.44 * sin(t * 2 + a.phase) +
        f.bank * a.side * (1 - u) * 1.65;
      const z = 2.3 + 1.3 * sin(a.phase) - u * 6;
      a.force.set(x, y, z).sub(a.pos).multiplyScalar(8).addScaledVector(a.vel, -4.1);
    }

    // Equal and opposite local separation, cohesion and alignment.
    for (let i = 0; i < birds.length; i++) {
      const a = birds[i];
      for (let j = 0; j < i; j++) {
        const b = birds[j];
        const d2 = a.pos.distanceToSquared(b.pos);
        if (d2 > 5) continue;
        const factor = 0.22 - (Math.max(0, 0.83 - d2) * 7) / (d2 + 0.15);
        const dx = (b.pos.x - a.pos.x) * factor + (b.vel.x - a.vel.x) * 0.23;
        const dy = (b.pos.y - a.pos.y) * factor + (b.vel.y - a.vel.y) * 0.23;
        const dz = (b.pos.z - a.pos.z) * factor + (b.vel.z - a.vel.z) * 0.23;
        a.force.x += dx;
        a.force.y += dy;
        a.force.z += dz;
        b.force.x -= dx;
        b.force.y -= dy;
        b.force.z -= dz;
      }
    }
    for (let i = 0; i < birds.length; i++) {
      const a = birds[i];
      a.vel.addScaledVector(a.force, dt).clampLength(0, 16);
      a.pos.addScaledVector(a.vel, dt);
      flock.set(
        i,
        a.pos.x,
        a.pos.y,
        a.pos.z,
        a.size * Math.min(1, a.age * 4),
        0.54 * sin(t * 11 + a.phase),
        -a.vel.x * 0.085,
        a.vel.x * 0.04,
        Math.max(0, 1.42 - a.age * 1.25) +
          0.045 * (1 + sin(a.phase)) +
          (f.streak >= rushAt ? 0.44 * (1 + sin(t * 5 - i * 0.075)) : 0)
      );
    }
    flock.draw(birds.length);
  }
  return {
    join,
    update,
    reset() {
      birds.length = 0;
    },
  };
}

// Two tapered strips, sampled in the moving frame at the outer wing joints.
function ribbons(scene, tips) {
  const length = 32;
  const trail = new THREE.BufferGeometry();
  const data = new THREE.BufferAttribute(new Float32Array(length * 4 * 3), 3);
  const index = [],
    uvs = [];
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < length; i++) {
      const a = 2 * (j * length + i);
      uvs.push(0, i / length, 1, i / length);
      if (i > 0) index.push(a - 2, a - 1, a, a, a - 1, a + 1);
    }
  trail.setIndex(index);
  trail.setAttribute('position', data.setUsage(THREE.DynamicDrawUsage));
  trail.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const strips = new THREE.Mesh(
    trail,
    new THREE.ShaderMaterial({
      uniforms: { power: { value: 0 } },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 coords;
      void main() { coords=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 coords;
      uniform float power;
      void main() {
        float a = 1.-abs(coords.x*2.-1.);
        vec3 light = mix(vec3(1.,.89,.56),vec3(.48,.98,1.),power);
        gl_FragColor = vec4(light, pow(a,3.-power*2.)*pow(1.-coords.y,1.6-power*.88));
      }`,
    })
  );
  strips.frustumCulled = false;
  scene.add(strips);
  const tip = new THREE.Vector3();
  return (bird, dt, cold, power) => {
    strips.material.uniforms.power.value = power;
    const attr = bird.geometry.attributes.position;
    // Last primary on each wing.
    for (let j = 0; j < 2; j++) {
      tip
        .fromBufferAttribute(attr, tips[j])
        .applyQuaternion(bird.quaternion)
        .multiplyScalar(bird.scale.x)
        .add(bird.position);
      const i0 = j * length * 2;
      const shift = Math.min(length - 1, dt * 85);
      for (let i = length - 1; i >= 0; i--) {
        const k = i0 + i * 2;
        // Fill in between the last two wing positions on slower frames.
        const source = Math.max(0, i - shift);
        const k1 = i0 + 2 * Math.floor(source);
        const k2 = Math.min(k, k1 + 2);
        const blend = source % 1;
        const weight = cold ? 0 : Math.min(1, i / Math.max(0.001, shift));
        const x = THREE.MathUtils.lerp(
          tip.x,
          THREE.MathUtils.lerp(data.getX(k1), data.getX(k2), blend),
          weight
        );
        const y = THREE.MathUtils.lerp(
          tip.y,
          THREE.MathUtils.lerp(data.getY(k1), data.getY(k2), blend),
          weight
        );
        const z = tip.z + i * 0.24;
        data.setXYZ(k, x, y, z);
        data.setXYZ(k + 1, x + (j ? -0.068 : 0.068) * (1 + power), y + 0.126 + power * 0.18, z);
      }
    }
    data.needsUpdate = true;
  };
}

// Short contrails stream past the edges during the wing tuck. The effect
// lives in screen space so it never moves the player's aim or the horizon.
function slipstream(scene) {
  const lines = [];
  for (let i = 0; i < 28; i++) {
    const angle = i * 2.4;
    const dx = cos(angle),
      dy = sin(angle);
    const edge = Math.max(Math.abs(dx), Math.abs(dy));
    for (const end of [0, 1]) lines.push(dx / edge, dy / edge, end);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  const power = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { power },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      uniform float power;
      varying float opacity;
      void main() {
        float seed = fract(position.x*7.1 + position.y*8.4);
        float d = .39 + .42*seed + .72*(1.-power) + .29*position.z;
        opacity = position.z * .68 * sin(power*3.14159);
        gl_Position = vec4(position.xy*d,0.,1.);
      }`,
    fragmentShader: `
      varying float opacity;
      void main() { gl_FragColor = vec4(.9,1.,1.,opacity); }`,
  });
  const wind = new THREE.LineSegments(geometry, material);
  wind.frustumCulled = false;
  scene.add(wind);
  return (surge) => {
    wind.visible = surge > 0;
    power.value = surge;
  };
}

export function createBirds(scene) {
  const { bird, flap, tips } = swallow();
  const wild = migration(scene);
  const followers = companions(scene);
  const trails = ribbons(scene, tips);
  const wind = slipstream(scene);
  let cold = true;
  scene.add(bird);
  return {
    join: followers.join,
    reset() {
      followers.reset();
      cold = true;
    },
    update(f, t, dt, intro, aspect) {
      const beat = 0.14 + 0.86 * Math.max(0, sin(t * 1.42)) + Math.abs(f.pitch);
      const scale = Math.min(1, 0.46 + aspect * 0.57);
      wind(f.surge);
      bird.scale.setScalar(scale * (1 + intro * 0.35 - f.surge * 0.12));
      bird.position.set(f.x, 9 + f.y + 0.065 * sin(t * 3), 0);
      bird.rotation.set(f.pitch + 0.035 * sin(t * 3), -f.vx * 0.016, f.bank + 0.036 * sin(t * 2), 'YXZ');
      flap(t, beat, sin(f.surge * Math.PI * 0.76));
      trails(bird, dt, cold, f.streak >= rushAt ? 1 : f.surge);
      cold = false;
      followers.update(f, t, dt, aspect);
      wild(t, aspect);
    },
  };
}
