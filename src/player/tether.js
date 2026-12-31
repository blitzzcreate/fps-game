// A chain, cable or claw that has hold of the player and drags them towards it. One at a time; the newest wins.
import { Vector3 } from 'three';
import { TUNE as T } from './tuning.js';

const _f = new Vector3(), _v = new Vector3();

export class Tether {
  constructor(ctx, p) { this.ctx = ctx; this.p = p; this.t = null; }
  get on() { return !!this.t; }
  start({ from, speed = 7, seconds = 2.5, onBreak = null, by = null }) {
    this.end('replaced'); const t = { from, speed, left: seconds, onBreak, by }, { p, ctx } = this, api = { /** reason goes into the event: 'release' is quiet, anything else sounds and looks like a broken chain. */ release: (reason = 'release') => { if (this.t === t) this._off(reason); } };
    if (!p.alive || p.mounted || p.tumbling) { onBreak?.('gone'); return api; } if (p.sliding) p.move._slideEnd(); p.sprinting = false; this.t = t; ctx.events.emit('player:tether', { on: true, by }); return api;
  }
  _off(reason) { const t = this.t; this.t = null; if (t) this.ctx.events.emit('player:tether', { on: false, by: t.by, reason }); }
  /** Broken from this side: the owner is told why. */
  end(reason) { const t = this.t; if (!t) return; this._off(reason); t.onBreak?.(reason); }
  /** Forget it without telling the owner (new run). */
  drop() { this._off('gone'); }
  tick(dt) { const t = this.t; if (!t) return; if (!this.p.alive || this.p.tumbling) return this.end('gone'); if ((t.left -= dt) <= 0) this.end('time'); }
  /** Replaces running and air control while the chain is taut. Gravity, jumping and collisions carry on as usual. */
  pull(dt, wish, wishLen) {
    const { p, t } = this, b = p.body, K = T.tether; t.from(_f); _f.sub(b.pos); if (p.plate) p.into(_f); _f.setY(0); const d = _f.length(), v = d > K.stop ? t.speed : 0, w = (p.crouched ? T.crouch : T.walk) * K.move * wishLen; if (d > 1e-3) _f.multiplyScalar(v / d); else _f.set(0, 0, 0);
    p.sprinting = false; p.targetSpeed = v; if (!p.plate && !b.grounded && b.platform === null) _f.add(p.move.airRef); _v.set(_f.x + wish.x * w - b.vel.x, 0, _f.z + wish.z * w - b.vel.z); const l = _v.length(), a = K.accel * dt; if (l > a) _v.multiplyScalar(a / l); b.vel.add(_v);
  }
}
