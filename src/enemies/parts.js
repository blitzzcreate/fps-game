// What can be shot off a robot that is still standing. Looks only: none of these pieces carries a hitbox or a weapon, so losing one changes
// neither what a robot can do nor how much it takes to kill. Arms that matter (drudge, stoker) have their own rules in their classes.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';

/** Plate: [name, joints that go with it, box centre in the undeformed model, box size, mass, damage it takes near by, reach in metres, mark: the joint that sparks afterwards]. */
const p = (name, nodes, c, s, m, hp, reach, stump) => ({ name, def: [name, nodes, c, s, m], c: new Vector3(...c), hp, reach, stump });
export const PLATES = {
  drudge: [p('pauldron_l', ['pauldron_l'], [-0.41, 1.56, -0.02], [0.27, 0.27, 0.28], 7, 19, 0.42, 'upperarm_l'), p('pauldron_r', ['pauldron_r'], [0.41, 1.57, -0.02], [0.28, 0.29, 0.28], 7, 19, 0.42, 'upperarm_r')],
  stoker: [p('pauldron_l', ['pauldron_l'], [-0.58, 1.71, -0.01], [0.36, 0.41, 0.36], 15, 40, 0.5, 'upperarm_l'), p('pauldron_r', ['pauldron_r'], [0.57, 1.69, -0.01], [0.34, 0.39, 0.36], 15, 40, 0.5, 'upperarm_r')],
  bulwark: [p('pauldron_l', ['pauldron_l'], [-0.73, 2.04, 0], [0.52, 0.48, 0.63], 34, 60, 0.62, 'upperarm_l'), p('pauldron_r', ['pauldron_r'], [0.73, 2.04, 0], [0.52, 0.48, 0.63], 34, 60, 0.62, 'upperarm_r'), p('lid_l', ['lid_l'], [-0.13, 1.72, 0.59], [0.25, 0.6, 0.07], 12, 60, 0.34, 'core'), p('lid_r', ['lid_r'], [0.13, 1.72, 0.59], [0.25, 0.6, 0.07], 12, 105, 0.34, 'core')],
  skitter: [p('mandible_l', ['mandible_l'], [-0.09, 0.34, -0.56], [0.14, 0.04, 0.32], 1.2, 12, 0.3, 'head'), p('mandible_r', ['mandible_r'], [0.09, 0.34, -0.56], [0.14, 0.04, 0.32], 1.2, 12, 0.3, 'head'), p('tail', ['tail'], [0, 0.5, 0.38], [0.1, 0.25, 0.13], 1.5, 12, 0.34, 'body')],
  wasp: [p('fan_l', ['fan_l'], [-0.34, 0.07, 0], [0.32, 0.04, 0.34], 1.4, 16, 0.3, 'duct_l'), p('fan_r', ['fan_r'], [0.37, 0.07, 0], [0.32, 0.04, 0.34], 1.4, 16, 0.3, 'duct_r')],
  pointsman: [p('mast', ['mast', 'core'], [0.09, 1.45, 0.16], [0.08, 0.7, 0.14], 1.6, 14, 0.42, 'chest')],
  coupler: [p('cowl_l', ['cowl_l'], [-0.41, 1.06, -0.33], [0.26, 0.24, 0.7], 26, 42, 0.5, 'coxa_fl'), p('cowl_r', ['cowl_r'], [0.41, 1.06, -0.33], [0.26, 0.24, 0.7], 26, 42, 0.5, 'coxa_fr')],
  lineman: [p('pauldron_r', ['pauldron_r'], [0.25, 1.42, 0], [0.16, 0.16, 0.2], 3, 16, 0.36, 'upperarm_r')],
  bailiff: [p('pauldron_r', ['pauldron_r'], [0.60, 1.74, 0.02], [0.36, 0.34, 0.46], 24, 55, 0.5, 'upperarm_r'), p('lamp', ['core'], [0.40, 2.24, 0.10], [0.2, 0.3, 0.2], 5, 34, 0.32, 'chest')],
  usher: [p('pauldron_r', ['pauldron_r'], [0.22, 1.40, 0], [0.16, 0.1, 0.16], 2, 15, 0.34, 'upperarm_r'), p('pauldron_l', ['pauldron_l'], [-0.22, 1.40, 0], [0.16, 0.1, 0.16], 2, 15, 0.34, 'upperarm_l')],
  registrar: [p('pauldron_l', ['pauldron_l'], [-0.58, 1.66, 0.02], [0.32, 0.32, 0.42], 22, 55, 0.5, 'upperarm_l'), p('pauldron_r', ['pauldron_r'], [0.58, 1.66, 0.02], [0.32, 0.32, 0.42], 22, 55, 0.5, 'upperarm_r')],
  shotfirer: [p('horn', ['horn'], [0.13, 1.40, -0.02], [0.14, 0.16, 0.2], 1.6, 13, 0.34, 'head')],
  hewer: [p('fender_l', ['fender_l'], [-0.66, 0.68, -0.1], [0.44, 0.06, 1.9], 38, 60, 0.7, 'track_l'), p('fender_r', ['fender_r'], [0.66, 0.68, -0.1], [0.44, 0.06, 1.9], 38, 60, 0.7, 'track_r')],
  rigger: [p('pauldron_r', ['pauldron_r'], [0.26, 1.41, 0], [0.1, 0.16, 0.16], 2, 15, 0.34, 'upperarm_r'), p('pauldron_l', ['pauldron_l'], [-0.26, 1.41, 0], [0.1, 0.16, 0.16], 2, 15, 0.34, 'upperarm_l')],
  adjuster: [p('pauldron_l', ['pauldron_l'], [-0.57, 1.7, 0.02], [0.32, 0.3, 0.44], 20, 55, 0.5, 'upperarm_l'), p('pauldron_r', ['pauldron_r'], [0.57, 1.7, 0.02], [0.32, 0.3, 0.44], 20, 55, 0.5, 'upperarm_r')],
  diver: [p('pauldron_l', ['pauldron_l'], [-0.415, 1.625, 0.02], [0.24, 0.22, 0.26], 14, 50, 0.45, 'upperarm_l'), p('pauldron_r', ['pauldron_r'], [0.415, 1.625, 0.02], [0.24, 0.22, 0.26], 14, 50, 0.45, 'upperarm_r'), p('lamp', ['lamp'], [0, 2.25, -0.17], [0.16, 0.18, 0.18], 5, 34, 0.3, 'head')],
  packer: [p('pauldron_r', ['pauldron_r'], [0.25, 1.41, 0.01], [0.16, 0.14, 0.2], 3, 15, 0.34, 'upperarm_r'), p('pauldron_l', ['pauldron_l'], [-0.25, 1.41, 0.01], [0.16, 0.14, 0.2], 3, 15, 0.34, 'upperarm_l')],
  sealer: [p('pauldron_l', ['pauldron_l', 'coat_l'], [-0.57, 1.72, 0.02], [0.32, 0.3, 0.44], 22, 55, 0.5, 'upperarm_l'), p('pauldron_r', ['pauldron_r', 'coat_r'], [0.57, 1.72, 0.02], [0.32, 0.3, 0.44], 22, 55, 0.5, 'upperarm_r')],
  jumper: [p('pauldron_r', ['pauldron_r'], [0.25, 1.39, 0], [0.16, 0.12, 0.16], 2, 15, 0.34, 'upperarm_r'), p('pauldron_l', ['pauldron_l'], [-0.25, 1.39, 0], [0.16, 0.12, 0.16], 2, 15, 0.34, 'upperarm_l')],
  verger: [p('pauldron_r', ['pauldron_r'], [0.23, 1.50, 0], [0.16, 0.12, 0.16], 2, 15, 0.34, 'upperarm_r'), p('pauldron_l', ['pauldron_l'], [-0.23, 1.50, 0], [0.16, 0.12, 0.16], 2, 15, 0.34, 'upperarm_l')],
  brasshand: [p('tally', ['tally'], [0, 1.74, 0.13], [0.08, 0.16, 0.03], 0.4, 13, 0.3, 'head')],
  keeper: [p('pauldron_l', ['pauldron_l'], [-0.68, 1.95, 0.02], [0.36, 0.32, 0.4], 26, 58, 0.55, 'upperarm_l'), p('pauldron_r', ['pauldron_r'], [0.68, 1.95, 0.02], [0.36, 0.32, 0.4], 26, 58, 0.55, 'upperarm_r')],
  mender: ['l', 'r', 'c'].map((i, k) => p(`arm_${i}`, [`upperarm_${i}`, `forearm_${i}`, `claw_${i}`], [[-0.2, -0.36, -0.01], [0.2, -0.36, -0.01], [0, -0.38, 0.15]][k], [0.08, 0.5, 0.12], 2.5, 13, 0.5, 'body')),
};
const _p = new Vector3(), _d = new Vector3();

