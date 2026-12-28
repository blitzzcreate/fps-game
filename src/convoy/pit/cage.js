// The cage: lift_1 of the hoists' pool, wound up and down the shaft with whoever stands on it, and its gate.
import { Vector3 } from 'three'; import { clamp, ease } from '../../core/math.js'; import { CAGE, PD, ST } from '../../world/layout.js'; import { footed } from '../office/strike.js';
const LOW = PD + ST * CAGE.level, _l = new Vector3(), _p = new Vector3();
export class Cage {
  constructor(ctx, place) {
    this.ctx = ctx; this.place = place; this.L = ctx.convoy.get('landing'); this.gate = this.L.collider('cage_gate'); /** 0 bottom .. 1 top */ this.k = 1; this.run = null; const me = this;
    this.api = { vehicle: ctx.convoy.get(CAGE.id), state: 'hidden', put: (where) => me.put(where), ride: (dir, seconds) => me.ride(dir, seconds), hide: () => me.hide() };
  }
  _at() { return this.L.toWorld(_p.set(CAGE.x, LOW + this.k * CAGE.rise, CAGE.z), _p); }
  /** Whatever it was doing is over; whoever waited for it is told. */
  _drop() { const r = this.run; this.run = null; r?.done(false); }
  put(where) { if (!this.place.on) return false; this._drop(); this.k = where === 'top' ? 1 : 0; this.api.state = where === 'top' ? 'top' : 'bottom'; const p = this._at(); this.ctx.convoy.put(CAGE.id, p.x, p.y, p.z); this._shut(where === 'top'); return true; }
  /** From where it is to the other end. Resolves with true when it stops there, with false if something else was asked of it before. */
  ride(dir, seconds = 14) {
    if (!this.place.on) return Promise.resolve(false); const d = dir > 0 ? 1 : -1; if (this.api.state === 'hidden') this.put(d < 0 ? 'top' : 'bottom'); this._drop(); const s = Math.max(1, +seconds || 0); this.api.state = d < 0 ? 'down' : 'up'; this._shut(true);
    return new Promise((done) => { this.run = { from: this.k, to: d < 0 ? 0 : 1, t: 0, seconds: s, done }; this.place.emit('cage:move', { dir: d, seconds: s }); });
  }
  hide() { this._drop(); if (this.api.state !== 'hidden') { this.api.state = 'hidden'; this.ctx.convoy.hide(CAGE.id); } this.gate.enabled = false; }
  /** Nobody stands in the gateway when the gate shuts: whoever does is put on the deck if more than half in, else outside. */
  _shut(on) {
    const g = this.gate, b = footed(this.ctx); if (on === g.enabled) return; if (on && b && this.L.enabled) { const l = this.L.toLocal(b.pos, _l), z = g.center.z; if (Math.abs(l.z - z) < 0.47 && Math.abs(l.x) < CAGE.half + 0.4 && l.y < LOW + 3 && l.y > LOW - 1) { l.x = clamp(l.x, -0.9, 0.9); l.z = z + (l.z > z ? 0.6 : -0.6); this.L.toWorld(l, b.pos); } } g.enabled = on;
  }
  step(dt) {
    const r = this.run; if (!r) return; r.t += dt; const u = Math.min(1, r.t / r.seconds); this.k = u < 1 ? r.from + (r.to - r.from) * ease.inOutQuad(u) : r.to; const p = this._at(); this.ctx.convoy.move(CAGE.id, p.x, p.y, p.z); if (u < 1) return;
    this.run = null; const where = r.to ? 'top' : 'bottom'; this.api.state = where; this._shut(where === 'top'); this.place.emit('cage:stop', { where }); r.done(true);
  }
}
