// The Charge's bar is the scale of a moving-coil meter lying flat: a needle over a shallow blue arc. It falls towards the stop on the left as the thing is beaten, a third for each phase.
// What is bared (a string, a tier, the main fuse) has its chip lit, with a line under it for how long it stays so.
import { clamp01, damp } from '../core/math.js'; import { el, setStyle, svg, toggle } from './dom.js'; import { arcPath } from './geometry.js'; import { partOf, wanted } from './draught.js';
/** The sheet it is drawn on, and where the needle turns: far below it, so that the arc is flat. */ const W = 420, H = 46, R = 1400, CX = W / 2, CY = 12 + R, HALF = Math.asin((W / 2 - 14) / R);
const lean = (v) => -HALF + 2 * HALF * clamp01(v), at = (k, v) => `${(CX + Math.sin(lean(v)) * k).toFixed(1)} ${(CY - Math.cos(lean(v)) * k).toFixed(1)}`;
export class Meter {
  /** root: the .boss element; before: what it is put in front of (the name of the phase). */
  constructor(ctx, root, before) {
    this.ctx = ctx; this.root = root; let ticks = ''; for (let i = 0; i <= 30; i++) if (i % 10) ticks += `M${at(R - 10, i / 30)}L${at(R - (i % 5 ? 15 : 19), i / 30)}`; const g = { transform: `translate(${CX} ${CY})` };
    this.arc = svg('path.arc'); this.lag = svg('path.lag'); this.hand = svg('path.hand', { d: `M-1.700 ${-(R - 34)}L-.8 ${-(R + 7)}H.8L1.700 ${-(R - 34)}Z` });
    this.el = el('div.metr', svg('svg', { viewBox: `-1 -1 ${W + 2} ${H}`, 'aria-hidden': 'true' }, svg('rect.case', { x: 0, y: 0, width: W, height: H - 2, rx: 5 }), svg('g', g, svg('path.bed', { d: arcPath(R, -HALF, HALF) }), this.lag, this.arc), svg('path.thirds', { d: [1, 2].map((i) => `M${at(R + 6, i / 3)}L${at(R - 20, i / 3)}`).join('') }), svg('path.ticks', { d: ticks }), svg('path.stop', { d: `M${at(R - 6, -0.008)}L${at(R - 20, -0.008)}` }), svg('g', g, this.hand))); root.insertBefore(this.el, before); this.v = this.l = 1; this.bare = new Map(); this.clear(); ctx.events.on('charge:open', ({ name, on, time }) => { if (on) { const T = Number.isFinite(time) && time > 0 ? time : 0; /* 0: for as long as it likes */ this.bare.set(name, { t: T, T }); } else this.bare.delete(name); });
  }
  clear() { this.boss = null; this.bare.clear(); toggle(this.root, 'meter', false); toggle(this.el, 'out', false); }
  /** The bar belongs to this boss from now on. */
  take(boss) { this.boss = boss; toggle(this.root, 'meter', true); this.v = this.l = clamp01(boss.health ?? 1); this._draw(0); }
  /** parts: the chips of the bar, by name (hud.js). */
  update(dt, parts, gone) {
    const B = this.boss; if (!B) return; const down = !!B.dying || !!B.dead, to = down ? 0 : clamp01(B.health ?? 1); if (this.v !== to || this.l !== to) { this.v = Math.abs(to - this.v) < 0.0008 ? to : damp(this.v, to, down ? 0.9 : 12, dt); this.l = this.l < this.v ? this.v : Math.abs(this.v - this.l) < 0.0008 ? this.v : damp(this.l, this.v, 2.6, dt); }
    this._draw(down ? 0 : 1); for (const b of this.bare.values()) b.t = Math.max(0, b.t - dt); const now = B.targetParts;
    for (const [n, chip] of parts) { const q = partOf(B, n), b = this.bare.get(n); if (q?.alive === false) gone(n); const lit = !down && !chip.classList.contains('gone') && (typeof q?.open === 'boolean' ? q.open : !!b || wanted(now, n)); toggle(chip, 'now', lit); const k = lit && b ? (b.T ? b.t / b.T : 1).toFixed(2) : '0'; if (chip._left !== k) { chip._left = k; chip.style.setProperty('--left', k); } }
    toggle(this.root, 'open', !down && (!!B.staggered || !!B.open));
  }
  /** shake: the needle of a meter under load is never quite still. */
  _draw(shake) { const t = this.ctx.time.real, a = lean(this.v) + shake * 0.0012 * (Math.sin(t * 41) + 0.6 * Math.sin(t * 67 + 1)); setStyle(this.hand, 'transform', `rotate(${a.toFixed(4)}rad)`); const k = `${this.v.toFixed(4)}|${this.l.toFixed(4)}`; if (k === this._k) return; this._k = k; this.arc.setAttribute('d', this.v > 0.002 ? arcPath(R, -HALF, lean(this.v)) : ''); this.lag.setAttribute('d', this.l > this.v + 0.001 ? arcPath(R, lean(this.v), lean(this.l)) : ''); toggle(this.el, 'out', this.v <= 0.002); }
}
