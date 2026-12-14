import * as T from '../vendor/three.module.min.js';
import { region, floorAt, smooth, sideSpeed, random } from './flight.js';
import { landscape } from './landscape.js';
import { course } from './course.js';
import { craft } from './craft.js';

const palettes = [
  ['ffad64', '081538', '755799', 'ff9341'],
  ['fa7192', '02092b', '40378b', 'ff3956'],
  ['ffe2bf', '073361', '588db2', 'ffd484'],
  ['ffd675', '271443', 'bd4459', 'ff8831'],
].map((row) => row.map((hex) => new T.Color('#' + hex).convertLinearToSRGB()));

export function createView(renderer) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(58, 1, 0.35, 1200);
  const uniforms = {};
  for (const key of ['horizon', 'zenith', 'haze', 'sunlight']) uniforms[key] = { value: new T.Color() };
  for (const key of ['pitch', 'clock', 'rush', 'travel', 'sunX']) uniforms[key] = { value: 0 };
  uniforms.fov = { value: new T.Vector2() };
  uniforms.pilot = { value: new T.Vector3() };
  uniforms.target = { value: new T.Vector3() };

  // A repeatable lookup replaces four hashes per octave per fragment.
  const data = Uint8Array.from({ length: 256 * 256 }, (_, i) => random(i) * 256);
  const field = new T.DataTexture(data, 256, 256, T.RedFormat);
  field.wrapS = field.wrapT = T.RepeatWrapping;
  field.magFilter = field.minFilter = T.LinearFilter;
  field.needsUpdate = true;
  uniforms.field = { value: field };

  const ground = landscape(scene, uniforms);
  const track = course(scene, uniforms);
  const ship = craft(scene, uniforms);
  let resolution = 1,
    frames = 0,
    elapsed = 0;
  function resize(width, height, ratio) {
    camera.aspect = width / height;
    renderer.setPixelRatio(Math.min(ratio, 2, Math.sqrt(1800000 / (width * height))) * resolution);
    renderer.setSize(width, height, false);
  }
  // Keep HUD text at native resolution, scaling only the 3D drawing buffer.
  function adapt(dt) {
    elapsed += dt;
    if (++frames < 10) return;
    const ms = (elapsed * 1000) / frames;
    frames = elapsed = 0;
    const scale = clampResolution(ms);
    if (resolution === scale) return;
    resolution = scale;
    resize(innerWidth, innerHeight, devicePixelRatio);
  }
  function clampResolution(ms) {
    if (ms > 32) return Math.max(0.4, resolution * (ms > 55 ? 0.63 : 0.88));
    if (ms < 18) return Math.min(1, resolution + 0.05);
    return resolution;
  }
  let bank = 0,
    previousTime = 0;
  function draw(state, clock, title) {
    const { x, h, d, vx, vy, rush } = state;
    const { index, blend } = region(d);
    ['horizon', 'zenith', 'haze', 'sunlight'].forEach((key, i) => {
      uniforms[key].value.lerpColors(palettes[index][i], palettes[(index + 1) % 4][i], blend);
    });
    const launch = title ? 0 : smooth(state.time / 0.95);
    const narrow = 1 - smooth((camera.aspect - 0.55) / 0.85);
    camera.fov = 53 + launch * 8 + narrow * 22 + rush * 3;
    camera.updateProjectionMatrix();
    const y = floorAt(d) + h;
    const slope = (floorAt(d + 44) - floorAt(d - 10)) / 54;
    const turn = vx / sideSpeed;
    const elapsed = Math.max(0, state.time - previousTime);
    bank = state.time ? bank + (turn - bank) * (1 - Math.exp(-elapsed * 11)) : 0;
    previousTime = state.time;
    const idle = 1 - launch;
    const back = 21 + launch * 2 + narrow * 5;
    const drop = 0.071 + launch * 0.083 + narrow * 0.025 - slope * 0.55;
    camera.position.set(x - bank * (1.65 - narrow * 0.9), y + 3.9 + launch * 4.8 + narrow * 2.1, back);
    camera.rotation.x = -drop;
    ship.position.set(x, y + idle * 0.11 * Math.sin(clock * 1.9), 0);
    ship.rotation.set(
      0.04 + vy * 0.009 + slope * 0.72,
      -bank * 0.135,
      -bank * 0.51 + idle * 0.055 * Math.sin(clock * 1.28),
      'YXZ'
    );
    const tangent = Math.tan((camera.fov * Math.PI) / 360);
    uniforms.fov.value.set(tangent * camera.aspect, tangent);
    uniforms.pitch.value = -drop;
    uniforms.sunX.value = -0.254 + narrow * 0.15;
    uniforms.travel.value = d;
    uniforms.clock.value = clock;
    uniforms.rush.value = rush;
    uniforms.pilot.value.set(x, h, 0);
    const next = state.gates.find((g) => g.i === state.next);
    uniforms.target.value.set(next.x, next.h, d - next.d);
    ground(d);
    track(state);
    renderer.render(scene, camera);
  }
  function dispose() {
    const resources = new Set();
    scene.traverse((obj) => {
      if (obj.isInstancedMesh) resources.add(obj);
      if (obj.geometry) resources.add(obj.geometry);
      if (obj.material) resources.add(obj.material);
    });
    resources.forEach((resource) => resource.dispose());
    field.dispose();
    scene.clear();
    renderer.dispose();
  }
  return { scene, camera, renderer, draw, resize, adapt, dispose };
}
