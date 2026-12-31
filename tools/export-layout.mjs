// Writes src/world/layout.js as JSON so Blender scripts can read it.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { LAYOUT } from '../src/world/layout.js';
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), 'blender', 'layout.json');
fs.writeFileSync(out, JSON.stringify(LAYOUT, null, 1));
for (const p of [...LAYOUT.cars, ...LAYOUT.cars2, ...LAYOUT.cars3, ...LAYOUT.cars4, ...LAYOUT.cars5, ...LAYOUT.cars6, ...LAYOUT.cars7, ...LAYOUT.cars8, ...LAYOUT.cars9, ...LAYOUT.cars10, ...LAYOUT.cars11, ...LAYOUT.cars12, ...LAYOUT.outriders]) console.log(p.id.padEnd(12), 'at', JSON.stringify(p.at), 'size', JSON.stringify(p.size), p.colliders.length, 'colliders', p.markers.length, 'markers');
