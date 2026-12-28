// Rough Paymaster made of boxes and cylinders, used when the model file is missing. Same joints, so the fight is unchanged.
import { BoxGeometry, CylinderGeometry, Group, Mesh, Object3D, SphereGeometry } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const V = 'M_pm_vault', C = 'M_pm_cream', D = 'M_steel_dark', T = 'M_steel', B = 'M_brass', L = 'M_pm_lamp', S = 'M_salt';
// joint: [[kind, size, absolute centre, material], ...]; box size [w, h, d], cyl size [r, length, axis]
const PARTS = {
  body: [['b', [4.5, 3.9, 0.3], [0, 4.4, 2.1], V], ['b', [0.3, 3.9, 4.2], [-2.1, 4.4, 0], V], ['b', [0.3, 3.9, 4.2], [2.1, 4.4, 0], V], ['b', [4.5, 0.3, 4.4], [0, 6.2, 0], V], ['b', [4.5, 0.3, 4.4], [0, 2.6, 0], V], ['b', [1.1, 3.9, 0.3], [-1.7, 4.4, -2.1], V], ['b', [1.1, 3.9, 0.3], [1.7, 4.4, -2.1], V], ['b', [4.5, 0.7, 0.3], [0, 6, -2.1], V], ['b', [4.5, 0.9, 0.3], [0, 2.9, -2.1], V], ...Array.from({ length: 12 }, (_, i) => ['c', [0.14, 0.16, 'z'], [1.5 * Math.cos((i * Math.PI) / 6), 4.6 + 1.5 * Math.sin((i * Math.PI) / 6), -2.32], L])],
  door: [['c', [1.24, 0.4, 'z'], [0, 4.6, -2.3], C]], wheel: [['b', [1.5, 0.1, 0.1], [0, 4.6, -2.7], B], ['b', [0.1, 1.5, 0.1], [0, 4.6, -2.7], B]], hatch: [['b', [1.5, 0.45, 0.1], [0, 2.78, -2.34], B]], drum: [['c', [0.85, 2.6, 'x'], [0, 4.6, -0.85], L]],
  seal_l: [['b', [0.12, 1.7, 1.8], [-2.32, 5.2, 0.6], C]], seal_r: [['b', [0.12, 1.7, 1.8], [2.32, 5.2, 0.6], C]], seal_top: [['b', [3, 0.12, 2.6], [0, 6.38, 1], C], ['b', [3, 0.8, 0.12], [0, 5.9, 2.28], C]],
};
for (const [s, x] of [['l', -2.72], ['r', 2.72]]) { PARTS[`gun_${s}`] = [['b', [0.5, 0.7, 0.9], [x, 5.45, -1.3], D]]; PARTS[`barrel_${s}`] = [['c', [0.13, 1.5, 'z'], [x, 5.45, -2.3], T]]; }
export function buildStandIn(root, RIG, headless) {
  const at = (n) => RIG.joints[n].at; for (const k of ['fl', 'fr', 'hl', 'hr']) { const h = at(`hip_${k}`), n = at(`knee_${k}`), a = at(`foot_${k}`), mid = (p, q) => p.map((v, i) => (v + q[i]) / 2); PARTS[`hip_${k}`] = [['b', [0.5, 1.7, 0.6], mid(h, n), V, Math.atan2(n[2] - h[2], n[1] - h[1])]]; PARTS[`knee_${k}`] = [['s', [0.3], n, L], ['b', [0.4, 1.3, 0.45], mid(n, a), D, Math.atan2(a[2] - n[2], a[1] - n[1])]]; PARTS[`cap_${k}`] = [['b', [0.62, 0.7, 0.3], [n[0], n[1], n[2] + (k[0] === 'f' ? -0.28 : 0.28)], C]]; PARTS[`foot_${k}`] = [['c', [0.42, 0.3, 'y'], [a[0], 0.15, a[2]], D]]; }
  for (const n in RIG.joints) if (n.startsWith('riv_')) PARTS[n] = [['s', [0.14], at(n), B]];
  const nodes = new Map([['paymaster', root]]); for (const [name, j] of Object.entries(RIG.joints)) { if (name === 'paymaster') continue; const o = new Object3D(), a = at(j.parent); o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); nodes.get(j.parent).add(o); nodes.set(name, o); }
  if (headless) return; const mesh = ([kind, s, c, mat, rx = 0], p) => { const g = kind === 'b' ? new BoxGeometry(...s) : kind === 's' ? new SphereGeometry(s[0], 14, 10) : new CylinderGeometry(s[0], s[0], s[1], 24), m = new Mesh(ensureWearAttributes(g), getMaterial(mat)); m.position.set(c[0] - p[0], c[1] - p[1], c[2] - p[2]); m.rotation.x = rx; if (s[2] === 'x' && kind === 'c') m.rotation.z = Math.PI / 2; if (s[2] === 'z' && kind === 'c') m.rotation.x = Math.PI / 2; m.castShadow = m.receiveShadow = true; return m; };
  for (const [name, list] of Object.entries(PARTS)) for (const [i, d] of list.entries()) { const m = mesh(d, at(name)); m.name = `${name}_${i}__mesh`; nodes.get(name).add(m); }
  for (const [name, d] of Object.entries({ TUB: ['b', [1.5, 1, 1.5], [0, 0, 0], T], HEAP: ['c', [1.3, 0.9, 'y'], [0, 0.45, 0], S], SCRIP: ['c', [1.2, 0.4, 'y'], [0, 0.2, 0], B], TOKEN: ['c', [0.09, 0.02, 'y'], [0, 0, 0], B] })) { const g = new Group(); g.name = name; g.add(mesh(d, [0, 0, 0])); root.add(g); }
}
