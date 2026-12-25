import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  // No HMR: several tools and browsers share one dev server, and reloads mid-capture would spoil screenshots.
  server: { port: 5173, strictPort: true, hmr: false, host: '127.0.0.1', fs: { allow: ['.', '/tmp'] }, watch: { ignored: ['**/tools/**', '**/node_modules/**'] } },
  // Fixed dependency list: no re-bundling (and no broken pages) when someone imports a new three/addons file.
  optimizeDeps: { noDiscovery: true, include: ['three', 'postprocessing', 'n8ao', 'three-mesh-bvh'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 2500, assetsInlineLimit: 0, rollupOptions: { input: 'index.html' } },
  test: { include: ['tests/**/*.test.js'], environment: 'node' },
});
