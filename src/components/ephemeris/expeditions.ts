import type { StorageLike } from './survey';

// The first three places lie along a channel through the mountain. The
// fourth is a field note from any of the roosts scattered around that planet.
export const expeditions = [
  {
    name: 'Cinder Sound',
    biome: 'Basalt · lava tubes',
    stops: [
      ['Kiln Towers', 'The chimneys are cold. Something below them is still casting bells.'],
      ['The Furnace', 'Seven molds, one empty. A trail of slag bends left beyond the tunnel.'],
      ['First Cast', 'The missing bell has no clapper. The wind supplies the note.'],
      [
        'Ember Nests',
        'The little ones follow the furnace vents. Each time they bank, a spark falls back into the fire.',
      ],
    ],
  },
  {
    name: 'The Sunken Dial',
    biome: 'Dunes · buried machinery',
    stops: [
      ['Needle Gate', 'Even at noon these needles throw a second shadow.'],
      ['Sand Clock', 'A dial under a mountain, counting in grains. Its long hand points right at the exit.'],
      ['Wind Stairs', 'A child has scratched a sunrise on every step. There are thousands.'],
      [
        'Sundial Spires',
        'One circuit of the tower takes exactly a minute. Even a broken clock has its keepers.',
      ],
    ],
  },
  {
    name: 'The Seed Library',
    biome: 'Islands · rain forest',
    stops: [
      ['Garden Canopy', 'The trees here all lean toward the dark. Their roots wind into the cliff.'],
      ['The Nursery', 'Tiny forests under glass, each with a sky of its own. The open jars face left.'],
      ['Wild Orchard', 'One seed made it out. Every tree on this shore is the same age.'],
      ['The Pollinators', 'The wing tips are dusted with yellow pollen. So are the windows of the nursery.'],
    ],
  },
  {
    name: 'The Blue Choir',
    biome: 'Glaciers · crystal caves',
    stops: [
      ['Tuning Forks', 'When the glacier moves, the tallest spires sing first.'],
      ['Ice Harp', 'There is a voice between the strings. The echo carries to the right of the far mouth.'],
      ['Frozen Wave', 'A message caught in the ice, waiting for someone to thaw it out. “We made it.”'],
      [
        'Glass Wings',
        'From below they look like cracks in the blue. The young learn to fly between the chords.',
      ],
    ],
  },
  {
    name: 'Storm Anchorage',
    biome: 'Cloud sea · floating docks',
    stops: [
      ['Mooring Masts', 'The mooring lines rise into the clouds. No two knots are alike.'],
      ['Dry Dock', 'Sails folded, hull patched. A line of lamps turns left out of the dock.'],
      ['The Last Ferry', 'Six empty berths. On the seventh pillow, a little packet of seeds.'],
      [
        'Cloud Harbors',
        'Someone built landing stages high above the docks. Only the smallest pairs of wings use them now.',
      ],
    ],
  },
  {
    name: 'Redwater',
    biome: 'Painted mesas · cliff dwellings',
    stops: [
      ['High Aqueduct', 'The canal is dry. The walls still bear the tide marks of an ocean.'],
      ['Lantern Gallery', 'Houses carved high above the waterline. The lit windows lead right at the exit.'],
      ['Rain Catchers', 'Every house has a bowl on its roof. Today one of them is full.'],
      ['The Rain Callers', 'A flock circles every cistern. The first drops of rain run along their backs.'],
    ],
  },
  {
    name: 'The Listening Sea',
    biome: 'Tidal isles · sea caves',
    stops: [
      ['Twin Lights', 'The two lamps flash in turn. Between them the tide flows under a mountain.'],
      ['Echo Chamber', 'A map of the sky hums in the salt air. Follow the buoys left beyond the far arch.'],
      ['Starwell', 'The lens is aimed down. On a still night the sea holds every star, twice.'],
      [
        'Tide Wings',
        'At low tide the whole flock lifts as one. Their tails trace the same curve as the rings above us.',
      ],
    ],
  },
] as const;

const turn = (type: number) => (type % 2 === 0 ? -1 : 1);
export const STOP_Z = [18, 1, -21] as const;
export const ROOST = STOP_Z.length;
export const PLACES = expeditions[0].stops.length;
export const ATLAS_SIZE = expeditions.length * PLACES;
export function channelX(type: number, z: number) {
  const t = Math.max(0, Math.min(1, (-z - 7) / 14));
  return turn(type) * 9 * t * t * (3 - 2 * t);
}

// A separate log for untimed exploration. No extra loop count, scan timer
// or dependency on the order in which the five signals were found.
export const atlasKey = (label: string) => `ephemeris.atlas.${label}`;
export function readAtlas(storage: StorageLike, label: string) {
  let raw: unknown;
  try {
    raw = JSON.parse(storage.getItem(atlasKey(label)) ?? '[]');
  } catch {
    raw = [];
  }
  return new Set<number>(
    Array.isArray(raw) ? raw.filter((n) => Number.isInteger(n) && n >= 0 && n < ATLAS_SIZE) : []
  );
}

export function saveAtlas(storage: StorageLike, label: string, visited: Set<number>) {
  try {
    storage.setItem(atlasKey(label), JSON.stringify([...visited]));
  } catch {
    // A blocked store still leaves the flight's in-memory atlas intact.
  }
}
