// What the hazards of the airship share: which train is on, the things one shoots at, the marks on the ground, and how the player is put out of something solid.
import { Object3D, Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { footed } from '../office/strike.js';
export const TRAIN = 7;
/** Linear colours of the marks: a cell the player shot; one that somebody else let go (sealing wax); the wind. */
export const AMBER = [1, 0.62, 0.28], WAX = [0.66, 0.007, 0.1], WHITE = [0.13, 0.14, 0.16];
export const UP = new Vector3(0, 1, 0);
const _l = new Vector3(), _w = new Vector3();

export class Place {
  constructor(ctx) { this.ctx = ctx; this.Ps = ctx.convoy.trainCars(TRAIN); this.targets = []; this.taken = false; }
  get on() { return this.ctx.convoy.train === TRAIN; }
  emit(name, e) { this.ctx.events.emit(name, e); }
  /** The player's body while it is on foot and has not gone over the side; else null. */
  get body() { const p = this.ctx.player; return p?.overboard || p?.mantling ? null : footed(this.ctx); }
  /** The player is falling, or on the way back up. */
  get over() { return !!this.ctx.player?.overboard; }

  /** Something that can be shot: r metres round a point of a platform. fn(info) -> {dealt, killed, blocked} or nothing; only the player's hits get that far. */
  mark(P, name, pos, r, zone, fn, more = {}) {
    const node = new Object3D(); node.name = name; node.position.copy(pos); P.object3D.add(node); node.updateWorldMatrix(true, false);
    const t = { id: `air:${P.id}:${name}`, team: TEAM.NEUTRAL, kind: 'plate', alive: true, root: node, platform: P, radius: r + 0.2, blastRadius: r, hitboxes: [{ node, type: 'sphere', c: [0, 0, 0], r, zone, mult: 1, surface: 'metal' }], aimPoint: (o) => P.toWorld(node.position, o), onDamage: (i) => (i.team === TEAM.PLAYER && fn(i)) || { dealt: 0, killed: false }, ...more };
    this.targets.push(t); return t;
  }
  /** The rest of the game knows the targets only while the ship is on stage. */
  staff(on) { const { combat } = this.ctx; if (on) for (const t of this.targets) t.root.updateWorldMatrix(true, false); if (on === this.taken || !combat) return; this.taken = on; for (const t of this.targets) on ? combat.register(t) : combat.unregister(t); }

  /** A mark on the ground (or null without an FX module). from, to, pos: world. */
  strip(P, from, to, width, time, color, normal = UP) { return this.ctx.fx?.spawn?.('telegraph_strip', { from, to, width, time, life: time, normal: normal.clone(), platform: P, color }) ?? null; }
  circle(P, pos, radius, time, color) { return this.ctx.fx?.spawn?.('telegraph_circle', { pos, radius, time, life: time, normal: UP.clone(), platform: P, color }) ?? null; }
}

/** Is there room for the player at x, y, z (platform space), and something to stand on? */
function stands(ctx, b, P, x, y, z) { P.toWorld(_w.set(x, y + 0.03, z), _w); if (ctx.physics.overlapsCapsule(_w, b.radius, b.height, 0.03)) return false; const h = ctx.physics.groundBelow(_w, 2.5, { salt: false }); return !!h && h.normal.y > 0.6; }
/** Put the player at the nearest of some points [x, y, z] (platform space) where they can stand. False if there is none. */
export function putAt(ctx, b, P, spots) {
  P.toLocal(b.pos, _l); const { x, y, z } = _l; spots.sort((p, q) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) - Math.hypot(q[0] - x, q[1] - y, q[2] - z));
  for (const s of spots) if (stands(ctx, b, P, ...s)) { P.toWorld(_w.set(s[0], s[1] + 0.03, s[2]), b.pos); if (b.vel.y < 0) b.vel.y = 0; b.grounded = false; /* else the core sticks the feet to a slope they stand clear of */ return true; } return false;
}
/** Feet of a robot in the space of its platform. The stand-ins hang in the middle of their capsule and have no `pos`. */
export function feetOf(e, out) { if (e.pos?.isVector3) return out.copy(e.pos); out.copy(e.root.position); out.y -= 0.9; return out; }
/** Does the player fight in earnest just now: alive, not in a cutscene? */
export const live = (ctx) => !!ctx.player?.alive && !ctx.game?.cinematic;
