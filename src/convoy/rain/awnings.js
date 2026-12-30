// The awnings: lead cloth on a roller. A shot on a square plate and it runs out, keeps what is under it dry for a while, and rolls itself up again; the Crown and the masons tear it, and so does whatever falls through it.
import { MELT } from '../../world/layout.js';

export class Awnings {
  constructor(ctx, place) {
    this.ctx = ctx; this.place = place; const M = (this.M = ctx.physics.melt); this.changed = () => {};
    /** t of span: seconds left of the state; torn: it is spent because somebody tore it. */
    this.list = place.Ps.flatMap((P) => P.def.awnings.map((d) => ({ id: d.id, platform: P.id, /** in, warn, out, spent */ state: 'in', t: 0, span: 0, by: null, panels: [], def: d, P, rec: M.awning(P.id, d.id), seconds: MELT.awning, torn: false }))); const me = this;
    for (const a of this.list) for (const name of a.def.panels) { const m = a.P.marker(name); a.panels.push(place.plate(a.P, m, 'awning', a, () => { place.emit('awning:ping', { platform: a.platform, awning: a.id, panel: name, by: 'player', pos: a.P.toWorld(m.pos.clone()) }); this.drop(a, 'player'); })); }
    this.api = { list: this.list, get: (id, aid) => me.get(id, aid), drop: (id, aid, by = 'script', o) => me.drop(me.get(id, aid), by, o), tear: (id, aid) => me.tear(me.get(id, aid)), lit: (a) => a.state === 'in', clear: () => me.clear() };
  }
  get(id, aid) { return this.list.find((a) => a.platform === id && a.id === aid) ?? null; }
  _pos(a) { const [x0, z0, x1, z1] = a.def.box; return this.place.world(a.P, (x0 + x1) / 2, a.def.y, (z0 + z1) / 2); }
  _cloth(a, on) { this.M.out(a.rec, on, a.by); this.changed(); this.place.emit('awning:out', { platform: a.platform, awning: a.id, on, by: a.by, pos: this._pos(a), rect: a.def.box }); }
  drop(a, by = 'script', { warn = by === 'player' ? MELT.warn : MELT.warnBy, seconds = MELT.awning } = {}) { if (!a || !this.place.on || a.state !== 'in') return false; a.state = 'warn'; a.t = a.span = Math.max(0.001, warn); a.seconds = seconds; a.by = by; a.torn = false; return true; }
  tear(a) { if (!a || (a.state !== 'out' && a.state !== 'warn')) return false; if (a.state === 'out') this._cloth(a, false); a.state = 'spent'; a.t = a.span = MELT.awningAgain; a.torn = true; this.place.emit('awning:tear', { platform: a.platform, awning: a.id, pos: this._pos(a), rect: a.def.box }); return true; }
  step(dt) {
    for (const a of this.list) {
      if (a.state === 'in' || (a.t -= dt) > 0) continue; if (a.state === 'warn') { a.state = 'out'; a.t = a.span = a.seconds; this._cloth(a, true); } else if (a.state === 'out') { this._cloth(a, false); a.state = 'spent'; a.t = a.span = MELT.awningAgain; a.torn = false; } else { a.state = 'in'; a.t = a.span = 0; a.by = null; }
    }
  }
  /** What comes down from y0 to y1 at (x, z) goes through whatever is out there. */
  through(P, x, z, y0, y1) { for (const a of this.list) { const [ax, az, bx, bz] = a.def.box; if (a.P === P && a.state === 'out' && a.def.y < y0 && a.def.y >= y1 && x > ax && x < bx && z > az && z < bz) this.tear(a); } }
  clear() { for (const a of this.list) { this.M.out(a.rec, false); a.state = 'in'; a.t = a.span = 0; a.by = null; a.torn = false; } this.changed(); }
}
