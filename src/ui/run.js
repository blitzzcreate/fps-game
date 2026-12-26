// Night Shift on screen: the shift, its waves, the score with its multiplier, the upgrades held, the banners. Shown only while ctx.game.mode is 'run'.
import { damp } from '../core/math.js';
import { el, replay, setStyle, setText, svg, toggle } from './dom.js'; import { gunIcon } from './guns.js';

/** A hex nut, for an upgrade that came without a picture. */
const NUT = 'M12 2L20.700 7V17L12 22L3.300 17V7ZM12 7.500A4.500 4.500 0 1 0 12 16.500A4.500 4.500 0 1 0 12 7.500Z';
export const TIERS = { common: 'Common', rare: 'Rare', prototype: 'Prototype', requisition: 'Requisition' };
export const isGun = (def) => def?.kind === 'gun' && !!def.gun;
export const tierOf = (def) => (TIERS[def?.tier] ? def.tier : 'common');
export const icon = (def) => isGun(def) ? gunIcon(def.gun) : svg('svg.pi', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: typeof def?.icon === 'string' && def.icon ? def.icon : NUT, 'fill-rule': 'evenodd' }));
/** 12400 as 12,400. */
export const points = (n) => Math.round(Number.isFinite(+n) ? +n : 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** 1 as x1, 2.5 as x2.5. */
export const times = (m) => `x${(Math.round((+m || 1) * 10) / 10).toString()}`;
/** How loud the multiplier is drawn: 0 plain to 3 full. */
export const heat = (m) => (m >= 4 ? 3 : m >= 2.5 ? 2 : m > 1.049 ? 1 : 0);
export const carName = (ctx, id) => ctx.convoy.get?.(id)?.def?.name ?? (id ? String(id).replace(/^./, (c) => c.toUpperCase()) : '');
export const bestLine = (b) => (b && b.round ? `Best: shift ${b.round}, ${points(b.score)}` : null);
/** Upgrades as [{def, stacks}], whatever form they come in: that already, {id, stacks}, bare ids, or a map of id to stacks. */
export function held(ctx, list = ctx.perks?.list) {
  const defs = ctx.perks?.defs ?? [], find = (id) => defs.find((d) => d.id === id) ?? { id, name: id, text: '', tier: 'common' }; const l = Array.isArray(list) ? list : list && typeof list === 'object' ? Object.entries(list).map(([id, stacks]) => ({ id, stacks })) : [];
  return l.map((p) => (typeof p === 'string' ? { def: find(p), stacks: 1 } : p?.def ? { def: p.def, stacks: p.stacks ?? 1 } : p?.id ? { def: p.name ? p : find(p.id), stacks: p.stacks ?? 1 } : null)).filter(Boolean);
}
/** One upgrade as a small plate with its count. */
export const chip = ({ def, stacks }) => el(`span.chip.t-${tierOf(def)}`, { title: def.name, 'data-id': def.id }, icon(def), stacks > 1 ? el('b', String(stacks)) : null);

export class RunHud {
  /** root: the .hud element. */
  constructor(ctx, root) {
    this.ctx = ctx; this.root = root; this.shiftText = el('b'); this.where = el('span'); this.pips = el('div.pips'); this.waveText = el('span.tag'); this.left = el('div.shift', el('span.tag', 'Night Shift'), el('div.line', this.shiftText, this.where), el('div.waves', this.pips, this.waveText));
    this.mult = el('span.mult', 'x1'); this.score = el('span.num', '0'); this.right = el('div.score', el('span.tag', 'Score'), el('div.line', this.mult, this.score)); this.row = el('div.held');
    this.bTag = el('span.tag'); this.bTitle = el('h2'); this.bSub = el('p'); this.ban = el('div.sban', this.bTag, this.bTitle, el('div.rule'), this.bSub); this.armour = el('div.armour', el('i')); root.append(this.left, this.right, this.row, this.armour, this.ban);
    const e = ctx.events, on = (n, f) => e.on(n, (p) => { if (ctx.game.mode === 'run') f(p ?? {}); }); on('shift:start', (p) => this._start(p)); on('shift:wave', (p) => this._wave(p)); on('shift:clear', (p) => this._clear(p)); on('perk:add', (p) => this._held(p.id)); on('perk:trigger', (p) => { const c = this._chip(p.id); if (c) replay(c, 'fired'); }); e.on('reset', () => this.reset()); this.reset();
  }
  reset() { this.shown = 0; this.m = 1; this.banT = 0; this.ban.classList.remove('on', 'out'); this.mult.classList.remove('up', 'down'); this.shiftText.textContent = this.where.textContent = ''; this.key = null; this._waves(0, 0); this._held(); }
  _label(round, car, kind) { this.key = `${round}|${car}`; this.shiftText.textContent = `Shift ${round}`; this.where.textContent = carName(this.ctx, car); toggle(this.left, 'insp', kind === 'inspection'); }
  _start({ round, car, kind }) { const insp = kind === 'inspection'; this._label(round, car, kind); this._waves(0, 0); this.banner(insp ? 'Inspection' : 'Night Shift', `Shift ${round}: ${carName(this.ctx, car)}`, insp ? 'They sent the heavies. Hold the car.' : 'Clear the car.', insp ? 'insp' : '', 3.2); }
  _wave({ wave, of }) { this._waves(wave, of); replay(this.pips, 'pop'); }
  _waves(wave, of) { const n = Math.min(12, of || 0); this.pips.replaceChildren(...Array.from({ length: n }, (_, i) => el(`i${i < wave - 1 ? '.done' : i === wave - 1 ? '.now' : ''}`))); this.waveText.textContent = of ? `Wave ${wave} of ${of}` : 'Stand by'; }
  _clear({ round, bonus }) { for (const p of this.pips.children) p.className = 'done'; this.waveText.textContent = 'Clear'; this.banner('Car clear', `Shift ${round} done`, bonus ? `+${points(bonus)} bonus` : '', 'clear', 2.4); }
  /** Title across the upper middle, for a moment. */
  banner(tag, title, sub, cls, seconds) { this.bTag.textContent = tag; this.bTitle.textContent = title; this.bSub.textContent = sub; this.ban.className = `sban${cls ? ` ${cls}` : ''}`; void this.ban.offsetWidth; this.ban.classList.add('on'); this.banT = seconds; }
  hush() { if (this.banT > 0) { this.banT = 0; this.ban.classList.remove('on'); } }
  _chip(id) { return [...this.row.children].find((c) => c.dataset.id === id); }
  _held(fresh) { const l = held(this.ctx); toggle(this.row, 'many', l.length > 12); this.row.replaceChildren(...l.map((p) => { const c = chip(p); if (p.def.id === fresh) c.classList.add('fresh'); return c; })); }
  update(dt) {
    const run = this.ctx.mission.run; if (this.banT > 0 && (this.banT -= dt) <= 0) this.ban.classList.replace('on', 'out'); if (!run) return; if (run.round && this.key !== `${run.round}|${run.car}`) this._label(run.round, run.car, run.kind);
    const s = +run.score || 0, m = +run.multiplier || 1; this.shown = Math.abs(s - this.shown) < 1 ? s : damp(this.shown, s, 9, dt); setText(this.score, points(this.shown));
    /* A hit takes a bite out of it at once; running down with nobody to shoot is slow, and only fades it. */ const d = m - this.m; if (Math.abs(d) > 0.12) { this.mult.classList.remove('up', 'down'); replay(this.mult, d > 0 ? 'up' : 'down'); } toggle(this.mult, 'cooling', d < 0 && d >= -0.12); this.m = m; setText(this.mult, times(m)); const h = heat(m); if (this._h !== h) { this._h = h; this.mult.dataset.heat = h; }
    const p = this.ctx.player, max = p.shieldMax || 0; toggle(this.armour, 'none', !(max > 0 && p.shield > 0)); if (max > 0) setStyle(this.armour.firstChild, 'transform', `scaleX(${Math.min(1, p.shield / max).toFixed(3)})`); const sw = this._chip('second_wind'); if (sw) toggle(sw, 'spent', this.ctx.perks.secondWind === false);
  }
}
