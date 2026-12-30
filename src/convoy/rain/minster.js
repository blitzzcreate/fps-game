// The rain dial, which is only a dial, and the altar: a penny in the dish, and the Crown has to take it for paid.
import { MELT } from '../../world/layout.js'; import { approach, clamp01 } from '../../core/math.js';

export class Dial {
  constructor() {
    const s = {}; this.api = Object.assign(s, {
      /** How much of the town's salt is left, 1..0. */ left: 1, /** All gutters running, the organ in its pipes. */ active: false, to: 1, rate: 0,
      setLeft(v, seconds = 0) { s.to = clamp01(v); if (seconds > 0) s.rate = Math.abs(s.to - s.left) / seconds; else s.left = s.to; }, setActive(on = true) { s.active = !!on; }, clear() { s.left = s.to = 1; s.active = false; },
    });
  }
  step(dt) { const s = this.api; if (s.left !== s.to) s.left = approach(s.left, s.to, s.rate * dt); }
}
export class Altar {
  /** t: seconds since it was paid, for what one sees. */
  constructor(ctx, place, spouts, dial) {
    this.t = 0; this.done = false; const me = this;
    this.api = { get paid() { return me.done; }, /** The penny goes into the dish: every spout shuts and the rain stops. Returns the seconds that takes; 0 if it has been paid. */ pay() { if (me.done) return 0; me.done = true; me.t = 0; spouts.end(); dial.api.setActive(false); place.emit('altar:pay', { pos: ctx.convoy.get('crossing').markerWorld('penny_dish'), seconds: MELT.pay }); return MELT.pay; } };
  }
  step(dt) { if (this.done) this.t += dt; }
  clear() { this.t = 0; this.done = false; }
}
