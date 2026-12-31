// The coils and their clock: off, warn, on, spent; what a round plate and a square one do to them. Everything goes through ctx.physics.magnet, and only here and from convoy.onTick(), before the player moves: what a shot does, which steel is a floor and what holds the player there is the core's business.
import { Vector3 } from 'three'; import { MAGNET } from '../../world/layout.js';
/** Pellets of one shot are one ring of the plate, seconds. */ const RING = 0.05;

export class Coils {
  /** on: what the others have to do with it: warn(c), start(c), calm(c) (it was cut before it came on), release(c), step(c, dt) (while it is on), changed(). */
  constructor(ctx, place, on) {
    this.ctx = ctx; this.place = place; this.on = on; this.M = ctx.physics.magnet;
    this.list = place.Ps.flatMap((P) => P.def.coils.map((d) => ({ id: d.id, platform: P.id, state: 'off', locked: false, /** Seconds left of the state. */ t: 0, by: null, panels: [], cuts: [], def: d, P, rec: this.M.coil(P.id, d.id), /** The box of what it has dropped. */ heap: P.collider(`heap_${d.id}`), /** Seconds of this run, and of the state it is in. */ seconds: MAGNET.on, span: 0, /** Has it been cut dead, and not just gone off by itself? */ dead: false, /** On, and about to let go. */ blink: false })));
    this.byId = new Map(this.list.map((c) => [`${c.platform}/${c.id}`, c])); this._rung = new Map(); let now = 0; this.tick = (dt) => { now += dt; };
    const api = (this.api = { list: this.list, get: (id, n) => this.get(id, n), fire: (id, n, by, o) => this.fire(id, n, by, o), cut: (id, n, by) => this.cut(id, n, by), /** Its plates do not answer the player. */ lock: (id, n, v = true) => { const c = this.get(id, n); if (c) c.locked = !!v; }, /** Would a shot at a plate do anything? */ lit: (c, plate = 'coil') => !c.locked && (plate === 'cut' ? c.state === 'on' || c.state === 'warn' : c.state === 'off'), clear: () => this.clear() });
    for (const c of this.list) for (const [names, plate, into] of [[c.def.panels, 'coil', c.panels], [c.def.cuts, 'cut', c.cuts]]) for (const n of names) {
      const m = c.P.marker(n); into.push(place.plate(c.P, m, plate, c, () => { if (api.lit(c, plate) || now - (this._rung.get(m) ?? -9) >= RING) { this._rung.set(m, now); place.emit('coil:ping', { platform: c.platform, coil: c.id, plate, panel: n, by: 'player', pos: place.world(c.P, ...m.pos.toArray()) }); } if (!api.lit(c, plate)) return; plate === 'coil' ? this.fire(c.platform, c.id, 'player') : this.cut(c.platform, c.id, 'player'); }));
    }
  }
  get(id, n) { return this.byId.get(`${id}/${n}`) ?? null; }
  _state(c, s, t = 0) { c.state = s; c.t = c.span = t; c.blink = false; this.M.set(c.rec, s, c.by); }
  _say(c, on) { this.place.emit('coil:on', { platform: c.platform, coil: c.id, on, by: c.by, pos: c.rec.pos.clone() }); }
  _plates(c, on) { for (const q of c.rec.plating) { const b = q.def.box; this.place.emit('plating:on', { platform: c.platform, plating: q.plating, on, pos: this.place.world(c.P, (b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2) }); } }

  /** Switch one on: after `warn` seconds, for `seconds`. False if it does not answer now. */
  fire(id, n, by = 'script', { warn = by === 'player' ? MAGNET.warn : MAGNET.warnBy, seconds = MAGNET.on } = {}) {
    const c = this.get(id, n); if (!c || !this.place.on || c.state !== 'off' || (c.locked && by === 'player')) return false; c.by = by; c.seconds = seconds; this._state(c, 'warn', Math.max(1e-3, warn)); this.on.warn(c);
    this.place.emit('coil:warn', { platform: id, coil: n, time: warn, by, takes: this.M.reachOf(id, n, { scrap: [], lane: [], plating: [] }), pos: c.rec.pos.clone() }); this.on.changed(); return true;
  }
  /** Cut one dead, at once: whatever it holds falls where it is. */
  cut(id, n, by = 'script') {
    const c = this.get(id, n); if (!c || !this.place.on || c.dead || (c.locked && by === 'player')) return false; const was = c.state; c.by = by; c.dead = true; this._state(c, 'spent', MAGNET.cut);
    if (was === 'on') { this._plates(c, false); this.on.release(c); this._say(c, false); } else if (was === 'warn') this.on.calm(c); this.place.emit('coil:cut', { platform: id, coil: n, by, pos: c.rec.pos.clone() }); this.on.changed(); return true;
  }
  step(dt) {
    this.tick(dt); for (const c of this.list) {
      if (c.state === 'off') continue; if (c.state === 'on') this.on.step(c, dt); c.t -= dt; if (c.state === 'on' && !c.blink && c.t <= MAGNET.blink && c.seconds > MAGNET.blink) { c.blink = true; this.place.emit('coil:blink', { platform: c.platform, coil: c.id, time: Math.max(0, c.t), by: c.by, plating: c.rec.plating.map((q) => q.plating), pos: c.rec.pos.clone() }); } if (c.t > 0) continue;
      if (c.state === 'warn') { this._state(c, 'on', c.seconds); this._say(c, true); this._plates(c, true); this.on.start(c); }
      else if (c.state === 'on') { this._state(c, 'spent', MAGNET.again); c.dead = false; this._plates(c, false); this.on.release(c); this._say(c, false); }
      else { c.by = null; c.dead = false; this._state(c, 'off'); }
    }
  }
  clear() { for (const c of this.list) { c.by = null; c.locked = c.dead = false; this._state(c, 'off'); } this._rung.clear(); }
}
