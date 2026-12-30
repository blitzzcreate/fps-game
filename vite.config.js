import { createHash } from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { defineConfig } from 'vite'; import { packAudio } from './tools/pack-audio.mjs';

/** assets.json: what is in every file of the game, for the copies on the player's disk (src/core/net.js). */
const fileSums = (out) => { const dir = path.join(out, 'assets'), sums = {}; for (const f of fs.readdirSync(dir, { recursive: true })) { const p = path.join(dir, f); if (/\.(js|css)$/.test(f) || !fs.statSync(p).isFile()) continue; sums[`assets/${f.split(path.sep).join('/')}`] = createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 12); } fs.writeFileSync(path.join(out, 'assets.json'), JSON.stringify(sums)); };
/** After a build: pack the sounds and leave out files only the development pages use. */
const finishBuild = () => { let out = 'dist'; return { name: 'finish-build', apply: 'build', configResolved(c) { out = path.resolve(c.root, c.build.outDir); }, closeBundle() { const r = packAudio(out); fs.rmSync(path.join(out, 'assets/hdri/dev_1k.hdr'), { force: true }); fileSums(out); if (r) console.log(`packed ${r.count} sounds into ${r.packs.join(', ')} (${(r.bytes / 1048576).toFixed(1)} MB)`); } }; };
export default defineConfig({
  base: './', plugins: [finishBuild()],
  // No HMR: several tools and browsers share one dev server, and reloads mid-capture would spoil screenshots.
  server: { port: 5173, strictPort: true, hmr: false, host: '127.0.0.1', fs: { allow: ['.', '/tmp'] }, watch: { ignored: ['**/tools/**', '**/node_modules/**'] } },
  // Fixed dependency list: no re-bundling (and no broken pages) when someone imports a new three/addons file.
  optimizeDeps: { noDiscovery: true, include: ['three', 'postprocessing', 'n8ao', 'three-mesh-bvh'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 2500, assetsInlineLimit: 0, rollupOptions: { input: 'index.html' } },
  test: { include: ['tests/**/*.test.js'], environment: 'node' },
});
