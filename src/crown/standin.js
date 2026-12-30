// Rough Crown made of boxes and hoops, used when the model file is missing. Same joints, so the fight is unchanged.
import { BoxGeometry, CylinderGeometry, Mesh, Object3D, TorusGeometry } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const at = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)], G = 'M_cr_gilt', I = 'M_cr_iron', S = 'M_cr_salt', C = 'M_cr_cloth', E = 'M_cr_ermine', L = 'M_cr_glow';
// joint: [[geometry, absolute centre, turn about y, lean, material], ...]
const PARTS = { band: [[new TorusGeometry(6.1, 0.3, 8, 48), [0, 2.8, 0], 0, Math.PI / 2, G]], bone: [[new TorusGeometry(5.7, 0.15, 6, 48), [0, 2.8, 0], 0, Math.PI / 2, I]], cap: [[new CylinderGeometry(2.4, 5.6, 2.6, 24), [0, 4.5, 0], 0, 0, C]], bag: [[new CylinderGeometry(5.5, 1.6, 2, 24), [0, 2.2, 0], 0, 0, C]], orb: [[new CylinderGeometry(0.6, 0.8, 1.6, 16), [0, 7.3, 0], 0, 0, G]], hub: [[new TorusGeometry(1.35, 0.09, 6, 24), [0, 5.35, 0], 0, Math.PI / 2, I]], chair: [[new BoxGeometry(1, 0.1, 0.9), [0, 3.9, 0], 0, 0, I], [new BoxGeometry(0.7, 0.7, 0.7), [0, 4.75, 0], 0, 0, L]], engine: [[new CylinderGeometry(0.5, 0.5, 0.9, 12), [0, 6.4, 0], 0, 0, I]] };
for (let i = 0; i < 8; i++) {
  const a = (i * Math.PI) / 4, h = a + Math.PI / 8, n = i + 1, bow = (w, d, m) => [[new BoxGeometry(w, 2.6, d), at(a, 6.2, 4.3), a, -0.1, m], [new BoxGeometry(w, d, 4.6), at(a, 3.7, 6.3), a, 0.12, m]];
  PARTS[`arch_${n}`] = bow(0.24, 0.24, I); PARTS[`salt_${n}`] = bow(0.6, 0.5, S); PARTS[`gild_${n}`] = bow(0.8, 0.66, G); PARTS[`leg_${n}`] = [[new BoxGeometry(0.28, 2.6, 0.28), at(a, 6.4, 1.3), a, 0, I]]; PARTS[`boot_${n}`] = [[new BoxGeometry(0.6, 2.4, 0.6), at(a, 6.4, 1.2), a, 0, G]]; PARTS[`skirt_${n}`] = [[new BoxGeometry(3.4, 1.7, 0.1), at(h, 5.8, 1.6), h, 0, E]];
}
for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 8; PARTS[`rib_${i + 1}`] = [[new BoxGeometry(0.2, 0.2, 1.8), at(a, 7, 3.4), a, 0, G], [new BoxGeometry(0.6, 0.6, 0.6), at(a, 7.35, 3.5), a, 0, L]]; PARTS[`brim_${i + 1}`] = [[new BoxGeometry(9, 0.08, 1.7), at(a, 6.7, 3.4), a, 0.1, C]]; }

export function buildStandIn(root, RIG, headless) {
  const nodes = new Map([['world', root]]); for (const [name, j] of Object.entries(RIG.joints)) { if (name === 'world') continue; const o = new Object3D(), a = RIG.joints[j.parent].at; o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); nodes.get(j.parent).add(o); nodes.set(name, o); }
  if (headless) return; for (const [name, list] of Object.entries(PARTS)) for (const [i, [g, p, ry, rx, mat]] of list.entries()) { const m = new Mesh(ensureWearAttributes(g), getMaterial(mat)), a = RIG.joints[name].at; m.position.set(p[0] - a[0], p[1] - a[1], p[2] - a[2]); m.rotation.set(rx, ry, 0, 'YXZ'); m.castShadow = m.receiveShadow = true; m.name = `${name}_${i}__mesh`; nodes.get(name).add(m); }
}
