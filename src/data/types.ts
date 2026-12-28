export type ProjectKind = 'game' | 'site' | 'app' | 'demo';
export type LinkLabel = 'PLAY' | 'VISIT' | 'GET' | 'SOURCE';

export interface ProjectLink {
  label: LinkLabel;
  href: string;
}

export interface ImageFile {
  src: string;
  width: number;
  height: number;
}

export interface ProjectImage {
  alt: string;
  large: ImageFile;
  small: ImageFile;
}

export interface Scene {
  art: string;
  alt: string;
  cutout: string;
  reel: string;
  clip?: string;
  /** Focal point of the subject on wide and tall screens, in percent. */
  focus: [number, number];
}

export interface Project {
  slug: string;
  name: string;
  kind: ProjectKind;
  line: string;
  link: ProjectLink;
  image?: ProjectImage;
  scene?: Scene;
}

export interface ProjectGroup {
  id: string;
  title: string;
  projects: Project[];
}

export const screenshot = (alt: string, large: string, small: string): ProjectImage => ({
  alt,
  large: { src: large, width: 1280, height: 800 },
  small: { src: small, width: 640, height: 400 },
});

export const still = (alt: string, src: string, width: number, height: number): ProjectImage => {
  const file = { src, width, height };
  return { alt, large: file, small: file };
};
