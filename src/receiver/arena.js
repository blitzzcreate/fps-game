// What the attacks need to know about Basin One and about the player: coordinates, levels, what stands where, marks, shoves.
// Coordinates are those of the section `harbour`: x -32..32, z -40..40, one comes in at the back (+z), the sea is in front (-z). Heights are y in that frame: FLOOR is both the quays and the Receiver's deck, BED the bottom of the basin.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';

const _p = new Vector3(), _q = new Vector3(), UP = new Vector3(0, 1, 0);
export const ROOM = 'harbour', FLOOR = 5.6, BED = 0.4, /** The hull: half its width, half its length, its underside. */ HULL = [8, 15, 3.2], /** Inner edges of the quays, |x| and |z|, and their outer walls. */ EDGE = [23, 27], WALL = [31.4, 39.4], /** The crane turns about this point. */ AXIS = [0, 1], /** In front of the machinery house. */ HOUSE = { x: 5.2, z0: -12, z1: -4 };
/** Starboard green, linear: every lamp it has, every mark it makes, everything it fires. */ export const GREEN = [0, 0.672, 0.275];
/** Too tall to be swept over or to drop anything on: anything over this on the floor stops a lane. */ const TALL = 1.75;

export class Arena {
  constructor(ctx) {
    this.ctx = ctx; this.G = ctx.convoy.get(ROOM); this.local = new Vector3(); this.handles = new Set(); /** Until when nothing of the boss's hurts: whoever has just been fished out gets a moment of peace. */ this.peace = 0;
    /** What stands on the floor for good, as boxes [x0, z0, x1, z1, height]. */ this.fixed = this.G.colliders.filter((c) => c.solid !== false && !['quay', 'bed', 'deck', 'stage', 'gatewalk', 'gate', 'housedoor', 'rail'].includes(c.kind) && !c.name.startsWith('receiver_') && c.aabb.max.y > FLOOR + 0.3 && c.aabb.min.y < FLOOR + 1.6).map((c) => [c.aabb.min.x, c.aabb.min.z, c.aabb.max.x, c.aabb.max.z, c.aabb.max.y - FLOOR]);
  }
  world(x, y, z, out = new Vector3()) { return this.G.toWorld(out.set(x, y, z), out); }
  get P() { return this.ctx.player; }
  get basin() { return this.ctx.convoyArt?.pounds?.get?.(ROOM, 'h1') ?? null; }
  /** Player position in the frame of the harbour. */ player() { return this.G.toLocal(this.ctx.player.body.pos, this.local); }
  /** Over the weir, or on the way back. */ away() { return !!this.P.overboard; }
  onHull(l, pad = 0) { return (Math.abs(l.x) < HULL[0] + pad && Math.abs(l.z) < HULL[1] + pad) || (l.x > 7.5 && l.x < 10.7 + pad && l.z > 4 - pad && l.z < 9 + pad); }
  /** 'over', 'deck' (hers, the stage included), 'house', 'under' (her keel), 'quay', 'water' (swimming), 'barge' or 'bed'. */
  where() {
    if (this.away()) return 'over'; const l = this.player(); if (this.onHull(l)) { if (l.y > FLOOR - 1.2) return Math.abs(l.x) < HOUSE.x && l.z < HOUSE.z1 + 0.2 && l.z > HOUSE.z0 ? 'house' : 'deck'; if (Math.abs(l.x) < HULL[0]) return 'under'; }
    if (this.P.swimming) return 'water'; if (l.y > FLOOR - 1.3 && (Math.abs(l.x) > EDGE[0] - 0.4 || Math.abs(l.z) > EDGE[1] - 0.4)) return 'quay'; const b = this.P.body.platform; return b?.def?.barge ? 'barge' : 'bed';
  }
  /** Which quay a place is on: 'l', 'r', 'b' (back) or 'f' (front). */ quay(l) { return Math.abs(l.z) > EDGE[1] - 0.4 ? (l.z > 0 ? 'b' : 'f') : l.x < 0 ? 'l' : 'r'; }
  /** y of what something would land on at a place, looking down from y: the floor there, or the water. */
  ground(x, z, y) { const h = this.ctx.physics.groundBelow(this.world(x, y + 0.6, z, _p), 24, { salt: false }), f = h ? this.G.toLocal(h.point, _q).y : BED, B = this.basin; return B && f < B.level - 0.5 && !this.overLand(x, z) ? B.level : f; }
  /** Quay, and not water or the Receiver. */ overLand(x, z) { return Math.abs(x) > EDGE[0] || z > EDGE[1] || (z < -EDGE[1] && Math.abs(x) > 7); }
  /** Is that the surface of the water? */ wet(x, y, z) { const B = this.basin; return !!B && !this.overLand(x, z) && y < B.level + 0.05 && B.level > BED + 0.5; }
  /** Height that is free above a place. */ room(x, y, z) { const h = this.ctx.physics.raycast(this.world(x, y + 0.3, z, _p), UP, 14, { solidOnly: true, salt: false }); return h ? h.distance + 0.3 : 14; }
  clampX(x) { return clamp(x, -WALL[0] + 0.5, WALL[0] - 0.5); } clampZ(z) { return clamp(z, -WALL[1] + 0.6, WALL[1] - 0.6); }
  /** Can something be dragged or swung over this place on the floor: not through anything taller than a man crouching, not off the deck or the quay it is on? */
  clearAt(x, z, pad = 0.6, tall = TALL) {
    if (Math.abs(x) < 12 && Math.abs(z) < 20) { if (Math.abs(x) > HULL[0] - 0.4 || Math.abs(z) > HULL[1] - 0.4) return false; } else if (!this.overLand(x, z) || Math.abs(x) > WALL[0] || Math.abs(z) > WALL[1]) return false;
    for (const [x0, z0, x1, z1, h] of this.fixed) if (h > tall && x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad) return false; return true;
  }
  /** How far one gets from a place along (ux, uz) before something taller than `tall` stands there; at most max. */
  run(x, z, ux, uz, max, pad, tall) { let d = 0; while (d + 0.5 <= max && this.clearAt(x + ux * (d + 0.5), z + uz * (d + 0.5), pad, tall)) d += 0.5; return d; }
  /** Would a box on the floor (half sizes) touch the player? */ touches(x, z, hx, hz, y1) { const l = this.player(), r = this.P.body.radius + 0.06; return Math.abs(l.x - x) < hx + r && Math.abs(l.z - z) < hz + r && l.y < y1 && l.y > FLOOR - 1.8; }
  /** A box is about to stand at x, z: move the player to the nearest free side of it. False if there is no room for them anywhere. */
  clearOf(x, z, hx, hz, y1) {
    if (!this.touches(x, z, hx, hz, y1)) return true; const l = this.player().clone(), b = this.P.body, w = b.radius + 0.08;
    const to = [[x - hx - w, l.z], [x + hx + w, l.z], [l.x, z - hz - w], [l.x, z + hz + w]].sort((p, q) => Math.hypot(p[0] - l.x, p[1] - l.z) - Math.hypot(q[0] - l.x, q[1] - l.z));
    for (const [px, pz] of to) { this.world(px, l.y, pz, _p); if (this.overLand(px, pz) && !this.ctx.physics.overlapsCapsule(_p, b.radius, b.height, 0.03)) { b.pos.copy(_p); return true; } } return false;
  }
  /** Can the player be hurt just now? Not in a dash, fresh from a respawn, over the weir, or in the moment of peace after that. */
  safe() { const p = this.P; return !p.alive || this.ctx.game.cinematic || p.dashing || p.invuln > 0 || !!p.overboard || this.ctx.time.now < this.peace; }
  /** Hurt the player once. True if it landed. push: m/s, world space. */
  strike(amount, { dir, point, push = null, weapon = 'receiver', type = 'melee' } = {}) {
    if (this.safe()) return false; const p = this.P, d = dir ? dir.clone() : new Vector3(0, 0, 1); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize();
    const r = this.ctx.combat.damage(p.target, { amount, point: point?.clone() ?? p.eyePos.clone(), normal: d.clone().negate(), dir: d, zone: 'body', weapon, team: 'enemy', source: 'receiver', type, impulse: 6 }); if (!(r.dealt > 0)) return false; if (push && p.alive && !p.mounted) p.knockback(push.clone()); return true;
  }

  // ── marks. Handles are remembered so that a reset clears them all.
  _keep(h) { if (h) this.handles.add(h); return h; }
  circle(x, y, z, radius, time) { return this._keep(this.ctx.fx.spawn('telegraph_circle', { pos: this.world(x, y + 0.03, z), normal: UP.clone(), radius, time, life: time, platform: this.G, color: GREEN })); }
  strip(x0, z0, x1, z1, y, width, time) { return this._keep(this.ctx.fx.spawn('telegraph_strip', { from: this.world(x0, y + 0.03, z0), to: this.world(x1, y + 0.03, z1), width, time, life: time, normal: UP.clone(), platform: this.G, color: GREEN })); }
  drop(h) { if (h) { h.stop?.(); this.handles.delete(h); } }
  clear() { for (const h of this.handles) h.stop?.(); this.handles.clear(); this.peace = 0; }
}
