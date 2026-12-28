import * as THREE from '../vendor/three.module.min.js';

// The shoreline, shallows and ground share one repeating height field.
// Center the island tiles around the camera as it crosses the map.
const size = 512,
  step = 3,
  extent = size * step;
const tile = 64;
const shore = 0.615;
const wrap = (v) => v - extent * Math.round(v / extent);
const smooth = (x) => x * x * (3 - 2 * x);
const mix = (a, b, t) => a + (b - a) * t;
const unit = (x) => Math.min(1, Math.max(0, x));

function atlas() {
  const data = new Uint8Array(size * size * 4);
  let seed = 27;
  const hash = new Uint8Array(256 * 256);
  for (let i = 0; i < hash.length; i++) hash[i] = (seed = (seed * 16807) % 2147483647) % 256;
  function sample(x, y, period) {
    const u = (x * period) / size,
      v = (y * period) / size;
    const i = Math.floor(u),
      j = Math.floor(v);
    const x1 = (i + 1) % period,
      y1 = (j + 1) % period;
    const s = smooth(u - i),
      t = smooth(v - j);
    return (
      mix(
        mix(hash[j * 256 + i], hash[j * 256 + x1], s),
        mix(hash[y1 * 256 + i], hash[y1 * 256 + x1], s),
        t
      ) / 255
    );
  }
  for (let j = 0; j < size; j++) {
    const z = (j - size / 2) * step;
    const channel = 28 + 8 * Math.sin(z * 0.047) + 3.5 * Math.cos(z * 0.11);
    for (let i = 0; i < size; i++) {
      const x = (i - size / 2) * step;
      const k = (i + j * size) * 4;
      const cloud = sample(i, j, 10);
      const detail = sample(i, j, 47) * 0.15 + sample(i, j, 97) * 0.075 + sample(i, j, 181) * 0.035;
      const level = sample(i, j, 17) * 0.46 + sample(i, j, 27) * 0.28 + detail;
      // Leave a narrow sound between the two headlands at takeoff.
      const inlet = shore + (Math.abs(x) - channel) * 0.009 + (detail - 0.13) * 0.96;
      const local = smooth(unit(1.9 - Math.hypot(x * 1.5, z) / 95));
      const height = mix(
        level,
        Math.min(0.61 + level * 0.3 + 0.06 * Math.sin(z * 0.16), inlet),
        local
      );
      data[k] = hash[(j % 256) * 256 + (i % 256)];
      data[k + 1] = Math.round(unit(height) * 255);
      data[k + 2] = Math.round(cloud * 255);
      data[k + 3] = Math.round(detail * 950);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function islands(texture, x0, z0) {
  const data = texture.image.data;
  const vertices = [],
    colors = [],
    indices = [];
  const half = size / 2;
  const level = (x, z) => data[((x % size) + (z % size) * size) * 4 + 1] / 255;
  const elevation = (value) => Math.min(5.55, (value - shore) * 26);
  let seed = 31 + x0 * 3661 + z0 * 193;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function point(x, y, z, shade) {
    vertices.push(x, y, z);
    colors.push(shade);
  }
  function tree(x, y, z) {
    const h = 0.75 + random() * 1.6;
    const w = h * (0.22 + random() * 0.18);
    const angle = random() * 6.28;
    const tone = 1.36 + random() * 0.31;
    for (let j = 0; j < 3; j++) {
      const i = colors.length;
      const width = w * (1 - j * 0.32);
      const base = y - 0.14 + j * h * 0.267;
      for (let k = 0; k < 4; k++) {
        const a = angle + (k * Math.PI) / 2;
        point(x + Math.cos(a) * width, base, z + Math.sin(a) * width, tone + j * 0.046);
        indices.push(i + k, i + ((k + 1) % 4), i + 4);
      }
      point(x, base + h * 0.66, z, tone + 0.19);
    }
  }

  // A few headlands carry a striped beacon. The rings use the same
  // terrain buffers, so these landmarks need no extra materials or draws.
  function lighthouse(x, y, z) {
    let radius = 1.14,
      bottom = y - 0.65;
    for (const [height, next, tone] of [
      [0.12, 1.03, 2],
      [0.22, 0.87, 2],
      [1.74, 0.76, 4],
      [2.46, 0.68, 3],
      [3.44, 0.6, 4],
      [3.65, 0.86, 2],
      [3.79, 0.86, 2],
      [3.8, 0.5, 2],
      [4.52, 0.5, 5],
      [4.56, 0.72, 2],
      [5.11, 0.12, 3],
      [5.68, 0.01, 2],
    ]) {
      const i = colors.length;
      for (let k = 0; k < 10; k++) {
        const angle = (k * Math.PI) / 5;
        const dx = Math.sin(angle),
          dz = Math.cos(angle);
        point(x + dx * radius, bottom, z + dz * radius, tone);
        point(x + dx * next, y + height, z + dz * next, tone);
        const a = i + k * 2,
          b = i + ((k + 1) % 10) * 2;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
      radius = next;
      bottom = y + height;
    }
  }

  let built = false;
  // Share the indexed terrain vertices across their neighboring facets. The
  // underwater part of a tile never has to be sent to the GPU.
  const ids = new Int32Array((tile + 1) ** 2).fill(-1);
  function ground(i, j) {
    const key = i - x0 + (j - z0) * (tile + 1);
    if (ids[key] < 0) {
      ids[key] = colors.length;
      point((i - half) * step, elevation(level(i, j)), (j - half) * step, 0.35 + random() * 0.25);
    }
    return ids[key];
  }
  for (let j = z0; j < z0 + tile; j++) {
    for (let i = x0; i < x0 + tile; i++) {
      const height = level(i, j);
      if (Math.max(height, level(i + 1, j), level(i, j + 1), level(i + 1, j + 1)) < shore) continue;
      const a = ground(i, j),
        b = ground(i + 1, j),
        c = ground(i, j + 1),
        d = ground(i + 1, j + 1);
      indices.push(a, c, b, b, c, d);
      const east = (i - half) * step,
        south = (j - half) * step;
      const inlet = Math.abs(east) < 115 && Math.abs(south) < 115;
      const goodSite = height > shore + 0.028 && height < shore + 0.052;
      if ((east === 30 && south === -42) || (!built && !inlet && goodSite && random() < 0.003)) {
        lighthouse(east, elevation(height), south);
        built = true;
        continue;
      }
      const stand = data[(i + j * size) * 4 + 3] / 255;
      if (height > shore + 0.034 && random() < 0.19 + stand * 0.34) {
        const x = (i - half) * step,
          z = (j - half) * step;
        tree(x, elevation(height), z);
        if (random() < 0.39) {
          const fx = 0.1 + random() * 0.5,
            fz = random() * 0.4;
          const h = height * (1 - fx - fz) + level(i + 1, j) * fx + level(i, j + 1) * fz;
          if (h > shore + 0.016) tree(x + fx * step, elevation(h), z + fz * step);
        }
      }
    }
  }
  if (!indices.length) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(colors, 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

export function createCoast(scene, uniforms) {
  const texture = atlas();
  uniforms.noiseMap.value = texture;
  uniforms.mapSize.value = extent;
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float span;
      attribute float tint;
      varying float tone;
      varying vec3 world;
      varying float elevation;
      void main() {
        tone = tint;
        world = (modelMatrix * vec4(position,1.)).xyz;
        elevation = world.y;
        // Keep the rising ridges in the distant haze, below the flight plane.
        float range = length(world.xz);
        float ridge = 1. + .92*smoothstep(29.,124.,range)
                     + .45*smoothstep(54.,166.,span);
        float fog = smoothstep(214.+span*1.8,310.+span*1.8,range);
        world.y = mix(world.y * ridge, -.6, fog);
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 world;
      varying float tone;
      varying float elevation;
      uniform float sunX, dusk, mapSize;
      uniform vec2 origin;
      uniform sampler2D noiseMap;
      void main() {
        if(world.y < 0.) discard;
        vec3 eye = world - cameraPosition;
        float d = length(eye);
        float ground = length(world.xz);
        float distanceFog = 1.-exp(-ground*.0074/(1.+cameraPosition.y*.014));
        float sun = exp(-abs(eye.x/d-sunX)*4.2);
        vec3 n = normalize(cross(dFdx(world),dFdy(world)));
        float light = dot(n,normalize(vec3(.69,.36,-.81)));
        vec2 p = world.xz + origin;
        vec4 field = texture2D(noiseMap,p/mapSize+vec2(.5+.5/512.));
        float brush = texture2D(noiseMap,p*vec2(1.3,2.6)/512.).r
                    + texture2D(noiseMap,p*vec2(6.,8.3)/512.).r*.31-.62;
        float shadow = smoothstep(.34,.69,field.b+.15*brush);
        float trees = smoothstep(.27,.7,field.a+.13*brush);
        vec3 color;
        if (tone > 1.99) {
          vec3 stone = tone < 2.5 ? vec3(.055,.078,.148) :
                      tone < 3.5 ? vec3(.85,.22,.106) : vec3(1.,.91,.73);
          color = stone * (.72+.36*light);
        } else if(tone > 1.) {
          float catchLight = clamp(light*.63 + tone*.64 - .93 + brush*.13,0.,1.);
          color = mix(vec3(.022,.085,.132),vec3(.20,.426,.38),catchLight);
          color += vec3(.56,.3,.065)*smoothstep(.48,.79,catchLight);
        } else {
          float top = smoothstep(.08,.61,elevation+.15*brush);
          float value = clamp(tone*.59+light*.86 + brush*.21 - trees*.22,0.,1.);
          vec3 earth = mix(vec3(.041,.113,.193),vec3(.22,.45,.42),value);
          earth += vec3(.41,.24,.038)*pow(value,3.);
          earth += vec3(.22,.137,.089)*smoothstep(.53,.75,field.a)*max(0.,light);
          vec3 scrub = mix(vec3(.14,.24,.3),vec3(.77,.51,.31),max(0.,light));
          earth = mix(earth,scrub,smoothstep(.74,.96,1.-n.y));
          vec3 sand = vec3(.93,.678,.439)*(.86+.26*light+.075*brush);
          color = mix(sand,earth,top);
        }
        color *= 1. - .29*shadow;
        color += vec3(.105,.043,.018)*sun*max(0.,light);
        vec3 air = mix(vec3(.555,.44,.55),vec3(1.,.585,.365),sun);
        color = mix(color,air,distanceFog*distanceFog);
        color += vec3(.34,.214,.16)*exp(-world.y*.43)*distanceFog;
        vec3 evening = color * vec3(.61,.55,.83) + vec3(.076,.043,.106);
        color = mix(color,evening,dusk);
        if(tone > 4.5) color = vec3(1.,.87,.49);
        gl_FragColor = vec4(color,1.);
      }`,
  });
  const patches = [];
  for (let j = 0; j < size; j += tile) {
    for (let i = 0; i < size; i += tile) {
      const x = (i + tile / 2 - size / 2) * step,
        z = (j + tile / 2 - size / 2) * step;
      patches.push({ i, j, x, z, mesh: undefined });
    }
  }

  return {
    texture,
    update(f) {
      uniforms.origin.value.set(f.x, -f.y);
      uniforms.span.value = f.span;
      // Construct the tiles of the opening inlet first. Coast farther out
      // is built once, while still beyond the horizon, then reused on laps.
      const range = 310 + f.span * 1.8 + tile * step * Math.SQRT1_2;
      for (const patch of patches) {
        const x = wrap(patch.x - f.x),
          z = wrap(patch.z + f.y);
        if (x * x + z * z > range * range) {
          if (patch.mesh) patch.mesh.visible = false;
          continue;
        }
        if (patch.mesh === undefined) {
          const geometry = islands(texture, patch.i, patch.j);
          patch.mesh = geometry ? new THREE.Mesh(geometry, material) : null;
          if (patch.mesh) scene.add(patch.mesh);
        }
        if (patch.mesh) {
          patch.mesh.visible = true;
          patch.mesh.position.set(x - patch.x, 0, z - patch.z);
        }
      }
    },
  };
}
