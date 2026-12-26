// Rough Auditor made of boxes and cylinders, used when the model file is missing. Same joints, so the fight is unchanged.
import { BoxGeometry, CylinderGeometry, Group, Mesh, Object3D } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const R = 'M_aud_paint', D = 'M_steel_dark', S = 'M_steel', B = 'M_aud_blued', E = 'M_aud_eye', V = 'M_aud_vent', M = 'M_aud_melt';
// joint: [[kind, size, absolute centre, material, rotation?], ...]; box size [w,h,d], cyl size [r, length, axis]
const PARTS = {
  bridge: [['b', [16.4, 1.2, 0.7], [0, 6.9, -1.6], R], ['b', [16.4, 1.2, 0.7], [0, 6.9, 1.6], R], ['b', [0.5, 1.4, 3.2], [-2.6, 8.0, 0], D], ['b', [0.5, 1.4, 3.2], [2.6, 8.0, 0], D], ['b', [5.8, 0.4, 1.2], [0, 8.4, 0], R]],
  head: [['c', [0.7, 0.5, 'y'], [0, 8.9, 0], D], ['b', [2.2, 0.8, 1.0], [0, 9.3, 0.3], R]], brow: [['b', [5.0, 0.9, 0.6], [0, 9.35, -0.7], D], ...[-3, -2, -1, 0, 1, 2, 3].map((i) => ['c', [0.26, 0.2, 'z'], [i * 0.66, 9.35, -1.08], E])],
  trolley: [['b', [3.2, 0.5, 2.3], [0, 7.95, 0], R], ['b', [0.4, 1.6, 2.3], [-1.4, 7.1, 0], D], ['b', [0.4, 1.6, 2.3], [1.4, 7.1, 0], D]], cradle: [['b', [4.2, 0.35, 0.6], [0, 5.95, 0], R], ['b', [0.2, 1.7, 0.5], [-1.55, 5.1, 0], R], ['b', [0.2, 1.7, 0.5], [1.55, 5.1, 0], R]],
  crucible: [['c', [1.25, 1.9, 'y'], [0, 4.3, 0], D], ['c', [1.05, 0.06, 'y'], [0, 5.26, 0], M], ['b', [0.25, 1.5, 0.4], [-1.95, 3.9, 0], B], ['b', [0.25, 1.5, 0.4], [1.95, 3.9, 0], B], ['c', [0.2, 4.1, 'x'], [0, 4.4, 0], S]],
  core: [['c', [0.72, 1.4, 'y'], [0, 6.9, 0], M], ['c', [0.8, 0.16, 'y'], [0, 7.72, 0], D], ['c', [0.8, 0.16, 'y'], [0, 6.02, 0], D]],
  shut_0: [['b', [1.2, 1.5, 0.12], [0, 6.86, -0.84], R]], shut_1: [['b', [0.12, 1.5, 1.2], [0.84, 6.86, 0], R]], shut_2: [['b', [1.2, 1.5, 0.12], [0, 6.86, 0.84], R]], shut_3: [['b', [0.12, 1.5, 1.2], [-0.84, 6.86, 0], R]],
  hoist: [['b', [1.6, 0.8, 0.8], [0, 6.7, 2.5], D]], hook: [['b', [3.2, 0.4, 0.4], [0, 4.55, 2.6], R], ['c', [0.72, 0.5, 'y'], [0, 4.42, 2.6], B]], burner: [['c', [0.14, 13.6, 'x'], [0, 5.7, 3.4], B]],
};
for (const s of ['l', 'r']) {
  const q = s === 'l' ? -1 : 1; PARTS['leg_' + s] = [['b', [0.7, 0.6, 6.4], [q * 7.6, 2.0, 0], R], ['b', [0.6, 4.6, 0.6], [q * 7.6, 4.2, -1.9], R, [-0.18, 0, 0]], ['b', [0.6, 4.6, 0.6], [q * 7.6, 4.2, 1.9], R, [0.18, 0, 0]]]; PARTS['pod_' + s] = [['c', [0.3, 0.6, 'y'], [q * 5.9, 5.9, 0], D]]; PARTS['gun_' + s] = [['b', [0.9, 0.7, 1.4], [q * 5.9, 5.35, 0], D], ['c', [0.09, 1.2, 'z'], [q * 5.9 - 0.2, 5.3, -1.2], S], ['c', [0.09, 1.2, 'z'], [q * 5.9 + 0.2, 5.3, -1.2], S]];
  PARTS['RAM_tilt_' + s] = [['c', [0.2, 1.7, 'y'], [q * 1.95, 5.1, 0], B], ['c', [0.23, 0.2, 'y'], [q * 1.95, 4.4, 0], V]]; PARTS['ROD_tilt_' + s] = [['c', [0.11, 1.6, 'y'], [q * 1.95, 4.1, 0], S]];
}
for (const k of ['fl', 'fr', 'bl', 'br']) { const x = k[1] === 'l' ? -7.6 : 7.6, z = k[0] === 'f' ? -2.7 : 2.7, i = -Math.sign(x); PARTS['truck_' + k] = [['b', [0.8, 0.95, 2.4], [x, 1.02, z], D], ['b', [0.06, 0.55, 1.4], [x + i * 0.44, 1.0, z], V], ['b', [0.55, 0.55, 0.06], [x, 1.0, z - 1.23], V], ['b', [0.55, 0.55, 0.06], [x, 1.0, z + 1.23], V]]; for (const [w, o] of [['a', -0.68], ['b', 0.68]]) PARTS[`wheel_${k}_${w}`] = [['c', [0.38, 0.4, 'x'], [x, 0.83, z + o], S]]; }
const LOOSE = { BUNDLE: [['b', [1.6, 1.0, 1.1], [0, 0.55, 0], B]], SCREEN: [['b', [15.9, 3.4, 0.14], [0, 1.7, 0], D], ['b', [15.9, 0.2, 0.2], [0, 3.3, 0], R]] };

const mesh = ([kind, s, at, mat, rot], p) => { const g = kind === 'b' ? new BoxGeometry(...s) : new CylinderGeometry(s[0], s[0], s[1], 24), m = new Mesh(ensureWearAttributes(g), getMaterial(mat)); m.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); if (kind === 'c' && s[2] === 'x') m.rotation.z = Math.PI / 2; if (kind === 'c' && s[2] === 'z') m.rotation.x = Math.PI / 2; if (rot) m.rotation.set(rot[0], rot[1], rot[2], 'YXZ'); m.castShadow = m.receiveShadow = true; return m; };
export function buildStandIn(root, RIG, headless) {
  const nodes = new Map([['auditor', root]]); for (const [name, j] of Object.entries(RIG.joints)) { if (name === 'auditor') continue; const o = new Object3D(), a = RIG.joints[j.parent].at; o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); nodes.get(j.parent).add(o); nodes.set(name, o); }
  if (headless) return; for (const [name, list] of Object.entries(PARTS)) for (const [i, d] of list.entries()) { const m = mesh(d, RIG.joints[name].at); m.name = `${name}_${i}__mesh`; nodes.get(name).add(m); }
  for (const [name, list] of Object.entries(LOOSE)) { const g = new Group(); g.name = name; for (const d of list) g.add(mesh(d, [0, 0, 0])); root.add(g); }
}
