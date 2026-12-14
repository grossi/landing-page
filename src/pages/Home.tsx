import { useLayoutEffect, useRef, useState } from 'react';
import { useNavigationType } from 'react-router';
import {
  FiArrowDown,
  FiArrowUpRight,
  FiArrowUp,
  FiMail,
  FiMenu,
  FiX,
} from 'react-icons/fi';
import { FaGithub, FaLinkedin, FaXTwitter } from 'react-icons/fa6';
import { PiPlanetLight, PiGameControllerLight } from 'react-icons/pi';
import { socialLinks } from 'config/site';
import hopping from 'assets/home/hopping-home.webp';
import survival from 'assets/home/star-survival.webp';
import tactia from 'assets/home/tactia-pocket.webp';
import Landscape from 'components/home/Landscape';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/newsreader/standard.css';
import '@fontsource-variable/newsreader/standard-italic.css';
import styles from './Home.module.css';

const studio = 'https://hoshilabs.jp.net/en/';
const games = [
  {
    title: 'Hopping Home',
    description: 'A rabbit, a mallet and a climb to the moon.',
    image: hopping,
    href: 'https://grossi.tech/arcade/hopping-home/',
    action: 'Play in browser',
  },
  {
    title: 'Star Survival',
    description: 'Dodge the swarm while your spells fly.',
    image: survival,
    href: 'https://play.google.com/store/apps/details?id=net.jp.hoshilabs.starsurvival',
    action: 'Get on Google Play',
  },
  {
    title: 'Tactia Pocket',
    description: 'Lead a party in turn-based dungeon battles.',
    image: tactia,
    href: 'https://hoshilabs.jp.net/en/games/tactia-pocket/',
    action: 'View game',
  },
];

function Brand() {
  return (
    <a className={styles.brand} href="#home">
      <svg
        aria-hidden="true"
        width="48"
        height="48"
        viewBox="0 0 48 48"
        fill="currentColor"
      >
        <path d="M33 5a19.8 19.8 0 1 0 9.4 25.2A20.8 20.8 0 1 1 33 5Z" />
        <path d="M26 7c1.7 11.6 3.6 13.7 14 15.5C29.6 24 27.7 26.8 26 38c-1.6-11.2-4-14-14-15.5C22 20.7 24.4 18.6 26 7Z" />
        <path d="m16 12 1.1 3.1 3.2 1-3.2 1-1.1 3.1-1-3.1-3.1-1 3.1-1zM39 5l1.2 4.7L45 11l-4.8 1.2L39 17l-1.2-4.8L33 11l4.8-1.3Z" />
      </svg>
      grossi.tech
    </a>
  );
}

function Navigation() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <header
      className={styles.header}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <Brand />
      <button
        className={styles.menuToggle}
        ref={toggle}
        aria-label={open ? 'Close navigation' : 'Open navigation'}
        aria-controls="navigation"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? <FiX /> : <FiMenu />}
      </button>
      <nav
        id="navigation"
        aria-label="Main"
        data-open={open}
        onClick={() => setOpen(false)}
      >
        <a href="#work">Work</a>
        <a href="/experience">Experience</a>
        <a href="/blog">Blog</a>
        <a href="/arcade">Arcade</a>
      </nav>
      <a className={styles.contact} href={socialLinks.email}>
        Get in touch <FiArrowUpRight />
      </a>
    </header>
  );
}

function Socials() {
  return (
    <div className={styles.socials}>
      <a href={socialLinks.github} aria-label="GitHub">
        <FaGithub />
      </a>
      <a href={socialLinks.linkedin} aria-label="LinkedIn">
        <FaLinkedin />
      </a>
      <a href={socialLinks.twitter} aria-label="X (Twitter)">
        <FaXTwitter />
      </a>
      <a href={socialLinks.email} aria-label="Email Gabriel">
        <FiMail />
      </a>
    </div>
  );
}

function Work() {
  return (
    <section id="work" className={styles.work} aria-labelledby="work-title">
      <div className={styles.sectionTitle}>
        <h2 id="work-title">
          Selected <em>work</em>
        </h2>
        <a href={studio}>
          Hoshi Labs <FiArrowUpRight />
        </a>
      </div>
      <div className={styles.games}>
        {games.map(({ title, image, href, description, action }) => (
          <a href={href} key={title}>
            <div className={styles.cover}>
              <img src={image} alt="" loading="lazy" />
            </div>
            <h3>{title}</h3>
            <p>{description}</p>
            <span>
              {action} <FiArrowUpRight />
            </span>
          </a>
        ))}
      </div>
      <div className={styles.worlds}>
        <a href="/ephemeris">
          <PiPlanetLight aria-hidden="true" />
          <h3>
            Ephemeris <FiArrowUpRight />
          </h3>
          <p>Pilot a ship through a new solar system every visit.</p>
        </a>
        <a href="/arcade">
          <PiGameControllerLight aria-hidden="true" />
          <h3>
            Arcade <FiArrowUpRight />
          </h3>
          <p>Explore interactive 3D worlds and browser games.</p>
        </a>
      </div>
    </section>
  );
}

export default function Home() {
  // The sticky site header can link here from far down a post or timeline.
  // Leave native scroll restoration alone on reload and back/forward.
  const navigation = useNavigationType();
  useLayoutEffect(() => {
    if (navigation === 'PUSH') window.scrollTo({ top: 0, behavior: 'instant' });
  }, [navigation]);

  return (
    <div className={styles.home} id="home">
      <Navigation />
      <main>
        <section className={styles.hero} aria-labelledby="name">
          <Landscape />
          <div className={styles.intro}>
            <div className={styles.ornament} aria-hidden="true">
              ✦
            </div>
            <h1 id="name">
              Gabriel <em>Rossi</em>
            </h1>
            <p className={styles.role}>
              Software Engineer &amp; Game Developer
            </p>
            <p className={styles.founder}>
              Founder of{' '}
              <a href={studio}>
                Hoshi Labs <FiArrowUpRight />
              </a>{' '}
              in Japan
            </p>
            <a className={styles.explore} href="#work">
              Explore my work <FiArrowDown />
            </a>
          </div>
          <Socials />
        </section>
        <Work />
      </main>
      <footer className={styles.footer}>
        <a href={socialLinks.email}>
          Get in touch <FiMail />
        </a>
        <Socials />
        <a href="#home">
          Back to top <FiArrowUp />
        </a>
      </footer>
    </div>
  );
}
