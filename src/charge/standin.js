// Rough Charge made of boxes and cylinders, used when the model file is missing. Same joints, so the fight is unchanged.
import { BoxGeometry, CylinderGeometry, Mesh, Object3D } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const F = 'M_ch_frame', G = 'M_ch_glass', C = 'M_ch_copper', S = 'M_ch_slate', P = 'M_ch_porcelain', X = 'M_ch_crystal', L = 'M_ch_lamp';
// joint: [[kind, size, absolute centre, material], ...]; box size [w,h,d], cyl size [r, length, axis]
const PARTS = {
  frame: [['b', [20, 0.3, 4.4], [0, 0.2, 0], F], ['b', [20, 0.25, 4.4], [0, 6.3, 0], F], ...[-9.85, -6.4, -2.4, 2.4, 6.4, 9.85].flatMap((x) => [-2.05, 2.05].map((z) => ['b', [0.25, 6.2, 0.25], [x, 3.2, z], F])), ...[-8.1, -4.4, 4.4, 8.1].map((x) => ['b', [3.2, 4.9, 3.8], [x, 3.1, 0], G]), ['b', [4.6, 2.6, 0.2], [0, 4.7, 2.2], S], ['b', [4.6, 2.6, 0.2], [0, 4.7, -2.2], S], ['c', [0.35, 0.1, 'x'], [-10.12, 1.3, 0], L], ['c', [0.35, 0.1, 'x'], [10.12, 1.3, 0], L]],
  door_f: [['b', [3.4, 2.4, 0.12], [0, 2.1, 2.26], S]], door_b: [['b', [3.4, 2.4, 0.12], [0, 2.1, -2.26], S]], fuse: [['c', [0.55, 3.8, 'z'], [0, 2, 0], L]], needle_f: [['b', [0.05, 1, 0.04], [0, 4.7, 2.42], L]], needle_b: [['b', [0.05, 1, 0.04], [0, 4.7, -2.42], L]],
  crust_1: [['b', [3.7, 4.9, 4.7], [-8.4, 3.2, 0], X]], crust_2: [['b', [3.8, 4.9, 4.7], [-4.4, 3.2, 0], X], ['b', [3.8, 4.9, 4.7], [4.4, 3.2, 0], X]], crust_3: [['b', [3.7, 4.9, 4.7], [8.4, 3.2, 0], X]], carriage: [['b', [16.8, 0.4, 3.6], [0, 17.4, 0], F]],
};
for (const [i, [x, z]] of [[-8, 1.6], [8, 1.6], [-8, -1.6], [8, -1.6]].entries()) { PARTS[`string_${i + 1}`] = [['c', [0.32, 1.2, 'y'], [x, 7.2, z], P]]; PARTS[`cable_${i + 1}`] = [['c', [0.05, 1, 'y'], [x, 16.7, z], F]]; }
for (const [i, [x, z]] of [[-9, 1.8], [9, 1.8], [-9, -1.8], [9, -1.8]].entries()) for (let k = 1; k <= 5; k++) PARTS[`chain_${i + 1}_${k}`] = [['c', [0.06, 1.8, 'y'], [x, -0.6, z], C]];

const mesh = ([kind, s, at, mat], p) => { const g = kind === 'b' ? new BoxGeometry(...s) : new CylinderGeometry(s[0], s[0], s[1], 20), m = new Mesh(ensureWearAttributes(g), getMaterial(mat)); m.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); if (kind === 'c' && s[2] === 'x') m.rotation.z = Math.PI / 2; if (kind === 'c' && s[2] === 'z') m.rotation.x = Math.PI / 2; m.castShadow = m.receiveShadow = true; return m; };
export function buildStandIn(root, RIG, headless) {
  const nodes = new Map([['world', root]]); for (const [name, j] of Object.entries(RIG.joints)) { if (name === 'world') continue; const o = new Object3D(), a = RIG.joints[j.parent].at; o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); nodes.get(j.parent).add(o); nodes.set(name, o); }
  if (headless) return; for (const [name, list] of Object.entries(PARTS)) for (const [i, d] of list.entries()) { const m = mesh(d, RIG.joints[name].at); m.name = `${name}_${i}__mesh`; nodes.get(name).add(m); }
}
