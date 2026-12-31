// The Lift's bar is what it is holding: six riveted plates in a row on a violet line. The line is what it has left; a plate lets go and drops when the line has run out from under it, two of them a phase.
// What lies bare (a plate of the wreck, a foot that is held, the core) has its chip lit, with a line under it for how long it stays so.
import { clamp01, damp } from '../core/math.js'; import { el, setStyle, svg, toggle } from './dom.js'; import { partOf, wanted } from './draught.js';
/** The sheet it is drawn on: the line above, the plates that hang from it. */ const W = 420, H = 44, N = 6, ONE = W / N, LINE = 7;
/** How much plate n (0..5, from the left) still holds when `health` (0..1) is left. */ export const holds = (health, n) => clamp01(clamp01(health) * N - n);
/** No two plates of a wreck are cut the same: how far the lower corners are off. */ const CUT = [[0, -3], [-4, 0], [-1, -5], [-5, -2], [0, -4], [-3, 0]];
const shape = (i) => { const x = i * ONE + 3, w = ONE - 6, y = LINE + 4, [l, r] = CUT[i]; return `M${x} ${y}H${x + w}V${H - 6 + r}L${x + w * 0.55} ${H - 4}L${x} ${H - 5 + l}Z`; }, rivets = (i) => { const x = i * ONE + 3, w = ONE - 6; return [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => `M${(x + w * k - 1.3).toFixed(1)} ${LINE + 9}h2.600`).join(''); };
export class Coat {
  /** root: the .boss element; before: what it is put in front of (the name of the phase). */
  constructor(ctx, root, before) {
    this.ctx = ctx; this.root = root; this.plates = Array.from({ length: N }, (_, i) => svg('g.pl', svg('path.hull', { d: shape(i) }), svg('path.rivets', { d: rivets(i) }))); this.fill = svg('rect.field', { x: 0, y: 0, width: W, height: LINE }); this.lag = svg('rect.lag', { x: 0, y: 0, width: W, height: LINE });
    this.el = el('div.coat', svg('svg', { viewBox: `-2 -2 ${W + 4} ${H + 2}`, 'aria-hidden': 'true' }, svg('path.gone', { d: this.plates.map((_, i) => shape(i)).join('') }), this.plates, svg('rect.bed', { x: 0, y: 0, width: W, height: LINE }), this.lag, this.fill, svg('path.thirds', { d: [1, 2].map((i) => `M${(W * i) / 3} -3V${LINE + 3}`).join('') }), svg('rect.rim', { x: 0, y: 0, width: W, height: LINE }))); root.insertBefore(this.el, before); this.v = this.l = 1; this.bare = new Map(); this.clear();
    ctx.events.on('lift:open', ({ name, on, time }) => { if (!on) return this.bare.delete(name); const T = Number.isFinite(time) && time > 0 ? time : 0; this.bare.set(name, { t: T, T }); }); ctx.events.on('lift:phase', () => this.bare.clear());
  }
  clear() { this.boss = null; this.bare.clear(); toggle(this.root, 'coated', false); toggle(this.el, 'out', false); }
  /** The bar belongs to this boss from now on. */
  take(boss) { this.boss = boss; toggle(this.root, 'coated', true); this.v = this.l = clamp01(boss.health ?? 1); this._k = null; this._draw(); }
  /** parts: the chips of the bar, by name (hud.js). */
  update(dt, parts, gone) {
    const B = this.boss; if (!B) return; const down = !!B.dying || !!B.dead, to = down ? 0 : clamp01(B.health ?? 1); if (this.v !== to || this.l !== to) { this.v = Math.abs(to - this.v) < 0.0008 ? to : damp(this.v, to, down ? 0.9 : 12, dt); this.l = this.l < this.v ? this.v : Math.abs(this.v - this.l) < 0.0008 ? this.v : damp(this.l, this.v, 2.6, dt); }
    this._draw(); for (const b of this.bare.values()) b.t = Math.max(0, b.t - dt); const now = B.targetParts;
    for (const [n, chip] of parts) { const q = partOf(B, n), b = this.bare.get(n); if (q?.alive === false) gone(n); const lit = !down && !chip.classList.contains('gone') && (typeof q?.open === 'boolean' ? q.open : !!b || wanted(now, n)); toggle(chip, 'now', lit); const k = lit && b ? (b.T ? b.t / b.T : 1).toFixed(2) : '0'; if (chip._left !== k) { chip._left = k; chip.style.setProperty('--left', k); } }
    toggle(this.root, 'open', !down && (!!B.staggered || !!B.open));
  }
  _draw() { const k = `${this.v.toFixed(4)}|${this.l.toFixed(4)}`; if (k === this._k) return; this._k = k; this.plates.forEach((g, i) => { const h = holds(this.v, i); toggle(g, 'off', h <= 0.002); setStyle(g, 'opacity', h <= 0.002 ? '0' : (0.45 + 0.55 * h).toFixed(2)); }); this.fill.setAttribute('width', (W * this.v).toFixed(1)); this.lag.setAttribute('width', (W * this.l).toFixed(1)); toggle(this.el, 'out', this.v <= 0.002); }
}
