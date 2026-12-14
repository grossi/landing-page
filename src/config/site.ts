/** The typeface for the site's terminal-style text. */
export const monoFont = 'ui-monospace, "SF Mono", Menlo, monospace';

interface NavItem {
  name: string;
  path: string;
  /** Other addresses that render the same page. */
  aliases?: string[];
}

export const navItems: NavItem[] = [
  { name: 'EXPERIENCE', path: '/experience' },
  { name: 'BLOG', path: '/blog' },
  // /arcade is the projects page's old address and still renders it.
  { name: 'PROJECTS', path: '/projects', aliases: ['/arcade'] },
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
