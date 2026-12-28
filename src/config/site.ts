/** Monospace for code samples and the flight instruments. */
export const monoFont = 'ui-monospace, "SF Mono", Menlo, monospace';

interface NavItem {
  name: string;
  path: string;
  /** Other addresses that render the same page. */
  aliases?: string[];
}

export const navItems: NavItem[] = [
  { name: 'Projects', path: '/projects', aliases: ['/arcade'] },
  { name: 'Experience', path: '/experience' },
  { name: 'Blog', path: '/blog' },
];

export const isCurrentPage = (item: NavItem, pathname: string) => {
  const path = pathname.replace(/\/$/, '');
  return path === item.path || item.aliases?.includes(path);
};

export const socialLinks = {
  linkedin: 'https://www.linkedin.com/in/gabriel-r-rossi/',
  github: 'https://github.com/grossi',
  twitter: 'https://twitter.com/RossisFox',
  email: 'mailto:rossi@grossi.tech',
};

export type SocialLinks = typeof socialLinks;
