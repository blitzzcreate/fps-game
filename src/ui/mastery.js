// Mastery on the HUD, in either mode: a thin bar under the gun's name when a kill counts towards it, and a plate when a level is reached.
import { el, replay, setStyle, toggle } from './dom.js'; import { TOP, gunIcon, gunName } from './guns.js';
const BAR = 1.7, PLATE = 3.8;
export class MasteryHud {
  /** hud: the .hud element. nameRow: the line with the gun's name, above the ammunition. */
  constructor(ctx, hud, nameRow) {
    this.ctx = ctx; this.fill = el('i'); this.bar = el('div.mxp.off', this.fill); nameRow.append(this.bar); this.plate = el('div.mlv.off'); hud.append(this.plate); this.queue = []; const e = ctx.events;
    e.on('mastery:xp', (p) => this.xp(p)); e.on('mastery:level', (p) => { this.queue.push(p); if (p.gun === ctx.weapons?.current?.id) { this._bar(1); this.barT = BAR + 1; } }); e.on('reset', () => this.reset()); this.reset();
  }
  reset() { this.barT = this.t = 0; this.queue.length = 0; toggle(this.bar, 'off', true); toggle(this.plate, 'off', true); }
  _bar(f) { setStyle(this.fill, 'transform', `scaleX(${Math.min(1, Math.max(0, f)).toFixed(3)})`); toggle(this.bar, 'off', false); }
  /** Only for the gun in hand: the bar sits under its name. */
  xp({ gun, xp, need }) { if (gun !== this.ctx.weapons?.current?.id || !(need > 0)) return; this._bar(xp / need); this.barT = BAR; }
  _show({ gun, level, reward }) { this.plate.replaceChildren(gunIcon(gun), el('div', el('span.tag', `Mastery ${level}`), el('b', gunName(this.ctx, gun)), reward ? el('p', el('em', level >= TOP ? 'New paint: ' : 'Fitted: '), reward.name ?? reward.id) : null, reward?.text ? el('p.x', reward.text) : null)); toggle(this.plate, 'off', false); replay(this.plate, 'in'); this.t = PLATE; }
  update(dt) { if (this.barT > 0 && (this.barT -= dt) <= 0) toggle(this.bar, 'off', true); if (this.t > 0 && (this.t -= dt) <= 0) toggle(this.plate, 'off', true); if (this.t <= 0 && this.queue.length) this._show(this.queue.shift()); }
}
