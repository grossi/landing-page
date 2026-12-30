// The numbers that come with every frame, by name: the one place that knows their
// order, which is that of `view_state` in src/root.blood.
export const NUMBERS = 69;
export const PHASES = ['title', 'survey', 'closed', 'drift'];

/** `v` are the numbers as the module wrote them. (32, 36, 43 and 56 are for the checks.) */
export const read = (v) => ({
  phase: PHASES[v[0]], fov: v[1], aside: [v[2], v[3]], view: v.slice(4, 13), age: v[13], density: v[14], dark: v[15],
  // the readouts
  ping: v[16], ring: v[17], marker: { shown: !!v[18], strength: v[19], angle: v[20], locked: !!v[21], x: v[22], y: v[23] },
  throttle: v[24], left: v[25], burns: !!v[26], hovers: !!v[27], radar: !!v[28], signal: v[29], strength: v[30], chime: v[31],
  tiles: v[33], hudChanged: !!v[34], logChanged: !!v[35],
  // the world at hand: `scale` is 0 where there is none, `kind` is -1
  ship: v.slice(37, 40), scale: v[40], altitude: v[41], shake: v[42], slide: v.slice(44, 46), kind: v[46], deep: v[47], sun: v.slice(48, 51), low: v[54],
  tide: v[51], hole: v[52], transit: v[53], speed: v[55], hit: v[57], note: v[58], thrown: v[59], place: v[60], night: v[61], song: v[62], wrong: v[63],
  // what a hurt cost, the heat, how black it is, how fast the clock runs, how hard the engines work
  hurt: v[64], heat: v[65], veil: v[66], hurry: v[67], effort: v[68],
});

/** What the renderer wants to know of a frame that is `w` by `h`; `at` has the pixels to a point, the time and the number of the picture. */
export function sceneOf(s, w, h, { ratio, now, frame }) {
  const f = 1 / Math.tan((s.fov * Math.PI) / 360), at60 = s.age * 60, shaken = s.shake > 0.001 ? s.shake * 0.02 : 0;
  return {
    lens: [f / (w / h), f, s.aside[0] + shaken * Math.sin(at60 * 1.7), s.aside[1] + shaken * Math.sin(at60 * 2.3)], view: new Float32Array(s.view),
    time: s.age, tide: s.tide, density: s.density, dark: s.dark, terrain: s.tiles, ratio, now, frame,
    ground: s.scale > 0 ? { ship: s.ship, scale: s.scale, altitude: s.altitude, slide: s.slide, sun: s.sun } : null,
  };
}
