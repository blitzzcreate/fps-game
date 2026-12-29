// What the attacks need to know about the spray pond and about the player: coordinates, levels, what stands where, marks, blows.
// Coordinates are those of the section `pond`: x -32..32, z -40..40, one comes in at the back (+z), the stop valve is in front (-z). Heights are y in that frame: ICE_Y the sheet, BANK the banks, four tenths higher.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';

const _p = new Vector3(), _q = new Vector3(), _d = new Vector3(), UP = new Vector3(0, 1, 0);
export const ROOM = 'pond', SHEET = 'p1', ICE_Y = 5.6, BANK = 6, /** The sheet: half of it along x and z. */ POND = [23, 27], WALL = [31.2, 39.2], /** The plinths of the four pump kiosks, and half of one. */ KIOSKS = [[-12, 13.5], [12, 13.5], [-12, -13.5], [12, -13.5]], PLINTH = 2.6;
/** Stamp purple (#b041ff), linear: every lamp it has, every mark it makes, everything it fires. */ export const PURPLE = [0.434, 0.053, 1];
/** The pond falls apart into so many floes across and along. */ export const GRID = [4, 5], CELL = [(POND[0] * 2) / GRID[0], (POND[1] * 2) / GRID[1]];

export class Arena {
  constructor(ctx) {
    this.ctx = ctx; this.G = ctx.convoy.get(ROOM); this.local = new Vector3(); this.handles = new Set();
    /** What stands on the banks for good, as boxes [x0, z0, x1, z1]. */ this.fixed = this.G.colliders.filter((c) => c.solid !== false && !['bank', 'bed', 'ice', 'stage', 'rail', 'trustee', 'rimewall', 'glaze'].includes(c.kind) && c.aabb.max.y > BANK + 0.3 && c.aabb.min.y < BANK + 1.6).map((c) => [c.aabb.min.x, c.aabb.min.z, c.aabb.max.x, c.aabb.max.z]);
  }
  world(x, y, z, out = new Vector3()) { return this.G.toWorld(out.set(x, y, z), out); }
  get P() { return this.ctx.player; }
  /** The pond as the hazards keep it. */ get sheet() { return this.ctx.convoyArt?.sheets?.get?.(ROOM, SHEET) ?? null; }
  /** Player position in the frame of the pond. */ player() { return this.G.toLocal(this.ctx.player.body.pos, this.local); }
  onPond(x, z, pad = 0) { return Math.abs(x) < POND[0] + pad && Math.abs(z) < POND[1] + pad; }
  onPlinth(x, z, pad = 0) { return KIOSKS.some(([a, b]) => Math.abs(x - a) < PLINTH + pad && Math.abs(z - b) < PLINTH + pad); }
  /** 'ice', 'water' (in it), 'kiosk' (on a plinth), 'stage' (one of the two at the ends of the conveyor, or its stairs), 'bank', or 'far' (not here at all). */
  where() { const l = this.player(), b = this.P.body; if (Math.abs(l.x) > 33 || Math.abs(l.z) > 41) return 'far'; if (this.P.swimming || l.y < ICE_Y - 0.5) return 'water'; if (this.onPond(l.x, l.z)) return this.onPlinth(l.x, l.z, 0.2) && l.y > ICE_Y + 0.2 ? 'kiosk' : 'ice'; return l.y > BANK + 0.5 && b.groundCollider?.kind !== 'block' ? 'stage' : 'bank'; }
  /** Is there water to fall into at a place on the pond (a hole that is open)? */ hole(x, z) { const s = this.sheet; if (!s || !this.onPond(x, z)) return null; if (s.state === 'water') return s; for (const h of s.holes) if (h.state !== 'melt' && (h.rect ? x > h.rect[0] && x < h.rect[2] && z > h.rect[1] && z < h.rect[3] : (x - h.x) ** 2 + (z - h.z) ** 2 < h.r * h.r)) return h; return null; }
  /** y of what something would land on at a place, looking down from y. */ ground(x, z, y = BANK + 0.4) { if (this.onPond(x, z) && !this.onPlinth(x, z)) return ICE_Y; const h = this.ctx.physics.groundBelow(this.world(x, y + 0.6, z, _p), 24, { salt: false }); return h ? this.G.toLocal(h.point, _q).y : BANK; }
  clampX(x) { return clamp(x, -WALL[0] + 0.4, WALL[0] - 0.4); } clampZ(z) { return clamp(z, -WALL[1] + 0.4, WALL[1] - 0.4); }
  /** Is there floor at a place, on the ice or on a bank, with nothing standing on it? */
  clearAt(x, z, pad = 0.5) { if (Math.abs(x) > WALL[0] - pad || Math.abs(z) > WALL[1] - pad || this.hole(x, z)) return false; if (this.onPond(x, z)) return !this.onPlinth(x, z, pad); for (const [x0, z0, x1, z1] of this.fixed) if (x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad) return false; return true; }
  /** Metres one gets from a place on the pond along (ux, uz), half w wide, before a bank or a plinth is in the way. */
  run(x, z, ux, uz, w) {
    const ax = Math.abs(uz) * w, az = Math.abs(ux) * w; let d = Math.min(ux ? (Math.sign(ux) * POND[0] - x) / ux : 99, uz ? (Math.sign(uz) * POND[1] - z) / uz : 99);
    for (const [kx, kz] of KIOSKS) { let t0 = 0, t1 = 99; for (const [o, u, c, e] of [[x, ux, kx, PLINTH + ax], [z, uz, kz, PLINTH + az]]) { if (Math.abs(u) < 1e-6) { if (Math.abs(o - c) > e) t1 = -1; continue; } const a = (c - e - o) / u, b = (c + e - o) / u; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } if (t0 < t1) d = Math.min(d, t0); } return Math.max(0, d);
  }
  /** Can something half w wide go straight from one place on the pond to another? */ clear(x0, z0, x1, z1, w) { const d = Math.hypot(x1 - x0, z1 - z0); return d < 0.1 || this.run(x0, z0, (x1 - x0) / d, (z1 - z0) / d, w) > d - 0.05; }
  /** Can the player be hurt just now? */ safe() { const p = this.P; return !p.alive || this.ctx.game.cinematic || p.dashing || p.invuln > 0; }
  /** Hurt the player once. True if it landed. push: m/s, world space. */
  strike(amount, { dir, point, push = null, weapon = 'trustee', type = 'melee' } = {}) {
    if (this.safe()) return false; const p = this.P, d = dir ? dir.clone() : new Vector3(0, 0, 1); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize();
    const r = this.ctx.combat.damage(p.target, { amount, point: point?.clone() ?? p.eyePos.clone(), normal: d.clone().negate(), dir: d, zone: 'body', weapon, team: 'enemy', source: 'trustee', type, impulse: 6 }); if (!(r.dealt > 0)) return false; if (push && p.alive && !p.mounted) { p.held && p.freeHold?.('gone'); p.knockback(push.clone()); } return true;
  }
  /** Their feet fast on the floor; a dash breaks it. Nobody in the water, nobody in the air for long. */ grip(seconds, by) { const p = this.P; if (!p.alive || p.swimming || p.mounted || !p.hold) return null; return p.hold({ seconds, by }); }
  /** Is there nothing solid between two places (frame of the pond)? own: colliders that do not count. */
  sees(ax, ay, az, bx, by, bz, own) { this.world(ax, ay, az, _p); this.world(bx, by, bz, _q); _d.subVectors(_q, _p); const len = _d.length(); if (len < 0.01) return true; _d.divideScalar(len); const h = this.ctx.physics.raycast(_p, _d, len - 0.02, { solidOnly: true, salt: false, platforms: [this.G] }); return !h || own(h.collider); }

  // ── marks. Handles are remembered so that a reset clears them all.
  _keep(h) { if (h) this.handles.add(h); return h; }
  circle(x, y, z, radius, time) { return this._keep(this.ctx.fx.spawn('telegraph_circle', { pos: this.world(x, y + 0.04, z), normal: UP.clone(), radius, time, life: time, platform: this.G, color: PURPLE })); }
  strip(x0, z0, x1, z1, y, width, time) { return this._keep(this.ctx.fx.spawn('telegraph_strip', { from: this.world(x0, y + 0.04, z0), to: this.world(x1, y + 0.04, z1), width, time, life: time, normal: UP.clone(), platform: this.G, color: PURPLE })); }
  drop(h) { if (h) { h.stop?.(); this.handles.delete(h); } }
  clear() { for (const h of this.handles) h.stop?.(); this.handles.clear(); }
}
