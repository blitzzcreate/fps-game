// Prepares dist/ for hosting as a claude.ai artifact, which serves text, images, audio, fonts and scripts but not every binary type.
// Models, skies and sound packs become gzipped base64 text files, and a few lines in index.html turn them back when the game asks for them.
//   npm run build && node tools/build-artifact.mjs   ->  dist-artifact/
import fs from 'node:fs'; import path from 'node:path'; import { gzipSync } from 'node:zlib';
const root = path.resolve(import.meta.dirname, '..'), src = path.join(root, 'dist'), out = path.join(root, 'dist-artifact'); fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(src, out, { recursive: true });
const BIN = /\.(glb|hdr|bin)$/; let n = 0, bytes = 0; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (BIN.test(e.name)) { const b = gzipSync(fs.readFileSync(p), { level: 9 }).toString('base64'); fs.writeFileSync(`${p}.txt`, b); fs.rmSync(p); n++; bytes += b.length; } } }; walk(out);
const SEARCH = 'HARDPAN is a first-person shooter played in the browser with mouse and keyboard. You fight robots car by car along a runaway land-train crossing a white salt desert: slide, dash, reload, leap between moving trucks, then beat a building-sized excavator with guns that ride on rails. Realistic 3D graphics, cutscenes, spoken radio dialogue and music, with a checkpoint menu and three difficulty levels. Also called an FPS, shooting game, train shooter or boss fight game.';
const SHIM = `<script>
// The host serves models, skies and sound packs as gzipped base64 text; src/core/net.js calls this to turn them back into the binary files the game asks for.
window.__unpack = async (text) => { const t = text.trim(); let a; if (Uint8Array.fromBase64) a = Uint8Array.fromBase64(t); else { const s = atob(t); a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); } return new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
</script>`;
const page = path.join(out, 'index.html'); let html = fs.readFileSync(page, 'utf8'); if (!html.includes('<title>HARDPAN</title>')) throw new Error('unexpected index.html'); html = html.replace('<title>HARDPAN</title>', `<title>HARDPAN</title>\n<meta name="claude:search" content="${SEARCH}">\n${SHIM}`); fs.writeFileSync(page, html);
console.log(`${n} binary files wrapped (${(bytes / 1048576).toFixed(1)} MB as text) in ${path.relative(root, out)}`);
