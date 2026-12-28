// Rough Chairman made of boxes and cylinders, used when the model file is missing. Same joints, so the fight is unchanged.
import { BoxGeometry, CylinderGeometry, Mesh, Object3D } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const W = 'M_ch_wood', L = 'M_ch_leather', B = 'M_ch_brass', S = 'M_ch_iron', G = 'M_ch_lamp', C = 'M_ch_glass';
// joint: [[kind, size, absolute centre, material], ...]; box size [w,h,d], cyl size [r, length, axis]
const PARTS = {
  chair: [['b', [5, 0.8, 5], [0, 1.8, -33], W], ['b', [4.4, 1.8, 3.4], [0, 3.3, -32.4], L], ['b', [4.6, 0.3, 3.6], [0, 2.3, -32.4], B]], back: [['b', [4.2, 1, 0.9], [0, 4.7, -34], L], ['b', [0.6, 6, 1], [-1.8, 7.4, -34], W], ['b', [0.6, 6, 1], [1.8, 7.4, -34], W], ['b', [3.2, 2.6, 0.2], [0, 6.5, -34.3], S], ['b', [3.4, 3, 0.8], [0, 9.2, -34], L], ['b', [4.4, 0.4, 1.1], [0, 10.7, -34], B]],
  leaf_l: [['b', [1.5, 2.4, 0.14], [-0.76, 6.5, -32.95], L]], leaf_r: [['b', [1.5, 2.4, 0.14], [0.76, 6.5, -32.95], L]], seal: [['c', [1.05, 0.3, 'z'], [0, 6.55, -33.4], G]], head: [['c', [1.3, 0.3, 'z'], [0, 9.05, -33.1], B], ...Array.from({ length: 12 }, (_, i) => ['c', [0.17, 0.14, 'z'], [1.02 * Math.cos((i * Math.PI) / 6), 9.05 + 1.02 * Math.sin((i * Math.PI) / 6), -32.9], G])],
  wing_l: [['b', [0.3, 2.6, 1.2], [-2, 9, -32.8], L]], wing_r: [['b', [0.3, 2.6, 1.2], [2, 9, -32.8], L]], arm_l: [['b', [0.8, 0.5, 3], [-2.15, 5, -31.9], L]], arm_r: [['b', [0.8, 0.5, 3], [2.15, 5, -31.9], L]], bell: [['c', [0.35, 0.4, 'y'], [0, 11.2, -33.7], B]], rails: [['b', [0.4, 0.5, 52], [-8.2, 13.3, 1], S], ['b', [0.4, 0.5, 52], [8.2, 13.3, 1], S]],
  hand_l: [['b', [0.9, 0.9, 0.6], [-8.2, -0.5, 0], B], ['c', [0.12, 1.9, 'y'], [-8.2, -1, 0.4], W]], hand_r: [['c', [0.35, 1, 'y'], [8.2, -0.6, 0], B], ['c', [1, 0.7, 'y'], [8.2, -1.35, 0], W]],
};
for (let i = 1; i <= 5; i++) PARTS[`slat_${i}`] = [['b', [3.2, 0.5, 0.1], [0, 4.98 + 0.52 * i, -32.72], B]];
for (const [s, x] of [['l', -8.2], ['r', 8.2]]) { PARTS[`car_${s}`] = [['b', [1, 0.6, 1.6], [x, 12.8, 0], S]]; PARTS[`upper_${s}`] = [['b', [0.5, 6, 0.5], [x, 9, 0], B]]; PARTS[`fore_${s}`] = [['c', [0.3, 4.6, 'y'], [x, 3.1, 0], S], ['c', [0.36, 0.7, 'x'], [x, 5.7, 0], G]]; for (const i of [2, 3, 4]) PARTS[`f${i}_${s}`] = [['c', [0.3 - 0.05 * i, 4.6, 'y'], [x, 2.9, 0], B]]; PARTS[`f4_${s}`].push(['c', [0.28, 0.5, 'y'], [x, 0.62, 0], G]); for (const [k, q] of [['a', -1], ['b', 1]]) { PARTS[`ecov_${s}_${k}`] = [['b', [0.1, 0.8, 0.8], [x + q * 0.42, 5.7, 0], S]]; PARTS[`wcov_${s}_${k}`] = [['b', [0.1, 0.6, 0.6], [x + q * 0.36, 0.62, 0], S]]; } }
for (const [h, x, z] of [['g', -14.5, 2], ['h', 14.5, 2], ['j', 0, -21.5]]) { PARTS[`gov_${h}`] = [['c', [0.7, 0.25, 'y'], [x, 0.52, z], W], ['c', [0.07, 1.2, 'y'], [x, 1.2, z], S], ['c', [0.2, 0.3, 'y'], [x, 0.85, z], G]]; PARTS[`gball_${h}_a`] = [['c', [0.14, 0.28, 'y'], [x - 0.1, 1.1, z], B]]; PARTS[`gball_${h}_b`] = [['c', [0.14, 0.28, 'y'], [x + 0.1, 1.1, z], B]]; PARTS[`glass_${h}`] = [['c', [0.62, 1.4, 'y'], [x, 1.35, z], C]]; }

const mesh = ([kind, s, at, mat], p) => { const g = kind === 'b' ? new BoxGeometry(...s) : new CylinderGeometry(s[0], s[0], s[1], 24), m = new Mesh(ensureWearAttributes(g), getMaterial(mat)); m.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); if (kind === 'c' && s[2] === 'x') m.rotation.z = Math.PI / 2; if (kind === 'c' && s[2] === 'z') m.rotation.x = Math.PI / 2; m.castShadow = m.receiveShadow = true; return m; };
export function buildStandIn(root, RIG, headless) {
  const nodes = new Map([['chairman', root]]); for (const [name, j] of Object.entries(RIG.joints)) { if (name === 'chairman') continue; const o = new Object3D(), a = RIG.joints[j.parent].at; o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); nodes.get(j.parent).add(o); nodes.set(name, o); }
  if (headless) return; for (const [name, list] of Object.entries(PARTS)) for (const [i, d] of list.entries()) { const m = mesh(d, RIG.joints[name].at); m.name = `${name}_${i}__mesh`; nodes.get(name).add(m); }
}
