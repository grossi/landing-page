import * as THREE from 'three';
import type { Stage } from 'engine/render/stage';
import type { Terrain } from './terrain';

export const SUN_LAYER = 1;
const SIZE = 1024;

export const shadowVertex = /* glsl */ `
  uniform mat4 solarView;
  varying vec3 solar;
`;

export const shadowFragment = /* glsl */ `
  uniform highp sampler2DShadow sunlight;
  uniform float shadowStrength;
  varying vec3 solar;
  float shadow(float diffuse) {
    if (shadowStrength == 0.) return 0.;
    vec3 p = .5 * solar + .5;
    float edge = max(abs(solar.x),abs(solar.y));
    float fade = 1.-smoothstep(.72,.99,edge);
    if (fade <= 0. || abs(solar.z) > 1.) return 0.;
    p.z -= .00031 + .00048*(1.-diffuse);
    float sunlit = texture(sunlight,p);
    return shadowStrength * fade * (1.-sunlit);
  }
`;

/**
 * A local orthographic depth map, attached to the moving body between
 * updates. No far stars, other planets, lights or transparent weather
 * participate in this pass. It runs only in the stage's own frame callback.
 */
export function createShadows(stage: Stage) {
  const { scene, renderer, tracker } = stage;
  const camera = new THREE.OrthographicCamera();
  camera.layers.set(SUN_LAYER);
  const depth = tracker.track(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, colorWrite: false }));
  // WebGL validates sampler2DShadow even when shadowStrength is zero.
  // Bind a complete comparison texture on the dark side and above the
  // cloud deck, before the first sunlit pass has allocated a depth map.
  const unlit = tracker.track(new THREE.DepthTexture(1, 1, THREE.UnsignedIntType));
  unlit.compareFunction = THREE.LessEqualCompare;
  unlit.needsUpdate = true;
  const center = new THREE.Vector3();
  const last = new THREE.Vector3();
  const projection = new THREE.Matrix4();
  const localSun = new THREE.Vector3();
  const bodySun = new THREE.Vector3();
  const inverse = new THREE.Matrix4();
  let target: THREE.WebGLRenderTarget | undefined;
  let planetId = '';

  return (terrain: Terrain | undefined, eye: THREE.Vector3, altitude: number) => {
    if (!terrain) return;
    const { body, scale } = terrain;
    const { uniforms } = body.surface as THREE.ShaderMaterial;
    const sun = uniforms.sun.value as THREE.Vector3;
    const day = THREE.MathUtils.smoothstep(sun.dot(uniforms.skyUp.value), 0.08, 0.34);
    const strength = day * (1 - THREE.MathUtils.smoothstep(altitude / scale, 9, 23));
    uniforms.shadowStrength.value = strength;
    if (!strength || !renderer.setRenderTarget) {
      uniforms.sunlight.value = unlit;
      return;
    }
    if (!target) {
      const texture = new THREE.DepthTexture(SIZE, SIZE, THREE.UnsignedIntType);
      texture.minFilter = texture.magFilter = THREE.LinearFilter;
      texture.compareFunction = THREE.LessEqualCompare;
      // The render target owns its attached depth texture.
      target = tracker.track(new THREE.WebGLRenderTarget(SIZE, SIZE, { depthTexture: texture }));
    }
    inverse.copy(body.anchor.matrixWorld).invert();
    localSun.copy(sun).transformDirection(inverse);
    center.copy(eye).applyMatrix4(inverse);
    const cadence = 1 + stage.quality().lodBias;
    if (
      planetId !== body.anchor.uuid ||
      center.distanceToSquared(last) > (1.55 * scale * cadence) ** 2 ||
      localSun.distanceToSquared(bodySun) > (0.0015 * cadence) ** 2
    ) {
      const reach = 18 * scale;
      camera.left = camera.bottom = -reach;
      camera.right = camera.top = reach;
      camera.near = 0.05 * scale;
      camera.far = 110 * scale;
      camera.position.copy(eye).addScaledVector(sun, 52 * scale);
      camera.lookAt(eye);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      projection
        .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        .multiply(body.anchor.matrixWorld);
      const previous = renderer.getRenderTarget();
      const override = scene.overrideMaterial;
      try {
        scene.overrideMaterial = depth;
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
      } finally {
        renderer.setRenderTarget(previous);
        scene.overrideMaterial = override;
      }
      planetId = body.anchor.uuid;
      last.copy(center);
      bodySun.copy(localSun);
    }
    uniforms.sunlight.value = target.depthTexture;
    uniforms.solarView.value.multiplyMatrices(projection, inverse);
  };
}
