// Rough Lift made of drums and boxes, used when the model file is missing. Same joints, so the fight is unchanged.
import { BoxGeometry, CylinderGeometry, Mesh, Object3D } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const at = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)], P = 'M_lf_pot', C = 'M_lf_cab', H = 'M_lf_hull', I = 'M_lf_iron', K = 'M_lf_chain', J = 'M_lf_junk', L = 'M_lf_glow';
// joint: [[geometry, absolute centre, turn about y, lean, material], ...]
const parts = (R) => {
  const Q = { pot: [[new CylinderGeometry(2.4, 2.5, 2, 32), [0, 1, 0], 0, 0, P], [new CylinderGeometry(2.55, 2.55, 0.5, 32), [0, 1.2, 0], 0, 0, L]], core: [[new CylinderGeometry(0.75, 0.75, 0.6, 24), [0, 0.1, 0], 0, 0, L]], cab: [[new BoxGeometry(2, 1.9, 2.2), [0, 3.4, 0.2], 0, 0, C], [new CylinderGeometry(0.22, 0.22, 0.3, 16), [0, 5, 1.25], 0, Math.PI / 2, L]], block: [[new BoxGeometry(1.4, 0.5, 1.4), [0, 5.7, 0], 0, 0, I]], bridge: [[new BoxGeometry(46, 1.4, 1.6), [0, 19.8, 0], 0, 0, P]], trolley: [[new BoxGeometry(3, 0.8, 3), [0, 18.7, 0], 0, 0, I]], anchor: [[new BoxGeometry(1.6, 0.4, 0.5), R.anchor.at, 0, 0, I]] };
  for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; Q[`wreck_${i + 1}`] = [[new BoxGeometry(3.5, 4.8, 0.25), at(a, 3.2, 2), a, 0, H]]; } for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2, n = i + 1; Q[`leg_${n}`] = [[new BoxGeometry(0.4, 0.5, 2.1), at(a, 3.44, 1.47), a, 0.12, I]]; Q[`shin_${n}`] = [[new BoxGeometry(0.36, 2.4, 0.36), at(a, 4.04, 0.2), a, 0.35, I]]; Q[`foot_${n}`] = [[new CylinderGeometry(0.8, 0.9, 0.4, 20), at(a, 3.6, -1.2), 0, 0, P]]; Q[`fall_${n}`] = [[new CylinderGeometry(0.045, 0.045, 1, 6), [R[`fall_${n}`].at[0], 6.3, R[`fall_${n}`].at[2]], 0, 0, K]]; }
  for (let n = 1; n <= 9; n++) { const p = R[`chain_${n}`].at; Q[`chain_${n}`] = [[new BoxGeometry(0.2, 0.2, 3), [p[0], p[1], p[2] + 1.5], 0, 0, K]]; } for (let n = 1; n <= 14; n++) Q[`junk_${n}`] = [[new BoxGeometry(1.3, 1.1, 1.2), R[`junk_${n}`].at, 0, 0, J]]; return Q;
};
export function buildStandIn(root, RIG, headless) {
  const nodes = new Map([['world', root]]); for (const [name, j] of Object.entries(RIG.joints)) { if (name === 'world') continue; const o = new Object3D(), a = RIG.joints[j.parent].at; o.name = name; o.position.set(j.at[0] - a[0], j.at[1] - a[1], j.at[2] - a[2]); nodes.get(j.parent).add(o); nodes.set(name, o); }
  if (headless) return; for (const [name, list] of Object.entries(parts(RIG.joints))) for (const [i, [g, p, ry, rx, mat]] of list.entries()) { const m = new Mesh(ensureWearAttributes(g), getMaterial(mat)), a = RIG.joints[name].at; m.position.set(p[0] - a[0], p[1] - a[1], p[2] - a[2]); m.rotation.set(rx, ry, 0, 'YXZ'); m.castShadow = m.receiveShadow = true; m.name = `${name}_${i}__mesh`; nodes.get(name).add(m); }
}
