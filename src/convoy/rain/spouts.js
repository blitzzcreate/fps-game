// The spouts: a shot on a round plate, a warning, and the gargoyle lets go for a few seconds. What the water takes is worked out in the core (hits, reach), so the marks, the robots and the water go by one answer. The falling water itself is drawn by src/fx (spout_run, on spout:run).
import { KD, MELT } from '../../world/layout.js';

export class Spouts {
  /** drench: (spout) every tick that one runs. */
  constructor(ctx, place, drench) {
    this.ctx = ctx; this.place = place; this.drench = drench; const M = (this.M = ctx.physics.melt); /** The altar has been paid: nothing runs any more. */ this.dead = () => false; /** Told at every change. */ this.changed = () => {};
    /** t of span: seconds left of the state; seconds: how long this run lasts; had: robots it has had in this run. */
    this.list = place.Ps.flatMap((P) => P.def.spouts.map((d) => ({ id: d.id, platform: P.id, /** ready, warn, running, spent */ state: 'ready', locked: false, t: 0, span: 0, by: null, panels: [], def: d, P, rec: M.spout(P.id, d.id), seconds: MELT.run, had: new Set() }))); const me = this;
    for (const g of this.list) for (const name of g.def.panels) { const m = g.P.marker(name); g.panels.push(place.plate(g.P, m, 'spout', g, () => { place.emit('spout:ping', { platform: g.platform, spout: g.id, panel: name, by: 'player', pos: g.P.toWorld(m.pos.clone()) }); this.run(g, 'player'); })); }
    this.api = { list: this.list, get: (id, gid) => me.get(id, gid), run: (id, gid, by = 'script', o) => me.run(me.get(id, gid), by, o), lock(id, gid, on = true) { const g = me.get(id, gid); if (g) g.locked = !!on; }, /** Would a shot do anything? What the lamp says. */ lit: (g) => me.lit(g), clear: () => me.clear() };
  }
  get(id, gid) { return this.list.find((g) => g.platform === id && g.id === gid) ?? null; }
  lit(g) { return !this.dead() && g.state === 'ready' && !g.locked; }
  foot(g) { return this.place.world(g.P, g.def.ring[0], KD, g.def.ring[1]); }
  /** The one that runs over a stone now, or null. */ over(s) { for (const g of this.list) if (g.state === 'running' && g.P === s.P && this.M.hits(g.rec, s.rec)) return g; return null; }

  run(g, by = 'script', { warn = by === 'player' ? MELT.warn : MELT.warnBy, seconds = MELT.run } = {}) {
    if (!g || !this.place.on || this.dead() || g.state !== 'ready' || (g.locked && by !== 'script')) return false; g.state = 'warn'; g.t = g.span = Math.max(0.001, warn); g.seconds = seconds; g.by = by; this.changed();
    this.place.emit('spout:warn', { platform: g.platform, spout: g.id, ring: g.def.ring, time: warn, by, takes: this.M.reach(g.platform, g.id, { stones: [], loads: [] }), pos: this.foot(g) }); return true;
  }
  _say(g, on) { this.place.emit('spout:run', { platform: g.platform, spout: g.id, on, by: g.by, pos: this.foot(g), ring: g.def.ring }); }
  _shut(g) { if (g.state !== 'running') return; this.M.stream(g.rec, false); this._say(g, false); }
  step(dt) {
    for (const g of this.list) {
      if (g.state === 'ready') continue; if (g.state === 'running') this.drench(g); if ((g.t -= dt) > 0) continue;
      if (g.state === 'warn') { g.state = 'running'; g.t = g.span = g.seconds; g.had.clear(); this.M.stream(g.rec, true, g.by); this._say(g, true); } else if (g.state === 'running') { this._shut(g); g.state = 'spent'; g.t = g.span = MELT.again; } else { g.state = 'ready'; g.t = g.span = 0; g.by = null; }
    }
  }
  /** Every one of them shut, for good. */ end() { for (const g of this.list) { this._shut(g); g.state = 'spent'; g.t = Infinity; } this.changed(); }
  clear() { for (const g of this.list) { this.M.stream(g.rec, false); g.state = 'ready'; g.t = g.span = 0; g.by = null; g.locked = false; g.had.clear(); } this.changed(); }
}
