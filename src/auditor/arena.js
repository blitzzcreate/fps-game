// What the attacks need to know about the cast house and the player: coordinates, moulds, hit volumes, telegraphs, shoves.
// Coordinates are those of the car: x -8..8, z -32..32, h = height above the deck.
import { Matrix4, Vector3 } from 'three';
import { clamp } from '../core/math.js';

const _a = new Vector3(), _b = new Vector3(), _p = new Vector3(), _l = new Vector3(), _m = new Matrix4(), UP = new Vector3(0, 1, 0);
export const DECK = 7, HALF_W = 8, HALF_L = 32;
/** Inside edge of the crane rails: everything beyond it belongs to the legs. */ export const RAIL = 7.25;

export class Arena {
  constructor(ctx) {
    this.ctx = ctx; this.G = ctx.convoy.get('casthouse'); this.local = new Vector3(); this.a = new Vector3(); this.b = new Vector3(); this.handles = new Set();
    this.moulds = this.G.colliders.filter((c) => c.kind === 'bulwark').map((c) => ({ x: c.center.x, z: c.center.z, hx: c.half.x, hz: c.half.z, top: c.center.y + c.half.y - DECK }));
    this.slag = this.G.colliders.filter((c) => c.kind === 'slag').map((c) => ({ x: c.center.x, z: c.center.z, hx: c.half.x, hz: c.half.z }));
  }
  world(x, h, z, out = new Vector3()) { return this.G.toWorld(out.set(x, DECK + h, z), out); }
  /** Player position in car coordinates (y still includes the deck height). */
  player() { return this.G.toLocal(this.ctx.player.body.pos, this.local); }
  get P() { return this.ctx.player; }
  onDeck() { const l = this.player(); return Math.abs(l.x) < HALF_W + 0.6 && Math.abs(l.z) < HALF_L + 1 && l.y > DECK - 1.6 && l.y < DECK + 6; }
  /** How far above the plates the player stands: on a mould or a bundle of ingots. Jumps do not count. */
  perch() { return this.P.body.grounded ? Math.max(0, this.player().y - DECK) : 0; }
  /** The nearest place to x, z where something `r` wide can lie without touching a mould. */
  free(x, z, r) { for (let n = 0; n < 3; n++) for (const m of this.moulds) { const dx = x - m.x, dz = z - m.z; if (Math.abs(dx) < m.hx + r && Math.abs(dz) < m.hz + r) z = m.z + (dz >= 0 ? 1 : -1) * (m.hz + r + 0.02); } return { x, z }; }

  /** Something solid (half extents hx, hz, up to height h) has just appeared at x, z: move the player to the nearest free side of it if they are inside. */
  clearOf(x, z, hx, hz, h) {
    const l = this.player().clone(), b = this.P.body, w = hx + b.radius + 0.04, q = hz + b.radius + 0.04, dx = l.x - x, dz = l.z - z; if (Math.abs(dx) >= w || Math.abs(dz) >= q || l.y - DECK >= h) return;
    const side = Math.sign(dx) || 1, end = Math.sign(dz) || 1, spots = [[x + side * w, l.z], [l.x, z + end * q], [x - side * w, l.z], [l.x, z - end * q]].filter(([a, c]) => Math.abs(a) < 6.8 && Math.abs(c) < 31.3).sort((a, c) => Math.hypot(a[0] - l.x, a[1] - l.z) - Math.hypot(c[0] - l.x, c[1] - l.z));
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
  gapSphere(c, R) { const r = this.capsule(); _p.subVectors(this.b, this.a); const e = _p.lengthSq(), t = e > 1e-9 ? clamp(_l.subVectors(c, this.a).dot(_p) / e, 0, 1) : 0; return _p.multiplyScalar(t).add(this.a).distanceTo(c) - r - R; }
  /** Hurt the player once. True if it landed: a dash or fresh spawn protection lets the player through. push: m/s, world space. */
  strike(amount, { dir, point, push = null, weapon = 'auditor', type = 'melee' } = {}) {
    const p = this.P; if (!p.alive || this.ctx.game.cinematic || p.dashing || p.invuln > 0) return false; const d = dir ? dir.clone() : new Vector3(0, 0, 1); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize();
    const r = this.ctx.combat.damage(p.target, { amount, point: point?.clone() ?? p.eyePos.clone(), normal: d.clone().negate(), dir: d, zone: 'body', weapon, team: 'enemy', source: 'auditor', type, impulse: type === 'fire' ? 0 : 6 }); if (!(r.dealt > 0)) return false; if (push && p.alive) this.shove(push); return true;
  }
  /** Knock the player about, but never over the open edges or off the ends of the car. */
  shove(v) {
    const p = this.P; if (p.mounted) return; _l.copy(v); const l = this.player(); if (this.onDeck()) { const s = Math.sign(l.x) || 1, out = Math.abs(l.x); if (_l.x * s > 0) _l.x *= clamp((4.5 - out) / 4.5, 0, 1); if (out > 5.4) _l.x = -s * Math.max(2.5, -_l.x * s); if (l.z > 26 && _l.z > 0) _l.z = 0; if (l.z < -26 && _l.z < 0) _l.z = 0; }
    p.knockback(_l.clone());
  }

  // ── telegraphs. Handles are remembered so that a reset clears them all.
  _keep(h) { this.handles.add(h); return h; }
  circle(x, z, radius, time, { h = 0, color } = {}) { return this._keep(this.ctx.fx.spawn('telegraph_circle', { pos: this.world(x, h, z), normal: UP.clone(), radius, time, life: time, platform: this.G, color })); }
  strip(x0, z0, x1, z1, width, time, { h = 0, color } = {}) { return this._keep(this.ctx.fx.spawn('telegraph_strip', { from: this.world(x0, h, z0), to: this.world(x1, h, z1), width, time, life: time, normal: UP.clone(), platform: this.G, color })); }
  drop(h) { if (h) { h.stop?.(); this.handles.delete(h); } }
  clear() { for (const h of this.handles) h.stop?.(); this.handles.clear(); }
}
