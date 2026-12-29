// Rough Receiver made of boxes and cylinders, used when the model file is missing. Same joints, so the fight is unchanged.
import { BoxGeometry, CylinderGeometry, Mesh, Object3D } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const H = 'M_rc_hull', W = 'M_rc_white', S = 'M_rc_steel', B = 'M_rc_brass', D = 'M_rc_deck', O = 'M_rc_wood', G = 'M_rc_lamp';
// joint: [[kind, size, absolute centre, material], ...]; box size [w,h,d], cyl size [r, length, axis]
const PARTS = {
  pontoon: [['b', [16, 2.4, 30], [0, 4.4, 0], H], ['b', [2.6, 0.6, 5], [9.3, 5.3, 6.5], O], ...[[-6.6, 11], [6.6, 11], [-6.6, -11], [6.6, -11]].map(([x, z]) => ['c', [0.8, 2.8, 'y'], [x, 1.8, z], S]), ...[[-7.3, 11], [7.3, 11], [-7.3, -13.6], [7.3, -13.6]].map(([x, z]) => ['c', [0.55, 9, 'y'], [x, 10.1, z], S])],
  works: [['c', [1.2, 7, 'y'], [0, 9.1, 1], W], ...[[-5.2, 10.6], [5.2, 11.6], [-5.2, 0.6]].map(([x, z]) => ['c', [1, 1.9, 'y'], [x, 6.55, z], S]), ['b', [3.2, 1.2, 1.6], [0, 6.2, 13.8], S], ['b', [0.6, 0.6, 0.1], [0, 6.3, 12.94], G]],
  house: [['b', [0.5, 4, 8], [-4.95, 7.6, -8], W], ['b', [0.5, 4, 8], [4.95, 7.6, -8], W], ['b', [9.4, 4, 0.5], [0, 7.6, -11.75], W], ['b', [10.4, 0.5, 8], [0, 9.85, -8], S]], hdoor_l: [['b', [2.35, 4, 0.2], [-3.52, 7.6, -4.3], S]], hdoor_l2: [['b', [2.35, 4, 0.2], [-1.18, 7.6, -4.3], S]], hdoor_r: [['b', [2.35, 4, 0.2], [3.52, 7.6, -4.3], S]], hdoor_r2: [['b', [2.35, 4, 0.2], [1.18, 7.6, -4.3], S]],
  drum: [['c', [0.7, 4.4, 'x'], [0, 7.3, -8], S]], coil: [['c', [1.2, 3.6, 'x'], [0, 7.3, -8], G]], suction: [['c', [0.4, 5, 'y'], [-11, 7.8, 0], S]],
  slew: [['c', [1.6, 0.5, 'y'], [0, 12.8, 1], S], ['b', [2.4, 1.8, 2.8], [0, 13.9, 0.8], W], ['b', [2.6, 1.6, 1.6], [0, 14, -2], S], ['b', [0.3, 8, 0.3], [-0.6, 17, -0.2], W], ['b', [0.3, 8, 0.3], [0.6, 17, -0.2], W]], lantern: [['c', [0.7, 1.4, 'y'], [0, 15.6, 1], G]], ticket: [['b', [0.3, 1, 0.02], [0, 13.05, 2.62], O]],
  jib: [['b', [1.3, 1.1, 16], [0, 13.4, 10.6], W]], jib_in: [['b', [0.9, 0.8, 16], [0, 13.4, 11.6], W]], fly: [['b', [1.2, 0.8, 14], [0, 12.1, 26.6], W], ['b', [0.4, 1.6, 0.4], [0, 12.8, 19.6], S]], luff_l: [['b', [0.07, 1, 0.07], [-0.55, 20.1, -0.6], S]], luff_r: [['b', [0.07, 1, 0.07], [0.55, 20.1, -0.6], S]],
  grab: [['b', [1.6, 0.5, 1.1], [0, 14.1, 24], S]], jaw_a: [['b', [1.8, 1.1, 0.9], [0, 12.95, 24.46], S]], jaw_b: [['b', [1.8, 1.1, 0.9], [0, 12.95, 23.54], S]],
};
[[-8.15, 6], [-8.15, -6], [8.15, -6.6], [8.15, 0.4]].forEach(([x, z], i) => { PARTS[`cock_${i + 1}`] = [['c', [0.42, 0.5, 'x'], [x, 3.7, z], G]]; }); [[-5.2, 10.6], [5.2, 11.6], [-5.2, 0.6]].forEach(([x, z], i) => { PARTS[`pump_${i + 1}`] = [['c', [0.5, 0.4, 'y'], [x, 7.6, z], G], ['c', [0.8, 0.2, 'y'], [x, 7.9, z], B]]; });
for (let i = 1; i <= 4; i++) PARTS[`rope_${i}`] = [['b', [0.05, 1, 0.05], [0, 14.5, 24], S]]; for (let i = 1; i <= 6; i++) PARTS[`lot_${i}`] = [['b', [1.5, 1.15, 1.5], [-12 + 3 * i, -10, 4], O]];

const mesh = ([kind, s, at, mat], p) => { const g = kind === 'b' ? new BoxGeometry(...s) : new CylinderGeometry(s[0], s[0], s[1], 24), m = new Mesh(ensureWearAttributes(g), getMaterial(mat)); m.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); if (kind === 'c' && s[2] === 'x') m.rotation.z = Math.PI / 2; m.castShadow = m.receiveShadow = true; return m; };
export function buildStandIn(root, RIG, headless) {
  const nodes = new Map([['receiver', root]]); for (const [name, j] of Object.entries(RIG.joints)) { if (name === 'receiver') continue; const o = new Object3D(), a = RIG.joints[j.parent].at; o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); nodes.get(j.parent).add(o); nodes.set(name, o); }
  if (headless) return; for (const [name, list] of Object.entries(PARTS)) for (const [i, d] of list.entries()) { const m = mesh(d, RIG.joints[name].at); m.name = `${name}_${i}__mesh`; nodes.get(name).add(m); }
}
