// The boardroom floor comes apart: bays that rise and sink with whoever stands on them. Driven by the Chairman. The collider is what moves; the art follows it (DYN_bay_l1a and so on).
import { Vector3 } from 'three'; import { BAY, HD } from '../../world/layout.js'; import { footed } from './strike.js';
const WARN = 1, FAST = 8 /* m/s at most */, INK = [0.06, 0.16, 1], _v = new Vector3(), _w = new Vector3();
export class Bays {
  constructor(ctx, P) {
    this.ctx = ctx; this.P = P; this.list = P.colliders.filter((c) => c.kind === 'bay').map((c) => ({ name: c.name, platform: P, collider: c, /** Metres above (or below) the floor, now. */ level: 0, from: 0, to: 0, t: 0, warn: 0, seconds: 1, /** null, 'telegraph' or 'start'. */ stage: null, stuck: 0, tele: null })); this.byName = new Map(this.list.map((b) => [b.name, b]));
    this.api = { list: this.list, get: (name) => this.byName.get(name) ?? null, set: (name, level, seconds) => this.set(name, level, seconds), reset: () => this.reset() };
  }
  _emit(b, stage, time) { const c = b.collider; this.ctx.events.emit('bay:move', { name: b.name, level: b.to, stage, time, platform: this.P.id, pos: this.P.toWorld(_v.set(c.center.x, HD + b.level, c.center.z), new Vector3()) }); }
  _mark(b, on) { b.tele?.stop?.(); b.tele = null; if (!on) return; const { P } = this, c = b.collider, w = (z) => P.toWorld(new Vector3(c.center.x, HD + b.level, z), new Vector3()); b.tele = this.ctx.fx?.spawn?.('telegraph_strip', { from: w(c.center.z - c.half.z), to: w(c.center.z + c.half.z), width: c.half.x * 2, time: WARN, life: WARN, normal: new Vector3(0, 1, 0), platform: P, color: INK }) ?? null; }
  /** Marked for a second, then it goes to `level` metres (BAY.min .. BAY.max) in `seconds`. A new order replaces the one before it. */
  set(name, level, seconds = 0.8) {
    const b = this.byName.get(name); if (!b || !this.P.enabled) return false; b.to = Math.max(BAY.min, Math.min(BAY.max, +level || 0)); b.seconds = Math.max(0.1, +seconds || 0, (Math.abs(b.to - b.level) * 1.5) / FAST); b.warn = WARN; b.stage = 'telegraph'; b.stuck = 0; this._mark(b, true); this._emit(b, 'telegraph', WARN); return true;
  }
  _pose(b, level) { b.level = level; b.collider.center.y = HD + level - b.collider.half.y; b.collider.refresh(); }
  _over(b, l) { const c = b.collider; return Math.abs(l.x - c.center.x) <= c.half.x && Math.abs(l.z - c.center.z) <= c.half.z; }
  /** Take along whoever stands on it (or is met on the way up). False if there is something over the player's head: then it waits for them. */
  _carry(b, to) {
    const { ctx, P } = this, y0 = HD + b.level, y1 = HD + to, m = footed(ctx), on = (y) => (y1 > y0 ? y > y0 - 0.05 && y < y1 : Math.abs(y - y0) < 0.06);
    if (m) { P.toLocal(m.pos, _v); if (this._over(b, _v) && on(_v.y) && (y1 > y0 || m.vel.y < 0.5)) { _v.y = y1; P.toWorld(_v, _w); if (y1 > y0 && b.stuck < 1 && ctx.physics.overlapsCapsule(_w, m.radius, m.height, 0.1)) return false; m.pos.copy(_w); } }
    for (const e of ctx.enemies?.list ?? []) if (e.alive && e.platform === P && e.pos?.isVector3 && !e.airborne && this._over(b, e.pos) && on(e.pos.y)) e.pos.y = y1; return true;
  }
  step(dt) {
    for (const b of this.list) {
      if (!b.stage) continue; let left = dt; if (b.stage === 'telegraph') { b.warn -= dt; if (b.warn > 0) continue; left = -b.warn; this._mark(b, false); b.stage = 'start'; b.t = 0; b.from = b.level; this._emit(b, 'start', b.seconds); }
      const t = Math.min(b.seconds, b.t + left), k = t / b.seconds, to = b.from + (b.to - b.from) * k * k * (3 - 2 * k); if (!this._carry(b, to)) { b.stuck += dt; continue; } b.t = t; this._pose(b, to); if (k >= 1) { b.stage = null; this._emit(b, 'end', 0); }
    }
  }
  reset() { for (const b of this.list) { b.stage = null; b.to = b.from = b.t = 0; this._mark(b, false); this._pose(b, 0); } }
}
