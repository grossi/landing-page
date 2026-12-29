import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { LuArrowLeft } from 'react-icons/lu';
import Header, { Profiles } from 'components/layout/Header';
import Pond from 'components/pond/Pond';
import './journal.css';

interface PageProps {
  title: 'Experience' | 'Blog';
  children: ReactNode;
}

export default function PageLayout({ title, children }: PageProps) {
  // A post supplies its own h1.
  const Heading = title === 'Blog' ? 'p' : 'h1';
  return (
    <div className="journal">
      <title>{`${title} · Gabriel Rossi`}</title>
      <Header />
      <main>
        <div className="journal-cover">
          <Pond active still />
          <Heading>{title}</Heading>
        </div>
        <div className="journal-body">
          {children}
          <footer>
            <Profiles />
          </footer>
        </div>
      </main>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="lost">
      <title>Page not found · Gabriel Rossi</title>
      <Header />
      <main>
        <Pond active />
        <div className="lost-message">
          <span>404</span>
          <h1>Page not found</h1>
          <Link to="/">
            <LuArrowLeft aria-hidden /> Back home
          </Link>
        </div>
      </main>
    </div>
  );
}
