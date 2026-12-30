import hoppingBack from 'data/scenes/hopping-back.webp';
import hoppingBridge from 'data/scenes/hopping-bridge.webp';
import hoppingTree from 'data/scenes/hopping-tree.webp';
import hoppingTsuki from 'data/scenes/hopping-tsuki.webp';
import hoppingThumb from 'data/scenes/hopping-thumb.webp';
import hoppingUpright from 'data/scenes/hopping-upright.webp';
import frostBack from 'data/scenes/frost-back.webp';
import frostLedge from 'data/scenes/frost-ledge.webp';
import frostThumb from 'data/scenes/frost-thumb.webp';
import frostUpright from 'data/scenes/frost-upright.webp';
import starBack from 'data/scenes/star-back.webp';
import starWitch from 'data/scenes/star-witch.webp';
import starThumb from 'data/scenes/star-thumb.webp';
import starUpright from 'data/scenes/star-upright.webp';
import hoshiCardTall from 'data/scenes/hoshi-card-tall.webp';
import hoshiCard from 'data/scenes/hoshi-card.webp';
import hoshiHorizon from 'data/scenes/hoshi-horizon.webp';
import hoshiNight from 'data/scenes/hoshi-night.webp';
import hoshiPairTall from 'data/scenes/hoshi-pair-tall.webp';
import hoshiPair from 'data/scenes/hoshi-pair.webp';
import hoshiThumb from 'data/scenes/hoshi-thumb.webp';
import hoshiUpright from 'data/scenes/hoshi-upright.webp';
import ephBack from 'data/scenes/eph-back.webp';
import ephPlanet from 'data/scenes/eph-planet.webp';
import ephThumb from 'data/scenes/eph-thumb.webp';
import ephUpright from 'data/scenes/eph-upright.webp';
import murmurBack from 'data/scenes/murmur-back.webp';
import murmurBirds from 'data/scenes/murmur-birds.webp';
import murmurThumb from 'data/scenes/murmur-thumb.webp';
import murmurUpright from 'data/scenes/murmur-upright.webp';
import tunnelCage from 'data/scenes/tunnel-cage.webp';
import tunnelFar from 'data/scenes/tunnel-far.webp';
import tunnelGate from 'data/scenes/tunnel-gate.webp';
import tunnelShip from 'data/scenes/tunnel-ship.webp';
import tunnelThumb from 'data/scenes/tunnel-thumb.webp';
import tunnelUpright from 'data/scenes/tunnel-upright.webp';
import isuzuBack from 'data/scenes/isuzu-back.webp';
import isuzuThumb from 'data/scenes/isuzu-thumb.webp';
import isuzuUpright from 'data/scenes/isuzu-upright.webp';
import makerBack from 'data/scenes/maker-back.webp';
import makerLevel from 'data/scenes/maker-level.webp';
import makerTsuki from 'data/scenes/maker-tsuki.webp';
import makerThumb from 'data/scenes/maker-thumb.webp';
import makerUpright from 'data/scenes/maker-upright.webp';
import hoppingPlay from 'data/scenes/hopping-play.webm';
import hoppingPoster from 'data/scenes/hopping-play.webp';
import frostPlay from 'data/scenes/frost-play.mp4';
import frostPoster from 'data/scenes/frost-play.webp';
import starPlay from 'data/scenes/star-play.mp4';
import starPoster from 'data/scenes/star-play.webp';

/**
 * Where a cut-out stands: `x` percent across the scene plus `dx` percent of
 * its height, `y` percent of the height above the water, and `h` percent tall.
 */
export interface Spot {
  x: number;
  dx?: number;
  y: number;
  h: number;
}

/**
 * The place on a phone, where the scene fills the screen. A painting takes a
 * focal point in percent and an enlargement. A cut-out takes `x` in percent
 * and the rest in units: about a hundredth of the picture's height, but never
 * so much that it no longer fits beside the edges or under the title.
 */
export interface PhoneSpot {
  x?: number;
  dx?: number;
  y?: number;
  h?: number;
  zoom?: number;
  /**
   * The part of a painting's width that has to be in view, in percent. On a
   * very tall screen the painting then ends lower, and its top fades out.
   */
  fit?: number;
  /** Other art, composed for an upright screen. */
  art?: { src: string; width: number; height: number };
}

