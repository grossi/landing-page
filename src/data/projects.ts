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
import hoshiLabsLarge from 'data/images/showcase/hoshi-labs-1280.webp';
import hoshiLabsSmall from 'data/images/showcase/hoshi-labs-640.webp';
import isuzuLarge from 'data/images/isuzu-portfolio-1280.webp';
import isuzuSmall from 'data/images/isuzu-portfolio-640.webp';
import mossmageLarge from 'data/images/mossmage-1280.webp';
import mossmageSmall from 'data/images/mossmage-640.webp';
import tactiaLarge from 'data/images/showcase/tactia-pocket-1280.webp';
import tactiaSmall from 'data/images/showcase/tactia-pocket-640.webp';
import tsukikageLarge from 'data/images/tsukikage-1280.webp';
import tsukikageSmall from 'data/images/tsukikage-640.webp';
import { arcadeGames } from 'data/demos';
import { screenshot, type ProjectGroup, type Project } from 'data/types';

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

export const featuredGroup = {
  id: 'featured',
  title: 'Featured',
  projects: [hoppingHome, frostwake, starSurvival],
} satisfies ProjectGroup;

const otherGroups: ProjectGroup[] = [
  {
    id: 'hoshi-labs',
    title: 'Hoshi Labs',
    projects: [
      {
        slug: 'hoshi-labs',
        name: 'Hoshi Labs',
        kind: 'site',
        line: 'My one-person game studio in Japan.',
        link: { label: 'VISIT', href: 'https://hoshilabs.jp.net/en/' },
        image: screenshot(
          'The Hoshi Labs star above a snowy mountain and pine forests at dusk.',
          hoshiLabsLarge,
          hoshiLabsSmall,
        ),
      },
      {
        slug: 'tactia-pocket',
        name: 'Tactia Pocket',
        kind: 'game',
        line: 'Lead a dungeon raid, one turn at a time.',
        link: { label: 'VISIT', href: 'https://hoshilabs.jp.net/en/games/tactia-pocket/' },
        image: screenshot(
          "Heroes face goblins and skeletons in a torchlit dungeon beneath the Tactia Pocket logo.",
          tactiaLarge,
          tactiaSmall,
        ),
      },
    ],
  },
  {
    id: 'prototypes',
    title: 'Prototypes',
    projects: [
      {
        slug: 'mossmage',
        name: 'Mossmage',
        kind: 'demo',
        line: 'One mage. Five minutes against the swarm.',
        link: { label: 'PLAY', href: 'https://game-prototypes-omega.vercel.app/games/01_mossmage/' },
        image: screenshot(
          'Mossmage being played: a small mage in a sunlit forest clearing, firing spells at dark creatures closing in.',
          mossmageLarge,
          mossmageSmall,
        ),
      },
      {
        slug: 'tsukikage',
        name: 'Tsukikage',
        kind: 'demo',
        line: 'Run, jump and dash across moonlit platforms.',
        link: { label: 'PLAY', href: 'https://game-prototypes-omega.vercel.app/games/10_tsukikage/' },
        image: screenshot(
          'Tsukikage being played: a small figure on stone ledges under a full moon, with spikes and a star shard ahead.',
          tsukikageLarge,
          tsukikageSmall,
        ),
      },
    ],
  },
  {
    id: 'web-and-apps',
    title: 'Web and apps',
    projects: [
      {
        slug: 'isuzu-portfolio',
        name: 'isuZu portfolio',
        kind: 'site',
        line: "An illustrator’s gallery in Japanese and English.",
        link: { label: 'VISIT', href: 'https://isuzu.work/' },
        image: screenshot(
          "The isuZu portfolio's home page: a large illustration of two animal-eared girls with a basket of vegetables.",
          isuzuLarge,
          isuzuSmall,
        ),
      },
      {
        slug: 'fold-fix',
        name: 'FoldFix',
        kind: 'app',
        line: 'Switch screens on first-generation Pixel Folds with broken hinge sensors.',
        link: { label: 'SOURCE', href: 'https://github.com/grossi/fold-fix' },
      },
    ],
  },
  {
    id: 'arcade',
    title: 'Arcade',
    projects: arcadeGames,
  },
];

export const projectGroups: ProjectGroup[] = [featuredGroup, ...otherGroups];

/** Every entry, in page order. */
export const projects: Project[] = projectGroups.flatMap((group) => group.projects);
