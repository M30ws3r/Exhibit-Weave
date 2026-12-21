import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `preview` mode swaps @forge/bridge for a local mock so the UI can be rendered outside Jira
// (screenshots / design review). Production builds always use the real bridge.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  // preview: engine fixtures for screenshots · demo: the real engine offline (docs/exhibitweave/demo.html)
  resolve: mode === 'preview'
    ? { alias: { '@forge/bridge': '/preview/bridge-mock.ts' } } // root-relative
    : mode === 'demo'
      ? { alias: { '@forge/bridge': '/demo/bridge-demo.ts' } }
      : {},
  build: {
    outDir: mode === 'preview' ? 'preview-build' : mode === 'demo' ? 'demo-build' : 'build',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 900,
  },
}));
