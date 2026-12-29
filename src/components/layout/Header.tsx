import { useLayoutEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { FaGithub, FaLinkedinIn, FaXTwitter } from 'react-icons/fa6';
import { LuArrowDown, LuArrowUpRight } from 'react-icons/lu';
import { isCurrentPage, navItems, socialLinks } from 'config/site';
import './header.css';

const profiles = [
  { label: 'GitHub', href: socialLinks.github, Icon: FaGithub },
  { label: 'LinkedIn', href: socialLinks.linkedin, Icon: FaLinkedinIn },
  { label: 'X', href: socialLinks.twitter, Icon: FaXTwitter },
];

export function Profiles({ icons = false }: { icons?: boolean }) {
  return (
    <div className={icons ? 'profile-icons' : 'profiles'}>
      {profiles.map(({ label, href, Icon }) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={icons ? label : undefined}
        >
          {icons ? (
            <Icon aria-hidden />
          ) : (
            <>
              {label} <LuArrowUpRight aria-hidden />
            </>
          )}
        </a>
      ))}
    </div>
  );
}

function Navigation({
  label,
  away,
  close,
}: {
  label: string;
  away?: boolean;
  close?: () => void;
}) {
  const { pathname } = useLocation();
  return (
    <nav aria-label={label} inert={away}>
      {navItems.map((item) => (
        <Link
          key={item.path}
          to={item.path}
          onClick={close}
          aria-current={isCurrentPage(item, pathname) ? 'page' : undefined}
        >
          {item.name}
          {label === 'Main' &&
            pathname === '/' &&
            item.path === '/projects' && <LuArrowDown aria-hidden />}
        </Link>
      ))}
      <a href={socialLinks.email} onClick={close}>
        Contact <LuArrowUpRight aria-hidden />
      </a>
    </nav>
  );
}

// One navigation at a time: along the foot of the pond at home, along the
// top elsewhere, and behind the menu button on a phone.
export default function Header({ away }: { away: boolean }) {
  const menu = useRef<HTMLDialogElement>(null);
  const { pathname } = useLocation();
  const home = pathname === '/';
  const close = () => menu.current?.close();
  // Leaving through the menu: what is under it goes first, unseen, so that the
  // menu opens straight onto the moving water.
  const leave = () => {
    const { dataset } = document.documentElement;
    dataset.leaving = '';
    window.setTimeout(() => delete dataset.leaving, 700);
    close();
  };
  // The browser's own Back and Forward leave too.
  useLayoutEffect(() => {
    if (menu.current?.open) leave();
  }, [pathname]);
  return (
    <header
      className="site-header"
      data-home={home}
      data-away={away}
      inert={away}
    >
      <Link
        to="/"
        className="home-mark"
        aria-label="Gabriel Rossi home"
        aria-current={home ? 'page' : undefined}
      >
        <img src="/star.svg" alt="" width="64" height="64" />
      </Link>
      <div className="nav-top">
        <Navigation label={home ? 'Top' : 'Main'} away={home} />
      </div>
      <div className="icons-top" inert={home}>
        <Profiles icons />
      </div>
      <button
        className="open-menu"
        aria-haspopup="dialog"
        aria-label="Open menu"
        inert={home}
        onClick={() => menu.current?.showModal()}
      >
        <span />
        <span />
      </button>
      <div className="nav-foot" inert={!home}>
        <Navigation label={home ? 'Main' : 'Foot'} away={!home} />
        <Profiles icons />
      </div>
      <dialog
        aria-label="Site menu"
        className="site-menu"
        ref={menu}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <button className="close-menu" aria-label="Close menu" onClick={close}>
          <span />
          <span />
        </button>
        <div className="menu-body">
          <Link to="/" onClick={leave}>
            Home
          </Link>
          <Navigation label="Menu" close={leave} />
          <Profiles />
        </div>
      </dialog>
    </header>
  );
}
