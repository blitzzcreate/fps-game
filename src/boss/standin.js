// Rough Foreman made of boxes and cylinders, used when the model file is missing. Same joints, so the fight is unchanged.
import { BoxGeometry, CylinderGeometry, Mesh, Object3D } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const Y = 'M_paint_yellow', D = 'M_steel_dark', S = 'M_steel', A = 'M_armor';
// joint: [[kind, size, absolute centre, material, rotation?], ...]; box size [w,h,d], cyl size [r, length, axis]
const PARTS = {
  chassis: [['b', [9, 2.6, 9], [0, 6.8, 0], Y], ['c', [5.2, 0.8, 'y'], [0, 8.4, 0], D]],
  waist: [['c', [5.8, 0.5, 'y'], [0, 9.0, 0], S]],
  torso: [['b', [9.6, 7.6, 7.6], [0, 13.6, 0.6], Y], ['b', [15, 4, 7], [0, 19, 0.6], Y], ['c', [3.1, 2.6, 'z'], [0, 13, -4.4], D], ['b', [5, 3.4, 5.5], [0, 17.6, 5.6], D], ['c', [0.5, 8, 'y'], [-3.6, 24.4, 4.4], D], ['c', [0.45, 7, 'y'], [-1.9, 23.9, 5], D], ['b', [0.6, 12, 0.6], [3.2, 27, 4.2], Y], ['b', [0.6, 12, 0.6], [6.2, 27, 4.4], Y], ['c', [2.2, 2.4, 'x'], [8.2, 19, -0.5], D], ['c', [1.9, 2.2, 'x'], [-7.8, 19, -0.5], D]],
  ballast: [['b', [7, 4.4, 3.2], [0, 17.6, 9.2], D]],
  door_l: [['b', [2.4, 4.3, 0.45], [-1.24, 13, -6.1], A]], door_r: [['b', [2.4, 4.3, 0.45], [1.24, 13, -6.1], A]],
  core: [['c', [1.9, 1.2, 'z'], [0, 13, -4.6], 'M_boss_furnace']],
  cannon: [['c', [1.0, 1.4, 'z'], [-4.9, 14.7, -4.6], D]], cannon_barrel: [['c', [0.34, 4.2, 'z'], [-4.9, 14.7, -7.1], S]], mg: [['b', [0.7, 0.6, 2.4], [4.7, 11.5, -5.2], D]],
  neck: [['b', [1.6, 2.4, 1.8], [0, 22.2, -3.0], D]], head: [['b', [3.6, 2.3, 3.0], [0, 23.9, -4.4], Y], ['b', [3.0, 0.4, 0.3], [0, 24.3, -6.0], 'M_boss_eye'], ['b', [1.8, 0.4, 0.3], [0, 23.5, -6.0], 'M_boss_eye']],
  msl_l: [['b', [3.5, 2.6, 4.4], [-5.7, 23.7, 0.9], D], ['b', [2.9, 2.0, 0.2], [-5.7, 23.7, -1.4], 'M_boss_weak']], msl_r: [['b', [3.5, 2.6, 4.4], [5.7, 23.7, 0.9], D], ['b', [2.9, 2.0, 0.2], [5.7, 23.7, -1.4], 'M_boss_weak']],
  plate_l_a: [['b', [3.7, 2.8, 0.25], [-5.7, 23.7, -1.75], A]], plate_l_b: [['b', [0.25, 2.8, 4.4], [-7.75, 23.7, 0.9], A]], plate_r_a: [['b', [3.7, 2.8, 0.25], [5.7, 23.7, -1.75], A]], plate_r_b: [['b', [0.25, 2.8, 4.4], [7.75, 23.7, 0.9], A]],
  plate_c1: [['b', [2.6, 3.6, 0.4], [-5.6, 17, -3.5], A]], plate_c2: [['b', [2.6, 3.8, 0.4], [5.6, 16.6, -3.7], A]], plate_c3: [['b', [5.4, 2.0, 0.4], [0, 18.2, -4.7], A]],
  up_r: [['b', [2.2, 7.8, 1.9], [9.2, 15.4, -0.5], Y]], ext_r: [['b', [1.6, 8, 1.35], [9.2, 14, -0.5], S], ['c', [1.15, 2.4, 'x'], [9.2, 10, -0.5], D]], fore_r: [['b', [1.6, 0.85, 14.4], [9.2, 10, -8.2], Y], ['c', [0.5, 1.9, 'x'], [9.2, 10, -0.5], 'M_boss_weak']], wrist_r: [['c', [0.75, 1.2, 'z'], [9.2, 10, -15.4], D]], carrier: [['b', [0.7, 0.9, 6.6], [10.4, 10, -18.7], Y], ['c', [0.8, 2.6, 'x'], [9.6, 10, -21.9], D]],
  wheel: [['c', [4.2, 0.7, 'x'], [9.2, 10, -21.9], D], ...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return ['b', [1.6, 1.3, 1.1], [9.2, 10 + Math.cos(a) * 4.35, -21.9 + Math.sin(a) * 4.35], Y, [Math.PI / 2 - a + Math.PI / 2, 0, 0]]; })],
  up_l: [['b', [1.8, 6.8, 1.7], [-8.6, 15.8, -0.5], Y]], ext_l: [['b', [1.3, 7, 1.2], [-8.6, 14.5, -0.5], S], ['c', [0.95, 2.0, 'x'], [-8.6, 11, -0.5], D]], fore_l: [['b', [1.3, 1.4, 8.2], [-8.6, 11, -4.7], Y]], grab: [['c', [1.0, 1.8, 'y'], [-8.6, 10.1, -9], D]],
};
for (const k of ['fl', 'fr', 'bl', 'br']) { const sx = k[1] === 'l' ? -1 : 1, sz = k[0] === 'f' ? -1 : 1; PARTS[`leg_${k}`] = [['b', [1.5, 1.6, 6.4], [sx * 6.5, 5.0, sz * 6.3], Y, [sz * -0.52, sx * sz * 0.84, 0]]]; PARTS[`pod_${k}`] = [['b', [3.1, 1.9, 7.2], [sx * 8.4, 1.5, sz * 8], D], ['b', [3.7, 0.4, 8.6], [sx * 8.4, 3.2, sz * 8], Y]]; }

export function buildStandIn(root, RIG, headless) {
  const nodes = new Map([['foreman', root]]);
  for (const [name, j] of Object.entries(RIG.joints)) { if (name === 'foreman') continue; const o = new Object3D(), a = RIG.joints[j.parent].at; o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); nodes.get(j.parent).add(o); nodes.set(name, o); }
  for (let i = 0; i < 5; i++) { const p = RIG.joints[`finger_${i}`].at; PARTS[`finger_${i}`] = [['b', [0.5, 3.2, 0.5], [p[0], p[1] - 1.5, p[2]], A]]; }
  if (headless) return;
  for (const [name, list] of Object.entries(PARTS)) for (const [kind, s, at, mat, rot] of list) {
    const g = kind === 'b' ? new BoxGeometry(...s) : new CylinderGeometry(s[0], s[0], s[1], 28), p = RIG.joints[name].at, m = new Mesh(ensureWearAttributes(g), getMaterial(mat)); m.name = `${name}__mesh`; m.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]);
    if (kind === 'c' && s[2] === 'x') m.rotation.z = Math.PI / 2; if (kind === 'c' && s[2] === 'z') m.rotation.x = Math.PI / 2; if (rot) m.rotation.set(rot[0], rot[1], rot[2], 'YXZ'); m.castShadow = m.receiveShadow = true; nodes.get(name).add(m);
  }
}
