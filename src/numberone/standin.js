// Rough Number One made of boxes and cylinders, used when the model file is missing. Same joints, so the fight is unchanged.
import { BoxGeometry, CylinderGeometry, Mesh, Object3D } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const I = 'M_n1_iron', P = 'M_n1_paint', S = 'M_n1_steel', B = 'M_n1_brass', G = 'M_n1_lamp', C = 'M_n1_salt';
// joint: [[kind, size, absolute centre, material], ...]; box size [w,h,d], cyl size [r, length, axis]
const PARTS = { chocks_a: [], chocks_b: [], rail: [['b', [42.6, 0.3, 0.5], [0, 0.55, -29.5], S]], shearer: [['b', [3, 0.9, 1.6], [0, 0.95, -30], P]], drum: [['c', [1.15, 0.8, 'z'], [0, 1.6, -29.1], S], ['c', [0.5, 0.1, 'z'], [0, 1.6, -28.66], G]], spout: [['b', [0.8, 1.6, 0.8], [0, 3.4, -30.1], P]], crown: [['c', [0.8, 0.8, 'z'], [0, 9, -31.1], I], ['c', [0.66, 0.1, 'z'], [0, 9, -30.66], G]], bell: [['c', [0.3, 0.5, 'y'], [2.9, 9.2, -31.1], B]] };
for (let i = 0; i < 17; i++) { const x = -20.14 + 2.518 * i; PARTS[i % 2 ? 'chocks_b' : 'chocks_a'].push(['b', [2.4, 0.6, 2], [x, 0.7, -32.5], P], ['b', [2.4, 0.5, 2.2], [x, 10.1, -32.4], P], ['c', [0.3, 9, 'y'], [x - 0.6, 5.3, -32.2], S], ['c', [0.3, 9, 'y'], [x + 0.6, 5.3, -32.2], S], ['b', [2.4, 8.4, 0.3], [x, 5.4, -33], I]); }
for (let i = 1; i <= 6; i++) PARTS[`cowl_${i}`] = [['b', [7.05, 2.2, 0.3], [-17.8333 + 7.1333 * (i - 1), 1.5, -28.7], P]];
for (const [s, x] of [['l', -9], ['r', 9]]) {
  PARTS[`lamp_${s}`] = [['c', [0.42, 0.5, 'z'], [x, 8.1, -30.75], I], ['c', [0.34, 0.08, 'z'], [x, 8.1, -30.47], G]]; PARTS[`slew_${s}`] = [['c', [0.95, 1.3, 'y'], [x, 5.6, -31.3], I], ['c', [0.62, 0.7, 'z'], [x, 5.6, -30.9], G]]; PARTS[`arm_${s}`] = [['c', [0.44, 7, 'z'], [x, 5.6, -27.5], P]];
  for (let i = 1; i <= 4; i++) PARTS[`s${i}_${s}`] = [['c', [0.43 - 0.05 * i, 7.4, 'z'], [x, 5.6, -27.5], S]]; PARTS[`knuckle_${s}`] = [['c', [0.42, 0.9, 'x'], [x, 5.6, -23.7], G], ['c', [0.25, 1.6, 'z'], [x, 5.6, -22.6], I]]; PARTS[`head_${s}`] = [['c', [0.6, 1.3, 'z'], [x, 5.6, -20.95], S]];
  for (const [c, q] of [['a', -1], ['b', 1]]) { PARTS[`scov_${s}_${c}`] = [['b', [0.8, 1.4, 0.12], [x + q * 0.4, 5.6, -30.45], P]]; PARTS[`kcov_${s}_${c}`] = [['b', [0.12, 0.95, 0.95], [x + q * 0.52, 5.6, -23.7], P]]; }
}
[[-9, -4], [9, -4], [9, 10]].forEach(([x, z], i) => { const n = i + 1; PARTS[`pump_${n}`] = [['b', [2.2, 0.8, 2.2], [x, 0.8, z], P]]; PARTS[`prot_${n}`] = [['c', [0.6, 1.4, 'x'], [x, 1.3, z], G]]; PARTS[`pcov_${n}`] = [['b', [2.2, 0.8, 2.2], [x, 1.6, z], I]]; });
for (let i = 1; i <= 8; i++) PARTS[`block_${i}`] = [['b', [1.3, 1.3, 1.3], [-14 + 4 * (i - 1), -3, -20], C]];

const mesh = ([kind, s, at, mat], p) => { const g = kind === 'b' ? new BoxGeometry(...s) : new CylinderGeometry(s[0], s[0], s[1], 20), m = new Mesh(ensureWearAttributes(g), getMaterial(mat)); m.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); if (kind === 'c' && s[2] === 'x') m.rotation.z = Math.PI / 2; if (kind === 'c' && s[2] === 'z') m.rotation.x = Math.PI / 2; m.castShadow = m.receiveShadow = true; return m; };
export function buildStandIn(root, RIG, headless) {
  const nodes = new Map([['numberone', root]]); for (const [name, j] of Object.entries(RIG.joints)) { if (name === 'numberone') continue; const o = new Object3D(), a = RIG.joints[j.parent].at; o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); nodes.get(j.parent).add(o); nodes.set(name, o); }
  if (headless) return; for (const [name, list] of Object.entries(PARTS)) for (const [i, d] of list.entries()) { const m = mesh(d, RIG.joints[name].at); m.name = `${name}_${i}__mesh`; nodes.get(name).add(m); }
}
