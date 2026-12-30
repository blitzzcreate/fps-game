// What the hazards of the minster share: which train is on, the two kinds of plate one shoots at, who is where, and the marks on the floor.
import { Object3D, Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { KD } from '../../world/layout.js';
export const TRAIN = 11;
/** Linear colours of the marks: whatever the player sets off; the Crown's sovereign gold; null is the red-orange of anybody else. */
export const AMBER = [1, 0.44, 0.06], SOVEREIGN = [1, 0.62, 0.05];
export const markColor = (by) => (by === 'player' ? AMBER : by === 'crown' ? SOVEREIGN : null);
export const teamOf = (by) => (by === 'player' ? TEAM.PLAYER : TEAM.NEUTRAL);
/** The middle of a box [x0, y0, z0, x1, y1, z1], and what it covers of the floor. */
export const middle = ([x0, y0, z0, x1, y1, z1]) => [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], rectOf = ([x0, , z0, x1, , z1]) => [x0, z0, x1, z1];
/** What answers a shot, in the frame of the plate: a round one under a spout, a square one on an awning. */
const SHAPES = { spout: { type: 'sphere', c: [0, 0, 0], r: 0.32 }, awning: { type: 'box', c: [0, 0, 0], s: [0.62, 0.62, 0.26] } }, _a = new Vector3(), _l = new Vector3(), UP = new Vector3(0, 1, 0);

export class Place {
  constructor(ctx) { this.ctx = ctx; this.Ps = ctx.convoy.trainCars(TRAIN); this.targets = []; this.taken = false; }
  get on() { return this.ctx.convoy.train === TRAIN; }
  emit(name, e) { this.ctx.events.emit(name, e); }
  world(P, x, y, z) { return P.toWorld(new Vector3(x, y, z)); }

  /** A plate at its marker. kind: 'spout' | 'awning'; of: what it works, for whoever looks at the target; fn(): the player has hit it. */
  plate(P, m, kind, of, fn) {
    const node = new Object3D(); node.name = m.name; node.position.copy(m.pos); node.rotation.y = m.ry; P.object3D.add(node); node.updateWorldMatrix(true, false);
    const t = { id: `rain:${P.id}:${m.name}`, team: TEAM.NEUTRAL, kind: 'plate', plate: kind, of, panel: m.name, marker: m, alive: true, root: node, platform: P, radius: 0.5, hitboxes: [{ node, zone: 'plate', mult: 1, surface: 'metal', ...SHAPES[kind] }], aimPoint: (o = new Vector3()) => P.toWorld(node.position, o), onDamage: (i) => { if (i.team === TEAM.PLAYER) fn(); return { dealt: 0, killed: false }; } };
    this.targets.push(t); return t;
  }
  /** The rest of the game knows the plates only while the minster is on stage. */
  staff(on) { const { combat } = this.ctx; if (on) for (const t of this.targets) t.root.updateWorldMatrix(true, false); if (on === this.taken || !combat) return; this.taken = on; for (const t of this.targets) on ? combat.register(t) : combat.unregister(t); }

  // ── who is where. In the frame of the platform, and overwritten by the next question
  /** The player's feet. */ player(P) { return P.toLocal(this.ctx.player?.body?.pos ?? _a.set(0, -99, 0), _l); }
  /** A robot's feet in the world. The stand-ins hang in the middle of their capsule. */ feet(e) { e.root.getWorldPosition(_a); if (this.ctx.game?.using?.enemies !== 'real') _a.y -= 0.9; return _a; }
  /** Every robot alive on a platform: fn(robot, feet in the world). They may die of it. */
  each(P, fn) { for (const e of [...(this.ctx.enemies?.list ?? [])]) if (e.alive && e.root && e.platform === P) fn(e, this.feet(e).clone()); }
  /** Is somebody's body in a box [x0, y0, z0, x1, y1, z1] with so much room round it? */
  busy(P, [x0, y0, z0, x1, y1, z1], room = 0.45) { const is = (l, h) => l.x > x0 - room && l.x < x1 + room && l.z > z0 - room && l.z < z1 + room && l.y < y1 && l.y + h > y0; if (is(this.player(P), 1.8)) return true; for (const e of this.ctx.enemies?.list ?? []) if (e.alive && e.root && e.platform === P && is(P.toLocal(this.feet(e), _l), 1.9)) return true; return false; }

  // ── marks. null without an FX module
  /** A ring of light round (x, z) on the main floor. */
  ring(P, [x, z, r], time, by) { const color = markColor(by), o = { pos: this.world(P, x, KD + 0.02, z), radius: r, time, life: time, normal: UP.clone(), platform: P }; if (color) o.color = color; return this.ctx.fx?.spawn?.('telegraph_circle', o) ?? null; }
  /** A frame inside a rectangle of the main floor. */
  frame(P, [x0, z0, x1, z1], time, by) { const w = Math.min(0.34, Math.min(x1 - x0, z1 - z0) * 0.2), i = w * 0.75, path = [[x0 + i, z0 + i], [x1 - i, z0 + i], [x1 - i, z1 - i], [x0 + i, z1 - i], [x0 + i, z0 + i]].map(([x, z]) => this.world(P, x, KD + 0.03, z)), color = markColor(by), o = { path, pos: path[0], width: w, time, life: time, normal: UP.clone(), platform: P }; if (color) o.color = color; return this.ctx.fx?.spawn?.('telegraph_strip', o) ?? null; }
}
