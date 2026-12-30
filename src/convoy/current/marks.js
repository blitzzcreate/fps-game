// The frames: round every pan the current will reach, and along every bar it will run through, for as long as it is still coming. They go by danger(), so they never say anything else than the robots know.
import { SD, VOLT } from '../../world/layout.js';
/** The pieces of a bar that stand on the ground, joined: [[[x, z], ...], ...]. */
export const runsOf = ({ pts, over = [] }) => { const out = []; let run = null; for (let i = 0; i + 1 < pts.length; i++) { if (over.includes(i)) { run = null; continue; } if (!run) out.push((run = [pts[i]])); run.push(pts[i + 1]); } return out; };
const LATE = 0.1;

export class Marks {
  /** pans, bars: the rules; danger: (platform id) => the list. */
  constructor(place, pans, bars, danger) { Object.assign(this, { place, pans, bars, danger }); /** `${platform}/${kind}/${id}` -> {t (left), span, handles}. */ this.all = new Map(); }
  /** How near a pan is to going live, for whoever draws the brine: null, or {t (seconds left), span}. */
  soon(p) { return this.all.get(`${p.platform}/live/${p.id}`) ?? null; }
  sync(dt = 0) {
    for (const m of this.all.values()) { m.t -= dt; m.seen = false; }
    if (this.place.on && (this.bars.runs.length || this.bars.list.some((b) => b.state === 'warn'))) for (const P of this.place.Ps) for (const d of this.danger(P.id)) {
      if (d.t <= 0) continue; const key = `${P.id}/${d.kind}/${d.id}`; let m = this.all.get(key); if (m && Math.abs(m.t - d.t) > LATE) { this._drop(key, m); m = null; }
      if (!m) this.all.set(key, (m = { t: d.t, span: d.t, handles: this._draw(P, d) })); m.t = d.t; m.seen = true;
    }
    for (const [key, m] of this.all) if (!m.seen) this._drop(key, m);
  }
  _draw(P, d) {
    if (d.kind === 'live') { const { def } = this.pans.get(P.id, d.id); return [this.place.frame(P, d.rect, (def.trench ? SD : def.y) + 0.03, d.t, d.by)]; }
    const { def } = this.bars.get(P.id, d.id), y = def.y - VOLT.up + 0.03; return runsOf(def).map((r) => this.place.strip(P, r, y, VOLT.reach * 2, d.t, d.by));
  }
  _drop(key, m) { for (const h of m.handles) h?.stop?.(); this.all.delete(key); }
  clear() { for (const [key, m] of this.all) this._drop(key, m); }
}
