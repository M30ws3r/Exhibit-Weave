import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Standalone landing page (not part of the Forge bundle). `npm run landing` then
// `npm run landing:single` inlines everything into one HTML file.
export default defineConfig({
  root: 'landing',
  base: './',
  plugins: [react()],
  build: { outDir: '../landing-build', emptyOutDir: true, assetsInlineLimit: 0 },
});
