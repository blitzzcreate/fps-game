// What the attacks need to know about the company square and about the player: coordinates, where the player is, hit volumes, telegraphs, shoves.
// Coordinates are those of the section `square`: x -22..22, z -38..38 (the pay hall is at the front, z -36). Heights in marks and hits are y in that frame: FLOOR is the paving, ROOF an arcade.
import { Matrix4, Vector3 } from 'three';
import { TD } from '../world/layout.js';

const _a = new Vector3(), _b = new Vector3(), _p = new Vector3(), _l = new Vector3(), _m = new Matrix4(), _w = new Vector3(), UP = new Vector3(0, 1, 0);
export const FLOOR = TD, ROOF = TD + 3.6, HALF_W = 21.5, HALF_L = 37.5;
/** Head Office's own colour, ink blue. */ export const INK = [0.06, 0.16, 1];
/** The roofs in x, and where they end in z. */ export const EAVES = { in: 15.2, out: 21.6, l: [-24, 31], r: [-31, 24] };

export class Arena {
  constructor(ctx) { this.ctx = ctx; this.G = ctx.convoy.get('square'); this.local = new Vector3(); this.a = new Vector3(); this.b = new Vector3(); this.handles = new Set(); }
  world(x, y, z, out = new Vector3()) { return this.G.toWorld(out.set(x, y, z), out); }
  get P() { return this.ctx.player; }
  /** Player position in the frame of the section. */
  player() { return this.G.toLocal(this.ctx.player.body.pos, this.local); }
  inside() { const l = this.player(); return Math.abs(l.x) < 24.5 && Math.abs(l.z) < 38.5 && l.y > FLOOR - 1.6 && l.y < 14; }
  /** 'bucket', 'roof_l', 'roof_r', 'under_l', 'under_r' (in an arcade) or 'floor'. */
  where() { const l = this.player(), id = this.P.body.platform?.id ?? ''; if (id.startsWith('bucket_')) return 'bucket'; const s = l.x < 0 ? 'l' : 'r'; if (Math.abs(l.x) < EAVES.in - 0.2 || l.z < EAVES[s][0] || l.z > EAVES[s][1]) return 'floor'; return (l.y > ROOF - 0.8 ? 'roof_' : 'under_') + s; }
  /** y of whatever the player stands on, or is about to land on. */
  ground() { const h = this.ctx.physics.groundBelow(_p.copy(this.P.body.pos).setY(this.P.body.pos.y + 0.35), 20, { salt: false }); return h ? this.G.toLocal(h.point, _p).y : FLOOR; }
  /** Velocity of the player in the world, moving bucket included. */
  velocity(out = new Vector3()) { const b = this.P.body; if (b.platform) b.platform.velocityAt(b.pos, out); else out.set(0, 0, 0); return out.add(b.vel); }
  /** Is there nothing solid between a point and the player? */
  sees(from) { const p = this.P, phys = this.ctx.physics; if (phys.clearLine(from, p.eyePos)) return true; _w.copy(p.body.pos); _w.y += p.body.height * 0.55; return phys.clearLine(from, _w); }

  /** Something solid (a cylinder of radius r, up to y) has just appeared at x, z: move the player to the nearest free side of it. */
  clearOf(x, z, r, y) {
    const l = this.player().clone(), b = this.P.body, w = r + b.radius + 0.05; let dx = l.x - x, dz = l.z - z, d = Math.hypot(dx, dz); if (d >= w || l.y >= y) return; if (d < 1e-3) { dx = 0; dz = 1; d = 1; } const a0 = Math.atan2(dz, dx);
    for (let i = 0; i < 16; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4; this.G.toWorld(_l.set(x + Math.cos(a) * w, l.y, z + Math.sin(a) * w), _p); if (Math.abs(_l.x) < HALF_W - 0.4 && !this.ctx.physics.overlapsCapsule(_p, b.radius, b.height, 0.03)) { b.pos.copy(_p); return; } }
  }

  // ── hit volumes: signed gap between the player's capsule and an oriented box (negative: overlapping)
  capsule() { const b = this.P.body; this.a.copy(b.pos); this.a.y += b.radius; this.b.copy(b.pos); this.b.y += Math.max(b.radius, b.height - b.radius); return b.radius; }
  gapBox(matrix, cx, cy, cz, hx, hy, hz) {
    const r = this.capsule(); _m.copy(matrix).invert(); _a.copy(this.a).applyMatrix4(_m); _b.copy(this.b).applyMatrix4(_m); let best = Infinity;
    for (let i = 0; i <= 6; i++) { _p.lerpVectors(_a, _b, i / 6); const dx = Math.abs(_p.x - cx) - hx, dy = Math.abs(_p.y - cy) - hy, dz = Math.abs(_p.z - cz) - hz; best = Math.min(best, Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0)); }
    return best - r;
  }
  /** Hurt the player once. True if it landed: a dash or fresh spawn protection lets the player through. push: m/s, world space. */
  strike(amount, { dir, point, push = null, weapon = 'paymaster', type = 'melee' } = {}) {
    const p = this.P; if (!p.alive || this.ctx.game.cinematic || p.dashing || p.invuln > 0) return false; const d = dir ? dir.clone() : new Vector3(0, 0, 1); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize();
    const r = this.ctx.combat.damage(p.target, { amount, point: point?.clone() ?? p.eyePos.clone(), normal: d.clone().negate(), dir: d, zone: 'body', weapon, team: 'enemy', source: 'paymaster', type, impulse: 6 }); if (!(r.dealt > 0)) return false; if (push && p.alive && !p.mounted) p.knockback(push.clone()); return true;
  }

  // ── telegraphs. Handles are remembered so that a reset clears them all.
  _keep(h) { if (h) this.handles.add(h); return h; }
  circle(x, y, z, radius, time, { color } = {}) { return this._keep(this.ctx.fx.spawn('telegraph_circle', { pos: this.world(x, y, z), normal: UP.clone(), radius, time, life: time, platform: this.G, color })); }
  strip(x0, z0, x1, z1, y, width, time, { color } = {}) { return this._keep(this.ctx.fx.spawn('telegraph_strip', { from: this.world(x0, y, z0), to: this.world(x1, y, z1), width, time, life: time, normal: UP.clone(), platform: this.G, color })); }
  drop(h) { if (h) { h.stop?.(); this.handles.delete(h); } }
  clear() { for (const h of this.handles) h.stop?.(); this.handles.clear(); }
}
