// The back-pumps with the level in the shaft of Number One, and the capstan of the sea gate.
import { Vector3 } from 'three'; import { LOCK } from '../../world/layout.js';
export class Pumps {
  constructor() {
    const p = (this.api = {
      /** The water in the shaft, 0 to 1; where it is going, and how fast (a second). */ level: 0, to: 0, rate: 0, active: false,
      setLevel(v, seconds = 0) { p.to = Math.min(1, Math.max(0, v)); if (seconds > 0) p.rate = Math.abs(p.to - p.level) / seconds; else p.level = p.to; },
      /** The three pumps in the hall: they shake, sweat and turn. */ setActive(on = true) { p.active = !!on; }, clear() { p.level = p.to = 0; p.active = false; },
    });
  }
  step(dt) { const p = this.api, d = p.to - p.level; if (d) p.level = Math.abs(d) <= p.rate * dt ? p.to : p.level + Math.sign(d) * p.rate * dt; }
}
export class Capstan {
  constructor(ctx, place, pounds, leaves) {
    const me = this; this.t = 0; this.api = { pulled: false,
      /** Lets go of the sea gate, once a run: it stays open, and the harbour runs out and is held. Returns the seconds it takes. */
      pull() { if (this.pulled) return 0; this.pulled = true; me.t = LOCK.capstan; const H = ctx.convoy.get('harbour'); for (const l of leaves) if (l.P === H && l.def.open === 'race') l.forced = true; for (const p of pounds.list) if (p.P === H) { p.held = true; pounds.move(p, 'low', LOCK.capstan, 'script'); } place.emit('capstan:pull', { pos: H.markerWorld('sea_gate', new Vector3()), seconds: LOCK.capstan }); return LOCK.capstan; } };
    this.api.pull = this.api.pull.bind(this.api);
  }
  step(dt) { if (this.t > 0) this.t = Math.max(0, this.t - dt); }
  clear() { this.t = 0; this.api.pulled = false; }
}
