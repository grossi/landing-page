import { useState } from 'react';
import { LuChevronLeft, LuChevronRight, LuPlay, LuShirt } from 'react-icons/lu';
import { featuredGroup, hoppingHome } from 'data/projects';
import title from 'data/images/showcase/hopping-home-title.webp';
import sakura from 'data/images/showcase/tsuki-sakura.webp';
import midnight from 'data/images/showcase/tsuki-midnight.webp';
import beret from 'data/images/showcase/tsuki-beret.webp';
import cat from 'data/images/showcase/tsuki-cat.webp';
import blackCat from 'data/images/showcase/tsuki-black-cat.webp';
import styles from './Projects.module.css';

const { image, kind, line, link, name, slug } = hoppingHome;
const outfits = [
  { name: 'Moon Rabbit', src: image.small.src },
  { name: 'Sakura', src: sakura },
  { name: 'Midnight', src: midnight },
  { name: 'Beret', src: beret },
  { name: 'Cat', src: cat },
  { name: 'Black Cat', src: blackCat },
];

export default function HoppingHome() {
  const [index, setIndex] = useState(0);
  const outfit = outfits[index];
  const step = (by: number) => setIndex((current) => (current + by + outfits.length) % outfits.length);

  return (
    <section id={featuredGroup.id} aria-label={featuredGroup.title}>
      <div className={styles.banner} data-project={slug}>
        <img
          className={styles.tsuki}
          src={outfit.src}
          srcSet={index === 0 ? `${image.small.src} 640w, ${image.large.src} 1280w` : undefined}
          sizes="(max-width: 680px) 440px, 680px"
          width={image.large.width}
          height={image.large.height}
          alt={index === 0 ? image.alt : `Tsuki in her ${outfit.name} outfit.`}
          loading="eager"
          fetchPriority="high"
        />
        <div className={styles.pitch}>
          <div className={styles.kicker}>
            <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
              <path d="M8 0c1.5 6.1 1.9 6.5 8 8-6.1 1.5-6.5 1.9-8 8C6.5 9.9 6.1 9.5 0 8 6.1 6.5 6.5 6.1 8 0Z" />
            </svg>
            <h2>{featuredGroup.title}</h2> {kind}
          </div>
          <h3>
            <span className={styles.srOnly}>{name}</span>
            <img className={styles.wordmark} src={title} width="640" height="451" alt="" />
          </h3>
          <p>{line}</p>
          <div className={styles.actions}>
            <a
              className={styles.play}
              href={link.href}
              title="Play Moonrise Pilgrimage"
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${link.label} demo of ${name}, Moonrise Pilgrimage (opens in a new tab)`}
            >
              <LuPlay fill="currentColor" aria-hidden="true" />
              <span>
                {link.label.toLowerCase()} {kind}
              </span>
            </a>
            <span className={styles.tech}>
              Rust <span>+</span> WASM
            </span>
          </div>
        </div>
        <div
          role="group"
          aria-label="Preview Tsuki’s outfits"
          title={outfit.name}
          className={styles.outfits}
        >
          <button type="button" onClick={() => step(-1)} aria-label="Previous outfit">
            <LuChevronLeft aria-hidden="true" />
          </button>
          <span aria-live="polite" aria-atomic="true">
            <LuShirt aria-hidden="true" />
            <span className={styles.srOnly}>{outfit.name}, outfit </span>
            {index + 1} / {outfits.length}
          </span>
          <button type="button" onClick={() => step(1)} aria-label="Next outfit">
            <LuChevronRight aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
