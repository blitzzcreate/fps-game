// What the attacks need to know about the boardroom and about the player: coordinates, levels, hit volumes, telegraphs, shoves.
// Coordinates are those of the hall `boardroom`: x -21.6..21.6, z -38..38 (the Chair is at the front, z -33). Heights are y in that frame: FLOOR is the carpet, G1 the galleries, BOX the boxes above them. World height is 40 m more.
import { Vector3 } from 'three';
import { HD, ST } from '../world/layout.js';
import { clamp } from '../core/math.js';

const _p = new Vector3(), _q = new Vector3(), _w = new Vector3(), UP = new Vector3(0, 1, 0);
export const FLOOR = HD, G1 = HD + ST, BOX = HD + 2 * ST, DAIS = HD + 1, CEIL = HD + 14, /** Galleries, |x|. */ GAL = 16, /** The box above a gallery, z. */ BOXZ = [-2, 8];
/** Head Office's own colour, ink blue. */ export const INK = [0.06, 0.16, 1];
/** Where the hoists stand, x and z. */ export const HOIST = { g: [-14.5, 2], h: [14.5, 2], j: [0, -21.5] };

export class Arena {
  constructor(ctx) { this.ctx = ctx; this.G = ctx.convoy.get('boardroom'); this.local = new Vector3(); this.handles = new Set(); }
  world(x, y, z, out = new Vector3()) { return this.G.toWorld(out.set(x, y, z), out); }
  get P() { return this.ctx.player; }
  /** Player position in the frame of the hall. */
  player() { return this.G.toLocal(this.ctx.player.body.pos, this.local); }
  inside() { const l = this.player(); return Math.abs(l.x) < 22 && Math.abs(l.z) < 38.5 && l.y > FLOOR - 1.6 && l.y < CEIL + 1; }
  /** The entry of `hoists.list` whose car or weight the player stands on, or null. */
  riding() { const P = this.P.body.platform; if (!P?.def?.lift) return null; for (const h of this.ctx.convoyArt.hoists?.list ?? []) if (h.platform === 'boardroom' && (h.car?.vehicle === P || h.weight?.vehicle === P)) return h; return null; }
  /** 'lift', 'box', 'gallery', 'under' (a gallery) or 'floor'. */
  where() { const l = this.player(); if (this.riding()) return 'lift'; if (l.y > BOX - 1.4) return 'box'; if (l.y > G1 - 1.4 && Math.abs(l.x) > GAL - 0.5) return 'gallery'; return Math.abs(l.x) > GAL - 0.2 && l.z > -24.2 && l.z < 30.2 ? 'under' : 'floor'; }
  /** y of the surface under a place, looking down from y. */
  ground(x, z, y) { const h = this.ctx.physics.groundBelow(this.world(x, y + 0.5, z, _p), 20, { salt: false }); return h ? this.G.toLocal(h.point, _q).y : FLOOR; }
  /** y of whatever the player stands on, or is about to land on. */
  footing() { const l = this.player(); return this.ground(l.x, l.z, l.y); }
  /** Height that is free above a place. */
  room(x, y, z) { const h = this.ctx.physics.raycast(this.world(x, y + 0.3, z, _p), UP, 16, { solidOnly: true, salt: false }); return h ? h.distance + 0.3 : 16; }
  /** Is there nothing solid between a point and the player? */
  sees(from) { const p = this.P, phys = this.ctx.physics; if (phys.clearLine(from, p.eyePos)) return true; _w.copy(p.body.pos); _w.y += p.body.height * 0.55; return phys.clearLine(from, _w); }
  /** Keep a mark off the walls. */
  clampX(x) { return clamp(x, -20.8, 20.8); } clampZ(z) { return clamp(z, -37, 36.8); }

  /** Something solid (a cylinder of radius r, up to y) is about to stand at x, z: move the player to the nearest free side of it. */
  clearOf(x, z, r, y) {
    const l = this.player(), b = this.P.body, w = r + b.radius + 0.05, ly = l.y, dx = l.x - x, dz = l.z - z; if (Math.hypot(dx, dz) >= w || ly >= y || ly < FLOOR - 1.6) return; const a0 = Math.atan2(dz, dx);
    for (let i = 0; i < 16; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4; this.world(x + Math.cos(a) * w, ly, z + Math.sin(a) * w, _p); if (!this.ctx.physics.overlapsCapsule(_p, b.radius, b.height, 0.03)) { b.pos.copy(_p); return; } }
  }
  /** Hurt the player once. True if it landed: a dash or fresh spawn protection lets the player through. push: m/s, world space. */
  strike(amount, { dir, point, push = null, weapon = 'chairman', type = 'melee' } = {}) {
    const p = this.P; if (!p.alive || this.ctx.game.cinematic || p.dashing || p.invuln > 0) return false; const d = dir ? dir.clone() : new Vector3(0, 0, 1); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize();
    const r = this.ctx.combat.damage(p.target, { amount, point: point?.clone() ?? p.eyePos.clone(), normal: d.clone().negate(), dir: d, zone: 'body', weapon, team: 'enemy', source: 'chairman', type, impulse: type === 'fire' ? 0 : 6 }); if (!(r.dealt > 0)) return false; if (push && p.alive && !p.mounted) p.knockback(push.clone()); return true;
  }

  // ── telegraphs. Handles are remembered so that a reset clears them all.
  _keep(h) { if (h) this.handles.add(h); return h; }
  circle(x, y, z, radius, time) { return this._keep(this.ctx.fx.spawn('telegraph_circle', { pos: this.world(x, y + 0.03, z), normal: UP.clone(), radius, time, life: time, platform: this.G, color: INK })); }
  strip(x0, z0, x1, z1, y, width, time) { return this._keep(this.ctx.fx.spawn('telegraph_strip', { from: this.world(x0, y + 0.03, z0), to: this.world(x1, y + 0.03, z1), width, time, life: time, normal: UP.clone(), platform: this.G, color: INK })); }
  drop(h) { if (h) { h.stop?.(); this.handles.delete(h); } }
  clear() { for (const h of this.handles) h.stop?.(); this.handles.clear(); }
}
