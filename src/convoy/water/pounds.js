// The pounds of the Cut: how high the water stands in each, what floats on it, and the way back to its rest.
import { Vector3 } from 'three'; import { ease } from '../../core/math.js'; import { LOCK } from '../../world/layout.js';
/** Seconds until a wall that was under water has dried. */ const DRY = 40;

export class Pounds {
  constructor(ctx, place) {
    this.ctx = ctx; this.place = place; const W = ctx.physics.waters; /** Called whenever something changes that a robot might want to know (gates.js). */ this.changed = () => {};
    /** level: height of the surface on the platform; t: seconds left of a move; idle: seconds until it goes back to its rest by itself; wet: the walls are wet up to here, damp: how much (1 just now, 0 dry). */
    this.list = place.Ps.flatMap((P) => P.def.pounds.map((d) => ({ id: d.id, platform: P.id, /** high, low, falling, rising */ state: d.rest, level: d[d.rest], t: 0, held: false, by: null, idle: 0, floats: d.floats, P, def: d, from: 0, to: 0, span: 0, wet: d[d.rest], damp: 1, leaves: [], water: W.add({ name: `${P.id}/${d.id}`, pound: d.id, platform: P, rects: [d.box, d.culvert, d.channel].filter(Boolean), bed: d.bed, level: d[d.rest] }) })));
    const me = this; this.api = {
      list: this.list, get: (id, pid) => me.get(id, pid), set(id, pid, to, { seconds = LOCK.move, by = 'script' } = {}) { const p = me.get(id, pid); return !!p && place.on && me.move(p, to, seconds, by); },
      /** It stays as it is. */ hold(id, pid, on = true) { const p = me.get(id, pid); if (p) { p.held = on; p.idle = LOCK.rest; } }, clear: () => me.clear(),
    };
  }
  get(id, pid) { return this.list.find((p) => p.platform === id && p.id === pid) ?? null; }
  /** Where it is, or is on its way to. */
  static side(p) { return p.state === 'high' || p.state === 'rising' ? 'high' : 'low'; }
  _put(p, y) { p.level = p.water.level = y; }

  /** Send it up or down. False if it is there already, or cannot (the reach never runs out). */
  move(p, to, seconds, by) {
    if (p.def.reach && to === 'low') return false; if (Pounds.side(p) === to) { p.idle = LOCK.rest; return false; }
    p.from = p.level; p.to = p.def[to]; p.span = p.t = Math.max(0.05, seconds); p.state = to === 'high' ? 'rising' : 'falling'; p.by = by; p.idle = LOCK.rest; this.changed();
    this.place.emit('pound:move', { platform: p.platform, pound: p.id, to, time: p.t, by }); if (to === 'high') this._tell(p, 'barge:float'); return true;
  }
  _tell(p, name) { for (const f of p.floats) this.place.emit(name, { barge: f.id, pos: this.ctx.convoy.get(f.id).position.clone() }); }
  /** Its barges at its height. put: at once, else they are moved and carry whoever stands on them. */
  float(p, put = false) { const C = this.ctx.convoy, o = p.P.position; for (const f of p.floats) { const y = o.y + p.level + LOCK.free, z = o.z + f.z; put ? C.put(f.id, f.x, y, z, { ry: (f.ry * Math.PI) / 180 }) : C.move(f.id, f.x, y, z); } }

  step(p, dt) {
    if (p.t > 0) { p.t = Math.max(0, p.t - dt); this._put(p, p.t > 0 ? p.from + (p.to - p.from) * ease.inOutQuad(1 - p.t / p.span) : p.to); if (p.t <= 0) { p.state = p.state === 'rising' ? 'high' : 'low'; this.changed(); this.place.emit('pound:level', { platform: p.platform, pound: p.id, state: p.state }); if (p.state === 'low') this._tell(p, 'barge:ground'); } }
    else if (p.state !== p.def.rest && !p.held && (p.idle -= dt) <= 0) { if (this._inWay(p)) p.idle = 0.5; else this.move(p, p.def.rest, LOCK.settle, 'rest'); }
    if (p.level >= p.wet) { p.wet = p.level; p.damp = 1; } else if ((p.damp = Math.max(0, p.damp - dt / DRY)) <= 0) p.wet = p.level; this.float(p);
  }
  /** Is the player where water would shut them in: in the culvert, or in a gateway whose leaf has to shut first? */
  _inWay(p) { const { culvert: c, bed, roof } = p.def; return (!!c && this.place.within(p.P, c, 0.1, bed - 0.5, roof)) || p.leaves.some((l) => l.isOpen && l.occupied()); }
  /** Everything back at its rest at once. */
  clear() { for (const p of this.list) { p.held = false; p.state = p.def.rest; this._put(p, p.def[p.state]); p.t = p.idle = 0; p.by = null; p.wet = p.level; p.damp = 1; } this.changed(); }
}

/** A leaf in a gateway: solid while it is shut. It opens when the pounds behind it are down, or while the race of its gate runs, and it never shuts on anybody. */
export class Leaf {
  constructor(place, pounds, P, d) { const c = P.collider(d.id), { min, max } = c.aabb; Object.assign(this, { id: d.id, platform: P.id, P, def: d, c, place, isOpen: false, /** Held open (the capstan). */ forced: false, box: [min.x, min.z, max.x, max.z], y0: min.y, y1: max.y, needs: (d.pounds ?? []).map((n) => pounds.get(P.id, n)) }); for (const p of this.needs) p.leaves.push(this); }
  occupied() { return this.place.within(this.P, this.box, 0.5, this.y0 - 1.7, this.y1); }
  /** gate: the gate it hangs in, or null. */
  step(gate) { const want = this.forced || (this.def.open === 'low' ? this.needs.every((p) => p.state === 'low') : this.def.open === 'race' && gate?.state === 'running'); if (want === this.isOpen) return; if (!want && this.occupied()) this.place.aside(this.P, this.box); this._set(want); }
  _set(open) { this.isOpen = open; this.c.enabled = !open; }
  clear() { this.forced = false; this._set(false); }
}
