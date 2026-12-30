// The standpipes: a shot, the wheel goes round, and brine runs across the pan.
import { SD, VOLT } from '../../world/layout.js';
const full = (p) => p.state !== 'dry' && p.state !== 'draining';

export class Pipes {
  constructor(ctx, place, pans) {
    this.place = place; this.pans = pans; this.dead = () => false;
    this.list = place.Ps.flatMap((P) => P.def.pipes.map((d) => ({ id: d.id, platform: P.id, pan: d.pan, /** ready, warn, running, spent */ state: 'ready', locked: false, t: 0, span: 0, by: null, panels: [], def: d, P, p: pans.get(P.id, d.pan) })));
    for (const w of this.list) for (const name of w.def.panels) { const m = w.P.marker(name); w.panels.push(place.plate(w.P, m, 'pipe', w, () => { place.emit('pipe:ping', { platform: w.platform, pipe: w.id, panel: name, by: 'player', pos: w.P.toWorld(m.pos.clone()) }); this.open(w, 'player'); })); }
    const me = this; this.api = {
      list: this.list, get: (id, wid) => me.get(id, wid), open: (id, wid, by = 'script', { warn } = {}) => me.open(me.get(id, wid), by, warn), lock(id, wid, on = true) { const w = me.get(id, wid); if (w) w.locked = !!on; },
      /** Would a shot do anything? What the lamp says. */ lit: (w) => me.lit(w), clear: () => me.clear(),
    };
  }
  get(id, wid) { return this.list.find((w) => w.platform === id && w.id === wid) ?? null; }
  lit(w) { return !this.dead() && !w.locked && !w.p.held && w.state === 'ready'; }
  open(w, by, warn = by === 'player' ? VOLT.warn : VOLT.warnBy) { if (!w || !this.place.on || this.dead() || w.state === 'warn' || w.state === 'running' || w.p.held || full(w.p) || (w.locked && by !== 'script')) return false; w.state = 'warn'; w.t = w.span = Math.max(0.001, warn); w.by = by; return true; }
  step(dt) {
    for (const w of this.list) {
      if (w.state === 'warn') {
        if ((w.t -= dt) > 0) continue; w.t = 0; const [x, z] = w.def.at; if (!this.pans.wet(w.p, w.by, VOLT.wet, w.def.at)) { w.state = 'spent'; continue; }
        w.state = 'running'; this.place.emit('pipe:run', { platform: w.platform, pipe: w.id, pan: w.pan, by: w.by, pos: this.place.world(w.P, x, SD, z), time: VOLT.flood });
      } else if (w.p.state !== 'flooding' || w.state !== 'running') w.state = full(w.p) ? 'spent' : 'ready';
    }
  }
  clear() { for (const w of this.list) { w.t = w.span = 0; w.by = null; w.locked = false; w.state = full(w.p) ? 'spent' : 'ready'; } }
}
