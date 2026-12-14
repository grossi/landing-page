import * as THREE from 'three';
import { SUN_LAYER } from './shadows';
import { hashCoords, mulberry32 } from 'engine/core/rng';
import type { ResourceTracker } from 'engine/render/resourceTracker';
import { Assembly, sceneryMaterial, type Point } from './assembly';
import { gliders, LENS_HEIGHT, roost, soar } from './roosts';
import type { Terrain } from './terrain';

// Landmarks are hand placed. These smaller formations grow everywhere,
// including on uncharted worlds a long way from the seven home orbits.
function outcrop(type: number) {
  const m = new Assembly();
  const color = [0x45252f, 0xba6336, 0x3e6652, 0x5aa3d1, 0x764261, 0xac422c, 0x254952][type];
  if (type === 3) {
    for (let i = 0; i < 5; i++) {
      const s = i - 2;
      m.add(
        'gem',
        i % 2 ? 0xa6eafa : 0x74bddc,
        [s * 0.23, 0.45, 0],
        [0.29, 1.3 - Math.abs(s) * 0.21, 0.4],
        [0.23 * i, 0.2, -s * 0.34]
      );
    }
  } else if (type === 4) {
    m.add('rock', color, [0, 1, 0], [0.92, 0.52, 0.75]);
    m.add('peak', 0x452946, [0, 0.42, 0], [0.73, 1.23, 0.66], [Math.PI, 0, 0]);
    m.add('rock', 0xe99191, [0, 1.31, 0], [0.88, 0.25, 0.72]);
    m.add('gem', 0xffbd91, [0.12, 0.11, 0.47], [0.07, 1.1, 0.07], undefined, 0.52);
  } else if (type === 5 || type === 1) {
    m.add('column', color, [0, 0.08, 0], [0.83, 1.62, 0.72], [0.06, 0.31, 0.08]);
    for (let i = 0; i < 4; i++) {
      m.add(
        'rock',
        i % 2 ? 0x893d2d : 0xdd8149,
        [0.04 * i, 0.64 + i * 0.12, 0],
        [0.77, 0.24, 0.84],
        [0, 0.22 * i, 0.07]
      );
    }
    m.add('rock', 0xffbc72, [0.1, 1.12, 0], [0.76, 0.14, 0.8]);
  } else {
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4,
        x = 0.53 * Math.sin(a),
        z = 0.47 * Math.cos(a),
        h = 0.4 + 0.14 * i;
      m.add('column', color, [x, h * 0.16, z], [0.49, h * 1.68, 0.47], [0.14 * Math.sin(i), a, -x * 0.35]);
      m.add(
        'rock',
        type === 0 ? 0x773330 : 0x619858,
        [x * 1.19, h, z * 1.16],
        [0.41, 0.12, 0.37],
        [0.16, a, 0.05]
      );
    }
    if (type === 0) m.add('peak', 0xff8733, [0, 1.08, 0], [0.16, 0.7, 0.19], undefined, 0.91);
  }
  return m.build();
}

