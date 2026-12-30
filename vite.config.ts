import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const src = fileURLToPath(new URL('./src', import.meta.url));

/** The first view needs two fonts: ask for them with the page itself. */
function preloadFirstView(): Plugin {
  const wanted = [
    [
      /newsreader-latin-standard-normal\.woff2$/,
      { as: 'font', type: 'font/woff2', crossorigin: '' },
    ],
    [
      /dm-sans-latin-standard-normal\.woff2$/,
      { as: 'font', type: 'font/woff2', crossorigin: '' },
    ],
  ] as const;
  return {
    name: 'preload-first-view',
    transformIndexHtml: {
      order: 'post',
      handler(_, { bundle }) {
        const files = Object.values(bundle ?? {}).filter(
          (file) => file.type === 'asset'
        );
        return wanted.flatMap(([name, attrs]) => {
          const file = files.find(({ originalFileNames }) =>
            originalFileNames.some((from) => name.test(from))
          );
          return file
            ? [
                {
                  tag: 'link',
                  attrs: {
                    rel: 'preload',
                    href: '/' + file.fileName,
                    ...attrs,
                  },
                },
              ]
            : [];
        });
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), preloadFirstView()],
  // Markdown files are imported as asset URLs and fetched at runtime.
  assetsInclude: ['**/*.md'],
  // Only the app needs packages. The arcade pages bring their own three.js, which the
  // dev server would look for in node_modules.
  optimizeDeps: { entries: ['index.html'] },
  resolve: {
    // Imports are rooted at src/ (tsconfig baseUrl), e.g. `import Blog from 'pages/Blog'`.
    alias: [
      {
        find: /^(assets|components|config|data|hooks|pages)(\/.*)?$/,
        replacement: `${src}/$1$2`,
      },
    ],
  },
  build: {
    // A font inside the stylesheet would be fetched by everybody.
    assetsInlineLimit: (path) => (path.endsWith('.woff2') ? false : undefined),
    rollupOptions: {
      output: {
        // The vendor chunk loads in parallel (modulepreload) and keeps a stable
        // hash across app-code-only deploys.
        manualChunks: { react: ['react', 'react-dom', 'react-router'] },
      },
    },
  },
});