/** Keeps count for one robot. */
export class Plates {
  constructor(robot) { this.r = robot; this.list = PLATES[robot.type] ?? []; this.took = new Float32Array(this.list.length); this.gone = new Uint8Array(this.list.length); this.stumps = []; this.t = 1; }
  get lost() { let n = 0; for (const g of this.gone) n += g; return n; }
  /** at: where it was hit, in the space of the undeformed model. */
  hit(at, amount, info) {
    const force = 0.85 + 0.12 * Math.min(6, info.impulse ?? 1), all = info.type === 'explosive', soft = info.type === 'fire'; if (soft) return;
    for (let i = 0; i < this.list.length; i++) { if (this.gone[i]) continue; const L = this.list[i], d = at.distanceTo(L.c), k = all ? 0.6 : d < L.reach ? 1 - 0.5 * (d / L.reach) : 0; if (k <= 0) continue; this.took[i] += amount * k * force; if (this.took[i] >= L.hp) { this.off(i, info); if (!all) return; } }
  }
  off(i, info) {
    const r = this.r, L = this.list[i], rig = r.rig, node = rig.node(L.def[1][0]); this.gone[i] = 1; if (!node || node.userData.loose) return; const P = r.platform, at = _p.copy(L.c).sub(rig.rest(L.def[1][0])).applyMatrix4(node.matrixWorld).clone(); // away from the body, and along the shot
    r.centre(_d); _d.subVectors(at, _d).setY(0.12).normalize(); if (info.dir) _d.addScaledVector(info.dir, 0.7); _d.y += 0.45; _d.normalize(); const out = _d.clone(), force = clamp(0.8 + 0.12 * (info.impulse ?? 1), 0.9, 1.7);
    r.sys.wrecks.add(r, { only: [L.name], breaks: 'all', impulse: { at: P.toLocal(at, new Vector3()), dir: P.dirToLocal(out, new Vector3()), k: L.def[4] * 4.6 * force }, limp: true }); this.say(at, out, clamp(Math.cbrt(L.def[4] / 7), 0.6, 1.5)); if (rig.node(L.stump)) this.stumps.push(rig.node(L.stump));
  }
  /** What every lost part looks and sounds like. */
  say(at, dir, k) { const r = this.r; r.sys.fx('part_off', { pos: at, dir, scale: k, platform: r.platform, robot: r.type }); r.sys.sound('part_off', { pos: at, platform: r.platform, volume: 0.7 + 0.3 * k, rate: 1.3 - 0.28 * k }); }
  /** Where something is missing it spits now and then. */
  tick(dt) { if (!this.stumps.length || (this.t -= dt) > 0) return; this.t = 0.5 + Math.random() * 1.7; const n = this.stumps[(Math.random() * this.stumps.length) | 0]; if (n.userData.loose) return; _p.setFromMatrixPosition(n.matrixWorld); this.r.sys.fx('sparks', { pos: _p, scale: 0.35, platform: this.r.platform }); }
}
/** How hard a blow moves the body, by the gun's impulse: about 1.2 for the carbine, 1.4 for a pellet, 1.9 for the coil rifle. Pose only. */
export const force = (info) => 1.2 * (0.85 + 0.15 * clamp(info?.impulse ?? 1, 0.3, 6));
