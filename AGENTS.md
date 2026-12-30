# Project overview

This is Gabriel Rossi's personal portfolio/blog website, deployed at
`grossi.tech` on Vercel. It also includes EPHEMERIS, a space flight game written in
Blood, and a collection of standalone Three.js arcade games.

Vercel's GitHub integration deploys pushes to `main` to production and creates
preview deployments for pull requests.

## Architecture and validation

The site uses React + TypeScript + Vite.
The standalone arcade games live in `public/arcade/` and use their vendored
Three.js version; the React app uses the version in `package-lock.json`.

EPHEMERIS has its rules in `games/ephemeris/` (Blood, compiled to WebAssembly)
and its page and renderer in `public/arcade/ephemeris/` (plain WebGL2, no
library). Read `games/ephemeris/README.md` first. Vercel cannot build Blood, so
the module is committed: after a change to a `.blood` file run `./build.sh`
there, and commit what it writes; `npm test` fails if you forget. CI runs only
that and a few short tests, on purpose: the game's own checks (`./check.sh`, and
`checks/same.mjs` for a change that must not change the game) are run by hand.
The TypeScript version it replaced is under the git tag `ephemeris-typescript`.

Imports are rooted at `src/` (for example, `components/post/Post`). Keep the
alias regex in `vite.config.ts` aligned with any new source-root imports.

Install dependencies with `npm ci`. Validate changes with `npm run build`
(including TypeScript checks) and `npm test`. Use `gh` for GitHub operations.

## Content management

Blog content lives in `src/assets/`; `npm-library.md` is rendered at `/blog`.
Markdown files are imported as asset URLs through Vite's `assetsInclude` and
fetched at runtime by `useMarkdownAsset`.

Posts start with a front-matter header (`---` / `date: YYYY-MM-DD` / `---`),
parsed by `components/post/frontMatter.ts` and displayed as a "Published on …"
byline. Give new posts their date.

## Words on the site

The owner wants little text on this site. Say less than feels complete.

- A project in a list is a name, one link, and an image if there is one. One
  line of about 12 words is optional; Hoshi Labs and Hopping Home Maker have
  none on purpose.
- A project without a public link does not go on the site. Say in your reply
  that you left it out.
- Under the name on the home page: the job title, and social links if there are
  any. No bio line, employer, location or badges.

## Code Review Rules

- Verify compatibility claims against the locked dependency versions and actual
  import paths. The shared ship factory in `public/arcade/shared/ship.js` is used
  by both the app and standalone games. Its relative source import currently
  works in Vite dev and production builds; flag a regression with evidence,
  rather than assuming all imports from `public/` fail.
- Check GPU resource ownership and game lifecycle changes: owned resources must
  be disposed, shared assets must survive other consumers' teardown, and input
  or animation loops must not remain active after disposal or while paused.
  Keep visual banking independent of the ship's control frame.
- Report actionable regressions with a concrete trigger, consequence, and code
  location. Validate suspected dead code across the app, standalone HTML scripts,
  and test fixtures. Prefer behavioral regression tests; flag timing-dependent
  or implementation-copying tests when they conceal a real coverage gap. Avoid
  style-only suggestions, speculative issues, and duplicate findings. Use CI
  results for mechanical build/test checks and state what was not verified.
