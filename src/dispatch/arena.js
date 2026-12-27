// What the attacks need to know about the yard in front of the tower and about the player: coordinates, obstacles, hit volumes, telegraphs, shoves.
// Coordinates are those of the section `tower`: x -20..20, z -38..38 (the tower stands at the front, z -30), h = height above the ballast.
import { Matrix4, Vector3 } from 'three';
import { clamp } from '../core/math.js';
import { YD } from '../world/layout.js';

const _a = new Vector3(), _b = new Vector3(), _p = new Vector3(), _l = new Vector3(), _m = new Matrix4(), UP = new Vector3(0, 1, 0);
export const FLOOR = YD, HALF_W = 19.6, HALF_L = 37.6, /** Dispatch's own colour: violet-white. */ VIOLET = [0.55, 0.3, 1];
const SOLID = ['sleepers', 'buffer', 'relay', 'mast', 'towerleg', 'lever', 'console'];

export class Arena {
  constructor(ctx) {
    this.ctx = ctx; this.G = ctx.convoy.get('tower'); this.local = new Vector3(); this.a = new Vector3(); this.b = new Vector3(); this.handles = new Set();
    /** Everything that stands about: centre, half extents, height above the floor. */ this.things = this.G.colliders.filter((c) => SOLID.includes(c.kind)).map((c) => ({ kind: c.kind, x: c.center.x, z: c.center.z, hx: c.half.x, hz: c.half.z, top: c.center.y + c.half.y - FLOOR }));
    this.low = this.things.filter((t) => t.top < 2); /** Extra obstacles (containers), set by the owner. */ this.extra = () => [];
  }
  world(x, h, z, out = new Vector3()) { return this.G.toWorld(out.set(x, FLOOR + h, z), out); }
  /** Player position in the frame of the section (y still includes the floor height). */
  player() { return this.G.toLocal(this.ctx.player.body.pos, this.local); }
  get P() { return this.ctx.player; }
  /** Is the player in the arena at all? */
  inside() { const l = this.player(); return Math.abs(l.x) < 20.5 && l.z < HALF_L + 0.6 && l.z > -38.5 && l.y > FLOOR - 1.6 && l.y < FLOOR + 6; }
  /** The nearest place to x, z where a box (half extents hx, hz) can lie without touching anything; the levers get room to work them. */
  free(x, z, hx, hz) { for (let n = 0; n < 4; n++) for (const m of [...this.things, ...this.extra()]) { const pad = m.kind === 'lever' ? 1.1 : 0.05, dx = x - m.x, dz = z - m.z, wx = m.hx + hx + pad, wz = m.hz + hz + pad; if (Math.abs(dx) >= wx || Math.abs(dz) >= wz) continue; if (wx - Math.abs(dx) < wz - Math.abs(dz)) x = m.x + (dx >= 0 ? 1 : -1) * (wx + 0.02); else z = m.z + (dz >= 0 ? 1 : -1) * (wz + 0.02); } return { x, z }; }
  clear4(x, z, hx, hz) { return ![...this.things, ...this.extra()].some((m) => Math.abs(x - m.x) < m.hx + hx && Math.abs(z - m.z) < m.hz + hz); }
  /** How high above the floor something lying across x, z would have to go: over sleepers and containers. */
  over(x, z, pad = 0.35) { let h = 0; const look = (m) => { const d = Math.max(Math.abs(x - m.x) - m.hx, Math.abs(z - m.z) - m.hz * 0.8); if (d < pad) h = Math.max(h, m.top * (1 - clamp(d / pad, 0, 1) ** 2) + 0.08); }; for (const m of this.low) look(m); for (const m of this.extra()) look(m); return h; }

  /** Something solid (half extents hx, hz, up to height h) has just appeared at x, z: move the player to the nearest free side of it if they are inside. */
  clearOf(x, z, hx, hz, h) {
    const l = this.player().clone(), b = this.P.body, w = hx + b.radius + 0.04, q = hz + b.radius + 0.04, dx = l.x - x, dz = l.z - z; if (Math.abs(dx) >= w || Math.abs(dz) >= q || l.y - FLOOR >= h) return;
    const side = Math.sign(dx) || 1, end = Math.sign(dz) || 1, spots = [[x + side * w, l.z], [l.x, z + end * q], [x - side * w, l.z], [l.x, z - end * q]].filter(([a, c]) => Math.abs(a) < 19 && Math.abs(c) < 37).sort((a, c) => Math.hypot(a[0] - l.x, a[1] - l.z) - Math.hypot(c[0] - l.x, c[1] - l.z));
    const to = (s) => this.G.toWorld(_l.set(s[0], l.y, s[1]), _p), best = spots.find((s) => !this.ctx.physics.overlapsCapsule(to(s), b.radius, b.height, 0.03)) ?? spots[0]; if (best) b.pos.copy(to(best));
  }

  // ── hit volumes: signed gap between the player's capsule and a shape (negative: overlapping)
  capsule() { const b = this.P.body; this.a.copy(b.pos); this.a.y += b.radius; this.b.copy(b.pos); this.b.y += Math.max(b.radius, b.height - b.radius); return b.radius; }
  /** Oriented box: node matrix, centre and half extents in node space. */
  gapBox(matrix, cx, cy, cz, hx, hy, hz) {
    const r = this.capsule(); _m.copy(matrix).invert(); _a.copy(this.a).applyMatrix4(_m); _b.copy(this.b).applyMatrix4(_m); let best = Infinity;
    for (let i = 0; i <= 6; i++) { _p.lerpVectors(_a, _b, i / 6); const dx = Math.abs(_p.x - cx) - hx, dy = Math.abs(_p.y - cy) - hy, dz = Math.abs(_p.z - cz) - hz; best = Math.min(best, Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0)); }
    return best - r;
  }
  /** Hurt the player once. True if it landed: a dash or fresh spawn protection lets the player through. push: m/s, world space. */
  strike(amount, { dir, point, push = null, weapon = 'dispatch', type = 'melee' } = {}) {
    const p = this.P; if (!p.alive || this.ctx.game.cinematic || p.dashing || p.invuln > 0) return false; const d = dir ? dir.clone() : new Vector3(0, 0, 1); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize();
    const r = this.ctx.combat.damage(p.target, { amount, point: point?.clone() ?? p.eyePos.clone(), normal: d.clone().negate(), dir: d, zone: 'body', weapon, team: 'enemy', source: 'dispatch', type, impulse: type === 'shock' ? 0 : 6 }); if (!(r.dealt > 0)) return false; if (push && p.alive && !p.mounted) p.knockback(push.clone()); return true;
  }

  // ── telegraphs. Handles are remembered so that a reset clears them all.
  _keep(h) { this.handles.add(h); return h; }
  circle(x, z, radius, time, { h = 0, color } = {}) { return this._keep(this.ctx.fx.spawn('telegraph_circle', { pos: this.world(x, h, z), normal: UP.clone(), radius, time, life: time, platform: this.G, color })); }
  strip(x0, z0, x1, z1, width, time, { h = 0, color } = {}) { return this._keep(this.ctx.fx.spawn('telegraph_strip', { from: this.world(x0, h, z0), to: this.world(x1, h, z1), width, time, life: time, normal: UP.clone(), platform: this.G, color })); }
  drop(h) { if (h) { h.stop?.(); this.handles.delete(h); } }
  clear() { for (const h of this.handles) h.stop?.(); this.handles.clear(); }
}
