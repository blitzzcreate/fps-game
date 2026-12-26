// What the attacks need to know about the gun deck and the player: coordinates, hit volumes, telegraphs, shoves.
import { Matrix4, Vector3 } from 'three';
import { clamp } from '../core/math.js';

const _a = new Vector3(), _b = new Vector3(), _p = new Vector3(), _q = new Vector3(), _l = new Vector3(), _m = new Matrix4();
export const DECK = 7;
/** Local z of the bulwark lines on the gun deck, and of the free bays between them where the gantry can lie on the deck. */
export const BULWARKS = [[-2.4, 20], [5.9, 10.5], [-2.6, 7], [5.9, -3.5], [-2.6, -6], [5.8, -17]];
export const BAYS = [{ id: 'rear', z0: 18.6, z1: 11.9 }, { id: 'mid', z0: 5.6, z1: -2.1 }, { id: 'front', z0: -7.4, z1: -15.6 }];
export const HALF_W = 8, HALF_L = 32;

export class Arena {
  constructor(ctx) { this.ctx = ctx; this.G = ctx.convoy.get('gundeck'); this.C = ctx.convoy.get('outrider_c'); this.local = new Vector3(); this.a = new Vector3(); this.b = new Vector3(); this.handles = new Set(); }
  /** Gun-deck local coordinates to world. y is height above the deck. */
  world(x, h, z, out = new Vector3()) { return this.G.toWorld(out.set(x, DECK + h, z), out); }
  /** Player position in gun-deck coordinates (y still includes the deck height). */
  player() { return this.G.toLocal(this.ctx.player.body.pos, this.local); }
  get P() { return this.ctx.player; }
  /** Where the player is: 'gundeck', 'tender', or null (airborne or elsewhere). */
  where() { const p = this.P, id = p.mounted?.platform?.id ?? p.body.platform?.id; return id === 'gundeck' ? 'gundeck' : id === 'outrider_c' ? 'tender' : id ?? null; }
  /** How far above the deck plates the player is standing on foot: on a crate, a capacitor, a gun. Jumping and gun seats do not count. */
  perch() { return !this.P.mounted && this.P.body.grounded ? Math.max(0, this.player().y - DECK) : 0; }
  onDeck() { const l = this.player(); return Math.abs(l.x) < HALF_W + 0.6 && Math.abs(l.z) < HALF_L + 1 && l.y > DECK - 1.6 && l.y < DECK + 6; }
  /** The player's capsule core segment in world space. */
  capsule() { const b = this.P.body; this.a.copy(b.pos); this.a.y += b.radius; this.b.copy(b.pos); this.b.y += Math.max(b.radius, b.height - b.radius); return b.radius; }

  // ── hit volumes: signed gap between the player's capsule and a shape (negative: overlapping)
  /** Oriented box: node matrix, centre and half extents in node space. */
  gapBox(matrix, cx, cy, cz, hx, hy, hz) {
    const r = this.capsule(); _m.copy(matrix).invert(); _a.copy(this.a).applyMatrix4(_m); _b.copy(this.b).applyMatrix4(_m); let best = Infinity;
    for (let i = 0; i <= 6; i++) { _p.lerpVectors(_a, _b, i / 6); const dx = Math.abs(_p.x - cx) - hx, dy = Math.abs(_p.y - cy) - hy, dz = Math.abs(_p.z - cz) - hz; const d = Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0); if (d < best) best = d; }
    return best - r;
  }
  /** Short cylinder (the wheel): centre and axle in world space, radius, half thickness. */
  gapDisc(c, axle, R, half) {
    const r = this.capsule(); let best = Infinity; for (let i = 0; i <= 6; i++) { _p.lerpVectors(this.a, this.b, i / 6).sub(c); const ax = _p.dot(axle); _q.copy(_p).addScaledVector(axle, -ax); const dr = _q.length() - R, da = Math.abs(ax) - half; const d = Math.hypot(Math.max(dr, 0), Math.max(da, 0)) + Math.min(Math.max(dr, da), 0); if (d < best) best = d; }
    return best - r;
  }
  /** Distance between the capsule and a world segment, minus both radii (beams). */
  gapSegment(p, q, R) {
    const r = this.capsule(), d1 = _a.subVectors(q, p), d2 = _b.subVectors(this.b, this.a), w = _p.subVectors(p, this.a), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(w), c = d1.dot(w), b = d1.dot(d2), den = a * e - b * b; let s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0, t = e > 1e-9 ? (b * s + f) / e : 0; if (t < 0) { t = 0; s = a > 1e-9 ? clamp(-c / a, 0, 1) : 0; } else if (t > 1) { t = 1; s = a > 1e-9 ? clamp((b - c) / a, 0, 1) : 0; }
    _p.copy(p).addScaledVector(d1, s); _q.copy(this.a).addScaledVector(d2, t); this.along = s; return _p.distanceTo(_q) - r - R;
  }
  /** Hurt the player once. Returns true if it landed (a dash or fresh spawn protection lets the player through). push: Vector3 in m/s. */
  strike(amount, { dir, point, push = null, weapon = 'boss', source = 'boss', force = false } = {}) {
    const p = this.P; if (!p.alive || this.ctx.game.cinematic) return false; if (!force && (p.dashing || p.invuln > 0)) return false; const d = dir ? dir.clone().normalize() : new Vector3(1, 0, 0);
    const r = this.ctx.combat.damage(p.target, { amount, point: point?.clone() ?? p.eyePos.clone(), normal: d.clone().negate(), dir: d, zone: 'body', weapon, team: 'enemy', source, type: 'melee', impulse: 6 }); if (!(r.dealt > 0)) return false; if (push && p.alive) this.shove(push); return true;
  }
  /** Knock the player about without ever throwing them over the open left edge. */
  shove(v) { const p = this.P; if (p.mounted) return; _l.copy(v); const l = this.player(); if (this.onDeck()) { if (l.x < 1 && _l.x < 0) _l.x = 0; if (l.x < -4) _l.x = Math.max(_l.x, 2); if (l.z > 27 && _l.z > 0) _l.z = 0; if (l.z < -28 && _l.z < 0) _l.z = 0; } p.knockback(_l.clone()); }

  // ── telegraphs. Handles are remembered so that a reset clears them all.
  _keep(h) { this.handles.add(h); return h; }
  circle(x, z, radius, time, { h = 0, platform = this.G, color } = {}) { const pos = platform === this.G ? this.world(x, h, z) : platform.toWorld(new Vector3(x, h, z), new Vector3()); return this._keep(this.ctx.fx.spawn('telegraph_circle', { pos, normal: new Vector3(0, 1, 0), radius, time, life: time, platform, color })); }
  strip(x0, z0, x1, z1, width, time, { color, h = 0 } = {}) { return this._keep(this.ctx.fx.spawn('telegraph_strip', { from: this.world(x0, h, z0), to: this.world(x1, h, z1), width, time, life: time, normal: new Vector3(0, 1, 0), platform: this.G, color })); }
  /** Tripwires at waist height along the lane: "get under this". xs: lanes across the deck. */
  wires(xs, z0, z1, h, time) { const list = xs.map((x) => this._keep(this.ctx.fx.spawn('laser_sight', { platform: this.G, from: this.world(x, h, z0), to: this.world(x, h, z1), color: [9, 1.1, 0.2], width: 0.035, life: time }))); const all = { stop: () => { for (const l of list) this.drop(l); } }; return all; }
  drop(h) { if (h) { h.stop?.(); this.handles.delete(h); } }
  clear() { for (const h of this.handles) h.stop?.(); this.handles.clear(); }
}
