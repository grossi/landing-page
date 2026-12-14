// One entry per public project. Gallery images use the sites' own key art
// and screenshots. The featured illustration uses the demo's Tsuki renders.
//
// Rules (data/projects.test.ts enforces them):
// - An entry is a name, a kind, one line of at most 12 words, one link and
//   an optional image. Nothing else: no descriptions, tech lists or status.
// - No public link, no entry. Links are public https URLs or in-site paths.
// - A repo is linked only after `gh repo view <repo> --json visibility`
//   says PUBLIC; a store listing only once it is public.

import emberwatchLarge from 'data/images/emberwatch-1280.webp';
import emberwatchSmall from 'data/images/emberwatch-640.webp';
import hoppingHomeLarge from 'data/images/showcase/hopping-home-1280.webp';
import hoppingHomeSmall from 'data/images/showcase/hopping-home-640.webp';
import hoshiLabsLarge from 'data/images/showcase/hoshi-labs-1280.webp';
import hoshiLabsSmall from 'data/images/showcase/hoshi-labs-640.webp';
import isuzuLarge from 'data/images/isuzu-portfolio-1280.webp';
import isuzuSmall from 'data/images/isuzu-portfolio-640.webp';
import mossmageLarge from 'data/images/mossmage-1280.webp';
import mossmageSmall from 'data/images/mossmage-640.webp';
import starSurvivalLarge from 'data/images/showcase/star-survival-1280.webp';
import starSurvivalSmall from 'data/images/showcase/star-survival-640.webp';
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

export const hoppingHome = {
  slug: 'hopping-home',
  name: 'Hopping Home',
  kind: 'demo',
  line: 'Climb to the moon with Tsuki and her mochi mallet.',
  // Vercel serves the demo from a separate project, even on the production domain.
  link: { label: 'PLAY', href: 'https://grossi.tech/arcade/hopping-home/' },
  image: screenshot(
    'Tsuki in her Moon Rabbit outfit on a crystal ledge under a golden moon.',
    hoppingHomeLarge,
    hoppingHomeSmall,
  ),
} satisfies Project;

export const featuredGroup = {
  id: 'featured',
  title: 'Featured',
  projects: [hoppingHome],
} satisfies ProjectGroup;

export const galleryGroups: ProjectGroup[] = [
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
        slug: 'star-survival',
        name: 'Star Survival',
        kind: 'game',
        line: 'Dodge the horde. Your spells fire on their own.',
        link: {
          label: 'GET',
          href: 'https://play.google.com/store/apps/details?id=net.jp.hoshilabs.starsurvival',
        },
        image: screenshot(
          "A purple-haired witch holds a crystal staff beside the Star Survival logo.",
          starSurvivalLarge,
          starSurvivalSmall,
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
        slug: 'emberwatch',
        name: 'Emberwatch',
        kind: 'demo',
        line: 'Turn-based squad tactics on a grid.',
        link: { label: 'PLAY', href: 'https://game-prototypes-omega.vercel.app/games/02_emberwatch/' },
        image: screenshot(
          'Emberwatch being played: three heroes on the left of a stone and grass grid, ice creatures on the right.',
          emberwatchLarge,
          emberwatchSmall,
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

export const projectGroups: ProjectGroup[] = [featuredGroup, ...galleryGroups];

/** Every entry, in page order. */
export const projects: Project[] = projectGroups.flatMap((group) => group.projects);
