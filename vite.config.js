import fs from 'node:fs'; import path from 'node:path'; import { defineConfig } from 'vite'; import { packAudio } from './tools/pack-audio.mjs';

/** After a build: pack the sounds and leave out files only the development pages use. */
const finishBuild = () => { let out = 'dist'; return { name: 'finish-build', apply: 'build', configResolved(c) { out = path.resolve(c.root, c.build.outDir); }, closeBundle() { const r = packAudio(out); fs.rmSync(path.join(out, 'assets/hdri/dev_1k.hdr'), { force: true }); if (r) console.log(`packed ${r.count} sounds into ${r.packs.join(', ')} (${(r.bytes / 1048576).toFixed(1)} MB)`); } }; };
export default defineConfig({
  base: './', plugins: [finishBuild()],
  // No HMR: several tools and browsers share one dev server, and reloads mid-capture would spoil screenshots.
  server: { port: 5173, strictPort: true, hmr: false, host: '127.0.0.1', fs: { allow: ['.', '/tmp'] }, watch: { ignored: ['**/tools/**', '**/node_modules/**'] } },
  // Fixed dependency list: no re-bundling (and no broken pages) when someone imports a new three/addons file.
  optimizeDeps: { noDiscovery: true, include: ['three', 'postprocessing', 'n8ao', 'three-mesh-bvh'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 2500, assetsInlineLimit: 0, rollupOptions: { input: 'index.html' } },
  test: { include: ['tests/**/*.test.js'], environment: 'node' },
});
