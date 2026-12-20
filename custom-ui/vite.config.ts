import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `preview` mode swaps @forge/bridge for a local mock so the UI can be rendered outside Jira
// (screenshots / design review). Production builds always use the real bridge.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  resolve: mode === 'preview'
    ? { alias: { '@forge/bridge': '/preview/bridge-mock.ts' } } // root-relative
    : {},
  build: {
    outDir: mode === 'preview' ? 'preview-build' : 'build',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
  },
}));
