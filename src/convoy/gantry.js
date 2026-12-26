// The crane car's travelling gantry: runs up and down the deck with a swinging load that clears a crouched player and flattens a standing one.
import { Object3D, Quaternion, Vector3, Euler } from 'three'; import { TEAM } from '../core/config.js'; import { clamp, damp, approach, noise1 } from '../core/math.js'; import { D } from '../world/layout.js'; import { CableSet } from './motion.js';
const PIVOT = D + 7.02, REST = D + 1.38 /* underside of the load above the deck */, G = 12, _n = new Vector3(), _p = new Vector3(), _q = new Vector3(), _e = new Euler(0, 0, 0, 'YXZ'), _a = new Vector3(), _b = new Vector3();
export class Gantry {
  constructor(ctx, art) {
    this.ctx = ctx; this.art = art; const P = (this.platform = art.platform); this.parts = ['gantry_leg_l', 'gantry_leg_r', 'gantry_beam'].map((n) => P.collider(n)).filter(Boolean); this.load = P.collider('gantry_load'); this.z0 = this.parts.map((c) => c.center.z); this.min = P.marker('gantry_min').pos.z; this.max = P.marker('gantry_max').pos.z;
    this.L = PIVOT - (REST + this.load.half.y); this.load.rotated = true; this.active = false; this.vel = new Vector3(); this.prev = new Vector3(); this.hits = new WeakMap(); this.playerCd = 0; this.sound = null; this.node = new Object3D(); this.reset();
  }
  build() { const r = this.art.root; r.add(this.node); this.trolley = this.art.node('JOINT_trolley'); this.trolleyX = this.trolley?.position.x ?? 0; const v = () => new Vector3(), row = { a: v(), b: v(), r: 0.024, sag: 0, sway: 0, mat: 'M_steel_dark' }; this.ropes = new CableSet(r, Array.from({ length: 4 }, () => ({ ...row, a: v(), b: v() })), { sides: 6, segs: 1, dynamic: true }); this.lamps = this.art.lamps.list.filter((l) => l.platform === this.platform && /gantry/.test(l.name ?? '')); this._pose(0); }
  setActive(on) { if (on === this.active) return; this.active = on; if (on && this.state === 'parked') { this.state = 'warn'; this.wait = 1.4; this.to = Math.abs(this.z - this.min) > Math.abs(this.z - this.max) ? this.min : this.max; this._alarm(true); } }
  _alarm(on) { for (const l of this.lamps) l.on = on || l.kind !== 'alarm'; this.alarm?.stop?.(0.2); this.alarm = on ? this.ctx.audio?.play?.('alarm_loop', { node: this.node, loop: true, volume: 0.45 }) : null; }
  update(dt) {
    if (dt <= 0) return; const v = this.art.vehicle; let az = -this.v;
    if (this.state === 'warn' && (this.wait -= dt) <= 0) { this.state = 'run'; this._alarm(false); for (const l of this.lamps) l.on = true; this.sound = this.ctx.audio?.play?.('gantry_loop', { node: this.node, loop: true, volume: 0 }); }
    if (this.state === 'run') {
      const d = this.to - this.z, s = Math.sign(d) || 1, stop = Math.sqrt(2 * 2.6 * Math.max(0, Math.abs(d) - 0.02)); this.v = approach(this.v, s * Math.min(4.4, stop), 2.6 * dt); this.z += this.v * dt;
      if (Math.abs(d) < 0.06 && Math.abs(this.v) < 0.5) { this.z = this.to; this.v = 0; this.sound?.stop?.(0.4); this.sound = null; this.to = this.to === this.min ? this.max : this.min; this.xTo = this.ctx.rng.range(-1.2, 1.2); this.state = this.active ? 'rest' : 'parked'; this.wait = 1.5; for (const l of this.lamps) l.on = false; }
    } else if (this.state === 'rest' && (this.wait -= dt) <= 0) { if (this.active) { this.state = 'warn'; this.wait = 1.1; this._alarm(true); } else this.state = 'parked'; }
    this.sound?.set?.({ volume: clamp(Math.abs(this.v) / 4.4, 0, 1) * 0.8, rate: 0.8 + Math.abs(this.v) * 0.06 }); az = (az + this.v) / dt;
    // Trolley and pendulum. The car's own roll and pitch keep it swinging a little even when parked.
    const x0 = this.vx; this.vx = approach(this.vx, clamp((this.xTo - this.x) * 1.6, -0.9, 0.9), 1.2 * dt); this.x += this.vx * dt; const ax = (this.vx - x0) / dt, t = (this.t += dt);
    const kr = v.roll.v - this.lr, kp = v.pitch.v - this.lp; this.lr = v.roll.v; this.lp = v.pitch.v; this.wz += (-(G / this.L) * Math.sin(this.az) - (az / this.L) * Math.cos(this.az) - 0.16 * this.wz + noise1(t * 0.9, 4) * 0.05) * dt - kp * 1.2; this.wx += (-(G / this.L) * Math.sin(this.ax) - (ax / this.L) * Math.cos(this.ax) - 0.2 * this.wx + noise1(t * 0.8, 8) * 0.05) * dt + kr * 1.2;
    this.az = clamp(this.az + this.wz * dt, -0.5, 0.5); this.ax = clamp(this.ax + this.wx * dt, -0.4, 0.4); this.yaw += this.wy * dt; this.wy += (-this.yaw * 1.1 - this.wy * 0.25 + noise1(t * 0.5, 2) * 0.12) * dt; this._pose(dt); this._collide(dt);
  }
  _pose(dt) {
    for (let i = 0; i < this.parts.length; i++) { const c = this.parts[i]; c.center.z = this.z0[i] + this.z; c.refresh(); } const c = this.load; this.prev.copy(c.center); c.center.set(this.x + this.L * Math.sin(this.ax), PIVOT - this.L * Math.cos(this.az) * Math.cos(this.ax), this.z + this.L * Math.sin(this.az)); /* four parallel falls keep it almost level */ c.quat.setFromEuler(_e.set(-this.az * 0.16, this.yaw, this.ax * 0.16)); c.refresh(); this.platform.refreshBounds();
    if (dt > 0) this.vel.subVectors(c.center, this.prev).divideScalar(dt); else this.vel.set(0, 0, 0); this.node.position.copy(c.center); if (this.trolley) this.trolley.position.x = this.trolleyX + this.x;
    if (this.ropes) for (let i = 0; i < 4; i++) { const sx = i & 1 ? 1 : -1, sz = i & 2 ? 1 : -1; _a.set(this.x + sx * 0.42, PIVOT + 0.16, this.z + sz * 0.3); _b.set(sx * 0.42, c.half.y + 0.52, sz * 0.3).applyQuaternion(c.quat).add(c.center); this.ropes.set(i, _a, _b); }
  }
  /** Horizontal distance test between the load and a body's axis; fills _n with the push direction. */
  _touch(l, h, r) { const c = this.load; let best = Infinity; for (let k = 0; k <= 3; k++) { _p.set(l.x, l.y + r + (Math.max(h - 2 * r, 0) * k) / 3, l.z); const d = c.distance(_p, _q); if (d < best) best = d; } return best; }
  _collide(dt) {
    const { ctx, platform: P, load: c } = this, sp = Math.hypot(this.vel.x, this.vel.z); this.playerCd -= dt; const p = ctx.player, b = p?.body;
    if (b && p.alive && !p.mounted && b.platform !== undefined) {
      P.toLocal(b.pos, _a); if (Math.abs(_a.z - c.center.z) < 4 && Math.abs(_a.x - c.center.x) < 3) {
        const d = this._touch(_a, b.height, b.radius); if (d < b.radius) {
          // Push out sideways, never down: whichever side face is closest, favouring the way the load is moving.
          _n.set(_a.x - c.center.x, 0, _a.z - c.center.z); const ox = c.half.x + b.radius - Math.abs(_n.x), oz = c.half.z + b.radius - Math.abs(_n.z);
          if (sp > 1.1 && this.playerCd <= 0) { this.playerCd = 1.1; const dir = _b.set(this.vel.x, 0, this.vel.z).normalize(); dir.x += (Math.sign(_n.x) || 1) * 0.9; dir.normalize().transformDirection(P.matrix); this._bump(p.target, clamp(9 + 7 * sp, 14, 42), dir, b.pos, sp); p.knockback?.(dir.clone().multiplyScalar(4.5 + sp * 1.1).setY(4.2)); }
          else { const step = 7 * dt; if (ox < oz) _b.set(Math.sign(_n.x) || 1, 0, 0).multiplyScalar(Math.min(ox + 0.01, step)); else _b.set(0, 0, Math.sign(_n.z) || 1).multiplyScalar(Math.min(oz + 0.01, step)); const l = _b.length(); b.pos.addScaledVector(_b.transformDirection(P.matrix), l); }
        } } }
    if (sp > 1.4) for (const t of ctx.combat.targets) { if (!t.alive || t.team !== TEAM.ENEMY || t.platform !== P || (this.hits.get(t) ?? -9) > this.t - 1.4) continue; t.aimPoint ? t.aimPoint(_a) : _a.setFromMatrixPosition(t.root.matrixWorld); P.toLocal(_a, _b); let d = c.distance(_b, _q); if ((t.center?.y ?? 0.9) > 0.7) { _b.y += 0.5; d = Math.min(d, c.distance(_b, _q)); } /* low crawlers fit underneath */ if (d > 0.4) continue; this.hits.set(t, this.t); const dir = new Vector3(this.vel.x, 0, this.vel.z).normalize().transformDirection(P.matrix); this._bump(t, 60 + 26 * sp, dir, _a, sp); }
  }
  _bump(target, amount, dir, at, sp) {
    const { ctx } = this, point = new Vector3().copy(at); if (target === ctx.player.target) point.y += 1.2; ctx.combat.damage(target, { amount, point, normal: dir.clone(), dir: dir.clone(), zone: 'body', weapon: 'gantry', team: TEAM.NEUTRAL, source: 'gantry', type: 'melee', impulse: 10 + sp * 2 });
    ctx.events.emit('convoy:bump', { id: this.platform.id, strength: clamp(sp / 5, 0.3, 1), pos: point.clone() }); ctx.audio?.play?.('gantry_hit', { pos: point, volume: 1 }); this.wz *= 0.7;
  }
  reset() { this.sound?.stop?.(0.1); this.alarm?.stop?.(0.1); this.sound = this.alarm = null; this.active = false; this.state = 'parked'; this.z = 0; this.v = 0; this.x = 0; this.vx = 0; this.xTo = 0; this.az = this.ax = this.wz = this.wx = this.yaw = this.wy = 0; this.t = 0; this.wait = 0; this.to = this.max; this.lr = this.lp = 0; this.playerCd = 0; this.hits = new WeakMap(); this._pose(0); }
}
