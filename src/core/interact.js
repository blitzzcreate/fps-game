// "Press E" interactions. The best candidate in front of the player is offered; the UI listens to the 'interact' event.
import { Vector3 } from 'three';
const _p = new Vector3(), _d = new Vector3();
export class Interact {
  constructor(ctx) { this.ctx = ctx; this.items = new Set(); this.current = null; }
  /** item: {label, pos(out)->Vector3, radius=2.2, enabled()=>bool, onUse(), hold=0 (seconds to hold), dot=0.35} */
  add(item) { this.items.add(item); return () => { this.items.delete(item); if (this.current === item) this._set(null); }; }
  _set(it) { if (it === this.current) return; this.current = it; this.t = 0; this.ctx.events.emit('interact', it ? { on: true, label: typeof it.label === 'function' ? it.label() : it.label, key: 'E', hold: it.hold ?? 0 } : { on: false }); }
  update(dt) {
    const c = this.ctx, p = c.player; if (!p?.alive || p.mounted || c.game.cinematic || c.game.state !== 'playing') return this._set(null); let best = null, bs = -1;
    for (const it of this.items) { if (it.enabled && !it.enabled()) continue; it.pos(_p); _d.subVectors(_p, p.eyePos); const dist = _d.length(); if (dist > (it.radius ?? 2.2)) continue; const dot = _d.normalize().dot(p.forward); if (dot < (it.dot ?? 0.35) && dist > 0.9) continue; const s = dot + 1 / (1 + dist); if (s > bs) { bs = s; best = it; } }
    this._set(best); if (!best) return; if (best.hold) { if (c.input.down('interact')) { this.t += dt; c.events.emit('interact:progress', { t: Math.min(1, this.t / best.hold) }); if (this.t >= best.hold) { this.t = 0; best.onUse(); this._set(null); } } else if (this.t) { this.t = 0; c.events.emit('interact:progress', { t: 0 }); } } else if (c.input.pressed('interact')) { c.input.consume('interact'); best.onUse(); this._set(null); }
  }
  reset() { this._set(null); }
}