// Layered, eroded spurs fill the gaps between the taller formations.
// Their strata and vegetation extend down to water level on the coasts.
function crag(type: number, tall: boolean) {
  const m = new Assembly();
  const stone = [0x362338, 0x96533a, 0x274b44, 0x5896bc, 0x754264, 0xa24129, 0x264755][type];
  const seam = [0x7e3730, 0xd08857, 0x6c7756, 0x92dcfb, 0xc97386, 0xe67d49, 0x526960][type];
  const peak = [0x49313e, 0xfecf80, 0x65ad52, 0xe2ffff, 0xffae94, 0xfdb765, 0x72a659][type];
  const rand = mulberry32((tall ? 351 : 79) + type);
  const green = type === 2 || type === 6;
  const levels = tall
    ? [-0.88, 0.07, 0.26, 0.6, 0.66, 0.96, 1.06]
    : [-0.65, 0.07, 0.17, 0.26, 0.53, 0.59, 0.66];
  const n = 10;
  const edge = Array.from({ length: n }, () => 0.67 + rand() * 0.33);
  let last: Point[] = [];
  for (let row = 0; row < levels.length; row++) {
    const ring: Point[] = [];
    const y = levels[row];
    for (let j = 0; j < n; j++) {
      const a = (2 * Math.PI * j) / n;
      const r = edge[j] * (tall ? 0.96 - 0.47 * y : 1.24 - 0.95 * y) * (0.81 + 0.23 * rand());
      ring.push([
        r * Math.sin(a) + 0.19 * y,
        y + 0.17 * edge[j] + 0.05 * rand(),
        r * Math.cos(a) * 0.8 + 0.13 * y,
      ]);
    }
    if (!row) {
      // Extend under a slope so the downhill side is never an open skirt.
      const foot: Point = [0, -3, 0];
      for (let j = 0; j < n; j++) m.quad(stone, ring[j], foot, ring[(j + 1) % n], ring[j]);
    } else {
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        const pigment = row === 6 ? peak : row === 2 || row === 4 || rand() < 0.14 ? seam : stone;
        m.quad(pigment, last[j], last[k], ring[k], ring[j]);
        if (row === 6) {
          const center: Point = [0.19 * y, y + 0.23, 0.13 * y];
          m.quad(peak, ring[j], ring[k], center, center);
        }
      }
    }
    last = ring;
  }
  if (green) {
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4;
      const h = 0.08 + 0.23 * rand();
      const y = levels[6] + 0.21;
      const x = 0.14 + 0.35 * Math.sin(a),
        z = 0.1 + 0.24 * Math.cos(a);
      m.add('peak', 0x184b41, [x, y, z], [h * 0.34, h * 1.66, h * 0.38]);
      m.add('peak', 0x347c52, [x, y + h * 0.46, z], [h * 0.27, h, h * 0.31]);
    }
  }
  return m.build();
}

function grove(type: number) {
  const m = new Assembly();
  if (type === 2 || type === 6) {
    m.add('column', 0x4b3831, [0, 0.1, 0], [0.08, 1.1, 0.08]);
    if (type === 2) {
      m.add('rock', 0x205849, [0, 0.57, 0], [0.49, 0.44, 0.52]);
      m.add('rock', 0x5ba354, [0.15, 0.86, 0.04], [0.36, 0.33, 0.41]);
      m.add('rock', 0xaace61, [-0.21, 0.8, 0.01], [0.25, 0.22, 0.34]);
    } else {
      m.add('peak', 0x083539, [0, 0.46, 0], [0.39, 0.8, 0.37]);
      m.add('peak', 0x1b6450, [0, 0.73, 0], [0.29, 0.65, 0.32]);
      m.add('peak', 0x4d9870, [0, 0.96, 0], [0.21, 0.56, 0.25]);
    }
  } else if (type === 0 || type === 3 || type === 4) {
    const c = type === 0 ? 0xfc7329 : type === 4 ? 0xff90c4 : 0x9ffaff;
    for (let i = -1; i <= 1; i++) {
      m.add('gem', c, [i * 0.17, 0.16, 0], [0.17, i === 0 ? 0.97 : 0.71, 0.24], [0, i, -i * 0.47], 0.28);
    }
  } else {
    m.add('rock', 0x883e2d, [0, 0.05, 0], [0.79, 0.77, 0.68]);
    m.add('rock', 0xf8a55b, [0.46, 0.01, 0.44], [0.63, 0.39, 0.82]);
  }
  return m.build();
}

const worldUp = new THREE.Vector3(0, 1, 0);
const FORMATIONS = 540;

