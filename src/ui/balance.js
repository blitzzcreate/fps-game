// The Underwriter's bar is a balance: two halves that run out from the middle. Left and right hang the links of its pans, then the belly doors, and at the end both halves are the one seal. It goes down on the side that is down.
import { clamp01, damp } from '../core/math.js'; import { el, setStyle, setText, toggle } from './dom.js';
/** What hangs on it in each phase, if the machine does not say (stand-in). Doors as in layout.js: 1 and 2 on the right, 3 and 4 on the left. */
const HANGS = [null, ['link_l1', 'link_l2', 'link_r1', 'link_r2'], ['door_3', 'door_4', 'door_1', 'door_2'], ['seal']], KIND = [null, /^link/, /^door_/, /^(seal|core)$/];
/** 'l' or 'r': what the target says of itself, else the letter in its name, else its number. */
export function sideOf(name, target = null) { const s = `${target?.side ?? ''}`[0]; if (s === 'l' || s === 'r') return s; const m = /_(l|r)(?:eft|ight)?(?:_?\d|_|$)/.exec(name); if (m) return m[1]; const n = +(/\d/.exec(name)?.[0] ?? 0); return /^door/.test(name) ? (n > 2 ? 'l' : 'r') : n > 2 ? 'r' : 'l'; }
const word = (n) => { const t = n.replace(/_[lr](eft|ight)?_?(?=\d|$)/, ' ').replace(/_/g, ' ').replace(/\s+/g, ' ').trim(); return t[0].toUpperCase() + t.slice(1); };
const namesOf = (l) => (Array.isArray(l) ? l.map((p) => p.name ?? p.id ?? p) : l instanceof Map ? [...l.keys()] : l && typeof l === 'object' ? Object.keys(l) : []);
/** Seconds a side stays down, and how far, in degrees. */ const DOWN = 5, LEAN = 2.6;

export class Balance {
  /** root: the .boss element; before: what it is put in front of (the name of the phase). */
  constructor(ctx, root, before) {
    this.ctx = ctx; this.root = root; const half = (s) => { const fill = el('i'), lag = el('u'), parts = el(`div.parts.${s}`); return { fill, lag, parts, bar: el(`div.half.${s}`, lag, fill, el('s')) }; }; this.l = half('l'); this.r = half('r'); this.beam = el('div.beam', this.l.bar, el('b.knife'), this.r.bar); this.el = el('div.bal', this.beam, el('div.ends', this.l.parts, this.r.parts)); root.insertBefore(this.el, before); this.gone = new Set(); this.list = []; this.clear();
    const e = ctx.events; e.on('underwriter:part', ({ name }) => this.gone.add(name)); e.on('underwriter:tip', ({ side }) => { if (this.boss) { this.side = `${side}`[0] === 'l' ? -1 : 1; this.t = DOWN; } }); e.on('underwriter:dying', () => { this.t = 0; }); e.on('underwriter:start', () => this.gone.clear()); e.on('reset', () => this.gone.clear());
  }
  clear() { this.boss = null; this.side = 0; this.t = 0; this.a = this.v = 0; toggle(this.root, 'balance', false); }
  /** The bar belongs to this boss from now on. */
  take(boss) { this.boss = boss; toggle(this.root, 'balance', true); }
  phase(n) {
    if (!this.boss) return; this.n = n; this.full = Math.max(0.02, this.boss.health ?? 1); const own = namesOf(this.boss.parts).filter((x) => KIND[n]?.test(x)), names = own.length ? own : HANGS[n] ?? []; this.list = names.map((name) => ({ name, side: n === 3 ? null : sideOf(name, this.boss.targets?.[name]), chip: el('span.part', n === 3 ? 'Seal' : word(name)) })); if (n === 3) this.list.length = Math.min(1, this.list.length);
    for (const s of ['l', 'r']) this[s].parts.replaceChildren(...this.list.filter((p) => p.side === s || (n === 3 && s === 'l')).map((p) => p.chip)); toggle(this.el, 'one', n === 3);
  }
  /** What is left of one of them, 0..1. */
  left(p) { const B = this.boss, t = B.links?.[p.name] ?? B.doors?.[p.name] ?? B.targets?.[p.name]; /* a target may only be alive while it can be hit, the record behind it knows better */ if (this.gone.has(p.name) || t?.alive === false) return 0; return t && t.max > 0 && Number.isFinite(t.hp) ? clamp01(t.hp / t.max) : 1; }
  update(dt) {
    const B = this.boss; if (!B) return; const now = B.targetParts, dying = !!B.dying || !!B.dead; let l = 0, r = 0, nl = 0, nr = 0;
    if (this.n === 3) l = r = clamp01(B.sealLeft ?? (B.health ?? 1) / this.full); else { for (const p of this.list) { const v = this.left(p); if (p.side === 'l') { l += v; nl++; } else { r += v; nr++; } toggle(p.chip, 'gone', v <= 0); } l /= nl || 1; r /= nr || 1; } if (dying) l = r = 0;
    for (const p of this.list) toggle(p.chip, 'now', !dying && !!now?.includes?.(p.name) && !(this.n !== 3 && this.left(p) <= 0)); this._fill(this.l, l); this._fill(this.r, r); const open = B.open; toggle(this.root, 'open', !dying && (!!B.staggered || (Array.isArray(open) ? open.length > 0 : !!open)));
    /* down with a jolt, and back with a swing, like the thing itself */ this.t = Math.max(0, this.t - dt); const to = this.t > 0 ? this.side * LEAN : 0, h = Math.min(dt, 0.05); this.v += ((to - this.a) * 60 - this.v * 6) * h; this.a += this.v * h; if (!to && Math.abs(this.a) < 0.01 && Math.abs(this.v) < 0.05) this.a = this.v = 0; setStyle(this.beam, 'transform', this.a ? `rotate(${this.a.toFixed(2)}deg)` : ''); toggle(this.el, 'tipl', this.t > 0 && this.side < 0); toggle(this.el, 'tipr', this.t > 0 && this.side > 0);
  }
  _fill(h, v) { const s = `scaleX(${v.toFixed(3)})`; setStyle(h.fill, 'transform', s); setStyle(h.lag, 'transform', s); }
}
