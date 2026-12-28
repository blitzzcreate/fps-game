// The boilers of the brine works, as a number, and the cord of the works whistle that lets them go. The pressure is drama: the mission drives it, nothing here kills anybody.
import { Vector3 } from 'three'; import { clamp01, ease } from '../../core/math.js';
const VENT = 8, UP = new Vector3(0, 1, 0);
export class Boilers {
  constructor(ctx, works) {
    this.ctx = ctx; this.p = 0; this.ramp = null; this.venting = 0; this.wait = 4; this.tops = (works?.colliders ?? []).filter((c) => c.kind === 'boiler').map((c) => works.toWorld(new Vector3(c.center.x, c.center.y + c.half.y + 4.6, c.center.z), new Vector3())); const me = this;
    this.api = { /** 0..1 */ get pressure() { return me.p; }, /** Seconds of the great release left. */ get venting() { return Math.max(0, me.venting); }, set: (p, seconds = 0) => me.set(p, seconds), vent: () => me.vent() };
  }
  set(p, seconds = 0) { p = clamp01(+p || 0); if (seconds > 0) this.ramp = { from: this.p, to: p, t: 0, time: seconds }; else { this.p = p; this.ramp = null; } }
  /** Every stack and safety valve lets go. Returns how long it takes. */
  vent() { this.venting = VENT; this.wait = 0; this.set(0, VENT); this.ctx.events.emit('boilers:vent', { seconds: VENT, pos: this.tops[0]?.clone() ?? null }); return VENT; }
  update(dt) {
    if (dt <= 0) return; const r = this.ramp; if (r) { r.t += dt; const k = Math.min(1, r.t / r.time); this.p = r.from + (r.to - r.from) * k; if (k >= 1) this.ramp = null; }
    if (this.venting > 0) this.venting -= dt; if (this.ctx.convoy.train !== 4 || !this.tops.length) return; const full = this.venting > 0; if (!full && this.p < 0.4) return; if ((this.wait -= dt * (full ? 1 : this.p)) > 0) return; this.wait = full ? 0.45 : 2 + Math.random() * 5; // a valve lifts
    this.ctx.fx?.spawn?.('stack_vent', { pos: this.tops[(Math.random() * this.tops.length) | 0].clone(), normal: UP.clone(), dir: UP.clone(), scale: full ? 1.6 : 0.5 + 0.7 * this.p });
  }
  reset() { this.p = 0; this.ramp = null; this.venting = 0; this.wait = 4; }
}

const PULL = 0.62 /* s until the lever at the top has moved and the steam comes: the sound counts on it */, HOLD = 1.5, TIME = 2.4, TRAVEL = 0.42;
export class Whistle {
  /** node: finds JOINT_cord on the square's model; without it the cord just does not move. */
  constructor(ctx, square, node) { this.ctx = ctx; this.square = square; this.find = node; this.t = -1; this.on = false; this.blown = false; const me = this; this.api = { pull: () => me.pull(), get pulled() { return me.on; } }; }
  build() { this.node = this.find?.('JOINT_cord') ?? null; this.rest = this.node?.position.y ?? 0; }
  /** Once a run. Returns the seconds until the cord is home; emits whistle:pull at once and whistle:blow when the steam comes. */
  pull() { if (this.on) return 0; this.on = true; this.t = 0; this.blown = false; this.ctx.events.emit('whistle:pull', { pos: this._pos(), seconds: TIME, blow: PULL }); return TIME; }
  _pos() { const c = this.square?.colliders.find((q) => q.kind === 'cord'); return c ? this.square.toWorld(c.center, new Vector3()) : new Vector3(); }
  update(dt) { if (this.t < 0 || dt <= 0) return; this.t += dt; if (!this.blown && this.t >= PULL) { this.blown = true; this.ctx.events.emit('whistle:blow', { pos: this._pos() }); } const k = this.t < PULL ? ease.inOutCubic(this.t / PULL) : this.t < HOLD ? 1 : 1 - ease.inOutCubic(clamp01((this.t - HOLD) / (TIME - HOLD))); if (this.node) this.node.position.y = this.rest - TRAVEL * k; if (this.t >= TIME) this.t = -1; }
  reset() { this.t = -1; this.on = this.blown = false; if (this.node) this.node.position.y = this.rest; }
}
