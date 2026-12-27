// Guillotine doors and shutters: they slide a dynamic collider up or down and never trap anyone underneath.
import { Vector3 } from 'three'; import { ease, clamp01 } from '../core/math.js'; import { deckOf, isYard } from './deck.js';
const _l = new Vector3(), _w = new Vector3(); const GAP = 1.05;
export class Door {
  constructor(ctx, platform, collider) {
    this.ctx = ctx; this.platform = platform; this.c = collider; const D = (this.D = deckOf(platform)); this.moveSound = isYard(platform) ? 'gate_move' : 'door_move'; this.home = collider.center.y; const h = collider.half.y * 2, bottom = this.home - collider.half.y; this.shut = D + collider.half.y; this.part = D + GAP + collider.half.y; this.up = bottom > D + 1 ? this.home : D + h + 0.03 + collider.half.y;
    this.from = this.to = this.home; this.t = 1; this.dur = 1; this.held = this.v = 0; this.bounced = false; this.open = this.home >= this.up - 0.01; this.mode = 'idle';
  }
  /** target: 'open' | 'shut' | 'part' (last 1.05 m left open). */
  move(target, seconds = 1.4) {
    const to = target === 'open' ? this.up : target === 'part' ? this.part : this.shut; this.target = target; this.open = target === 'open'; if (Math.abs(to - this.c.center.y) < 0.005) { this.t = 1; this.to = to; return 0; }
    this.from = this.c.center.y; this.to = to; this.t = 0; this.dur = Math.max(0.05, seconds); this.held = 0; this.v = 0; this.bounced = false; this.mode = to > this.from ? 'rise' : 'drop'; this._sound(this.moveSound, { volume: 0.9, rate: this.mode === 'drop' ? 1.15 : 0.9 }); return this.dur;
  }
  _pos(out, y = this.c.center.y) { return this.platform.toWorld(_l.set(this.c.center.x, y, this.c.center.z), out); }
  _sound(name, o) { this.ctx.audio?.play?.(name, { pos: this._pos(new Vector3(), this.D + 1.2), platform: this.platform, ...o }); }
  /** Lowest y the panel may reach without touching someone standing in the doorway. Standing bodies get nudged out to the side they are nearest. */
  _clear(dt, bottom) {
    const p = this.ctx.player, b = p?.body; if (!b || p.mounted || !p.alive) return bottom; this.platform.toLocal(b.pos, _l); const c = this.c, r = b.radius ?? 0.35; if (Math.abs(_l.x - c.center.x) > c.half.x + r * 0.5 || Math.abs(_l.z - c.center.z) > c.half.z + r || _l.y > c.center.y + c.half.y || _l.y < this.D - 0.6) return bottom;
    const head = _l.y + b.height + 0.05; if (bottom >= head) return bottom; this.held += dt; const s = _l.z >= c.center.z ? 1 : -1; _w.set(0, 0, s).transformDirection(this.platform.matrix); b.pos.addScaledVector(_w, Math.min(4.5, 1.5 + this.held * 6) * dt); return Math.min(head, c.center.y - c.half.y);
  }
  update(dt) {
    if (this.t >= 1 || dt <= 0) return; const c = this.c, y0 = c.center.y; let y;
    if (this.mode === 'drop') {
      // Falls under its own weight, waits for anyone standing in the way, and settles with one small bounce.
      this.v += ((2 * (this.from - this.to)) / this.dur ** 2) * dt; y = y0 - this.v * dt; const lim = this._clear(dt, y - c.half.y) + c.half.y; if (lim > y + 1e-4) { y = Math.min(lim, y0); this.v = 0; }
      if (y <= this.to) { y = this.to; if (!this.bounced && this.v > 0.8) { this.bounced = true; this.v *= -0.16; this._land(); } else { this.t = 1; if (!this.bounced) this._land(); } }
    } else { this.t = clamp01(this.t + dt / this.dur); y = this.from + (this.to - this.from) * ease.inOutCubic(this.t); if (this.t >= 1) { y = this.to; this._sound('door_slam', { volume: 0.55, rate: 0.9 }); } }
    c.center.y = y; c.refresh(); this.platform.refreshBounds();
  }
  _land() { this._sound('door_slam', { volume: 1 }); if (!this.ctx.convoy.still) this.ctx.convoy.jolt(this.platform.id, { heave: -0.05 }); this.ctx.cameraRig?.shake?.(0.25, { pos: this._pos(_w), radius: 18 }); this.ctx.fx?.spawn?.('sparks', { pos: this._pos(new Vector3(), this.to - this.c.half.y), platform: this.platform, normal: new Vector3(0, 1, 0), scale: 1.2 }); }
  reset() { this.t = 1; this.c.center.y = this.home; this.c.enabled = true; this.c.refresh(); this.platform.refreshBounds(); this.open = this.home >= this.up - 0.01; this.held = this.v = 0; }
}
