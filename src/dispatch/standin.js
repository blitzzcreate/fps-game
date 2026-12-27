// Rough Dispatch made of boxes and cylinders, used when the model file is missing. Same joints, so the fight is unchanged.
import { BoxGeometry, CylinderGeometry, Group, Mesh, Object3D } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const E = 'M_disp_enamel', S = 'M_disp_slate', D = 'M_steel_dark', T = 'M_steel', R = 'M_paint_red', L = 'M_disp_lamp', A = 'M_disp_arc';
// joint: [[kind, size, absolute centre, material], ...]; box size [w,h,d], cyl size [r, length, axis]
const PARTS = {
  legs: [...[[-3.4, -27.2], [3.4, -27.2], [-3.4, -33.6], [3.4, -33.6]].map(([x, z]) => ['b', [1.3, 14, 1.3], [x, 7.6, z], S]), ['b', [6.8, 0.5, 0.6], [0, 2.95, -27.2], E], ['b', [6.8, 0.5, 0.6], [0, 2.95, -33.6], E], ['c', [1, 2.6, 'y'], [0, 1.9, -30.4], S]],
  cabin: [['b', [9.8, 0.6, 9.4], [0, 13.3, -30.4], S], ['b', [9.7, 3.4, 9.2], [0, 15.3, -30.4], E], ['b', [2.3, 2.2, 0.1], [-3.3, 15.5, -25.76], A], ['b', [2.3, 2.2, 0.1], [3.3, 15.5, -25.76], A], ['b', [11, 0.3, 10.6], [0, 17.15, -30.4], E], ['b', [5, 1.3, 4.4], [0, 17.9, -30.4], S], ['b', [4.6, 0.5, 2.6], [0, 13.4, -24.4], E], ['b', [0.2, 3.5, 0.2], [-2.5, 18.7, -26.05], E], ['b', [0.2, 3.5, 0.2], [2.5, 18.7, -26.05], E]],
  yoke: [['b', [0.24, 2, 0.7], [-2.1, 14.9, -23.9], E], ['b', [0.24, 2, 0.7], [2.1, 14.9, -23.9], E]], head: [['c', [1.6, 0.6, 'z'], [0, 15.6, -23.95], S], ...Array.from({ length: 12 }, (_, i) => ['c', [0.2, 0.12, 'z'], [1.29 * Math.cos((i * Math.PI) / 6), 15.6 + 1.29 * Math.sin((i * Math.PI) / 6), -23.6], L])], core: [['c', [0.6, 0.3, 'z'], [0, 15.6, -23.55], A]],
  arm_l: [['b', [2, 0.5, 0.07], [-0.8, 15.88, -23], R]], arm_r: [['b', [2, 0.5, 0.07], [0.8, 15.32, -23.08], R]], sema_l: [['b', [2.4, 0.45, 0.07], [-3.7, 20.1, -25.9], R]], sema_r: [['b', [2.4, 0.45, 0.07], [3.7, 20.1, -25.9], R]],
  shut_1: [['b', [2.6, 2.6, 0.12], [-3.3, 15.4, -25.5], S]], shut_2: [['c', [0.95, 0.15, 'z'], [0, 15.6, -23.25], E]], shut_3: [['b', [2.6, 2.6, 0.12], [3.3, 15.4, -25.5], S]], shut_4: [['b', [0.12, 2.6, 5.8], [-5.0, 15.4, -30.4], S]], shut_5: [['b', [0.12, 2.6, 5.8], [5.0, 15.4, -30.4], S]],
  runway: [['b', [0.4, 0.5, 67], [-18.6, 10.85, 0.2], E], ['b', [0.4, 0.5, 67], [18.6, 10.85, 0.2], E]], bridge: [['b', [36, 1.2, 0.5], [0, 12.05, -1.72], E], ['b', [36, 1.2, 0.5], [0, 12.05, 1.72], E], ['b', [0.7, 0.6, 5.4], [-18.6, 11.75, 0], S], ['b', [0.7, 0.6, 5.4], [18.6, 11.75, 0], S]], trolley: [['b', [3, 1, 3.8], [0, 13.4, 0], S]], grab: [['b', [3, 0.4, 2], [0, 9.45, 0], E]],
};
for (let i = 1; i <= 4; i++) { PARTS[`col_${i}`] = [['c', [1 - 0.13 * i, 2.8, 'y'], [0, 0.6 + 2.4 * i + 1.4, -30.4], T]]; const x = i % 2 ? -1.5 : 1.5, z = i < 3 ? -0.8 : 0.8; PARTS[`claw_${i}`] = [['b', [0.2, 1.7, 0.2], [x, 8.4, z], S]]; }
for (const [k, x, z] of [['l2', -18, 16], ['r2', 18, 16], ['l4', -18, -19], ['r4', 18, -19]]) { const i = -Math.sign(x), c = x + i * 0.5; PARTS[`feeder_${k}`] = [['c', [0.36, 1.4, 'y'], [c, 5.45, z], A], ['c', [0.26, 0.8, 'y'], [c, 6.6, z], E]]; for (const [h, s] of [['a', -1], ['b', 1]]) PARTS[`clam_${k}_${h}`] = [['b', [1.1, 1.5, 0.12], [c, 5.45, z + s * 0.52], E]]; }
for (const [n, x, z] of [[1, 17.4, 10.5], [2, -17.4, -9.5], [3, 17.4, -23.5]]) { const i = -Math.sign(x); PARTS[`vent_${n}`] = [['b', [0.12, 0.8, 2.4], [x + i * 0.05, 2.62, z], A]]; PARTS[`flap_${n}`] = [['b', [0.07, 0.92, 2.4], [x + i * 0.19, 2.62, z], E]]; }
const LOOSE = { CONTAINER: [['b', [3, 1.15, 2], [0, 0.575, 0], S]], RELAY_WRECK: [['b', [1.8, 0.8, 3], [0, 0.4, 0], D]] };

const mesh = ([kind, s, at, mat], p) => { const g = kind === 'b' ? new BoxGeometry(...s) : new CylinderGeometry(s[0], s[0], s[1], 24), m = new Mesh(ensureWearAttributes(g), getMaterial(mat)); m.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); if (kind === 'c' && s[2] === 'x') m.rotation.z = Math.PI / 2; if (kind === 'c' && s[2] === 'z') m.rotation.x = Math.PI / 2; m.castShadow = m.receiveShadow = true; return m; };
export function buildStandIn(root, RIG, headless) {
  const nodes = new Map([['dispatch', root]]); for (const [name, j] of Object.entries(RIG.joints)) { if (name === 'dispatch') continue; const o = new Object3D(), a = RIG.joints[j.parent].at; o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); nodes.get(j.parent).add(o); nodes.set(name, o); }
  if (headless) return; for (const [name, list] of Object.entries(PARTS)) for (const [i, d] of list.entries()) { const m = mesh(d, RIG.joints[name].at); m.name = `${name}_${i}__mesh`; nodes.get(name).add(m); }
  for (const [name, list] of Object.entries(LOOSE)) { const g = new Group(); g.name = name; for (const d of list) g.add(mesh(d, [0, 0, 0])); root.add(g); }
}
