// What the module and the page tell each other by position. The other half is Blood:
// a draw in src/draw.blood, programs and meshes in src/world.blood, tiles in
// src/tiles.blood, models in src/kit.blood. tests/arcade/ephemerisLayout.test.ts
// compares the two. Nothing is imported here, so that Node reads it as well.

/** A draw is so many floats. After its head comes what its program is told, then the world's signals. */
export const STRIDE = 112, SIGNALS = 80, MOST_DRAWS = 900;
/** Where in a draw its head has what: `d[at + HEAD.mesh]`. */
export const HEAD = { program: 0, mesh: 1, mode: 2, blend: 3, cull: 4, size: 5, list: 6, count: 7, model: 8, place: 20, color: 24, alpha: 27 };
/** Where the rest of a draw starts, whatever it means to its program. */
export const EXTRA = 28;
const told = (places) => Object.fromEntries(Object.entries(places).map(([name, at]) => [name, EXTRA + at]));
/** What the draws of a planet are told, from its ground to what stands on it. */
export const PLANET = told({ kind: 0, seed: 1, radius: 2, unit: 3, altitude: 4, skyUp: 5, lampPosition: 8, shipAt: 8, lampDirection: 11, stretch: 14, level: 15, stuff: 16, under: 17, anchor: 18,
  tiled: 21, tag: 22, sunWide: 23, eyeAt: 24, sunDirection: 28, shipDir: 31, stands: 31, minWidth: 34, span: 34, params: 36, addGlow: 36, swims: 37, thins: 39, foots: 27 });
/** What the draw of a black hole is told. */
export const EYELET = told({ radius: 0, reach: 1, within: 6, sky: 8, across: 32, over: 45, grown: 46 });

/** A tile of ground: its points, the seams to its neighbours, and how many there may be. */
export const TILE_FLOATS = 1859, TILE_INDEX = 864, TILE_SLOTS = 900;
/** Meshes the page has to know: the ship's hull, the ground's tiles, and those that come afresh every frame. */
export const MESH = { HULL: 19, TERRAIN: 28, DUST: 23, DOTS: 24, WAKE: 41, FIRE: 42, MIST: 43, STEAM: 45, ASH: 46, SPARKS: 47, LINES: 48, ASH_TWO: 49, PIECES: 1900000 };
/** From PIECES on there may be so many lists, of what the rings near by are made of: these come afresh as well. */
export const PIECE_ROOM = 1000;
/** Models of the worlds have ids from FIRST on, ROOM of them to a kind of world. */
export const KIT = { FIRST: 2000000, ROOM: 2048 };

/** Programs. From GROUND to MOTES each kind of world has its own; from EFFECT + 1 on, its effects. */
export const PROGRAM = { GLOW: 3, POINTS: 4, DOTS: 5, SKY: 6, STARS: 7, GROUND: 8, FLOOD: 9, AIR: 10, RINGS: 11, STAR: 12, MOON: 13, WEATHER: 14, CLOUDS: 15, SCENERY: 16, MOTES: 17, HOLE: 18,
  ROCK: 20, SLAB: 21, CRAFT: 22, NEBULA: 23, TAIL: 24, BEAM: 25, FLARE: 26, HAZE: 28, WHIRL: 29, SHIP: 30, PLUME: 31, STREAM: 32, CORONA: 33, JAR: 34, PIECE: 35, PUFFS: 40, HUSH: 41, EFFECT: 100 };
