import * as THREE from 'three';
import { ICO_LOW, softSprite, UNIT_CIRCLE } from 'engine/render/assets';
import type { ResourceTracker } from 'engine/render/resourceTracker';
import type { SectorContent } from 'engine/world/sectorContent';
import { makeTerrain, type Terrain } from './terrain';
import { makeSky, noiseAtlas } from './sky';
import { makeRings, moonSurface, starSurface, surfaceMaterials } from './surfaces';

// Keep the relay corridor between two slow outer worlds. Inner diameters
// fit their original orbital gaps. Names, terrain, comet and belt keep the
// original daily random stream, so existing log clues still work.
export function arrangeHome(home: SectorContent, epoch: number) {
  const radii = [800, 395, 440, 524, 660, 830, 1280, 1950];
  for (const [i, body] of home.lodBodies.entries()) {
    body.radius = home.pois[i].radius = radii[i];
  }
  const outer = home.lodBodies[7];
  const neighbor = home.lodBodies[6];
  const update = home.update!;
  home.update = (dt, t) => {
    update(dt, t);
    const angle = (t - epoch) * 0.00009;
    outer.anchor.position.set(10400 * Math.sin(0.302 + angle), 0, 10400 * Math.cos(0.302 + angle));
    neighbor.anchor.position.set(-8400 * Math.sin(0.39 - angle), -250, 8400 * Math.cos(0.39 - angle));
    // Start each loop with the same continents under the approaching ship.
    for (const body of home.lodBodies)
      body.anchor.rotation.y = (t - epoch) * (0.002 + (body.seed % 5) * 0.0012);
  };
  return outer;
}

export function createWorlds(scene: THREE.Scene, tracker: ResourceTracker, seed: number) {
  const terrain = new WeakMap<THREE.Object3D, Terrain>();
  const atlas = tracker.track(noiseAtlas());
  const { sky, light } = makeSky(tracker, atlas, seed);
  scene.add(sky);
  const time = { value: 0 };
  const density = { value: 0 };
  const star = tracker.track(starSurface(atlas, time, density));
  const disc = tracker.track(new THREE.RingGeometry(1.24, 2.28, 192));
  const rings = tracker.track(makeRings(density));
  const sphere = tracker.track(new THREE.SphereGeometry(1, 72, 48));
  const glow = tracker.track(
    new THREE.SpriteMaterial({
      map: softSprite,
      color: 0xff8232,
      opacity: 0.82,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const moonStone = tracker.track(moonSurface(atlas, density));
  const rock = tracker.track(new THREE.IcosahedronGeometry(1, 5));

  const key = new THREE.DirectionalLight(0xffe6c8, 2.4);
  key.position.set(-0.82, 0.62, 0.14);
  scene.add(key, new THREE.HemisphereLight(0xc5dbed, 0x6981be, 0.72));

  const dress = (content: SectorContent, home = false) => {
    const scope = content.group.uuid;
    // The wire orbit guides and halos were sized for the old radii.
    for (const child of content.group.children) {
      if (child instanceof THREE.Line && child.geometry === UNIT_CIRCLE) child.visible = false;
    }
    for (const [i, body] of content.lodBodies.entries()) {
      const { radius, anchor } = body;
      const decorations = body.scaleTargets ?? [];
      for (const child of decorations) child.visible = false;
      if (body.kind === 'star') {
        body.surface = star;
        const flare = new THREE.Sprite(glow);
        flare.scale.setScalar(radius * 8);
        anchor.add(flare);
        continue;
      }
      const type = home ? i - 1 : body.seed % 7;
      const { ground, atmosphere } = surfaceMaterials(type, radius, body.seed, atlas, time, density);
      body.surface = tracker.track(ground, scope);
      if (body.kind === 'planet') {
        const planet = makeTerrain(body, type, home);
        terrain.set(anchor, planet);
        const site = planet.site;
        if (site) {
          ground.uniforms.toBasin.value
            .compose(site.origin, site.rotation, new THREE.Vector3().setScalar(site.scale))
            .invert();
        }
      }
      const shell = new THREE.Mesh(sphere, tracker.track(atmosphere, scope));
      shell.scale.setScalar(radius * 1.125);
      anchor.add(shell);
      if (home ? i === 7 || i === 5 : decorations.length > 0) {
        const ring = new THREE.Mesh(disc, rings);
        ring.scale.setScalar(radius);
        ring.rotation.set(-1.28, 0, 0);
        ring.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), i === 7 ? 0.36 : -0.39);
        anchor.add(ring);
      }
    }

    // Rogue moons were fly-through wireframe decorations. Give each a
    // matching hull and floor, with a stable ID on sector re-entry.
    if (!home && content.lodBodies.length === 1 && content.lodBodies[0].kind === 'planet') {
      for (const child of content.group.children) {
        if (!(child instanceof THREE.Mesh) || child.geometry !== ICO_LOW) continue;
        child.material = moonStone;
        child.geometry = rock;
        const n = content.pois.length;
        content.pois.push({
          name: `${content.pois[0].name} · ${n}`,
          object: child,
          radius: child.scale.x,
          id: `${content.pois[0].id}:moon:${n}`,
          solid: true,
          envelope: false,
        });
      }
    }
    if (!home) return;
    // A high-inclination moon cuts across the outer world's rings. The
    // orbit stays clear of the launch lane and of the relay itself.
    const moon = new THREE.Mesh(rock, moonStone);
    const outer = content.lodBodies[7];
    moon.scale.setScalar(outer.radius * 0.12);
    content.group.add(moon);
    content.pois.push({
      name: 'THE WATCH',
      object: moon,
      radius: moon.scale.x,
      solid: true,
      envelope: false,
    });
    const update = content.update!;
    content.update = (dt, t) => {
      update(dt, t);
      const a = outer.anchor.rotation.y * 1.8 + 2.48;
      moon.position.set(1.56 * Math.cos(a), 1.46 * Math.sin(a), 0.42 * Math.sin(a));
      moon.position.multiplyScalar(outer.radius).add(outer.anchor.position);
    };
  };

  return {
    dress,
    terrain,
    remove: (content: SectorContent) => tracker.disposeScope(content.group.uuid),
    update(camera: THREE.Camera, t: number, dark: number) {
      time.value = t;
      density.value = scene.fog instanceof THREE.FogExp2 ? scene.fog.density : 0;
      sky.position.copy(camera.position);
      light.value = 1 - dark;
    },
  };
}
