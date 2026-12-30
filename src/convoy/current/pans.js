// The pans: brine that runs in, goes live, boils off and soaks away. The core (src/core/current.js) knows what a body in one has to expect; here is when a pan is what. Everything changes in step(), which convoy.onTick() calls before the player moves.
import { VOLT } from '../../world/layout.js';

export class Pans {
  constructor(ctx, place) {
    this.ctx = ctx; this.place = place; this.raining = false; const I = (this.I = ctx.physics.current);
    /** state: 'dry' | 'wet' | 'flooding' | 'live' | 'draining'; t: seconds left of it (wet: 0 is for good); idle: seconds until its own drain or the rain fills a dry one; seconds: how long it will be wet once the flood is across; from: where that comes from, [x, z] of a standpipe or null (the drain, the sky). */
    this.list = place.Ps.flatMap((P) => P.def.pans.map((d) => ({ id: d.id, platform: P.id, state: d.rest, t: 0, idle: 0, seconds: 0, held: false, by: null, from: null, /** Of those standing, the ones that stand in it. */ pillars: [], def: d, P, rec: I.pan(P.id, d.id) })));
    this.byRec = new Map(this.list.map((p) => [p.rec, p])); /** Everything is at earth: nothing fills any more. */ this.dead = () => false; /** Told at every change: whoever keeps a list of dangers. */ this.changed = () => {};
  }
  get(id, pid) { return this.list.find((p) => p.platform === id && p.id === pid) ?? null; }
  _open(p) { return this.raining && !p.def.roof; }
  /** Does it stay wet by itself? */ _stays(p) { return p.held || p.def.rest === 'wet' || this._open(p); }
  /** Seconds until a dry one is filled again: 0 is never. */ _fills(p) { return p.held || this.dead() ? 0 : this._open(p) ? VOLT.rain : p.def.rest === 'wet' ? VOLT.rest : 0; }
  middle(p) { const [x0, z0, x1, z1] = p.def.box; return this.place.world(p.P, (x0 + x1) / 2, p.def.y, (z0 + z1) / 2); }
  _arrive(p, state) { p.state = state; this.I.set(p.rec, state, p.by); this.changed(); this.place.emit('pan:state', { platform: p.platform, pan: p.id, state, by: p.by }); }
  _live(p, on, by) { this.place.emit('pan:live', { platform: p.platform, pan: p.id, on, by, pos: this.middle(p), rect: p.def.box }); }

  /** The current has come to it (Run). */
  take(p, by) { p.state = 'live'; p.t = VOLT.live; p.by = by; this.I.set(p.rec, 'live', by); this.changed(); this._live(p, true, by); }
  /** At once. */
  dry(p, by, idle = this._fills(p)) { const was = p.state; p.by = by; p.t = 0; p.idle = idle; if (was === 'live') this._live(p, false, by); if (was !== 'dry') this._arrive(p, 'dry'); }
  /** Brine runs in, or what is in it lasts a while longer. */
  wet(p, by, seconds = VOLT.wet, from = null) {
    if (p.state === 'live') return false; p.by = by; p.idle = 0; p.seconds = seconds; if (p.state === 'flooding') return true;
    if (p.state !== 'dry') { p.state = 'wet'; p.t = this._stays(p) ? 0 : seconds; return true; } p.state = 'flooding'; p.t = VOLT.flood; p.from = from; return true;
  }
  /** 'wet' runs in as from a standpipe and stays for `seconds`; 'dry' is at once, for `seconds` before its own drain fills it again (if it rests wet). */
  set(p, to, { seconds, by = 'script' } = {}) { if (!p || !this.place.on || this.dead()) return false; if (to === 'wet') return this.wet(p, by, seconds ?? VOLT.wet); this.dry(p, by); if (seconds !== undefined && p.idle > 0) p.idle = seconds; return true; }
  /** It stays as it is (what is live still goes dry). */
  hold(p, on = true) { if (!p) return; p.held = !!on; if (!on && p.state === 'dry') p.idle = this._fills(p); }
  /** Every pan that is not under a roof is wet, and comes back wet. */
  rain(on = true) {
    this.raining = !!on; if (!this.place.on || this.dead()) return;
    for (const p of this.list) { if (p.def.roof || p.held) continue; if (!this.raining) { if (p.state === 'dry') p.idle = this._fills(p); } else if (p.state === 'dry') this.wet(p, 'rain'); else if (p.state !== 'live' && p.state !== 'flooding') { p.state = 'wet'; p.t = 0; } }
  }
  /** The main switch: all of them dry, and so they stay. */
  earth() { for (const p of this.list) { p.held = true; this.dry(p, 'script', 0); } }

  step(dt) { for (const p of this.list) this._tick(p, dt); }
  _tick(p, dt) {
    if (p.state === 'dry') { if (p.idle > 0 && !p.held && (p.idle -= dt) <= 0) this.wet(p, 'rest'); return; }
    if (p.state === 'wet') { if (p.held) return; if (p.t <= 0) { /* nothing keeps it wet any more: the rain has stopped, somebody has let go */ if (!this._stays(p)) p.t = VOLT.wet; return; } }
    if ((p.t -= dt) > 0) return;
    if (p.state === 'flooding') { p.t = this._stays(p) ? 0 : p.seconds; this._arrive(p, 'wet'); } else if (p.state === 'live') this.dry(p, p.by); else if (this._stays(p)) { p.state = 'wet'; p.t = 0; } else if (p.state === 'wet') { p.state = 'draining'; p.t = VOLT.soak; } else this.dry(p, p.by);
  }
  /** Everything back as it rests, at once, and the rain over. */
  clear() { this.raining = false; for (const p of this.list) { p.held = false; p.t = p.idle = p.seconds = 0; p.by = p.from = null; p.state = p.def.rest; this.I.set(p.rec, p.def.rest); } this.changed(); }
}
