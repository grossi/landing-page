import bridge from 'data/scenes/bridge.webp';
import blossoms from 'data/scenes/blossoms.webp';
import tsuki from 'data/scenes/tsuki.webp';
import hoppingFootage from 'data/scenes/hopping-home.webm';
import fjord from 'data/scenes/fjord.webp';
import palace from 'data/scenes/palace.webp';
import sorcerer from 'data/scenes/sorcerer.webp';
import frostFootage from 'data/scenes/frostwake.mp4';
import spellbook from 'data/scenes/spellbook.webp';
import cosmos from 'data/scenes/cosmos.webp';
import witch from 'data/scenes/witch.webp';
import starFootage from 'data/scenes/star-survival.mp4';
import studio from 'data/scenes/studio.webp';
import mountain from 'data/scenes/mountain.webp';
import ephemeris from 'data/images/ephemeris.webp';
import murmur from 'data/images/murmur.webp';
import hypertunnel from 'data/images/hypertunnel.webp';
import isuzuLarge from 'data/images/isuzu-portfolio-1280.webp';
import isuzuSmall from 'data/images/isuzu-portfolio-640.webp';
import maker from 'data/images/maker.webp';

export interface Project {
  slug: string;
  aliases?: string[];
  name: string;
  line: string;
  link: {
    label: 'Play demo' | 'Play game' | 'Visit site' | 'Google Play';
    href: string;
  };
  featured?: boolean;
  image: {
    src: string;
    width: number;
    height: number;
    alt: string;
    thumbnail?: string;
    cutout?: string;
    /** Horizontal focal point on wide and tall screens, in percent. */
    focus?: [number, number];
  };
  clip?: string;
}

// Reel order. Set featured to fill the screen with the image. A separate
// thumbnail and transparent subject are optional for any entry.
export const projects: Project[] = [
  {
    slug: 'hopping-home',
    aliases: ['featured'],
    name: 'Hopping Home',
    line: 'Climb to the moon with Tsuki and her mochi mallet.',
    // The two web games live outside this deployment, even on the production domain.
    link: { label: 'Play demo', href: 'https://grossi.tech/arcade/hopping-home/' },
    featured: true,
    image: {
      src: bridge,
      width: 1920,
      height: 1056,
      alt: 'Tsuki stands on a vermilion bridge under falling cherry blossoms.',
      thumbnail: blossoms,
      cutout: tsuki,
      focus: [60, 72],
    },
    clip: hoppingFootage,
  },
  {
    slug: 'frostwake',
    name: 'Frostwake',
    line: 'Hunt monsters across a frozen world, alone or with friends.',
    link: { label: 'Play game', href: 'https://grossi.tech/arcade/skull/' },
    featured: true,
    image: {
      src: fjord,
      width: 1024,
      height: 500,
      alt: 'A sorcerer looks across an icy fjord toward a torchlit palace.',
      thumbnail: palace,
      cutout: sorcerer,
      focus: [48, 67],
    },
    clip: frostFootage,
  },
  {
    slug: 'star-survival',
    name: 'Star Survival',
    line: 'Dodge the horde. Your spells fire on their own.',
    link: {
      label: 'Google Play',
      href: 'https://play.google.com/store/apps/details?id=net.jp.hoshilabs.starsurvival',
    },
    featured: true,
    image: {
      src: spellbook,
      width: 2130,
      height: 1200,
      alt: 'A golden spiral of light rises from a witch’s spellbook against a starry sky.',
      thumbnail: cosmos,
      cutout: witch,
      focus: [68, 82],
    },
    clip: starFootage,
  },
  {
    slug: 'hoshi-labs',
    name: 'Hoshi Labs',
    line: 'My one-person game studio in Japan.',
    link: { label: 'Visit site', href: 'https://hoshilabs.jp.net/en/' },
    featured: true,
    image: {
      src: studio,
      width: 1802,
      height: 1040,
      alt: 'The gold and cream Hoshi stars shine above a mountain at twilight.',
      thumbnail: mountain,
      cutout: '/star.svg',
      focus: [68, 78],
    },
  },
  {
    slug: 'ephemeris',
    aliases: ['arcade'],
    name: 'EPHEMERIS',
    line: 'Follow five signals across a solar system before dark.',
    link: { label: 'Play game', href: '/ephemeris' },
    image: {
      src: ephemeris,
      width: 1280,
      height: 800,
      alt: 'A small ship flies between two planets above a sweep of golden rings.',
    },
  },
  {
    slug: 'murmur',
    name: 'MURMUR',
    line: 'Brush past swallows along the coast to grow your flock.',
    link: { label: 'Play game', href: '/arcade/murmur/index.html' },
    image: {
      src: murmur,
      width: 1280,
      height: 800,
      alt: 'A flock of swallows crosses a golden bay at dusk.',
    },
  },
  {
    slug: 'hypertunnel',
    name: 'HYPERTUNNEL',
    line: 'Steer through the gaps as the tunnel speeds up.',
    link: { label: 'Play game', href: '/arcade/tunnel/index.html' },
    image: {
      src: hypertunnel,
      width: 1280,
      height: 800,
      alt: 'A white ship approaches a gap in a wireframe tunnel.',
    },
  },
  {
    slug: 'isuzu',
    aliases: ['web-and-apps', 'isuzu-portfolio'],
    name: 'isuZu portfolio',
    line: 'An illustrator’s gallery in Japanese and English.',
    link: { label: 'Visit site', href: 'https://isuzu.work/' },
    image: {
      src: isuzuLarge,
      width: 1280,
      height: 800,
      alt: 'Two girls with pointed ears carry a basket of vegetables in an illustration by isuZu.',
      thumbnail: isuzuSmall,
    },
  },
  {
    slug: 'hopping-home-maker',
    name: 'Hopping Home Maker',
    line: 'Build your own levels or try someone else’s.',
    link: { label: 'Visit site', href: 'https://hoppinghomemaker.grossi.tech/' },
    image: {
      src: maker,
      width: 1520,
      height: 697,
      alt: 'Cherry blossoms frame a red bridge over a quiet lake.',
    },
  },
];
