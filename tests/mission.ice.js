// The ice works as the test pilot sees them: the grid of mission.water.js with the sheets as they lie now. Frozen, a sheet is a floor at its level less its holes; open, one swims in it, or wades where it is shallow; and the frozen sea is one climb of 1.6 m below the quay.
import { WaterWays } from './mission.water.js';
export class IceWays extends WaterWays {
  constructor(ctx, P) { super(ctx, P); this.lift = 1.65; }
  _now() { super._now(); this.lanes = []; const S = this.ctx.convoyArt.sheets; this.sheets = this.P.def.sheets.map((d) => ({ d, s: S.get(this.P.id, d.id) })); /** Circles nobody walks into: holes, those to come, and salt on its way. */ this.keep = [...this.sheets.flatMap(({ s }) => s.holes.map((h) => (h.rect ? { rect: h.rect } : { x: h.x, z: h.z, r: h.r }))), ...this.ctx.convoyArt.hoppers.list.filter((h) => h.platform === this.P.id && (h.state === 'warn' || h.state === 'falling')).map((h) => ({ x: h.fall[0], z: h.fall[1], r: h.fall[2] }))]; }
  /** The sheet over a column that carries there now, or null. */
  _ice(x, z) { for (const { d, s } of this.sheets) if (x > d.box[0] && x < d.box[2] && z > d.box[1] && z < d.box[3]) return s.state === 'ice' || s.state === 'thawing' ? d : null; return null; }
  _hole(x, z, pad = 0.5) { return this.keep.some((h) => (h.rect ? x > h.rect[0] - pad && x < h.rect[2] + pad && z > h.rect[1] - pad && z < h.rect[3] + pad : Math.hypot(h.x - x, h.z - z) < h.r + pad)); }
  _wet(f) { const d = this._ice(f.x, f.z); return d && !this._hole(f.x, f.z, 0) ? null : super._wet(f); }
  _col(i, k) { const key = i * 1000 + k, had = this.cache.has(key), out = super._col(i, k); if (had) return out; for (const n of out) { const d = this._ice(n.x, n.z); if (d && n.y < d.level - 0.05 && !this._hole(n.x, n.z, 0)) { n.y = d.level; n.swim = false; } } /* nobody goes near a hole who need not */ const keep = out.filter((n) => n.swim || !this._hole(n.x, n.z)); this.cache.set(key, keep); return keep; }
}
