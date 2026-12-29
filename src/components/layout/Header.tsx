import { useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { LuArrowDown, LuArrowUpRight, LuX } from 'react-icons/lu';
import { isCurrentPage, navItems, socialLinks } from 'config/site';
import './header.css';

const profiles = [
  { label: 'GitHub', href: socialLinks.github },
  { label: 'LinkedIn', href: socialLinks.linkedin },
  { label: 'X', href: socialLinks.twitter },
];

export function Profiles() {
  return (
    <div className="profiles">
      {profiles.map(({ label, href }) => (
        <a key={label} href={href} target="_blank" rel="noopener noreferrer">
          {label} <LuArrowUpRight aria-hidden />
        </a>
      ))}
    </div>
  );
}

function Navigation({ close }: { close?: () => void }) {
  const { pathname } = useLocation();
  return (
    <nav aria-label={close ? 'Menu' : 'Main'}>
      {navItems.map((item) => (
        <Link
          key={item.path}
          to={item.path}
          onClick={close}
          aria-current={isCurrentPage(item, pathname) ? 'page' : undefined}
        >
          {item.name}
          {!close && item.path === '/projects' && <LuArrowDown className="to-reel" aria-hidden />}
        </Link>
      ))}
      <a href={socialLinks.email} onClick={close}>
        Contact <LuArrowUpRight aria-hidden />
      </a>
    </nav>
  );
}

export default function Header() {
  const menu = useRef<HTMLDialogElement>(null);
  const { pathname } = useLocation();
  const close = () => menu.current?.close();
  return (
    <header className="site-header">
      <Link
        to="/"
        className="home-mark"
        aria-label="Gabriel Rossi home"
        aria-current={pathname === '/' ? 'page' : undefined}
      >
        <img src="/star.svg" alt="" width="64" height="64" />
      </Link>
      <Navigation />
      <button
        className="open-menu"
        aria-haspopup="dialog"
        aria-label="Open menu"
        onClick={() => menu.current?.showModal()}
      >
        <span />
        <span />
      </button>
      <dialog
        aria-label="Site menu"
        className="site-menu"
        ref={menu}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div>
          <button aria-label="Close menu" onClick={close}>
            <LuX aria-hidden />
          </button>
          <Link className="menu-home" to="/" onClick={close}>
            Home
          </Link>
          <Navigation close={close} />
          <Profiles />
        </div>
      </dialog>
    </header>
  );
}
