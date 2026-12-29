import { useEffect, useRef } from 'react';
import { paintPond } from './paint';
import water from './art/water.webp';
import portraitWater from './art/water-portrait.webp';
import kohaku from './art/kohaku.webp';
import yamabuki from './art/yamabuki.webp';
import lotus from './art/lotus.webp';
import lilies from './art/lilies.webp';
import './pond.css';

export default function Pond({ active, still = false }: { active: boolean; still?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const fish = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!active || !canvas.current || !fish.current) return;
    return paintPond(canvas.current, [...fish.current.querySelectorAll('img')], still);
  }, [active, still]);

  return (
    <div className="pond" aria-hidden="true">
      <picture>
        <source media="(orientation: portrait)" srcSet={portraitWater} />
        <img src={water} alt="" className="water" fetchPriority="high" />
      </picture>
      <div hidden ref={fish}>
        <img src={kohaku} alt="" />
        <img src={yamabuki} alt="" />
      </div>
      <canvas ref={canvas} />
      <img alt="" className="lotus" src={lotus} />
      <img alt="" className="lilies" src={lilies} />
    </div>
  );
}