// Seed cells in 3D and accept a thin shell of roots around the sphere.
// No longitude seam, repeating plane or single-use instance per mountain.
// The two batches only repopulate after moving several cells relative to
// the rotating planet. Their fringes sink into the ground in the shader.
export function makeScenery(terrain: Terrain, tracker: ResourceTracker, scope: string) {
  const { type, radius, scale, body } = terrain;
  const group = new THREE.Group();
  group.name = 'Local scenery';
  body.anchor.add(group);
  const object = new THREE.Object3D();
  const root = new THREE.Vector3(),
    tint = new THREE.Color();

  // Only the taller formations need a separate collision envelope. Store
  // the radial footprint, base and crown in the planet's rotating frame.
  const rocks = new Float32Array(FORMATIONS * 6);
  let rocksUsed = 0;
  const roosts: THREE.Vector3[] = [];
  let roostCount = 0;
  let nearestRoost: THREE.Vector3 | null = null;
  let roostDistance = Infinity;

  function clearance(dir: THREE.Vector3, height: number) {
    const x = dir.x * radius,
      y = dir.y * radius,
      z = dir.z * radius;
    for (let i = 0; i < rocksUsed; i += 6) {
      const d2 = (rocks[i] - x) ** 2 + (rocks[i + 1] - y) ** 2 + (rocks[i + 2] - z) ** 2;
      const edge = rocks[i + 3],
        rise = rocks[i + 5];
      const reach = edge + rise * 1.28;
      if (d2 >= reach * reach) continue;
      const d = THREE.MathUtils.smoothstep(Math.sqrt(d2), edge * 0.72, reach);
      height = Math.max(height, rocks[i + 4] + rise * (1 - d));
    }
    return height;
  }

  function layer(large: boolean) {
    const spacing = (large ? 4.3 : 1.18) * scale;
    const fullReach = large ? 11 : 13;
    const clusters = large ? 1 : 9;
    let reach = fullReach;
    const capacity = large ? FORMATIONS : 3600;
    const material = tracker.track(sceneryMaterial(terrain), scope);
    material.defines = { SCATTERED: 1 };
    material.side = THREE.FrontSide;
    material.uniforms.distanceLimit = { value: spacing * reach };
    function batch(geometry: THREE.BufferGeometry, name: string, flying = false) {
      tracker.track(geometry, scope);
      geometry.computeBoundingBox();
      const shader = flying ? tracker.track(sceneryMaterial(terrain, soar), scope) : material;
      if (flying) {
        shader.defines = { SCATTERED: 1 };
        shader.uniforms.distanceLimit = material.uniforms.distanceLimit;
      }
      const mesh = tracker.track(new THREE.InstancedMesh(geometry, shader, capacity), scope);
      mesh.name = name;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      if (!flying) mesh.layers.enable(SUN_LAYER);
      mesh.count = 0;
      group.add(mesh);
      return { mesh, top: geometry.boundingBox!.max.y };
    }
    const patches = large
      ? [
          batch(outcrop(type), 'Spires'),
          batch(crag(type, true), 'Headlands'),
          batch(crag(type, false), 'Foothills'),
          batch(roost(type), 'Roosts'),
        ]
      : [batch(grove(type), 'Ground cover')];
    const flock = large ? batch(gliders(type), 'Gliders', true).mesh : null;
    const meshes = patches.map((p) => p.mesh);
    if (flock) meshes.push(flock);
    const focus = new THREE.Vector3();
    const rr = radius / spacing;
    const seed = body.seed ^ (large ? 0x5a66 : 0x51be);

    return (dir: THREE.Vector3, altitude: number, fraction = 1) => {
      // Thin distant foliage when the governor sheds particles. The local
      // collision envelopes, gliders and location of every root stay fixed.
      const next = Math.ceil(fullReach * Math.sqrt(fraction));
      if (reach !== next) {
        reach = next;
        focus.set(0, 0, 0);
        material.uniforms.distanceLimit.value = spacing * reach;
      }
      const distance = spacing * reach;
      for (const mesh of meshes) mesh.visible = altitude < distance;
      if (altitude >= distance || focus.distanceToSquared(dir) * radius * radius < spacing * spacing * 0.88)
        return;
      focus.copy(dir);
      const cx = Math.floor(dir.x * rr),
        cy = Math.floor(dir.y * rr),
        cz = Math.floor(dir.z * rr);
      let count = 0;
      if (large) rocksUsed = roostCount = 0;
      for (const mesh of meshes) mesh.count = 0;
      cells: for (let i = cx - reach; i <= cx + reach; i++) {
        for (let j = cy - reach; j <= cy + reach; j++) {
          for (let k = cz - reach; k <= cz + reach; k++) {
            const d2 = i * i + j * j + k * k;
            if (d2 < (rr - 2.3) ** 2 || d2 > (rr + 2.3) ** 2) continue;
            const rand = mulberry32(hashCoords(i, j, k, seed));
            const x = i + rand(),
              y = j + rand(),
              z = k + rand();
            if (Math.abs(x * x + y * y + z * z - rr * rr) > rr) continue;
            const n = large ? 1 : Math.floor(rand() ** 2 * clusters + 1);
            for (let t = 0; t < n; t++) {
              const spread = large ? 0 : 0.82;
              root
                .set(x + (rand() - 0.5) * spread, y + (rand() - 0.5) * spread, z + (rand() - 0.5) * spread)
                .normalize();
              // Draw the whole cluster's random stream regardless of which
              // roots are in range. A plant stays put at the edge of the fog.
              const family = rand(),
                size = rand(),
                aspect = rand(),
                spin = rand(),
                lean = rand();
              const red = rand(),
                green = rand(),
                blue = rand();
              if (root.distanceToSquared(dir) * radius * radius > distance * distance) continue;
              const { height, relief, pass } = terrain.probe(root);
              if (pass > 0.04 || (terrain.sea && relief < 0.05 && !large)) continue;
              if (large && terrain.sea && relief < -0.4 && rand() < 0.64) continue;
              const variant = !large ? 0 : family < 0.25 ? 0 : family < 0.54 ? 1 : family < 0.93 ? 2 : 3;
              const perch = variant === 3;
              const { mesh, top } = patches[variant];
              const h =
                scale *
                (perch ? 1 + size * 0.83 : large ? 0.34 + size * size * 2.23 : 0.067 + size * size * 0.29);
              const width = h * (perch ? 1 : variant === 2 ? 0.9 + aspect * 0.55 : 0.46 + aspect * 0.57);
              if (large) {
                rocks[rocksUsed++] = root.x * radius;
                rocks[rocksUsed++] = root.y * radius;
                rocks[rocksUsed++] = root.z * radius;
                rocks[rocksUsed++] = width * 1.18;
                rocks[rocksUsed++] = height;
                rocks[rocksUsed++] = h * (top + 0.13);
              }
              object.position.copy(root).multiplyScalar(height);
              object.quaternion.setFromUnitVectors(worldUp, root);
              object.rotateY(spin * Math.PI * 2);
              if (!perch) object.rotateZ((lean - 0.5) * 0.27);
              object.scale.set(width, h, width);
              object.updateMatrix();
              mesh.setMatrixAt(mesh.count, object.matrix);
              tint.setRGB(0.72 + red * 0.51, 0.74 + green * 0.48, 0.69 + blue * 0.53);
              mesh.setColorAt(mesh.count++, tint);
              if (perch && flock) {
                const center = (roosts[roostCount] ??= new THREE.Vector3());
                center.copy(root).multiplyScalar(height + LENS_HEIGHT * h);
                flock.setMatrixAt(roostCount++, object.matrix);
                flock.count = roostCount;
              }
              if (++count === capacity) break cells;
            }
          }
        }
      }
      for (const mesh of meshes) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    };
  }

  const formations = layer(true),
    flora = layer(false);
  return {
    group,
    clearance,
    get nearestRoost() {
      return nearestRoost;
    },
    get roostDistance() {
      return roostDistance;
    },
    update(dir: THREE.Vector3, altitude: number, position: THREE.Vector3, fraction: number) {
      formations(dir, altitude);
      flora(dir, altitude, fraction);
      nearestRoost = null;
      roostDistance = Infinity;
      for (let i = 0; i < roostCount; i++) {
        const d = position.distanceTo(roosts[i]) / scale;
        if (d >= Math.min(roostDistance, 32)) continue;
        nearestRoost = roosts[i];
        roostDistance = d;
      }
    },
  };
}
