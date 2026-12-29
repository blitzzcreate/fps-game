// What the water works of the Cut share: which train is on, the paddle plates one shoots at, the strips on the water, and where the player's body is.
import { Object3D, Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { putAt } from '../air/place.js';
export const TRAIN = 8;
/** Linear colours of the strips: a race the player lets loose; one of the Receiver's (its green); null is the red-orange of whatever a robot does. */
export const AMBER = [1, 0.44, 0.06], GREEN = [0, 0.66, 0.27];
const _l = new Vector3(), _w = new Vector3(), UP = new Vector3(0, 1, 0);

export class Place {
  constructor(ctx) { this.ctx = ctx; this.Ps = ctx.convoy.trainCars(TRAIN); this.targets = []; this.taken = false; }
  get on() { return this.ctx.convoy.train === TRAIN; }
  emit(name, e) { this.ctx.events.emit(name, e); }

  /** A paddle plate: 0.3 m round its marker (which stands on the plate and looks away from the gear). fn(): the player has hit it. gate: whose it is, for whoever looks at the target (the marker beside the reticle). */
  plate(P, m, gate, fn) {
    const node = new Object3D(); node.name = m.name; node.position.set(m.pos.x - Math.sin(m.ry) * 0.06, m.pos.y, m.pos.z - Math.cos(m.ry) * 0.06); P.object3D.add(node); node.updateWorldMatrix(true, false);
    const t = { id: `water:${P.id}:${m.name}`, team: TEAM.NEUTRAL, kind: 'plate', gate, panel: m.name, alive: true, root: node, platform: P, radius: 0.5, hitboxes: [{ node, type: 'sphere', c: [0, 0, 0], r: 0.3, zone: 'plate', mult: 1, surface: 'metal' }], aimPoint: (o = new Vector3()) => P.toWorld(node.position, o), onDamage: (i) => { if (i.team === TEAM.PLAYER) fn(); return { dealt: 0, killed: false }; } };
    this.targets.push(t); return t;
  }
  /** The rest of the game knows the plates only while the Cut is on stage. */
  staff(on) { const { combat } = this.ctx; if (on) for (const t of this.targets) t.root.updateWorldMatrix(true, false); if (on === this.taken || !combat) return; this.taken = on; for (const t of this.targets) on ? combat.register(t) : combat.unregister(t); }

  /** Is the player in a rectangle of a platform, their feet between two heights? */
  within(P, [x0, z0, x1, z1], pad, y0 = -Infinity, y1 = Infinity) { const b = this.ctx.player?.body; if (!b || !P.enabled) return false; P.toLocal(b.pos, _l); return _l.x > x0 - pad && _l.x < x1 + pad && _l.z > z0 - pad && _l.z < z1 + pad && _l.y > y0 && _l.y < y1; }
  /** Out of a gateway that shuts: to whichever side of it is nearer and has room. If neither has (somebody stands there), to the nearer one all the same: a leaf is worse. */
  aside(P, [, z0, , z1]) { const b = this.ctx.player.body, r = b.radius + 0.03, { x, y, z } = P.toLocal(b.pos, _l), a = z0 - r, c = z1 + r; if (!putAt(this.ctx, b, P, [[x, y, a], [x, y, c]])) P.toWorld(_w.set(x, y, z < (z0 + z1) / 2 ? a : c), b.pos); }

  /** A strip on the ground or on the water, from and to on the platform; null without an FX module. */
  strip(P, from, to, width, time, color) { const o = { from: P.toWorld(from, new Vector3()), to: P.toWorld(to, new Vector3()), width, time, life: time, normal: UP.clone(), platform: P }; if (color) o.color = color; return this.ctx.fx?.spawn?.('telegraph_strip', o) ?? null; }
}
