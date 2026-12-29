// The Receiver's bar is its own hull with draught marks at both ends. What is dry is what it has left; the water comes up in it as it is beaten, one hold for each phase, from the stern forward.
import { clamp01, damp } from '../core/math.js'; import { el, setStyle, svg, toggle } from './dom.js';
/** The sheet the hull is drawn on. */ const W = 420, H = 38, DECK = 3, KEEL = 35, ENDS = 11;
const HULL = `M0 ${DECK}H${W}L${W - 10} ${KEEL}H10Z`;
/** How much of hold n (0, 1, 2) is under water when `health` (0..1) is left. */
export const flooded = (health, n) => 1 - clamp01(clamp01(health) * 3 - (2 - n));
/** Is a part to be shot now? targetParts holds names or the parts themselves; one that says it is shut does not count. */
export const wanted = (list, name) => { for (const p of list ?? []) if (p === name || (p?.name === name && p.open !== false)) return true; return false; };
export const partOf = (B, name) => { const t = B.targets?.[name]; if (t) return t; if (Array.isArray(B.parts)) for (const p of B.parts) if (p?.name === name) return p; return null; };

export class Draught {
  /** root: the .boss element; before: what it is put in front of (the name of the phase). */
  constructor(ctx, root, before) {
    this.ctx = ctx; this.root = root; const y = (k) => KEEL - (KEEL - DECK) * k, hold = (n) => { const x = (W / 3) * n, w = svg('g.sea', svg('rect', { x: x - 1, y: 0, width: W / 3 + 2, height: H + 4 }), svg('path.line', { d: `M${x} 0H${x + W / 3}` })); return w; };
    this.holds = [0, 1, 2].map(hold); let marks = ''; for (let i = 1; i < 8; i++) { const v = y(i / 8).toFixed(1), l = i % 2 ? 4 : 8, e = 10 * (1 - (KEEL - v) / (KEEL - DECK)); marks += `M${(e + 1).toFixed(1)} ${v}h${l}M${(W - e - 1).toFixed(1)} ${v}h${-l}`; }
    const nums = [2, 4, 6].flatMap((i) => [svg('text', { x: ENDS + 12 - i, y: y(i / 8) + 3, text: String(i) }), svg('text.e', { x: W - ENDS - 12 + i, y: y(i / 8) + 3, text: String(i) })]);
    this.el = el('div.drau', svg('svg', { viewBox: `-3 -3 ${W + 6} ${H + 5}`, 'aria-hidden': 'true' }, svg('clipPath', { id: 'hp-hull' }, svg('path', { d: HULL })), svg('path.dry', { d: HULL }), svg('g', { 'clip-path': 'url(#hp-hull)' }, this.holds), svg('path.bulk', { d: `M${W / 3} ${DECK}V${KEEL}M${(W / 3) * 2} ${DECK}V${KEEL}` }), svg('path.marks', { d: marks }), nums, svg('path.rim', { d: HULL }))); root.insertBefore(this.el, before); this.v = [0, 0, 0]; this.clear();
  }
  clear() { this.boss = null; toggle(this.root, 'draught', false); }
  /** The bar belongs to this boss from now on. */
  take(boss) { this.boss = boss; toggle(this.root, 'draught', true); for (let n = 0; n < 3; n++) this._fill(n, (this.v[n] = flooded(boss.health ?? 1, n))); }
  /** parts: the chips of the bar, by name (hud.js). */
  update(dt, parts, gone) {
    const B = this.boss; if (!B) return; const down = !!B.dying || !!B.dead; for (let n = 0; n < 3; n++) { const to = down ? 1 : flooded(B.health ?? 1, n); if (this.v[n] === to) continue; this.v[n] = Math.abs(to - this.v[n]) < 0.002 ? to : damp(this.v[n], to, down ? 0.9 : 6, dt); this._fill(n, this.v[n]); }
    const now = B.targetParts; for (const [n, chip] of parts) { if (partOf(B, n)?.alive === false) gone(n); toggle(chip, 'now', !down && wanted(now, n) && !chip.classList.contains('gone')); } toggle(this.root, 'open', !down && (!!B.staggered || !!B.open));
  }
  _fill(n, v) { setStyle(this.holds[n], 'transform', `translateY(${(KEEL + 1.5 - (KEEL - DECK + 1.5) * v).toFixed(2)}px)`); toggle(this.holds[n], 'none', v <= 0); }
}
