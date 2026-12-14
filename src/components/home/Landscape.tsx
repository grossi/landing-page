import { useEffect, useRef, useState } from 'react';
import { FiArrowLeft, FiArrowRight } from 'react-icons/fi';
import { FaPause, FaPlay } from 'react-icons/fa6';
import citadel from 'assets/home/citadel.webp';
import crossing from 'assets/home/crossing.webp';
import ember from 'assets/home/ember.webp';
import { createLanternSky } from './lanternSky';
import styles from './Landscape.module.css';

const paintings = [
  { name: 'Sky Citadel', src: citadel },
  { name: 'Moonlit Crossing', src: crossing },
  { name: 'Ember Keep', src: ember },
];

export default function Landscape() {
  const [scene, setScene] = useState(0);
  const [paused, setPaused] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const canvas = useRef<HTMLCanvasElement>(null);
  const mountains = useRef<HTMLDivElement>(null);
  const [sky, setSky] = useState<ReturnType<typeof createLanternSky>>(null);

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPaused(media.matches);
    media.addEventListener('change', update);
    const handle = createLanternSky(canvas.current!, mountains.current!);
    setSky(handle);
    return () => {
      media.removeEventListener('change', update);
      handle?.dispose();
    };
  }, []);

  useEffect(() => sky?.setPaused(paused), [sky, paused]);

  function step(direction: number) {
    setScene(
      (current) => (current + paintings.length + direction) % paintings.length
    );
  }

  return (
    <>
      <div className={styles.sky} data-paused={paused || !sky}>
        <div className={styles.mountains} ref={mountains}>
          {paintings.map(({ src, name }, index) => (
            <img
              key={name}
              src={src}
              fetchPriority={index === 0 ? 'high' : 'low'}
              alt=""
              data-active={scene === index}
            />
          ))}
        </div>
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <div className={styles.controls}>
        {sky && !paused && (
          <button className={styles.release} onClick={() => sky.release()}>
            <svg
              aria-hidden="true"
              height="23"
              width="20"
              viewBox="0 0 20 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            >
              <path d="M4 4 16 4M4 18h12M7 2h6M7 20h6m-3 0v3M5 4c-4 3-4 11 0 14m10-14c4 3 4 11 0 14M8 4c-2 4-2 10 0 14m4-14c2 4 2 10 0 14" />
            </svg>
            Release a lantern
          </button>
        )}
        <div className={styles.gallery}>
          <span aria-live="polite" aria-atomic="true">
            {paintings[scene].name}
          </span>
          <button aria-label="Previous scene" onClick={() => step(-1)}>
            <FiArrowLeft />
          </button>
          <button aria-label="Next scene" onClick={() => step(1)}>
            <FiArrowRight />
          </button>
          {sky && (
            <button
              className={styles.motion}
              aria-label={paused ? 'Play animation' : 'Pause animation'}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <FaPlay /> : <FaPause />}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
