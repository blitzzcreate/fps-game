// Rough Trustee made of boxes and cylinders, used when the model file is missing. Same joints, so the fight is unchanged.
import { BoxGeometry, CylinderGeometry, Mesh, Object3D } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const T = 'M_tr_tank', S = 'M_tr_steel', B = 'M_tr_brass', L = 'M_tr_lag', R = 'M_tr_rime', G = 'M_tr_lamp';
// joint: [[kind, size, absolute centre, material], ...]; box size [w,h,d], cyl size [r, length, axis]
const PARTS = {
  chassis: [['c', [1.55, 9, 'z'], [0, 2.1, 0.2], T], ['b', [3, 0.3, 10.4], [0, 0.95, 0], S], ['b', [0.1, 0.44, 0.44], [-1.7, 1.7, 0.8], G], ['b', [0.1, 0.44, 0.44], [1.7, 1.7, 0.8], G]], wheel: [['c', [0.8, 0.5, 'x'], [0, 0.82, 0], S]],
  plough: [['b', [4.2, 0.9, 0.5], [0, 0.55, -6.4], S], ['b', [0.2, 0.2, 7.6], [0.9, 1.1, -2], S], ['b', [0.2, 0.2, 7.6], [-0.9, 1.1, -2], S]], spray: [['b', [4.2, 0.2, 0.2], [0, 0.5, 6.4], B]], header: [['c', [0.3, 2.8, 'y'], [0, 2.4, 1.6], S]],
  press: [['b', [1.2, 0.8, 1.6], [0, 3.7, -4.8], B]], screw: [['c', [0.13, 1, 'y'], [0, 4, -5.5], B], ['c', [0.4, 0.12, 'y'], [0, 3.5, -5.5], G]], lamp: [['c', [0.3, 0.5, 'y'], [0, 4.95, -4.8], G]], drum: [['c', [0.85, 0.7, 'z'], [0, 1.9, 5.3], G]], shut_l: [['b', [1.1, 2, 0.1], [-0.56, 1.9, 5.75], T]], shut_r: [['b', [1.1, 2, 0.1], [0.56, 1.9, 5.75], T]],
};
for (let i = 1; i <= 4; i++) { const x = i % 2 ? -2.1 : 2.1, z = i < 3 ? -3.6 : 3.6, s = Math.sign(x); PARTS[`runner_${i}`] = [['b', [0.24, 0.3, 3.8], [x, 0.16, z], S], ['b', [0.5, 0.6, 0.7], [x, 0.8, z], G]]; PARTS[`lid_${i}`] = [['b', [0.08, 0.6, 0.7], [x + s * 0.32, 0.8, z], S]]; }
for (let i = 1; i <= 3; i++) { const z = (i - 2) * 2.6; PARTS[`coil_${i}`] = [['b', [1.5, 0.9, 1.8], [0, 4, z], G]]; PARTS[`rime_${i}`] = [['b', [2, 1.3, 2.2], [0, 4, z], R]]; } for (let i = 1; i <= 8; i++) PARTS[`seal_${i}`] = [['c', [0.9, 0.04, 'y'], [-13.5 + 3 * i, -10, 0], G]];

const mesh = ([kind, s, at, mat], p) => { const g = kind === 'b' ? new BoxGeometry(...s) : new CylinderGeometry(s[0], s[0], s[1], 24), m = new Mesh(ensureWearAttributes(g), getMaterial(mat)); m.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); if (kind === 'c' && s[2] === 'x') m.rotation.z = Math.PI / 2; if (kind === 'c' && s[2] === 'z') m.rotation.x = Math.PI / 2; m.castShadow = m.receiveShadow = true; return m; };
export function buildStandIn(root, RIG, headless) {
  const nodes = new Map([['world', root]]); for (const [name, j] of Object.entries(RIG.joints)) { if (name === 'world') continue; const o = new Object3D(), a = RIG.joints[j.parent].at; o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); nodes.get(j.parent).add(o); nodes.set(name, o); }
  if (headless) return; for (const [name, list] of Object.entries(PARTS)) for (const [i, d] of list.entries()) { const m = mesh(d, RIG.joints[name].at); m.name = `${name}_${i}__mesh`; nodes.get(name).add(m); }
}
