import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/caveat';
import '@fontsource/anton/latin-400.css';
import '@fontsource/archivo-black/latin-400.css';
import '@fontsource/permanent-marker/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './common.css';
import Print from './Print';
import Cinema from './Cinema';
import Studio from './Studio';
import Atlas from './Atlas';
import Cartridge from './Cartridge';

export default function ProjectMocks({ mock }: { mock: string }) {
  const Layout = { print: Print, cinema: Cinema, studio: Studio, atlas: Atlas, cartridge: Cartridge }[
    mock
  ]!;

  return (
    <div className={'mock mock-' + mock}>
      <title>Projects · Gabriel Rossi</title>
      <link rel="canonical" href="https://grossi.tech/projects" />
      <meta name="robots" content="noindex" />
      <Layout />
    </div>
  );
}
