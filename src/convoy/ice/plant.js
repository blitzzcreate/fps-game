// The works behind the ice: the compressors and the cold dial, which is only a dial, and the main stop valve, which ends all of it.
import { ICE } from '../../world/layout.js'; import { approach, clamp01 } from '../../core/math.js';

export class Plant {
  constructor() {
    const me = this, p = {}; this.to = this.rate = 0; this.api = Object.assign(p, {
      /** How far up the Cut the frost stands, 0..1. */ cold: 0, active: false,
      setCold(v, seconds = 0) { me.to = clamp01(v); if (seconds > 0) me.rate = Math.abs(me.to - p.cold) / seconds; else p.cold = me.to; }, setActive(on = true) { p.active = !!on; }, clear() { p.cold = me.to = 0; p.active = false; },
    });
  }
  step(dt) { const p = this.api; if (p.cold !== this.to) p.cold = approach(p.cold, this.to, this.rate * dt); }
}

export class StopValve {
  /** Whole turns of the wheel, for what one sees: `t` counts down while it goes round. */
  constructor(ctx, place, sheets, plant) {
    this.t = 0; const me = this; this.api = { turned: false, turn() {
      if (me.api.turned || !place.on) return 0; me.api.turned = true; me.t = ICE.valve; for (const s of sheets.list) { s.held = true; s.rec.block = false; sheets.set(s, 'water', ICE.valve, 'script'); } plant.api.setActive(false); place.emit('stopvalve:turn', { pos: ctx.convoy.get('pond').markerWorld('stop_valve'), seconds: ICE.valve }); return ICE.valve;
    } };
  }
  step(dt) { this.t = Math.max(0, this.t - dt); }
  clear() { this.t = 0; this.api.turned = false; }
}
