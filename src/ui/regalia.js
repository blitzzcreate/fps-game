// The Crown's bar is itself: eight small arches in a row over a gold line. The line is what it has left; an arch goes dark when the line has run out from under it, and the last of them is the last of it.
// What lies bare (a rib of the canopy, a plate without its gilt, the vacancy) has its chip lit, with a line under it for how long it stays so.
import { clamp01, damp } from '../core/math.js'; import { el, setStyle, svg, toggle } from './dom.js'; import { partOf, wanted } from './draught.js';
/** The sheet it is drawn on: eight arches of equal width, the line under them. */ const W = 420, H = 46, N = 8, ONE = W / N, BASE = 36;
/** How bright arch n (0..7, from the left) is when `health` (0..1) is left. */ export const arch = (health, n) => clamp01(clamp01(health) * N - n);
const shape = (i) => { const x = i * ONE + 4, w = ONE - 8; return `M${x} ${BASE - 4}V20C${x} 7 ${x + w * 0.3} 4 ${x + w / 2} 4S${x + w} 7 ${x + w} 20V${BASE - 4}H${x + w - 7}V21C${x + w - 7} 14 ${x + w * 0.68} 11 ${x + w / 2} 11S${x + 7} 14 ${x + 7} 21V${BASE - 4}Z`; };
export class Regalia {
  /** root: the .boss element; before: what it is put in front of (the name of the phase). */
  constructor(ctx, root, before) {
    this.ctx = ctx; this.root = root; this.arches = Array.from({ length: N }, (_, i) => svg('path.lit', { d: shape(i) })); this.fill = svg('rect.gold', { x: 0, y: BASE, width: W, height: 7 }); this.lag = svg('rect.lag', { x: 0, y: BASE, width: W, height: 7 });
    this.el = el('div.rega', svg('svg', { viewBox: `-2 -1 ${W + 4} ${H}`, 'aria-hidden': 'true' }, svg('path.dark', { d: this.arches.map((_, i) => shape(i)).join('') }), this.arches, svg('path.balls', { d: this.arches.map((_, i) => { const x = i * ONE + ONE / 2; return `M${x - 2.6} 1a2.600 2.600 0 1 0 5.200 0a2.600 2.600 0 1 0 -5.200 0`; }).join('') }), svg('rect.bed', { x: 0, y: BASE, width: W, height: 7 }), this.lag, this.fill, svg('path.thirds', { d: [1, 2].map((i) => `M${(W * i) / 3} ${BASE - 3}V${BASE + 9}`).join('') }), svg('rect.rim', { x: 0, y: BASE, width: W, height: 7 }))); root.insertBefore(this.el, before); this.v = this.l = 1; this.bare = new Map(); this.clear();
    const bare = (n, time) => { const T = Number.isFinite(time) && time > 0 ? time : 0; this.bare.set(n, { t: T, T }); }; ctx.events.on('crown:open', ({ name, on, time }) => { if (on) bare(name, time); else this.bare.delete(name); }); ctx.events.on('crown:gild', ({ part, on, time }) => { if (on) this.bare.delete(part); else if (!this.bare.has(part)) bare(part, time ?? 8); }); ctx.events.on('crown:phase', () => this.bare.clear());
  }
  clear() { this.boss = null; this.bare.clear(); toggle(this.root, 'regalia', false); toggle(this.el, 'out', false); }
  /** The bar belongs to this boss from now on. */
  take(boss) { this.boss = boss; toggle(this.root, 'regalia', true); this.v = this.l = clamp01(boss.health ?? 1); this._draw(); }
  /** parts: the chips of the bar, by name (hud.js). */
  update(dt, parts, gone) {
    const B = this.boss; if (!B) return; const down = !!B.dying || !!B.dead, to = down ? 0 : clamp01(B.health ?? 1); if (this.v !== to || this.l !== to) { this.v = Math.abs(to - this.v) < 0.0008 ? to : damp(this.v, to, down ? 0.9 : 12, dt); this.l = this.l < this.v ? this.v : Math.abs(this.v - this.l) < 0.0008 ? this.v : damp(this.l, this.v, 2.6, dt); }
    this._draw(); for (const b of this.bare.values()) b.t = Math.max(0, b.t - dt); const now = B.targetParts;
    for (const [n, chip] of parts) { const q = partOf(B, n), b = this.bare.get(n); if (q?.alive === false) gone(n); const lit = !down && !chip.classList.contains('gone') && (typeof q?.open === 'boolean' ? q.open : !!b || wanted(now, n)); toggle(chip, 'now', lit); const k = lit && b ? (b.T ? b.t / b.T : 1).toFixed(2) : '0'; if (chip._left !== k) { chip._left = k; chip.style.setProperty('--left', k); } }
    toggle(this.root, 'open', !down && (!!B.staggered || !!B.open));
  }
  _draw() { const k = `${this.v.toFixed(4)}|${this.l.toFixed(4)}`; if (k === this._k) return; this._k = k; this.arches.forEach((a, i) => setStyle(a, 'opacity', arch(this.v, i).toFixed(2))); this.fill.setAttribute('width', (W * this.v).toFixed(1)); this.lag.setAttribute('width', (W * this.l).toFixed(1)); toggle(this.el, 'out', this.v <= 0.002); }
}
