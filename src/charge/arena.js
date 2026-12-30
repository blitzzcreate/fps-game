// What the attacks need to know about the beds and about the player: coordinates, levels, what stands where, marks, blows.
// Coordinates are those of the section `beds`: x -32..32, z -40..40, one comes in at the back (+z), the earthing switch is in front (-z). Heights are y in that frame: FLOOR the pans and the banks, boards a hand's breadth higher.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';

const _p = new Vector3(), _q = new Vector3(), _d = new Vector3(), UP = new Vector3(0, 1, 0);
export const ROOM = 'beds', FLOOR = 0.6, BOARD = 0.85, /** As far as one gets, x and z. */ EDGE = [29.2, 33.8];
/** Vitriol blue (#2a5cff), linear: every lamp it has, every mark it makes, everything it throws. */ export const BLUE = [0.0232, 0.107, 1];
/** The boards between the pans: [x0, z0, x1, z1] of the middle of each walk; half of its width. */ export const JOINTS = [[-6.8, 24.1, -6.8, -24.1], [6.8, 24.1, 6.8, -24.1], [-19.6, 8.3, 19.6, 8.3], [-19.6, -8.3, 19.6, -8.3]], WALK = 0.8;
/** What is no obstacle: one stands on it, or it is overhead, or it is the Charge's own or passes. */ const PLAIN = new Set(['bank', 'bed', 'pan', 'boards', 'mat', 'gantry', 'charge', 'crystalwall', 'pillar', 'quay']);

export class Arena {
  constructor(ctx) {
    this.ctx = ctx; this.G = ctx.convoy.get(ROOM); this.local = new Vector3(); this.handles = new Set();
    /** What stands there for good, as boxes [x0, z0, x1, z1]. */ this.fixed = this.G.colliders.filter((c) => c.solid !== false && (!PLAIN.has(c.kind) || /^leg_/.test(c.name)) && !c.def?.over && c.aabb.max.y > FLOOR + 0.35 && c.aabb.min.y < FLOOR + 1.6).map((c) => [c.aabb.min.x, c.aabb.min.z, c.aabb.max.x, c.aabb.max.z]);
  }
  world(x, y, z, out = new Vector3()) { return this.G.toWorld(out.set(x, y, z), out); }
  get P() { return this.ctx.player; }
  /** Player position in the frame of the beds. */ player() { return this.G.toLocal(this.ctx.player.body.pos, this.local); }
  /** The pan (as in layout.js) under a place, or null. */ pan(x, z, pad = 0) { for (const p of this.G.def.pans) if (x > p.box[0] - pad && x < p.box[2] + pad && z > p.box[1] - pad && z < p.box[3] + pad) return p; return null; }
  /** The walk of boards a place is on, or null: {x0, z0, x1, z1, off}. */ joint(x, z, pad = 0.5) { let best = null; for (const [x0, z0, x1, z1] of JOINTS) { const off = x0 === x1 ? Math.abs(x - x0) : Math.abs(z - z0), a = x0 === x1 ? Math.abs(z) < 24.4 : Math.abs(x) < 19.9; if (a && off < WALK + pad && (!best || off < best.off)) best = { x0, z0, x1, z1, off }; } return best; }
  /** 'pan', 'boards', 'bank', or 'far' (not here at all). */ where() { const l = this.player(); if (Math.abs(l.x) > 32 || Math.abs(l.z) > 40) return 'far'; if (this.joint(l.x, l.z, 0)) return 'boards'; return this.pan(l.x, l.z) ? 'pan' : 'bank'; }
  /** y of what something would land on at a place. */ ground(x, z) { return this.joint(x, z, 0) ? BOARD : FLOOR; }
  clampX(x) { return clamp(x, -EDGE[0], EDGE[0]); } clampZ(z) { return clamp(z, -EDGE[1], EDGE[1]); }
  /** Is there floor at a place with nothing standing on it? */
  clearAt(x, z, pad = 0.5) { if (Math.abs(x) > EDGE[0] + 0.4 - pad || Math.abs(z) > EDGE[1] + 0.4 - pad) return false; for (const [x0, z0, x1, z1] of this.fixed) if (x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad) return false; for (const c of this.G.colliders) if (c.enabled && (c.kind === 'crystalwall' || c.kind === 'pillar') && x > c.aabb.min.x - pad && x < c.aabb.max.x + pad && z > c.aabb.min.z - pad && z < c.aabb.max.z + pad) return false; return true; }
  /** Can the player be hurt just now? */ safe() { const p = this.P; return !p.alive || this.ctx.game.cinematic || p.dashing || p.invuln > 0; }
  /** Hurt the player once. True if it landed. push: m/s, world space. */
  strike(amount, { dir, point, push = null, weapon = 'charge_bolt', type = 'shock' } = {}) {
    if (this.safe()) return false; const p = this.P, d = dir ? dir.clone() : new Vector3(0, 0, 1); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize();
    const r = this.ctx.combat.damage(p.target, { amount, point: point?.clone() ?? p.eyePos.clone(), normal: d.clone().negate(), dir: d, zone: 'body', weapon, team: 'enemy', source: 'charge', type, impulse: 5 }); if (!(r.dealt > 0)) return false; if (push && p.alive && !p.mounted) { p.held && p.freeHold?.('gone'); p.knockback(push.clone()); } return true;
  }
  /** Their feet fast on the floor; a dash breaks it. */ grip(seconds, by) { const p = this.P; if (!p.alive || p.mounted || !p.hold) return null; return p.hold({ seconds, by }); }
  /** Is there nothing solid between two places, seen from the first? own: whatever comes first and does not count. */
  sees(ax, ay, az, bx, by, bz, own = () => false) { this.world(ax, ay, az, _p); this.world(bx, by, bz, _q); _d.subVectors(_q, _p); const len = _d.length(); if (len < 0.01) return true; _d.divideScalar(len); const h = this.ctx.physics.raycast(_p, _d, len - 0.02, { solidOnly: true, platforms: [this.G] }); return !h || own(h.collider); }

  // ── marks. Handles are remembered so that a reset clears them all.
  _keep(h) { if (h) this.handles.add(h); return h; }
  circle(x, y, z, radius, time) { return this._keep(this.ctx.fx.spawn('telegraph_circle', { pos: this.world(x, y + 0.04, z), normal: UP.clone(), radius, time, life: time, platform: this.G, color: BLUE })); }
  strip(x0, z0, x1, z1, y, width, time) { return this._keep(this.ctx.fx.spawn('telegraph_strip', { from: this.world(x0, y + 0.04, z0), to: this.world(x1, y + 0.04, z1), width, time, life: time, normal: UP.clone(), platform: this.G, color: BLUE })); }
  drop(h) { if (h) { h.stop?.(); this.handles.delete(h); } }
  clear() { for (const h of this.handles) h.stop?.(); this.handles.clear(); }
}
