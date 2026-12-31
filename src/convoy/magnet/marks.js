// The marks on the floor: a lane under every piece of steel as far as it flies low enough to hit somebody, a ring where a coil will drop what it holds. They go by danger(), so they never say anything else than the robots know. Plating that is about to let go blinks by itself (skins.js).
import { MAGNET } from '../../world/layout.js'; import { G } from './scrap.js';
/** Steel whose underside is higher than this over the floor passes over everybody, metres. */ const HEAD = 1.9; /** How much of a lane is too short to draw. */ const SHORT = 1;

export class Marks {
  constructor(place, scrap, danger) { this.place = place; this.scrap = scrap; this.danger = danger; /** `${platform}/${kind}/${id}` -> {handle, seen}. */ this.all = new Map(); }
  sync() {
    for (const m of this.all.values()) m.seen = false; if (this.place.on) for (const P of this.place.Ps) for (const d of this.danger(P.id)) { if (d.kind === 'plating') continue; const key = `${P.id}/${d.kind}/${d.id}`; let m = this.all.get(key); if (!m) this.all.set(key, (m = { handle: d.kind === 'lane' ? this._lane(P, d) : this._ring(P, d) })); m.seen = true; }
    for (const [key, m] of this.all) if (!m.seen) { m.handle?.stop?.(); this.all.delete(key); }
  }
  /** From where it lies as far as one can be hit by it; full when the steel comes to the coil. */
  _lane(P, d) {
    const s = this.scrap.api.get(P.id, d.id), [x0, y0, z0, x1, y1, z1] = d.line, floor = s.state === 'heap' ? s.at.y - 0.5 : s.def.at[1] - s.def.size[1] / 2, low = y0 - s.def.size[1] / 2 - floor, rise = y1 - y0, k = s.state === 'back' ? 0 : rise > 0.01 ? Math.min(1, (HEAD - low) / rise) : 1, L = Math.hypot(x1 - x0, y1 - y0, z1 - z0); if (k * L < SHORT) return null;
    return this.place.lane(P, [x0, floor, z0], [x0 + (x1 - x0) * k, floor, z0 + (z1 - z0) * k], Math.max(s.def.size[0], s.def.size[2]) + 0.4, d.t + (k * L) / MAGNET.fly, d.by);
  }
  _ring(P, d) { const c = this.scrap.coilOf(P.id, d.id), h = Math.max(0.1, c.def.at[1] - c.def.foot[1] - 0.5); return this.place.ring(P, c.def.foot, d.ring[2], d.t + Math.sqrt((2 * h) / G), d.by); }
  clear() { for (const m of this.all.values()) m.handle?.stop?.(); this.all.clear(); }
}
