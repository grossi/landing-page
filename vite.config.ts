import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { prerender } from './scripts/prerender';

const src = fileURLToPath(new URL('./src', import.meta.url));

export default defineConfig({
  plugins: [react(), prerender()],
  // Markdown files import as asset URLs; posts use `?raw` so their text is part of the page.
  assetsInclude: ['**/*.md'],
  resolve: {
    // Imports are rooted at src/ (tsconfig baseUrl), e.g. `import Blog from 'pages/Blog'`.
    alias: [
      {
        find: /^(assets|components|config|engine|hooks|pages)(\/.*)?$/,
        replacement: `${src}/$1$2`,
      },
    ],
  },
  build: {
    rollupOptions: {
      output: {
        // Vendor chunks load in parallel (modulepreload) and keep stable
        // hashes across app-code-only deploys.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router'],
          chakra: ['@chakra-ui/react', '@emotion/react', '@emotion/styled', 'next-themes'],
          motion: ['framer-motion'],
          three: ['three'],
        },
      },
    },
  },
});
