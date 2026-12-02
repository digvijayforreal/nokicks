import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths so the build works on GitHub Pages (served from /<repo>/)
  // and on any other host or subfolder without changes.
  base: './',
  build: {
    // three.js alone is ~500 kB minified; that's expected for this site
    chunkSizeWarningLimit: 800,
  },
});
