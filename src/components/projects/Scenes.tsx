import {
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react';
import { projects, type Layer, type Project } from 'data/projects';
import {
  camera,
  follow,
  onPhone,
  PHONE,
  pose,
  redraw,
  shoreOf,
  smooth,
  view,
} from 'components/world/camera';
import { preloadOpening } from 'components/world/opening';
import type { Shore, Water } from 'components/world/water';
import { currentSlot, expectMore, useSlots } from './reel';
import './scenes.css';

/** The soft edge between two neighbouring scenes, as a share of the screen. */
export const FEATHER = 0.34;
const NEAR = 0.52;
const FAR = 0.1;

function place({ cover, wide, tall, phone, width, height }: Layer) {
  const style: Record<string, string | number> = { '--ratio': width / height };
  if (cover) {
    [style['--wx'], style['--wy']] = cover.wide;
    [style['--tx'], style['--ty']] = cover.tall;
    if (cover.from !== undefined) style['--from'] = cover.from;
  } else {
    for (const [name, spot] of [
      ['w', wide!],
      ['t', tall!],
    ] as const) {
      style[`--${name}x`] = spot.x;
      style[`--${name}d`] = spot.dx ?? 0;
      style[`--${name}y`] = spot.y;
      style[`--${name}h`] = spot.h;
    }
  }
  // Without a place of its own on a phone, a painting keeps the upright one.
  const own = phone ?? {};
  const [x, y] = cover?.tall ?? [0, 0];
  style['--px'] = own.x ?? x;
  style['--py'] = own.y ?? y;
  style['--pd'] = own.dx ?? 0;
  style['--ph'] = own.h ?? 0;
  style['--pz'] = own.zoom ?? 1;
  if (own.fit) style['--fit'] = own.fit;
  if (own.art) style['--pratio'] = own.art.width / own.art.height;
  return style as CSSProperties;
}

const upright = window.matchMedia(PHONE);
const onTurn = (tell: () => void) => {
  upright.addEventListener('change', tell);
  return () => upright.removeEventListener('change', tell);
};
/** With art of its own for a phone, a scene starts anew when the phone turns. */
const sceneKey = ({ slug, scene }: Project, phone: boolean) =>
  phone && scene.layers.some((layer) => layer.phone?.art)
    ? slug + '-upright'
    : slug;

function Scene({ project }: { project: Project }) {
  const { scene } = project;
  const [ready, setReady] = useState(false);
  const layers = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    let gone = false;
    // The small picture stands in until every layer can appear at once.
    const images = [...layers.current!.querySelectorAll('img')];
    if (images.every((image) => image.complete && image.naturalWidth)) {
      setReady(true);
      return;
    }
    let timer = 0;
    const load = () =>
      Promise.all(images.map((image) => image.decode())).then(
        () => !gone && setReady(true)
      );
    load().catch(() => {
      // One more try for what did not come. Without all of them the small
      // picture is the better one.
      timer = window.setTimeout(() => {
        for (const image of images)
          if (!image.naturalWidth) image.src = String(image.src);
        load().catch(() => {});
      }, 1500);
    });
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <div
      className="scene"
      data-scene={project.slug}
      data-ready={ready}
      style={{ background: scene.color }}
    >
      <picture>
        <source media={PHONE} srcSet={scene.poster} />
        <img
          className="scene-thumb"
          src={scene.thumb}
          alt=""
          style={{ '--focus': scene.focus + '%' } as CSSProperties}
        />
      </picture>
      <div
        className="scene-layers"
        ref={layers}
        role="img"
        aria-label={scene.alt}
      >
        {scene.layers.map((layer) => (
          <div
            key={layer.src}
            className={
              !layer.cover
                ? 'layer cut'
                : layer.cover.from === undefined
                  ? 'layer cover'
                  : 'layer cover aside'
            }
            data-depth={layer.depth}
            data-fit={layer.phone?.fit}
            style={place(layer)}
          >
            <picture>
              {layer.phone?.art && (
                <source media={PHONE} srcSet={layer.phone.art.src} />
              )}
              <img
                className={layer.hover ? 'hover' : undefined}
                src={layer.src}
                width={layer.width}
                height={layer.height}
                alt=""
                draggable={false}
              />
            </picture>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Width by height of the upright pictures. */
const POSTER = 390 / 692;
/** Where a scene's small picture lies on the screen, for its reflection. */
function boxOf(
  project: Project,
  width: number,
  shore: number,
  top: number,
  shift: number,
  phone: boolean
): Shore['box'] {
  if (phone) {
    // The upright picture stands on the water; what is too much is sky.
    const h = Math.max(shore, width / POSTER);
    const w = h * POSTER;
    return [(width - w) / 2 + shift, top + shore - h, w, h];
  }
  const ratio = 2.09;
  const w = Math.max(width, shore * ratio);
  const x = (width - w) * (project.scene.focus / 100);
  return [(w === width ? 0 : x) + shift, top, w, shore];
}

const small = new Map<string, HTMLImageElement>();
function thumb(src: string) {
  let image = small.get(src);
  if (!image) {
    image = new Image();
    image.src = src;
    image.onload = redraw;
    small.set(src, image);
  }
  return image;
}

const painted = new WeakMap<HTMLElement, number>();
function isPainted(frame: HTMLElement | undefined, now: number) {
  if (!frame) return false;
  if (!frame.querySelector('[data-ready="true"]')) {
    painted.delete(frame);
    return false;
  }
  if (!painted.has(frame)) painted.set(frame, now);
  return now - painted.get(frame)! > 700;
}

/** The far shore: the projects, seen by the camera while it looks up. */
export default function Scenes({
  water,
  ready,
  named,
}: {
  water: React.RefObject<Water | null>;
  ready: boolean;
  /** Whether the pictures are what the page is about. */
  named: boolean;
}) {
  const slots = useSlots();
  const phone = useSyncExternalStore(onTurn, () => upright.matches);
  const root = useRef<HTMLDivElement>(null);
  // Once asked for, the shore stays, out of sight above the pond.
  const [near, setNear] = useState(ready || camera.lift.target > 0);
  const frames = useRef(new Map<number, HTMLDivElement>());
  const current = useRef(slots);
  current.current = slots;

  useLayoutEffect(() => {
    if (ready) setNear(true);
    let calm = 0;
    return follow((_, now) => {
      const { width, height } = view();
      const phone = onPhone();
      const lift = camera.lift.value;
      if (camera.lift.target > 0) setNear(true);
      // Fetch the neighbours when the camera has arrived, not on the way.
      const still = camera.reel.resting && camera.lift.resting && lift === 1;
      if (!still) calm = 0;
      else if (!calm) calm = now;
      expectMore(still && now - calm > 90);
      if (still) {
        // React may not have caught up with the camera yet.
        const here = current.current.find(({ slot }) => slot === currentSlot());
        const project = here && projects[here.index];
        if (project?.link.href.startsWith('/')) preloadOpening(project.slug);
        for (const { index } of current.current)
          water.current?.warm(
            thumb(
              phone ? projects[index].scene.poster : projects[index].scene.thumb
            )
          );
      }
      const el = root.current;
      if (!el) {
        if (water.current) water.current.shore = { wipe: -1 };
        return;
      }
      const { drop } = pose(width, height);
      const shore = shoreOf(width, height);
      const push = camera.push.value;
      const lean = camera.lean.value;
      // Browsers paint what is on the screen, and painting takes a moment. So
      // a new scene first lies hidden under what is in front of it, the pond
      // or the current scene, and only then goes to where it waits.
      const under = !lift && !isPainted(frames.current.get(currentSlot()), now);
      el.style.transform = `translate3d(0, ${under ? 0 : Math.max(-shore, drop)}px, 0) scale(${1 + push * 0.3})`;
      el.style.setProperty(
        '--shade',
        String(smooth(0.72, 1, lift) * (1 - push))
      );

      const { value } = camera.reel;
      const soft = width * FEATHER;
      const shores: { d: number; shore: Shore }[] = [];
      for (const { slot, index } of current.current) {
        const frame = frames.current.get(slot);
        const d = slot - value;
        const seen = Math.abs(d) < 1;
        if (frame) {
          const side = seen ? 0 : Math.sign(d);
          frame.style.zIndex = String(
            side && !isPainted(frame, now) ? -1 : slot - current.current[0].slot
          );
          if (side) {
            const shift = isPainted(frame, now) ? side * (width + soft) : 0;
            frame.style.transform = `translate3d(${shift}px, 0, 0)`;
            (frame.firstElementChild as HTMLElement).style.transform = 'none';
          } else if (seen) {
            const wipe = Math.max(0, d) * (width + soft);
            const back = d * width * FAR;
            frame.style.transform = `translate3d(${wipe}px, 0, 0)`;
            (frame.firstElementChild as HTMLElement).style.transform =
              `translate3d(${back - wipe}px, 0, 0)`;
            for (const layer of frame.querySelectorAll<HTMLElement>('.layer')) {
              const depth = Number(layer.dataset.depth);
              const move =
                d * depth * width * NEAR -
                lean * (0.006 + depth * 0.028) * width;
              // Near things also swing further as the camera comes up.
              const rise = Math.max(-1, drop / shore) * depth * shore * 0.16;
              layer.style.transform = `translate3d(${move}px, ${rise}px, 0)`;
            }
          }
        }
        if (seen) {
          const project = projects[index];
          shores.push({
            d,
            shore: {
              image: thumb(phone ? project.scene.poster : project.scene.thumb),
              box: boxOf(project, width, shore, drop, d * width * FAR, phone),
            },
          });
        }
      }
      shores.sort((a, b) => a.d - b.d);
      if (water.current) {
        const next = shores[1];
        water.current.shore = {
          near: shores[0]?.shore,
          next: next?.shore,
          wipe: next ? 0.5 - (next.d * (width + soft) - soft / 2) / width : -1,
        };
      }
    });
  }, [water, ready]);

  useLayoutEffect(redraw, [slots, near]);

  if (!near) return null;
  return (
    <div className="scenes" ref={root} aria-hidden={!named}>
      {slots.map(({ slot, index }) => (
        <div
          className="frame"
          key={slot}
          aria-hidden={slot !== currentSlot()}
          ref={(el) => {
            if (el) frames.current.set(slot, el);
            else frames.current.delete(slot);
          }}
        >
          <div className="frame-inner">
            <Scene
              key={sceneKey(projects[index], phone)}
              project={projects[index]}
            />
          </div>
        </div>
      ))}
      <div className="scenes-shade" />
    </div>
  );
}
