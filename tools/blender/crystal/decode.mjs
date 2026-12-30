// Shipped robot models as bare points, for figures.py: Blender does not read meshopt, and a pillar has to keep the outline of what it was.
//   node tools/blender/crystal/decode.mjs <out.json> <type> <type> ...      {type: [{name, parent (index or -1), m (local matrix, by columns), p (points all over its meshes, 25 mm apart, in its own frame)}]}   A type without a model is left out.
import fs from 'node:fs'; import path from 'node:path'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { dequantize } from '@gltf-transform/functions'; import { MeshoptDecoder } from 'meshoptimizer';
const [out, ...types] = process.argv.slice(2), root = path.resolve(import.meta.dirname, '../../../public/assets/models/robots'); await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), r = (v) => Math.round(v * 1e4) / 1e4, all = {};
for (const t of types) {
  const file = `${root}/${t}.glb`; if (!fs.existsSync(file)) { console.log('no model yet:', t); continue; } const d = await io.read(file), list = (all[t] = []); await d.transform(dequantize());
  const walk = (node, parent) => {
    const k = list.length, name = node.getName(); /* the optimiser gives every mesh a child of its own: it goes with the node that has the pivot */ const own = /__mesh$/.test(name) && parent >= 0; if (!own) list.push({ name, parent, m: node.getMatrix().map(r), p: [], seen: new Set() }); const to = own ? list[parent] : list[k], w = own ? node.getMatrix() : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    for (const q of node.getMesh()?.listPrimitives() ?? []) { if (/decal/.test(q.getMaterial()?.getName() ?? '')) continue; const P = q.getAttribute('POSITION').getArray(), I = q.getIndices().getArray(), v = (i) => [0, 1, 2].map((c) => P[i * 3] * w[c] + P[i * 3 + 1] * w[4 + c] + P[i * 3 + 2] * w[8 + c] + w[12 + c]);
      for (let i = 0; i < I.length; i += 3) { const [A, B, C] = [v(I[i]), v(I[i + 1]), v(I[i + 2])], n = Math.min(60, Math.ceil(Math.max(Math.hypot(...A.map((x, k) => x - B[k])), Math.hypot(...A.map((x, k) => x - C[k])), Math.hypot(...B.map((x, k) => x - C[k]))) / 0.025)) || 1; for (let a = 0; a <= n; a++) for (let b = 0; a + b <= n; b++) { const x = A.map((q0, k) => r(q0 + ((B[k] - q0) * a + (C[k] - q0) * b) / n)), key = x.map((q0) => Math.round(q0 * 50)).join(); if (!to.seen.has(key)) { to.seen.add(key); to.p.push(...x); } } } }
    for (const c of node.listChildren()) walk(c, own ? parent : k);
  };
  for (const s of d.getRoot().listScenes()) for (const n of s.listChildren()) walk(n, -1);
}
fs.writeFileSync(out, JSON.stringify(all, (k, v) => (k === 'seen' ? undefined : v))); console.log(out, Object.fromEntries(Object.entries(all).map(([k, l]) => [k, l.length])));
