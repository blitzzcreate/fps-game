// The cold plates on the brine mains: a shot, a warning with a frame round the sheet, and it sets.
import { ICE } from '../../world/layout.js'; import { whole } from './sheets.js';

export class Colds {
  constructor(ctx, place, sheets) {
    this.place = place; this.sheets = sheets; /** The main stop valve is shut: there is no brine left to send. */ this.dry = () => false;
    this.list = place.Ps.flatMap((P) => P.def.colds.map((d) => ({ id: d.id, platform: P.id, sheet: d.sheet, /** ready, warn, setting, spent */ state: 'ready', locked: false, /** Plates that do not answer just now, by marker name. */ dead: new Set(), t: 0, span: 0, by: null, panels: [], def: d, P, s: sheets.get(P.id, d.sheet), mark: null })));
    for (const c of this.list) for (const name of c.def.panels) { const m = c.P.marker(name); c.panels.push(place.plate(c.P, m, 'cold', c, () => { place.emit('cold:ping', { platform: c.platform, cold: c.id, panel: name, by: 'player', pos: c.P.toWorld(m.pos.clone()) }); if (!c.dead.has(name)) this.open(c, 'player'); })); }
    const me = this; this.api = {
      list: this.list, get: (id, cid) => me.get(id, cid), open: (id, cid, by = 'script', { warn } = {}) => me.open(me.get(id, cid), by, warn),
      /** All its plates, or only one (its marker). */ lock(id, cid, on = true, plate = null) { const c = me.get(id, cid); if (!c) return; if (plate) on ? c.dead.add(plate) : c.dead.delete(plate); else c.locked = on; },
      /** Would a shot at this plate freeze something? What its lamp says. */ lit: (c, panel) => me.lit(c, panel), clear: () => me.clear(),
    };
  }
  get(id, cid) { return this.list.find((c) => c.platform === id && c.id === cid) ?? null; }
  lit(c, panel) { return (c.state === 'ready' || c.state === 'warn') && !c.locked && !c.dead.has(panel) && !this.dry(); }

  open(c, by, warn = by === 'player' ? ICE.warn : ICE.warnBy) {
    if (!c || !this.place.on || ((c.locked || this.dry()) && by !== 'script') || c.state === 'warn' || c.state === 'setting' || whole(c.s)) return false; c.state = 'warn'; c.t = c.span = warn; c.by = by; this.sheets.changed();
    this._hush(c); if (warn > 0) c.mark = this.place.frame(c.P, c.s.def.box, c.s.def.level + 0.03, warn, by); this.place.emit('sheet:warn', { platform: c.platform, sheet: c.sheet, time: warn, by }); return true;
  }
  _hush(c) { c.mark?.stop?.(); c.mark = null; }
  step(dt) {
    for (const c of this.list) {
      if (c.state === 'warn') { if ((c.t -= dt) > 0) continue; c.t = 0; this._hush(c); c.state = 'setting'; this.sheets.changed(); if (!this.sheets.set(c.s, 'ice', ICE.set, c.by)) c.state = 'ready'; } else if (c.state !== 'setting' || c.s.state !== 'freezing') c.state = whole(c.s) ? 'spent' : 'ready';
    }
  }
  clear() { for (const c of this.list) { this._hush(c); c.state = whole(c.s) ? 'spent' : 'ready'; c.t = c.span = 0; c.by = null; c.locked = false; c.dead.clear(); } }
}