export interface Layer {
  src: string;
  width: number;
  height: number;
  /** How far it moves when the camera does: 0 is the sky, 1 is right in front. */
  depth: number;
  /** A painting that fills the scene: its focal point in percent, on wide and tall screens. */
  cover?: {
    wide: [number, number];
    tall: [number, number];
    /** Where it begins on a wide screen, in percent, to leave room for the title. */
    from?: number;
  };
  wide?: Spot;
  tall?: Spot;
  phone?: PhoneSpot;
  /** Hovers slightly while the scene is still. */
  hover?: boolean;
}

export interface Project {
  slug: string;
  aliases?: string[];
  name: string;
  /** One line under the name, where the picture does not say it. */
  line?: string;
  /** A typeface of its own for the name (cinema.css). */
  font?: 'fredoka';
  link: {
    label: 'Play demo' | 'Play game' | 'Visit site' | 'Google Play';
    href: string;
  };
  scene: {
    alt: string;
    /** The whole scene, small: for the reel, the reflection, and until the layers have loaded. */
    thumb: string;
    /** The same for a phone. */
    poster: string;
    /** Where the small picture is cut on a phone, in percent. */
    focus: number;
    /** Behind everything, and on the way into a game of this site. */
    color: string;
    layers: Layer[];
  };
  clip?: { src: string; poster: string; width: number; height: number };
}

