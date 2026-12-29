// What the hazards of the ice works share: which train is on, the two kinds of plate one shoots at, and the marks on the ground.
import { Object3D, Vector3 } from 'three'; import { TEAM } from '../../core/config.js';
export const TRAIN = 9;
/** Linear colours of the marks: whatever the player sets off; the Trustee's (stamp purple); null is the red-orange of anybody else. */
export const AMBER = [1, 0.44, 0.06], PURPLE = [0.434, 0.053, 1];
export const markColor = (by) => (by === 'player' ? AMBER : by === 'trustee' ? PURPLE : null);
export const teamOf = (by) => (by === 'player' ? TEAM.PLAYER : TEAM.NEUTRAL);
const UP = new Vector3(0, 1, 0);
/** What answers a shot, in the frame of the plate: the round gauge of a main, the square board on a hopper's side. */
const SHAPES = { cold: { type: 'sphere', c: [0, 0, 0], r: 0.32 }, salt: { type: 'box', c: [0, 0, 0], s: [0.66, 0.66, 0.26] } };

export class Place {
  constructor(ctx) { this.ctx = ctx; this.Ps = ctx.convoy.trainCars(TRAIN); this.targets = []; this.taken = false; }
  get on() { return this.ctx.convoy.train === TRAIN; }
  emit(name, e) { this.ctx.events.emit(name, e); }
  world(P, x, y, z) { return P.toWorld(new Vector3(x, y, z)); }

  /** A plate at its marker. kind: 'cold' | 'salt'; of: the cold plate or hopper it belongs to, for whoever looks at the target; fn(): the player has hit it. */
  plate(P, m, kind, of, fn) {
    const node = new Object3D(); node.name = m.name; node.position.copy(m.pos); node.rotation.y = m.ry; P.object3D.add(node); node.updateWorldMatrix(true, false);
    const t = { id: `ice:${P.id}:${m.name}`, team: TEAM.NEUTRAL, kind: 'plate', plate: kind, of, panel: m.name, marker: m, alive: true, root: node, platform: P, radius: 0.5, hitboxes: [{ node, zone: 'plate', mult: 1, surface: 'metal', ...SHAPES[kind] }], aimPoint: (o = new Vector3()) => P.toWorld(node.position, o), onDamage: (i) => { if (i.team === TEAM.PLAYER) fn(); return { dealt: 0, killed: false }; } };
    this.targets.push(t); return t;
  }
  /** The rest of the game knows the plates only while the works are on stage. */
  staff(on) { const { combat } = this.ctx; if (on) for (const t of this.targets) t.root.updateWorldMatrix(true, false); if (on === this.taken || !combat) return; this.taken = on; for (const t of this.targets) on ? combat.register(t) : combat.unregister(t); }

  /** A frame round a rectangle of a platform. null without an FX module. */
  frame(P, [x0, z0, x1, z1], y, time, by) { const i = 0.45, path = [[x0 + i, z0 + i], [x1 - i, z0 + i], [x1 - i, z1 - i], [x0 + i, z1 - i], [x0 + i, z0 + i]].map(([x, z]) => this.world(P, x, y, z)); return this._mark('telegraph_strip', { path, pos: path[0], width: 0.6, time, life: time, normal: UP.clone(), platform: P }, by); }
  circle(P, x, y, z, radius, time, by) { return this._mark('telegraph_circle', { pos: this.world(P, x, y, z), radius, time, life: time, normal: UP.clone(), platform: P }, by); }
  _mark(name, o, by) { const color = markColor(by); if (color) o.color = color; return this.ctx.fx?.spawn?.(name, o) ?? null; }
}
