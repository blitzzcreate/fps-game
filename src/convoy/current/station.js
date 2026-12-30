// The works behind the pans: the charge dial, which is only a dial, and the main earthing switch, which ends all of it.
import { VOLT } from '../../world/layout.js'; import { approach, clamp01 } from '../../core/math.js';

export class Station {
  constructor() {
    const me = this, s = {}; this.to = this.rate = 0; this.api = Object.assign(s, {
      /** What the storm has put into the works, 0..1. */ charge: 0, active: false,
      setCharge(v, seconds = 0) { me.to = clamp01(v); if (seconds > 0) me.rate = Math.abs(me.to - s.charge) / seconds; else s.charge = me.to; }, setActive(on = true) { s.active = !!on; }, clear() { s.charge = me.to = 0; s.active = false; },
    });
  }
  step(dt) { const s = this.api; if (s.charge !== this.to) s.charge = approach(s.charge, this.to, this.rate * dt); }
}

export class EarthSwitch {
  /** t: seconds since it was thrown, for what one sees. */
  constructor(ctx, place, { pans, bars, pillars, station }) {
    this.t = 0; const me = this; this.api = { thrown: false, throw() {
      if (me.api.thrown || !place.on) return 0; me.api.thrown = true; me.t = 0; bars.earth(); pans.earth(); pillars.earth(); station.api.setActive(false); place.emit('earthswitch:throw', { pos: ctx.convoy.get('beds').markerWorld('earth_switch'), seconds: VOLT.earth }); return VOLT.earth;
    } };
  }
  step(dt) { if (this.api.thrown) this.t += dt; }
  clear() { this.t = 0; this.api.thrown = false; }
}