// Reel order.
export const projects: Project[] = [
  {
    slug: 'hopping-home',
    aliases: ['featured'],
    name: 'Hopping Home',
    line: 'Climb to the moon with Tsuki and her mochi mallet.',
    // The two web games live outside this deployment, even on the production domain.
    link: {
      label: 'Play demo',
      href: 'https://grossi.tech/arcade/hopping-home/',
    },
    scene: {
      alt: 'Tsuki stands on a vermilion bridge under falling cherry blossoms.',
      thumb: hoppingThumb,
      poster: hoppingUpright,
      focus: 72,
      color: '#57406b',
      layers: [
        {
          src: hoppingBack,
          width: 1920,
          height: 1040,
          depth: 0,
          cover: { wide: [40, 100], tall: [84, 100] },
          phone: { x: 78, y: 100 },
        },
        {
          src: hoppingTree,
          width: 880,
          height: 720,
          depth: 0.3,
          wide: { x: 100, dx: -14, y: 24, h: 92 },
          tall: { x: 100, dx: -2, y: 46, h: 58 },
          phone: { x: 100, dx: 6, y: 23, h: 74 },
        },
        {
          src: hoppingBridge,
          width: 1500,
          height: 491,
          depth: 0.5,
          wide: { x: 72, y: -17, h: 50 },
          tall: { x: 58, y: -10, h: 36 },
          phone: { x: 56, y: -11, h: 40 },
        },
        {
          src: hoppingTsuki,
          width: 368,
          height: 492,
          depth: 0.62,
          wide: { x: 72, dx: 4, y: 17.5, h: 68 },
          tall: { x: 56, dx: 2, y: 14.4, h: 56 },
          phone: { x: 58, y: 16, h: 56 },
        },
      ],
    },
    clip: { src: hoppingPlay, poster: hoppingPoster, width: 1120, height: 630 },
  },
  {
    slug: 'frostwake',
    name: 'Frostwake',
    line: 'Hunt monsters across a frozen world, alone or with friends.',
    link: { label: 'Play game', href: 'https://grossi.tech/arcade/skull/' },
    scene: {
      alt: 'A sorcerer looks across an icy fjord toward a torchlit palace.',
      thumb: frostThumb,
      poster: frostUpright,
      focus: 66,
      color: '#12304f',
      layers: [
        {
          src: frostBack,
          width: 2048,
          height: 1000,
          depth: 0,
          cover: { wide: [100, 78], tall: [71, 70] },
          phone: { x: 69.6, y: 0, zoom: 1.08 },
        },
        {
          src: frostLedge,
          width: 2048,
          height: 1000,
          depth: 0.4,
          cover: { wide: [100, 78], tall: [62, 70] },
          phone: { x: 69.6, y: 0, zoom: 1.08 },
        },
      ],
    },
    clip: { src: frostPlay, poster: frostPoster, width: 1024, height: 576 },
  },
  {
    slug: 'star-survival',
    name: 'Star Survival',
    line: 'Dodge the horde. Your spells fire on their own.',
    link: {
      label: 'Google Play',
      href: 'https://play.google.com/store/apps/details?id=net.jp.hoshilabs.starsurvival',
    },
    scene: {
      alt: 'A witch hovers among the stars, a golden spiral rising from her spellbook.',
      thumb: starThumb,
      poster: starUpright,
      focus: 74,
      color: '#0f1038',
      layers: [
        {
          src: starBack,
          width: 1840,
          height: 1040,
          depth: 0,
          cover: { wide: [100, 60], tall: [82, 60] },
          phone: { x: 82, y: 60 },
        },
        {
          src: starWitch,
          width: 720,
          height: 957,
          depth: 0.6,
          hover: true,
          wide: { x: 72, y: 3, h: 93 },
          tall: { x: 52, y: 6, h: 82 },
          phone: { x: 50, y: 3, h: 73 },
        },
      ],
    },
    clip: { src: starPlay, poster: starPoster, width: 540, height: 960 },
  },
  {
    slug: 'hoshi-labs',
    name: 'Hoshi Labs',
    font: 'fredoka',
    link: { label: 'Visit site', href: 'https://hoshilabs.jp.net/en/' },
    scene: {
      alt: 'Tsuki and the little witch burst out of a glowing gold card above a cream planet.',
      thumb: hoshiThumb,
      poster: hoshiUpright,
      focus: 78,
      color: '#1b1640',
      layers: [
        {
          src: hoshiNight,
          width: 1920,
          height: 1040,
          depth: 0,
          cover: { wide: [50, 0], tall: [74, 0] },
          phone: { x: 70, y: 0 },
        },
        {
          src: hoshiHorizon,
          width: 2400,
          height: 420,
          depth: 0.2,
          wide: { x: 75, y: -22, h: 46 },
          tall: { x: 50, y: -16, h: 44 },
          phone: { x: 50, y: -25, h: 46 },
        },
        // The two of them lean out of the card: same place, a little nearer.
        {
          src: hoshiCard,
          width: 1472,
          height: 992,
          depth: 0.4,
          wide: { x: 100, dx: -53.5, y: 5, h: 81 },
          tall: { x: 50, y: 20, h: 61 },
          phone: {
            x: 50,
            y: 12.3,
            h: 76.8,
            art: { src: hoshiCardTall, width: 992, height: 1152 },
          },
        },
        {
          src: hoshiPair,
          width: 1472,
          height: 992,
          depth: 0.47,
          wide: { x: 100, dx: -53.5, y: 5, h: 81 },
          tall: { x: 50, y: 20, h: 61 },
          phone: {
            x: 50,
            y: 12.3,
            h: 76.8,
            art: { src: hoshiPairTall, width: 992, height: 1152 },
          },
        },
      ],
    },
  },
  {
    slug: 'ephemeris',
    aliases: ['arcade'],
    name: 'EPHEMERIS',
    line: 'Follow five signals across a solar system before dark.',
    link: { label: 'Play game', href: '/arcade/ephemeris/index.html' },
    scene: {
      alt: 'A ringed planet turns in front of a blue and copper nebula.',
      thumb: ephThumb,
      poster: ephUpright,
      focus: 74,
      color: '#040c17',
      layers: [
        {
          src: ephBack,
          width: 1600,
          height: 900,
          depth: 0,
          cover: { wide: [50, 40], tall: [30, 40] },
          phone: { x: 30, y: 40 },
        },
        {
          src: ephPlanet,
          width: 1130,
          height: 800,
          depth: 0.55,
          wide: { x: 73, y: -8, h: 104 },
          tall: { x: 52, dx: -4, y: -3, h: 78 },
          phone: { x: 56, dx: -16, y: -12, h: 80 },
        },
      ],
    },
  },
  {
    slug: 'murmur',
    name: 'MURMUR',
    line: 'Brush past swallows along the coast to grow your flock.',
    link: { label: 'Play game', href: '/arcade/murmur/index.html' },
    scene: {
      alt: 'A flock of swallows crosses a golden bay at dusk.',
      thumb: murmurThumb,
      poster: murmurUpright,
      focus: 66,
      color: '#10293a',
      layers: [
        {
          src: murmurBack,
          width: 1920,
          height: 1000,
          depth: 0,
          cover: { wide: [52, 52], tall: [68, 60] },
          phone: { x: 68, y: 60 },
        },
        {
          src: murmurBirds,
          width: 838,
          height: 384,
          depth: 0.6,
          hover: true,
          wide: { x: 57, y: 9, h: 48 },
          tall: { x: 46, y: 15, h: 40 },
          phone: { x: 50, y: 8, h: 44 },
        },
      ],
    },
  },
  {
    slug: 'hypertunnel',
    name: 'HYPERTUNNEL',
    line: 'Steer through the gaps as the tunnel speeds up.',
    link: { label: 'Play game', href: '/arcade/tunnel/index.html' },
    scene: {
      alt: 'A white ship approaches a gap in a wireframe tunnel.',
      thumb: tunnelThumb,
      poster: tunnelUpright,
      focus: 70,
      color: '#010d12',
      layers: [
        {
          src: tunnelCage,
          width: 1600,
          height: 1600,
          depth: 0.06,
          wide: { x: 79, y: -62, h: 226 },
          tall: { x: 50, y: -33, h: 176 },
          phone: { x: 50, y: -42, h: 160 },
        },
        {
          src: tunnelFar,
          width: 156,
          height: 156,
          depth: 0.16,
          wide: { x: 79, y: 40, h: 22 },
          tall: { x: 50, y: 46.4, h: 17.1 },
          phone: { x: 50, y: 30.2, h: 15.6 },
        },
        {
          src: tunnelGate,
          width: 886,
          height: 885,
          depth: 0.45,
          wide: { x: 79, y: 7, h: 88 },
          tall: { x: 50, y: 19, h: 72 },
          phone: { x: 50, y: 5.4, h: 65 },
        },
        {
          src: tunnelShip,
          width: 490,
          height: 156,
          depth: 0.8,
          hover: true,
          wide: { x: 79, y: 8, h: 11 },
          tall: { x: 50, y: 18, h: 10 },
          phone: { x: 50, y: 4, h: 11 },
        },
      ],
    },
  },
  {
    slug: 'isuzu',
    aliases: ['web-and-apps', 'isuzu-portfolio'],
    name: 'isuZu portfolio',
    line: 'An illustrator’s gallery in Japanese and English.',
    link: { label: 'Visit site', href: 'https://isuzu.work/' },
    scene: {
      alt: 'Two girls with pointed ears carry a basket of vegetables in an illustration by isuZu.',
      thumb: isuzuThumb,
      poster: isuzuUpright,
      focus: 94,
      color: '#0d211b',
      layers: [
        {
          src: isuzuBack,
          width: 1480,
          height: 1046,
          depth: 0,
          cover: { wide: [100, 30], tall: [68, 42], from: 27 },
          phone: { x: 69, y: 100, fit: 47.5 },
        },
      ],
    },
  },
  {
    slug: 'hopping-home-maker',
    name: 'Hopping Home Maker',
    link: {
      label: 'Visit site',
      href: 'https://hoppinghomemaker.grossi.tech/',
    },
    scene: {
      alt: 'A level being built: Tsuki waits at the start while a red gate is placed over a pond, with the goal flag on a cliff.',
      thumb: makerThumb,
      poster: makerUpright,
      focus: 78,
      color: '#8a9c93',
      layers: [
        {
          src: makerBack,
          width: 1700,
          height: 956,
          depth: 0,
          cover: { wide: [50, 40], tall: [50, 40] },
          phone: { x: 50, y: 40 },
        },
        // Tsuki stands on the level's ground: both hang on the same point.
        {
          src: makerLevel,
          width: 2304,
          height: 835,
          depth: 0.42,
          wide: { x: 56.5, dx: 6.9, y: -3, h: 80 },
          tall: { x: 50, dx: -24, y: -3, h: 71 },
          phone: { x: 33, dx: -15.5, y: -7, h: 66.5 },
        },
        {
          src: makerTsuki,
          width: 346,
          height: 420,
          depth: 0.44,
          wide: { x: 56.5, y: 25.2, h: 26 },
          tall: { x: 50, dx: -29.4, y: 21.9, h: 22 },
          phone: { x: 33, y: 34.6, h: 27 },
        },
      ],
    },
  },
];
