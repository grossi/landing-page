import * as THREE from 'three';
import { FORWARD, levelRoll, WORLD_UP } from 'engine/core/flight';
import type { Stage } from 'engine/render/stage';
import type { FlightRig } from 'engine/render/flightRig';
import type { Terrain } from './terrain';
import { makeScenery } from './scenery';
import { clearLandmarks, makeLandmarks } from './landmarks';
import { HALF_PASS, shelter } from './cavern';
import { createWeather } from './weather';
import { createTerrainMesh } from './terrainMesh';

const { smoothstep, lerp } = THREE.MathUtils;
const CLEARANCE = 0.38;
const LOCAL_SCALE = 0.058;
export const ENTRY_HEIGHT = 23;
export const ENTRY_DISTANCE = 54;

/**
 * Local flight is relative to the ground. The chase offset and the hull
 * settle into the same scale together, leaving the control frame untouched.
 * All vectors here are in render space except local, dir and the basin point.
 */
export function createSurfaceFlight(rig: FlightRig, stage: Stage, visited: ReadonlySet<number>) {
  const { ship, pose } = rig;
  const { tracker } = stage;
  let terrain: Terrain | null = null;
  let scenery: ReturnType<typeof makeScenery> | undefined;
  let landmarks: ReturnType<typeof makeLandmarks> | undefined;
  const scope = THREE.MathUtils.generateUUID();
  const weather = createWeather(tracker);
  let surface: ReturnType<typeof createTerrainMesh> | undefined;
  const center = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const inverse = new THREE.Quaternion();
  const motion = new THREE.Quaternion();
  const moved = new THREE.Vector3();
  const previous = new THREE.Vector3();
  const up = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const target = new THREE.Quaternion();
  const dir = new THREE.Vector3();
  const local = new THREE.Vector3();
  const basinPosition = new THREE.Vector3();
  let altitude = Infinity;
  let proximity = 0;
  let launchReady = false;

  function compile(planet: Terrain) {
    // Link the three shared programs while the title is up, outside of
    // the descent. No background frame loop or polling is needed.
    if (!stage.renderer.compile) return;
    surface = tracker.track(createTerrainMesh());
    surface.bind(planet);
    const ground = planet.body.surface as THREE.ShaderMaterial;
    Object.assign(weather.sky.material.uniforms, ground.uniforms);
    Object.assign(weather.clouds.material.uniforms, ground.uniforms);
    const preview = new THREE.Group();
    preview.add(surface.mesh, weather.sky, weather.clouds);
    stage.renderer.compile(preview, stage.camera, stage.scene);
    preview.clear();
  }

  function prepare(planet: Terrain) {
    if (!surface || terrain) return;
    const { anchor } = planet.body;
    dir.copy(ship.position).sub(anchor.getWorldPosition(center)).normalize();
    dir.applyQuaternion(anchor.getWorldQuaternion(inverse).invert());
    // While the orbital mesh still fills the screen, sample a few of
    // the incoming terrain tiles per frame, starting at the lowest detail.
    surface.update(planet, dir, planet.radius * 0.4, 5);
  }

  // Prepare the first atlas destination in small slices of the title's
  // existing frame loop. Nothing runs once the log opens or the tab pauses.
  function prepareLaunch(planet: Terrain) {
    if (!surface || terrain || !planet.site || launchReady) return;
    const length = planet.site.toPlanet(dir.set(0, ENTRY_HEIGHT, ENTRY_DISTANCE)).length();
    dir.normalize();
    launchReady = surface.update(planet, dir, length - planet.probe(dir).height, 4);
  }

  function reset() {
    if (!terrain) return;
    terrain.body.surface!.visible = true;
    surface?.reset();
    weather.reset();
    landmarks?.group.removeFromParent();
    scenery?.group.removeFromParent();
    tracker.disposeScope(scope);
    landmarks = undefined;
    scenery = undefined;
    ship.scale.setScalar(1);
    terrain = null;
    altitude = Infinity;
    proximity = 0;
  }

  // Move the ship, the virtual chase pose and the velocity together. Planet
  // translation is kept in absolute coordinates across floating-origin shifts.
  function follow(velocity: THREE.Vector3, origin: THREE.Vector3) {
    if (!terrain || !proximity) return;
    const anchor = terrain.body.anchor;
    anchor.getWorldPosition(center);
    anchor.getWorldQuaternion(motion).multiply(inverse);
    motion.slerp(identity, 1 - proximity);
    previous.sub(origin);
    moved.lerpVectors(previous, center, proximity);
    ship.position.sub(previous).applyQuaternion(motion).add(moved);
    pose.position.sub(previous).applyQuaternion(motion).add(moved);
    velocity.applyQuaternion(motion);
    rig.levelUp.applyQuaternion(motion);
    ship.quaternion.premultiply(motion);
    pose.quaternion.premultiply(motion);
  }
  const identity = new THREE.Quaternion();

  function speed(limit: number, boost: boolean, approach: number) {
    if (!terrain) return limit;
    const s = terrain.scale;
    const climb = smoothstep(-approach, 0.15, 0.84);
    const localSpeed = (boost ? 6.4 : 1.85) * s + altitude * (boost ? 0.65 : 0.43);
    const departure = climb * ((boost ? 8 : 3) * s + altitude * 0.7);
    return lerp(limit, Math.min(limit, localSpeed + departure), proximity);
  }

  function step(
    planet: Terrain | undefined,
    origin: THREE.Vector3,
    velocity: THREE.Vector3,
    pitch: number,
    dt: number,
    hover = false
  ) {
    if (terrain && planet !== terrain) reset();
    if (!planet) return;
    terrain = planet;
    const { body, scale } = planet;
    if (!surface) surface = tracker.track(createTerrainMesh());
    if (surface.mesh.parent !== body.anchor) {
      body.anchor.add(surface.mesh);
      body.surface!.visible = false;
    }
    body.anchor.getWorldPosition(center);
    previous.copy(center).add(origin);
    body.anchor.getWorldQuaternion(rotation);
    inverse.copy(rotation).invert();
    up.copy(ship.position).sub(center);
    const length = up.length();
    if (length < 1e-6) up.copy(WORLD_UP);
    else up.divideScalar(length);
    dir.copy(up).applyQuaternion(inverse);
    const { height, pass } = planet.probe(dir);
    const groundAltitude = length - height;
    if (groundAltitude < 58 * scale && !scenery) scenery = makeScenery(planet, tracker, scope);
    scenery?.update(
      dir,
      groundAltitude,
      local.copy(dir).multiplyScalar(length),
      stage.quality().dustFraction
    );
    const floor = scenery && groundAltitude < 12 * scale && !pass ? scenery.clearance(dir, height) : height;
    altitude = Math.max(length - floor, CLEARANCE * scale);
    proximity = 1 - smoothstep(altitude, 32 * scale, 112 * scale);
    const size = lerp(LOCAL_SCALE * scale, 1, smoothstep(altitude, 1.8 * scale, 80 * scale));
    ship.scale.setScalar(size);

    if (length < floor + CLEARANCE * scale) {
      ship.position.copy(center).addScaledVector(up, floor + CLEARANCE * scale);
      velocity.addScaledVector(up, -Math.min(0, velocity.dot(up)));
    }
    let underRoof = false;
    if (planet.site) {
      const { site, type } = planet;
      site.toLocal(basinPosition.copy(ship.position).sub(center).applyQuaternion(inverse));
      const range = basinPosition.length();
      if (!landmarks && range < 115) landmarks = makeLandmarks(planet, tracker, scope);
      if (landmarks) {
        landmarks.group.visible = range < 125;
        landmarks.update(visited, basinPosition, dt);
      }
      const p = basinPosition;
      const deflected = range < 35 && clearLandmarks(p, type, 0.23);
      if (Math.abs(p.z) < HALF_PASS && Math.abs(p.x) < 4 && p.y < 3.5) {
        underRoof = true;
        p.y = Math.max(p.y, planet.sea ? CLEARANCE : -0.12);
      }
      const correction = shelter(p, type, 0.39);
      if (underRoof || correction || deflected) {
        p.y += correction;
        site.toPlanet(ship.position.copy(p)).applyQuaternion(rotation).add(center);
        if (correction) velocity.addScaledVector(up, -velocity.dot(up));
      }
    }
    // A flight along the deck follows the local horizon. The pilot can tip
    // out of the pass at any point. A vertical dive pulls toward cockpit up.
    forward.copy(FORWARD).applyQuaternion(ship.quaternion);
    const inward = -forward.dot(up);
    const coast = Math.abs(pitch) < 0.04 && inward > -0.09;
    const lift = 1 - smoothstep(altitude / scale, 0.4, 1.4 + Math.max(0, inward) * 3.6);
    const duck = underRoof && basinPosition.y > 1.8 && inward < -0.03;
    if (!hover && (duck || (lift > 0 && (inward > 0 || coast)))) {
      tangent.copy(forward).addScaledVector(up, inward);
      if (tangent.lengthSq() < 0.002) {
        tangent.copy(WORLD_UP).applyQuaternion(ship.quaternion).projectOnPlane(up);
      }
      tangent.normalize().addScaledVector(up, -0.035).normalize();
      target.setFromUnitVectors(forward, tangent).multiply(ship.quaternion);
      ship.quaternion.slerp(target, 1 - Math.exp(-dt * (duck ? 7 : lift * 5.2)));
    }
    if (proximity > 0) levelRoll(ship.quaternion, 0, dt, up, 2.5 * proximity);
    const ground = body.surface as THREE.ShaderMaterial;
    ground.uniforms.altitude.value = altitude;
    ground.uniforms.skyUp.value.copy(up);
    ground.uniforms.lampPosition.value.copy(ship.position);
    ground.uniforms.lampDirection.value
      .copy(FORWARD)
      .applyQuaternion(ship.quaternion)
      .addScaledVector(up, -0.24)
      .normalize();
    surface.update(planet, dir, altitude);
  }

  function chase(camera: THREE.PerspectiveCamera) {
    if (!terrain) return;
    const size = ship.scale.x;
    camera.position.lerpVectors(ship.position, pose.position, size * (1 + 0.33 * proximity));
    weather.update(terrain, camera);
    if (!proximity) return;
    const look = proximity * (1 - smoothstep(altitude / terrain.scale, 2, 36));
    camera.position.addScaledVector(up, 1.6 * size * look);
    camera.rotateX(-0.16 * look);
    // During a steep climb the trailing camera can be closer to a ridge
    // than the pilot. Sample its own ground, including across tile borders.
    local.copy(camera.position).sub(center);
    const length = local.length();
    local.normalize().applyQuaternion(inverse);
    const { height, pass } = terrain.probe(local);
    const floor = scenery && !pass ? scenery.clearance(local, height) : height;
    const min = floor + 0.16 * terrain.scale;
    if (length < min) camera.position.copy(center).addScaledVector(local.applyQuaternion(rotation), min);
    const site = terrain.site;
    if (site && basinPosition.lengthSq() < 35 * 35) {
      site.toLocal(local.copy(camera.position).sub(center).applyQuaternion(inverse));
      const deflected = clearLandmarks(local, terrain.type, 0.09);
      const correction = shelter(local, terrain.type, 0.14);
      if (correction || deflected) {
        local.y += correction;
        site.toPlanet(camera.position.copy(local)).applyQuaternion(rotation).add(center);
      }
    }
  }

  return {
    compile,
    prepare,
    prepareLaunch,
    reset,
    speed,
    step,
    chase,
    follow,
    basinPosition,
    get planet() {
      return terrain;
    },
    get altitude() {
      return altitude;
    },
    get proximity() {
      return proximity;
    },
    get nearestRoost() {
      return scenery?.nearestRoost;
    },
    get roostDistance() {
      return scenery?.roostDistance ?? Infinity;
    },
  };
}
