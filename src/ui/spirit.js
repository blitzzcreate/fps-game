// The Trustee's bar is a spirit thermometer lying on its side: a purple column in a glass, with the bulb on the left. It falls as the thing is beaten, a third for each phase.
import { clamp01, damp } from '../core/math.js'; import { el, setStyle, svg, toggle } from './dom.js'; import { partOf, wanted } from './draught.js';
/** The sheet it is drawn on: the glass, and the bore from the bulb (all of it out) to its far end (all of it left). */ const W = 420, H = 40, MID = 15, B0 = 34, B1 = 404;
const x = (v) => B0 + (B1 - B0) * v;
const GLASS = `M30 ${MID - 9}H${W - 11}A9 9 0 0 1 ${W - 11} ${MID + 9}H30A14 14 0 1 1 30 ${MID - 9}Z`;
export class Spirit {
  /** root: the .boss element; before: what it is put in front of (the name of the phase). */
  constructor(ctx, root, before) {
    this.ctx = ctx; this.root = root; let ticks = ''; for (let i = 0; i <= 30; i++) ticks += `M${x(i / 30).toFixed(1)} ${MID + 12}v${i % 10 ? (i % 5 ? 4 : 6) : 10}`;
    this.col = svg('rect.col', { x: B0 - 8, y: MID - 4.5, width: B1 - B0 + 8, height: 9 }); this.lag = svg('rect.lag', { x: B0 - 8, y: MID - 4.5, width: B1 - B0 + 8, height: 9 });
    /* the little rod in the spirit: the meniscus takes it down with it and never up again */ this.pin = svg('g.pin', svg('path', { d: `M-5 ${MID}H5M-5 ${MID - 3}V${MID + 3}M5 ${MID - 3}V${MID + 3}` }));
    this.el = el('div.spir', svg('svg', { viewBox: `-1 -1 ${W + 2} ${H}`, 'aria-hidden': 'true' }, svg('path.glass-t', { d: GLASS }), svg('clipPath', { id: 'hp-bore' }, svg('rect', { x: B0 - 8, y: MID - 4.5, width: B1 - B0 + 8, height: 9, rx: 4 })), svg('path.bore', { d: `M${B0} ${MID}H${B1}` }), svg('g', { 'clip-path': 'url(#hp-bore)' }, this.lag, this.col), svg('circle.bulb-t', { cx: 20, cy: MID, r: 10 }), this.pin, svg('path.thirds', { d: `M${x(1 / 3)} ${MID - 9}v18M${x(2 / 3)} ${MID - 9}v18` }), svg('path.shine', { d: `M34 ${MID - 6.4}H${W - 14}` }), svg('path.rim', { d: GLASS }), svg('path.ticks', { d: ticks }))); root.insertBefore(this.el, before); this.v = this.l = 1; this.clear();
  }
  clear() { this.boss = null; toggle(this.root, 'spirit', false); toggle(this.el, 'out', false); }
  /** The bar belongs to this boss from now on. */
  take(boss) { this.boss = boss; toggle(this.root, 'spirit', true); this.v = this.l = clamp01(boss.health ?? 1); this._draw(); }
  /** parts: the chips of the bar, by name (hud.js). */
  update(dt, parts, gone) {
    const B = this.boss; if (!B) return; const down = !!B.dying || !!B.dead, to = down ? 0 : clamp01(B.health ?? 1); if (this.v !== to || this.l !== to) { this.v = Math.abs(to - this.v) < 0.0008 ? to : damp(this.v, to, down ? 0.9 : 14, dt); this.l = this.l < this.v ? this.v : Math.abs(this.v - this.l) < 0.0008 ? this.v : damp(this.l, this.v, 2.6, dt); this._draw(); }
    const now = B.targetParts; for (const [n, chip] of parts) { if (partOf(B, n)?.alive === false) gone(n); toggle(chip, 'now', !down && wanted(now, n) && !chip.classList.contains('gone')); } toggle(this.root, 'open', !down && (!!B.staggered || !!B.open));
  }
  _draw() { const at = (v) => `translateX(${(x(v) - B1).toFixed(2)}px)`; setStyle(this.col, 'transform', at(this.v)); setStyle(this.lag, 'transform', at(this.l)); setStyle(this.pin, 'transform', `translateX(${(Math.max(B0 + 3, x(this.v) - 9)).toFixed(2)}px)`); toggle(this.el, 'out', this.v <= 0.002); }
}
