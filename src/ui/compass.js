// The compass on the binnacle of the Lodestar, beside the objective from the gantry on (train 12): how far the needle lies off north with all that steel in one place. A dial and no countdown: it stands still by itself, the mission moves it, and it has no numbers.
import { clamp01, damp } from '../core/math.js'; import { el, svg, toggle } from './dom.js';
/** How far round it lies when dev is 1, degrees: nearly the other way, as Lark says. */ export const OFF = 152;
/** From the beat `gantry` on, as the mission orders its checkpoints; without a mission, by where the player stands. Not in the Night Shift. */
export function compassWanted(ctx) { if (ctx.convoy.train !== 12 || ctx.game.mode === 'run' || !Number.isFinite(ctx.convoyArt.lodestar?.dev)) return false; const l = ctx.mission.checkpoints, at = (id) => l?.findIndex((c) => c.id === id) ?? -1, from = at('gantry'), here = at(ctx.mission.checkpoint); return from >= 0 && here >= 0 ? here >= from : ctx.player.body?.platform?.id === 'magnethouse'; }
const TICKS = Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8, r = i % 4 ? (i % 2 ? 37 : 35) : 32; return `M${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}L${(Math.sin(a) * 41).toFixed(1)} ${(-Math.cos(a) * 41).toFixed(1)}`; }).join('');
export class CompassDial {
  /** root: the .hud element. */
  constructor(ctx, root) {
    this.ctx = ctx; this.root = root; this.needle = svg('g.needle', svg('path.north', { d: 'M0 -31L6 0H-6Z' }), svg('path.south', { d: 'M0 31L6 0H-6Z' }), svg('circle', { r: 3.2 })); this.wedge = svg('path.wedge');
    this.el = el('div.compg.off', svg('svg', { viewBox: '-50 -50 100 100', 'aria-hidden': 'true' }, svg('circle.back', { r: 46 }), this.wedge, svg('path.ticks', { d: TICKS }), svg('path.mark', { d: 'M0 -46L5.500 -37H-5.500Z' }), this.needle), el('span.tag', 'The compass')); root.append(this.el); this.clear();
  }
  clear() { this.v = 1; this.w = 0; this.shown = false; this._k = null; for (const c of ['off', 'going']) toggle(this.el, c, c === 'off'); toggle(this.root, 'gauged', false); }
  update(dt) {
    if (!compassWanted(this.ctx)) { if (this.shown) this.clear(); return; } const to = clamp01(this.ctx.convoyArt.lodestar.dev); if (!this.shown) { this.shown = true; this.v = to; this.w = 0; toggle(this.el, 'off', false); toggle(this.root, 'gauged', true); } toggle(this.el, 'going', Math.abs(this.v - to) > 0.004);
    /* a needle in oil: it goes a little past, and comes back */ const h = Math.min(dt, 0.05); this.w += ((to - this.v) * 22 - this.w * 4.4) * h; this.v += this.w * h; if (Math.abs(to - this.v) < 0.0008 && Math.abs(this.w) < 0.004) { this.v = to; this.w = damp(this.w, 0, 30, h); } const a = this.v * OFF, k = a.toFixed(1); if (k === this._k) return; this._k = k; this.needle.setAttribute('transform', `rotate(${k})`);
    const s = Math.max(0, Math.min(179, a)) * (Math.PI / 180), R = 29; this.wedge.setAttribute('d', a < 1 ? '' : `M0 0V-${R}A${R} ${R} 0 0 1 ${(Math.sin(s) * R).toFixed(1)} ${(-Math.cos(s) * R).toFixed(1)}Z`);
  }
}
