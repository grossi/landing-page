import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { LuArrowLeft } from 'react-icons/lu';
import { Profiles } from 'components/layout/Header';
import './journal.css';

interface PageProps {
  title: 'Experience' | 'Blog';
  children: ReactNode;
}

// Down in the pond: the camera has sunk below the surface, and the page
// floats in front of the deep water.
export default function PageLayout({ title, children }: PageProps) {
  // A post supplies its own h1.
  const Heading = title === 'Blog' ? 'p' : 'h1';
  return (
    <div className="journal">
      <title>{`${title} · Gabriel Rossi`}</title>
      <main>
        <Heading className="journal-title">{title}</Heading>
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
      <main>
        <span>404</span>
        <h1>Page not found</h1>
        <Link to="/">
          <LuArrowLeft aria-hidden /> Back home
        </Link>
      </main>
    </div>
  );
}
