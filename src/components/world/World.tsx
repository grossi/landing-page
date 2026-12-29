import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Scenes from 'components/projects/Scenes';
import {
  aim,
  camera,
  clamp,
  follow,
  extent,
  onWater,
  pose,
  redraw,
  reducedMotion,
  setAlive,
  shoreOf,
  smooth,
} from './camera';
import { createFlat } from './flat';
import { openingOf, TALL, useOpening } from './opening';
import type { Water } from './water';
import water from './art/water.webp';
import portraitWater from './art/water-portrait.webp';
import kohaku from './art/kohaku.webp';
import yamabuki from './art/yamabuki.webp';
import lotus from './art/lotus.webp';
import lilies from './art/lilies.webp';
import raft from './art/raft.webp';
import './world.css';

// Fetched with the page: the water's program is small, and everything waits for it.
const fetchWater = () => import('./water').catch(() => null);
const live = reducedMotion.matches ? null : fetchWater();

// The pond and the shore behind every page. It is mounted once and stays: a
// new page moves its camera and never replaces the picture.
export default function World({
  hidden,
  projects,
}: {
  hidden: boolean;
  /** Whether the page is the one about the projects. */
  projects: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const visible = useRef<HTMLDivElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLImageElement>(null);
  const skins = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const depth = useRef<HTMLDivElement>(null);
  const renderer = useRef<Water | null>(null);
  const [still, setStill] = useState(reducedMotion.matches);
  const [broken, setBroken] = useState(false);
  const [primed, setPrimed] = useState(false);
  const flat = still || broken;
  const away = useRef(hidden);

  useEffect(() => {
    const change = () => setStill(reducedMotion.matches);
    reducedMotion.addEventListener('change', change);
    return () => reducedMotion.removeEventListener('change', change);
  }, []);

  useLayoutEffect(() => {
    const surface = canvas.current!;
    const painting = picture.current!;
    const images = [...skins.current!.querySelectorAll('img')];
    const pads = [
      ...plane.current!.querySelectorAll<HTMLImageElement>('.lotus, .lilies'),
    ];
    let gone = false;
    let started = false;
    let timer = 0;
    const size = () => {
      const { clientWidth, clientHeight } = root.current!;
      const seen = visible.current!;
      extent.width = clientWidth;
      extent.height = clientHeight;
      extent.hidden = Math.max(0, clientHeight - seen.offsetHeight);
      extent.safe = seen.offsetHeight - seen.clientHeight;
      document.documentElement.style.setProperty(
        '--shore',
        shoreOf(clientWidth, clientHeight) + 'px'
      );
      renderer.current?.resize(clientWidth, clientHeight);
      redraw();
    };
    async function start() {
      const all = [painting, ...images, ...pads];
      await Promise.all(all.map((image) => image.decode().catch(() => {})));
      if (gone) return;
      let made: Water | null = null;
      if (flat) made = createFlat(surface, images);
      else {
        const code = await (live ?? fetchWater());
        if (gone) return;
        made =
          code &&
          code.createWater(
            surface,
            {
              water: painting,
              koi: images.slice(0, 2),
              lotus: pads[0],
              lilies: pads[1],
              raft: images[2],
            },
            () => setBroken(true)
          );
        if (!made) {
          setBroken(true);
          return;
        }
      }
      renderer.current = made;
      started = true;
      size();
      root.current!.dataset.surface = flat ? 'flat' : 'live';
      setAlive(!still && !away.current);
      aim('haze', 0);
      // Then warm up one scene, never the others or the gameplay.
      timer = window.setTimeout(() => setPrimed(true), 1300);
    }
    void start();
    const load = () => started && renderer.current?.setWater(painting);
    painting.addEventListener('load', load);
    const observer = new ResizeObserver(size);
    observer.observe(root.current!);
    observer.observe(visible.current!);
    const touch = (event: PointerEvent) => {
      if (
        !event.isPrimary ||
        still ||
        camera.lift.value > 0.2 ||
        camera.dive.value > 0.5
      )
        return;
      if (event.type === 'pointermove' && event.timeStamp - last < 170) return;
      last = event.timeStamp;
      renderer.current?.touch(event.clientX, event.clientY);
    };
    let last = 0;
    const lean = (event: PointerEvent) => {
      if (
        event.pointerType !== 'mouse' ||
        still ||
        away.current ||
        camera.lift.target < 1
      )
        return;
      aim('lean', (event.clientX / window.innerWidth) * 2 - 1);
    };
    const scroll = () => {
      if (renderer.current)
        renderer.current.scroll = clamp(window.scrollY / window.innerHeight);
    };
    window.addEventListener('pointerdown', touch);
    window.addEventListener('pointermove', touch);
    window.addEventListener('pointermove', lean);
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      gone = true;
      window.clearTimeout(timer);
      renderer.current?.dispose();
      renderer.current = null;
      observer.disconnect();
      painting.removeEventListener('load', load);
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('pointermove', touch);
      window.removeEventListener('pointermove', lean);
      window.removeEventListener('scroll', scroll);
    };
  }, [flat, still]);

  useLayoutEffect(
    () =>
      follow((seconds) => {
        if (away.current || !root.current) return;
        const { clientWidth, clientHeight } = root.current;
        const lift = camera.lift.value;
        if (flat) {
          const view = pose(clientWidth, clientHeight);
          plane.current!.style.transform = onWater(view);
          plane.current!.style.visibility = lift > 0.98 ? 'hidden' : 'visible';
          const haze = camera.haze.value * (1 - smooth(0, 0.5, lift));
          depth.current!.style.opacity = String(
            Math.max(haze, camera.dive.value)
          );
          depth.current!.dataset.full = String(haze > camera.dive.value);
          depth.current!.style.setProperty(
            '--scroll',
            String(clamp(window.scrollY / window.innerHeight))
          );
          if (lift > 0.98) return;
        }
        renderer.current?.draw(seconds);
      }),
    [flat]
  );

  useLayoutEffect(() => {
    away.current = hidden;
    setAlive(!hidden && !still && !!renderer.current);
  }, [hidden, still]);

  const veil = useRef<HTMLDivElement>(null);
  const opening = useOpening();
  useLayoutEffect(
    () =>
      follow(() => {
        const push = camera.push.value;
        const el = veil.current!;
        const image = el.querySelector('img');
        const loaded = !!image?.complete && image.naturalWidth > 0;
        // Until the picture is there, stay with the scene.
        const cover =
          loaded || camera.lift.value < 0.5 ? smooth(0.1, 0.86, push) : 0;
        el.style.opacity = String(cover);
        el.style.visibility = cover ? 'visible' : 'hidden';
        document.documentElement.style.setProperty('--push', String(push));
        // What the page itself began with (index.html) is under the world now.
        if (cover && loaded)
          document.documentElement.style.backgroundImage = '';
      }),
    []
  );

  return (
    <div className="world" ref={root} data-surface="none" hidden={hidden}>
      <div className="visible" ref={visible} />
      <Scenes water={renderer} ready={primed} named={projects} />
      <div className="plane" ref={plane} aria-hidden="true">
        {broken && !still && (
          <div className="far">
            {[0, 1, 2, 3].flatMap((row) =>
              [-1, 0, 1].map((column) => (
                <div
                  key={`${row}${column}`}
                  style={
                    {
                      '--row': row,
                      '--column': column,
                      transform: `scale(${column ? -1 : 1}, ${row % 2 ? -1 : 1})`,
                    } as React.CSSProperties
                  }
                />
              ))
            )}
          </div>
        )}
        <picture>
          <source media="(orientation: portrait)" srcSet={portraitWater} />
          <img
            ref={picture}
            src={water}
            alt=""
            className="painting"
            fetchPriority="high"
          />
        </picture>
        <div hidden ref={skins}>
          <img src={kohaku} alt="" />
          <img src={yamabuki} alt="" />
          <img src={raft} alt="" />
        </div>
        {/* A canvas cannot change its kind, so each kind gets its own. */}
        {flat && <canvas ref={canvas} key="flat" />}
        <img alt="" className="lotus" src={lotus} />
        <img alt="" className="lilies" src={lilies} />
      </div>
      {!flat && (
        <canvas ref={canvas} key="live" className="live" aria-hidden="true" />
      )}
      <div className="depth" ref={depth} />
      <div className="veil" ref={veil} aria-hidden="true">
        {opening && (
          <picture key={opening}>
            <source media={TALL} srcSet={openingOf(opening, 'tall')} />
            <img
              src={openingOf(opening, 'wide')}
              alt=""
              decoding="sync"
              onLoad={redraw}
            />
          </picture>
        )}
      </div>
    </div>
  );
}
