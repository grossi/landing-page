import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { StaticRouter } from 'react-router';
import App from './App';

/** Routes that get their own HTML file at build time (see scripts/prerender.ts). */
export const pages = ['/', '/experience', '/blog', '/arcade', '/ephemeris'];

/** The finished markup of one route, with the Emotion styles it uses inline. */
export async function renderPage(path: string): Promise<string> {
  const errors: unknown[] = [];
  const { prelude } = await prerenderToNodeStream(
    <StaticRouter location={path}>
      <App />
    </StaticRouter>,
    {
      // React turns a throwing page into its Suspense fallback; half a page is not worth shipping.
      onError: (error) => void errors.push(error),
    }
  );
  const html = await text(prelude);
  if (errors.length) throw errors[0];
  return html;
}
