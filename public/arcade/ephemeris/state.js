// The numbers that come with every frame, by name: the one place that knows their
// order, which is that of `view_state` in src/root.blood.
export const NUMBERS = 60;
export const PHASES = ['title', 'flight'];

/** `v` are the numbers as the module wrote them. (25, 29, 36 and 49 are for the checks.) */
export const read = (v) => ({
  phase: PHASES[v[0]], fov: v[1], aside: [v[2], v[3]], view: v.slice(4, 13), age: v[13],
  // the readouts
  ping: v[14], marker: { shown: !!v[15], strength: v[16], angle: v[17], locked: !!v[18], x: v[19], y: v[20] },
  throttle: v[21], burns: !!v[22], hovers: !!v[23], radar: !!v[24],
  tiles: v[26], hudChanged: !!v[27], placesChanged: !!v[28],
  // the world at hand: `scale` is 0 where there is none, `kind` is -1
  ship: v.slice(30, 33), scale: v[33], altitude: v[34], shake: v[35], slide: v.slice(37, 39), kind: v[39], deep: v[40], sun: v.slice(41, 44), low: v[47],
  tide: v[44], hole: v[45], transit: v[46], speed: v[48], hit: v[50], note: v[51], thrown: v[52], place: v[53], night: v[54], song: v[55], wrong: v[56],
  // hurt just now, the heat, how hard the engines work
  hurt: !!v[57], heat: v[58], effort: v[59],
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
