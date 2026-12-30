// The numbers that come with every frame, by name: the one place that knows their
// order, which is that of `view_state` in src/root.blood.
export const NUMBERS = 58;
export const PHASES = ['title', 'flight'];

/** `v` are the numbers as the module wrote them. (24, 28, 35 and 48 are for the checks.) */
export const read = (v) => ({
  phase: PHASES[v[0]], fov: v[1], aside: [v[2], v[3]], view: v.slice(4, 13), age: v[13],
  // the readouts
  marker: { shown: !!v[14], strength: v[15], angle: v[16], locked: !!v[17], x: v[18], y: v[19] },
  throttle: v[20], burns: !!v[21], hovers: !!v[22], radar: !!v[23],
  tiles: v[25], hudChanged: !!v[26], placesChanged: !!v[27],
  // the world at hand: `scale` is 0 where there is none, `kind` is -1
  ship: v.slice(29, 32), scale: v[32], altitude: v[33], shake: v[34], slide: v.slice(36, 38), kind: v[38], deep: v[39], sun: v.slice(40, 43), low: v[46],
  tide: v[43], hole: v[44], transit: v[45], speed: v[47], hit: v[49], thrown: v[50], place: v[51], night: v[52], song: v[53], wrong: v[54],
  // hurt just now, the heat, how hard the engines work
  hurt: !!v[55], heat: v[56], effort: v[57],
});

/** What the renderer wants to know of a frame that is `w` by `h`; `at` has the pixels to a point, the time and the number of the picture. */
export function sceneOf(s, w, h, { ratio, now, frame }) {
  const f = 1 / Math.tan((s.fov * Math.PI) / 360), at60 = s.age * 60, shaken = s.shake > 0.001 ? s.shake * 0.02 : 0;
  return {
    lens: [f / (w / h), f, s.aside[0] + shaken * Math.sin(at60 * 1.7), s.aside[1] + shaken * Math.sin(at60 * 2.3)], view: new Float32Array(s.view),
    time: s.age, tide: s.tide, terrain: s.tiles, ratio, now, frame,
    ground: s.scale > 0 ? { ship: s.ship, scale: s.scale, altitude: s.altitude, slide: s.slide, sun: s.sun } : null,
  };
}
