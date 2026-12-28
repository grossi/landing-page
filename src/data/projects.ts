// Move an entry between groups to feature or unfeature it. The order here is
// the reel order. Group ids and slugs double as incoming fragment links.
import bridge from 'data/scenes/bridge.webp';
import palace from 'data/scenes/palace.webp';
import firstLight from 'data/scenes/first-light.webp';
import gate from 'data/scenes/gate.webp';
import tsuki from 'data/scenes/tsuki.webp';
import hoppingFootage from 'data/scenes/hopping-home.webm';
import fjord from 'data/scenes/fjord.webp';
import sorcerer from 'data/scenes/sorcerer.webp';
import frostFootage from 'data/scenes/frostwake.mp4';
import sunrise from 'data/scenes/sunrise.webp';
import witch from 'data/scenes/witch.webp';
import starFootage from 'data/scenes/star-survival.mp4';
import studio from 'data/scenes/studio.webp';
import twilight from 'data/images/showcase/hoshi-labs-640.webp';
import isuzuLarge from 'data/images/isuzu-portfolio-1280.webp';
import isuzuSmall from 'data/images/isuzu-portfolio-640.webp';
import maker from 'data/images/maker.webp';
import { arcadeGames } from 'data/demos';
import { screenshot, still, type ProjectGroup, type Project } from 'data/types';

export type {
  ImageFile,
  LinkLabel,
  Project,
  ProjectGroup,
  ProjectImage,
  ProjectKind,
  ProjectLink,
} from 'data/types';

const hoppingHome: Project = {
  slug: 'hopping-home',
  name: 'Hopping Home',
  kind: 'demo',
  line: 'Climb to the moon with Tsuki and her mochi mallet.',
  // Vercel serves the demo from a separate project, even on the production domain.
  link: { label: 'PLAY', href: 'https://grossi.tech/arcade/hopping-home/' },
  scene: {
    art: bridge,
    alt: 'Tsuki stands on a vermilion bridge under falling cherry blossoms.',
    cutout: tsuki,
    reel: gate,
    clip: hoppingFootage,
    focus: [60, 72],
  },
};

const frostwake: Project = {
  slug: 'frostwake',
  name: 'Frostwake',
  kind: 'game',
  line: 'Hunt monsters across a frozen world, alone or with friends.',
  link: { label: 'PLAY', href: 'https://grossi.tech/arcade/skull/' },
  scene: {
    art: fjord,
    alt: 'A sorcerer looks across an icy fjord toward a torchlit palace.',
    cutout: sorcerer,
    reel: palace,
    clip: frostFootage,
    focus: [48, 67],
  },
};

const starSurvival: Project = {
  slug: 'star-survival',
  name: 'Star Survival',
  kind: 'game',
  line: 'Dodge the horde. Your spells fire on their own.',
  link: {
    label: 'GET',
    href: 'https://play.google.com/store/apps/details?id=net.jp.hoshilabs.starsurvival',
  },
  scene: {
    art: sunrise,
    alt: 'A witch scatters stars from her staff above a glowing sunrise.',
    cutout: witch,
    reel: firstLight,
    clip: starFootage,
    focus: [66, 80],
  },
};


const hoshiLabs: Project = {
  slug: 'hoshi-labs',
  name: 'Hoshi Labs',
  kind: 'site',
  line: 'My one-person game studio in Japan.',
  link: { label: 'VISIT', href: 'https://hoshilabs.jp.net/en/' },
  scene: {
    art: studio,
    alt: 'A rabbit, a witch and a band of adventurers in the snow at sunrise.',
    cutout: '/star.svg',
    reel: twilight,
    focus: [60, 67],
  },
};

const isuzu: Project = {
  slug: 'isuzu',
  name: 'isuZu portfolio',
  kind: 'site',
  line: 'An illustrator’s gallery in Japanese and English.',
  link: { label: 'VISIT', href: 'https://isuzu.work/' },
  image: screenshot(
    'Two girls with pointed ears carry a basket of vegetables in an illustration by isuZu.',
    isuzuLarge,
    isuzuSmall,
  ),
};

const hoppingHomeMaker: Project = {
  slug: 'hopping-home-maker',
  name: 'Hopping Home Maker',
  kind: 'site',
  line: 'Play levels other people made, or make your own.',
  link: { label: 'VISIT', href: 'https://hoppinghomemaker.grossi.tech/' },
  image: still('Cherry blossoms frame a red bridge over a quiet lake.', maker, 1520, 697),
};

export const featuredGroup: ProjectGroup = {
  id: 'featured',
  title: 'Featured',
  projects: [hoppingHome, frostwake, starSurvival, hoshiLabs],
};

export const projectGroups: ProjectGroup[] = [
  featuredGroup,
  { id: 'arcade', title: 'Arcade', projects: arcadeGames },
  { id: 'web-and-apps', title: 'Web and apps', projects: [isuzu, hoppingHomeMaker] },
];

export const projects = projectGroups.flatMap((group) => group.projects);
