import { defineConfig } from 'vite';

// base './' — чтобы собранный dist/ открывался и через file:// (Electron).
// host true — чтобы превью в Arena проксировалось на 0.0.0.0.
export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173,
    strictPort: false,
    // превью Arena открывается с поддомена *.e2b.app
    allowedHosts: ['.e2b.app', '.e2b.dev', 'localhost']
  },
  build: {
    target: 'es2020',
    outDir: 'dist'
  }
});
