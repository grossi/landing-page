---
name: verify
description: Build, run, and drive the landing-page site to verify changes work end-to-end.
---

# Verifying landing-page changes

Vite + React SPA (personal CV site for grossi.tech). No test suite — verification is running the built site in a browser.

## Build and serve

```bash
npm run build          # tsc --noEmit && vite build → dist/
npx vite preview --port 4173   # serves dist/ with SPA fallback
```

Dev server alternative: `npm run dev` (default port 5173).

## Flows worth driving

- `/` — Experience timeline page (default route).
- `/blog` — renders a markdown post, imported as text, with syntax
  highlighting.
- Each route with JavaScript disabled — the prerendered text must be visible.
  `vite preview` serves the home page's HTML for `/blog`; use `/blog/` there.
- Deep-link routes directly (fresh navigation, not client-side links) to
  confirm SPA fallback works.
- Check console for errors — a clean load logs nothing.

## Gotchas

- Imports are rooted at `src/` (e.g. `import Main from 'pages/Main'`),
  resolved by a regex alias in vite.config.ts. New top-level dirs under
  `src/` must be added to that regex.
- Unknown routes render an empty page — there is no catch-all route in
  App.tsx. Pre-existing behavior, not a regression.
- `.md` files are imported with `?raw`; without it they resolve to asset URLs.
