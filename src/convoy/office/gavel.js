// Two small things of the boardroom: the gavel that adjourns the meeting, and the blinds, which are only a number here (the art draws them).
import { Vector3 } from 'three'; import { clamp01, ease } from '../../core/math.js';
const RAISE = 0.55, FALL = 0.12, TIME = 1.2;
export class Gavel {
  /** node: finds JOINT_gavel on the boardroom's model; without it nothing is seen to move. */
  constructor(ctx, P, node) { this.ctx = ctx; this.P = P; this.find = node; this.node = null; this.rest = 0; this.t = -1; this.on = this.blown = false; const me = this; this.api = { strike: () => me.strike(), get struck() { return me.on; }, /** 0 lying on its block .. 1 raised. */ get lift() { return me.lift(); } }; }
  build() { this.node = this.find?.('JOINT_gavel') ?? null; this.rest = this.node?.rotation.x ?? 0; }
  _pos() { const c = this.P.collider('gavel_block'); return this.P.toWorld(new Vector3(c.center.x, c.aabb.max.y, c.center.z), new Vector3()); }
  /** Once a run. Returns the seconds until it lies still; gavel:strike at once, gavel:blow when it lands. */
  strike() { if (this.on) return 0; this.on = true; this.blown = false; this.t = 0; this.ctx.events.emit('gavel:strike', { pos: this._pos(), seconds: TIME, blow: RAISE + FALL }); return TIME; }
  lift() { return this.t < 0 ? 0 : this.t < RAISE ? ease.inOutCubic(this.t / RAISE) : 1 - clamp01((this.t - RAISE) / FALL) ** 2; }
  update(dt) { if (this.t < 0 || dt <= 0) return; this.t += dt; if (!this.blown && this.t >= RAISE + FALL) { this.blown = true; const pos = this._pos(); this.ctx.cameraRig?.shake?.(0.15, { pos, radius: 12 }); this.ctx.events.emit('gavel:blow', { pos }); } if (this.node) this.node.rotation.x = this.rest + 1.1 * this.lift(); if (this.t >= TIME) this.t = -1; }
  reset() { this.t = -1; this.on = this.blown = false; if (this.node) this.node.rotation.x = this.rest; }
}
export class Blinds {
  constructor(ctx) { const b = (this.api = { /** 0 open .. 1 shut, now. */ p: 0, to: 0, rate: 0, set: (p, seconds = 0) => { b.to = clamp01(+p || 0); if (seconds > 0) b.rate = Math.abs(b.to - b.p) / seconds; else b.p = b.to; ctx.events.emit('blinds:set', { p: b.to, seconds }); } }); }
  update(dt) { const b = this.api, d = b.to - b.p, k = b.rate * dt; if (d) b.p = Math.abs(d) <= k ? b.to : b.p + Math.sign(d) * k; }
  reset() { this.api.p = this.api.to = this.api.rate = 0; }
}
