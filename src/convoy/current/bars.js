// The bars and their breakers: a shot, a warning, and the current runs, a pan and a bar at a time, as the core's Run has it.
import { VOLT } from '../../world/layout.js'; import { Run } from '../../core/current.js';

export class Bars {
  constructor(ctx, place, pans) {
    this.ctx = ctx; this.place = place; this.pans = pans; this.I = ctx.physics.current; /** Everything is at earth. */ this.dead = () => false; /** Told at every change. */ this.changed = () => {}; /** Shots on their way. */ this.runs = [];
    /** t of span: seconds left of the state; from: the marker of the plate that was shot, or the id of the pan the current came out of. */
    this.list = place.Ps.flatMap((P) => P.def.bars.map((d) => ({ id: d.id, platform: P.id, /** ready, warn, live, spent */ state: 'ready', locked: false, /** Plates that do not answer just now, by marker name. */ dead: new Set(), t: 0, span: 0, by: null, from: null, pans: d.pans, panels: [], motors: d.motors ?? [], def: d, P, rec: this.I.bar(P.id, d.id) })));
    this.byRec = new Map(this.list.map((b) => [b.rec, b])); const me = this;
    for (const b of this.list) for (const name of b.def.panels) { const m = b.P.marker(name); b.panels.push(place.plate(b.P, m, 'breaker', b, () => { place.emit('breaker:ping', { platform: b.platform, bar: b.id, panel: name, by: 'player', pos: b.P.toWorld(m.pos.clone()) }); if (!b.dead.has(name)) this.fire(b, 'player', undefined, name); })); }
    /** What a run does with what it comes to. */ this.wave = { bar: (rec, by) => me._live(me.byRec.get(rec), by), pan: (rec, by) => { const p = pans.byRec.get(rec); if (p) pans.take(p, by); } };
    this.api = {
      list: this.list, get: (id, bid) => me.get(id, bid), fire: (id, bid, by = 'script', { warn } = {}) => me.fire(me.get(id, bid), by, warn),
      /** All its plates, or only one (its marker). */ lock(id, bid, on = true, panel = null) { const b = me.get(id, bid); if (!b) return; if (panel) on ? b.dead.add(panel) : b.dead.delete(panel); else b.locked = !!on; },
      /** Would a shot do anything? What the lamp says. */ lit: (b, panel = null) => me.lit(b, panel), clear: () => me.clear(),
    };
  }
  get(id, bid) { return this.list.find((b) => b.platform === id && b.id === bid) ?? null; }
  lit(b, panel = null) { return !this.dead() && b.state === 'ready' && !b.locked && !(panel && b.dead.has(panel)); }
  _at(b) { return this.place.world(b.P, b.def.pts[0][0], b.def.y, b.def.pts[0][1]); }

  fire(b, by, warn = by === 'player' ? VOLT.warn : VOLT.warnBy, panel = null) {
    if (!b || !this.place.on || this.dead() || b.state !== 'ready' || (b.locked && by !== 'script')) return false; b.state = 'warn'; b.t = b.span = Math.max(0.001, warn); b.by = by; b.from = panel ?? b.def.panels[0] ?? null; this.changed();
    this.place.emit('bar:warn', { platform: b.platform, bar: b.id, reach: this.I.reach(b.platform, b.id, []), time: warn, by }); return true;
  }
  _live(b, by) { if (b.state !== 'warn' || b.t > 0) b.from = b.pans.find((id) => this.pans.get(b.platform, id)?.state === 'live') ?? b.from; b.state = 'live'; b.t = b.span = VOLT.live; b.by = by; this.I.power(b.rec, true, by); this.changed(); this.place.emit('bar:live', { platform: b.platform, bar: b.id, on: true, by, pos: this._at(b) }); }
  _off(b) { if (b.state !== 'live') return; this.I.power(b.rec, false); this.changed(); this.place.emit('bar:live', { platform: b.platform, bar: b.id, on: false, by: b.by, pos: this._at(b) }); }
  step(dt) {
    for (const b of this.list) {
      if (b.state === 'ready' || (b.t -= dt) > 0) continue; if (b.state === 'warn') { b.t = 0; this.runs.push(new Run(b.rec, b.by, this.wave)); } else if (b.state === 'live') { this._off(b); b.state = 'spent'; b.t = b.span = VOLT.again; } else { b.state = 'ready'; b.t = b.span = 0; b.by = b.from = null; }
    }
  }
  /** After the pans have had their tick: what is on its way goes on. */
  run(dt) { for (let i = this.runs.length - 1; i >= 0; i--) if (!this.runs[i].step(dt)) this.runs.splice(i, 1); }
  /** The main switch: every bar dead, for good. */ earth() { this.runs.length = 0; for (const b of this.list) { this._off(b); b.state = 'spent'; b.t = Infinity; } this.changed(); }
  clear() { this.runs.length = 0; for (const b of this.list) { this.I.power(b.rec, false); b.state = 'ready'; b.t = b.span = 0; b.by = b.from = null; b.locked = false; b.dead.clear(); } this.changed(); }
}
