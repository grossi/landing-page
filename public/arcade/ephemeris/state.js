// The numbers that come with every frame, by name: the one place that knows their
// order, which is that of `view_state` in src/root.blood.
export const NUMBERS = 53;
export const PHASES = ['title', 'flight'];

/** `v` are the numbers as the module wrote them. (17, 21, 28 and 41 are for the checks.) */
export const read = (v) => ({
  phase: PHASES[v[0]], fov: v[1], aside: [v[2], v[3]], view: v.slice(4, 13), age: v[13],
  // the readout, and what the hands do to the speed
  throttle: v[14], burns: !!v[15], slows: !!v[16],
  tiles: v[18], hudChanged: !!v[19], placesChanged: !!v[20],
  // the world at hand: `scale` is 0 where there is none, `kind` is -1
  ship: v.slice(22, 25), scale: v[25], altitude: v[26], shake: v[27], slide: v.slice(29, 31), kind: v[31], deep: v[32], sun: v.slice(33, 36), low: v[39],
  tide: v[36], hole: v[37], transit: v[38], speed: v[40], hit: v[42], thrown: v[43], place: v[44], night: v[45], song: v[46], wrong: v[47],
  // hurt just now, the heat, how hard the engines work
  hurt: !!v[48], heat: v[49], effort: v[50],
  // how black the picture is, 0 to 1, and whether a new flight has begun by itself
  dark: v[51], anew: !!v[52],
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
