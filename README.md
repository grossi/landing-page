# grossi.tech

Gabriel Rossi’s portfolio runs on React, TypeScript and Vite. Use Node 22 and run `npm ci`, then `npm run dev`.

## Projects

Edit the ordered array in [src/data/projects.ts](src/data/projects.ts). The first entry is the scene that appears as the pond recedes. Set `featured` for a full-screen scene. A thumbnail, transparent subject and on-demand gameplay clip are optional. Use one public link and one line of up to twelve words per entry.

Both `/projects` and `/arcade` open the reel. Link to a specific project with its slug, for example `/projects#frostwake`. Keep old slugs in `aliases` when an address changes. Standalone games live in `public/arcade/` and use their own vendored Three.js. EPHEMERIS is written in Blood: its source, checks and notes are in [games/ephemeris](games/ephemeris/README.md), and `public/arcade/ephemeris/` has its page and the module built from that source.

## Checks

Run `npm run build` and `npm test`. For the production browser checks, install Chromium once with `npx playwright install chromium` or point `CHROMIUM_PATH` at an existing Chromium executable. Run `npm run test:browser` after building. The suite serves `dist` locally and exercises the site with WebGL disabled, then uses SwiftShader to launch the three selected games.

Pull requests receive Vercel previews. Pushing to `main` deploys to production.
