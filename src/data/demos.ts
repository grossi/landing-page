import ephemeris from 'data/images/ephemeris.webp';
import murmur from 'data/images/murmur.jpg';
import hypertunnel from 'data/images/hypertunnel.webp';
import { still, type Project } from 'data/types';

export const arcadeGames: Project[] = [
  {
    slug: 'ephemeris',
    name: 'EPHEMERIS',
    kind: 'game',
    line: 'Explore a small solar system by sight and sound.',
    link: { label: 'PLAY', href: '/ephemeris' },
    image: still('A spacecraft flies above turquoise water toward a shaft of light.', ephemeris, 640, 400),
  },
  {
    slug: 'murmur',
    name: 'MURMUR',
    kind: 'game',
    line: 'Lead a flock of swallows along the coast.',
    link: { label: 'PLAY', href: '/arcade/murmur/index.html' },
    image: still('A white swallow glides toward a flock over a river at sunset.', murmur, 640, 400),
  },
  {
    slug: 'hypertunnel',
    name: 'HYPERTUNNEL',
    kind: 'game',
    line: 'Steer through the gaps as the tunnel speeds up.',
    link: { label: 'PLAY', href: '/arcade/tunnel/index.html' },
    image: still('A white ship approaches a gap in a wireframe tunnel.', hypertunnel, 960, 600),
  },
];
