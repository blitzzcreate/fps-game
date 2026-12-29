// Rough Underwriter made of boxes and cylinders, used when the model file is missing. Same joints, so the fight is unchanged.
import { BoxGeometry, CylinderGeometry, Mesh, Object3D } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const A = 'M_uw_alu', E = 'M_uw_enamel', S = 'M_uw_steel', B = 'M_uw_brass', K = 'M_uw_salt', W = 'M_uw_wax', G = 'M_uw_lamp';
// joint: [[kind, size, absolute centre, material], ...]; box size [w,h,d], cyl size [r, length, axis]
const PARTS = {
  mast: [['b', [4.4, 24, 4.4], [0, 12.6, -34], A], ['b', [1.6, 1.4, 31], [0, 22.9, -18.5], A]], slew: [['c', [0.7, 2.6, 'y'], [0, 20.6, -4], S]], beam: [['b', [21.2, 1.1, 0.9], [0, 19.4, -4], A], ['c', [1.0, 1.1, 'z'], [0, 19.4, -4], B]], trolley: [['b', [1.8, 0.5, 1.4], [0, 22.1, -4], S]], chain: [['b', [0.14, 1, 0.14], [0, 21.1, -4], S]],
  hood: [['c', [1.15, 0.5, 'y'], [0, 18.1, -4], E], ['c', [1.3, 0.3, 'y'], [0, 17.78, -4], G], ['c', [0.95, 1.9, 'y'], [0, 16.5, -4], G], ['c', [1.2, 0.5, 'y'], [0, 15.2, -4], B]], seal: [['c', [1.3, 0.3, 'y'], [0, 14.75, -4], S], ['c', [1.15, 0.12, 'y'], [0, 14.56, -4], G]],
};
for (const [s, q] of [['l', -1], ['r', 1]]) {
  const x = q * 10.6; PARTS[`tongue_${s}`] = [['b', [15, 0.6, 0.5], [x - q * 7, 19.4, -4], S], ['c', [0.6, 0.8, 'z'], [x, 19.4, -4], B]]; PARTS[`rod_${s}`] = [['b', [0.1, 1, 0.1], [x, 18.9, -4], S]]; PARTS[`yoke_${s}`] = [['b', [0.5, 0.5, 3], [x, 8.9, -4], E]]; PARTS[`pan_${s}`] = [['b', [4, 0.35, 4], [x, 6.18, -4], A], ['b', [2.6, 0.9, 2.6], [x, 6.8, -4], K]];
  for (const [i, z] of [[1, -5.1], [2, -2.9]]) { PARTS[`link_${s}${i}`] = [['c', [0.34, 0.8, 'y'], [x, 8.1, z], G]]; PARTS[`lcov_${s}${i}`] = [['c', [0.44, 0.95, 'y'], [x, 8.1, z], S]]; }
}
[[1, 14], [1, -14], [-1, 14], [-1, -14]].forEach(([s, z], i) => { PARTS[`door_${i + 1}`] = [['c', [0.7, 3.4, 'z'], [s * 14.3, -28.0, z], G]]; });
for (let i = 1; i <= 8; i++) PARTS[`block_${i}`] = [['b', [1.5, 1.15, 1.5], [-12 + 3 * i, -10, 4], K]];

const mesh = ([kind, s, at, mat], p) => { const g = kind === 'b' ? new BoxGeometry(...s) : new CylinderGeometry(s[0], s[0], s[1], 24), m = new Mesh(ensureWearAttributes(g), getMaterial(mat)); m.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); if (kind === 'c' && s[2] === 'x') m.rotation.z = Math.PI / 2; if (kind === 'c' && s[2] === 'z') m.rotation.x = Math.PI / 2; m.castShadow = m.receiveShadow = true; return m; };
export function buildStandIn(root, RIG, headless) {
  const nodes = new Map([['underwriter', root]]); for (const [name, j] of Object.entries(RIG.joints)) { if (name === 'underwriter') continue; const o = new Object3D(), a = RIG.joints[j.parent].at; o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); nodes.get(j.parent).add(o); nodes.set(name, o); }
  if (headless) return; for (const [name, list] of Object.entries(PARTS)) for (const [i, d] of list.entries()) { const m = mesh(d, RIG.joints[name].at); m.name = `${name}_${i}__mesh`; nodes.get(name).add(m); }
}
