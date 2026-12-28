// The pressure in the boilers of the brine works, on a small dial beside the objective from the works on. No numbers and no clock: it says that things are getting worse, not when.
import { clamp01, damp } from '../core/math.js';
import { el, setStyle, svg, toggle } from './dom.js'; import { arcPath } from './geometry.js';

/** The dial runs from lower left to lower right. */ const SWEEP = 2.3; export const RED = 0.8;
/** Angle of the needle for a pressure of 0 to 1, in radians, 0 is up. */
export const needle = (p) => (clamp01(p) * 2 - 1) * SWEEP;
/** How far it trembles, in radians: not at all below two thirds, then more and more. */
export const tremble = (p) => 0.075 * clamp01((p - 0.66) / 0.34) ** 1.5;
/** From the checkpoint `works` on, as the mission orders its checkpoints; without a mission, by where the player stands. Not in the Night Shift. */
export function gaugeWanted(ctx) {
  if (ctx.convoy.train !== 4 || ctx.game.mode === 'run' || !Number.isFinite(ctx.convoyArt.boilers?.pressure)) return false; const l = ctx.mission.checkpoints, from = l?.findIndex((c) => c.id === 'works') ?? -1;
  if (from >= 0) return l.findIndex((c) => c.id === ctx.mission.checkpoint) >= from; const id = ctx.player.body?.platform?.id; return id === 'works' || id === 'square';
}
export class Gauge {
  /** root: the .hud element. */
  constructor(ctx, root) {
    this.ctx = ctx; this.root = root; const ticks = Array.from({ length: 11 }, (_, i) => { const a = needle(i / 10), s = Math.sin(a), c = -Math.cos(a), k = i % 5 ? 33 : 29; return `M${(s * 38).toFixed(1)} ${(c * 38).toFixed(1)}L${(s * k).toFixed(1)} ${(c * k).toFixed(1)}`; }).join('');
    this.hand = svg('g', svg('path.hand', { d: 'M-2.600 9L-1.100 -34H1.100L2.600 9Z' })); this.el = el('div.gauge.off', svg('svg', { viewBox: '-50 -50 100 100', 'aria-hidden': 'true' }, svg('circle.rim', { r: 47 }), svg('path.red', { d: arcPath(40, needle(RED), needle(1)) }), svg('path.ticks', { d: ticks }), this.hand, svg('circle.hub', { r: 5 })), el('span.tag', 'Boilers')); root.append(this.el); this.clear();
  }
  clear() { this.p = 0; this.shown = false; toggle(this.el, 'off', true); toggle(this.el, 'hot', false); toggle(this.root, 'gauged', false); }
  update(dt) {
    const on = gaugeWanted(this.ctx); if (!on) { if (this.shown) this.clear(); return; } const p = clamp01(this.ctx.convoyArt.boilers.pressure); if (!this.shown) { this.shown = true; this.p = p; toggle(this.el, 'off', false); toggle(this.root, 'gauged', true); }
    this.p = damp(this.p, p, 3, dt); const t = this.ctx.time.real, shake = tremble(this.p) * (Math.sin(t * 47) + 0.6 * Math.sin(t * 71 + 1) + 0.4 * Math.sin(t * 13)); setStyle(this.hand, 'transform', `rotate(${(needle(this.p) + shake).toFixed(3)}rad)`); toggle(this.el, 'hot', this.p >= RED);
  }
}
