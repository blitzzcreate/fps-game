// The loads: a bell or a saint of granite that hangs or stands on a corbel of salt. The corbel goes, it creaks, it comes down on whoever is under it, lies there as cover, and is winched up again once somebody has laid its corbel.
import { Vector3 } from 'three'; import { KD, MELT } from '../../world/layout.js';
const DOWN = new Vector3(0, -1, 0), _l = new Vector3(), /** m/s2: they are heavy, and they mean it. */ G = 20;

export class Loads {
  /** stones, awnings, crew: the rules of those. */
  constructor(ctx, place, stones, awnings, crew) {
    Object.assign(this, { ctx, place, awnings, crew }); /** state: hung, warn, falling, down. v: how fast it comes; s: its corbel. */
    this.list = place.Ps.flatMap((P) => P.def.loads.map((d) => ({ id: d.id, platform: P.id, state: 'hung', t: 0, v: 0, by: null, def: d, P, collider: P.collider(`load_${d.id}`), s: stones.get(P.id, d.corbel) }))); const me = this; stones.laid = (id) => { for (const l of this.list) if (!id || l.platform === id) this.hang(l); };
    this.api = { list: this.list, get: (id, lid) => me.get(id, lid), /** Without its corbel: it comes down as if that had gone. */ drop: (id, lid, by = 'script') => { const l = me.get(id, lid); if (!l || !place.on || l.state !== 'hung') return false; me._warn(l, by); return true; }, clear: () => { for (const l of me.list) me.hang(l); } };
  }
  get(id, lid) { return this.list.find((l) => l.platform === id && l.id === lid) ?? null; }
  _under(l) { return this.place.world(l.P, l.def.ring[0], KD, l.def.ring[1]); }
  _put(l, y, solid) { const c = l.collider; c.center.y = y; c.enabled = solid; c.refresh(); }
  _floor(l) { return KD + l.def.size[1] / 2; }
  hang(l) { l.state = 'hung'; l.t = l.v = 0; l.by = null; this._put(l, l.def.at[1], true); }
  _warn(l, by) { l.state = 'warn'; l.t = MELT.hang; l.by = by; this.place.emit('load:warn', { platform: l.platform, load: l.id, time: MELT.hang, by, pos: this._under(l), ring: l.def.ring }); }
  _land(l) {
    const { ctx, place } = this, [x, z, r] = l.def.ring, pos = this._under(l); l.state = 'down'; l.t = MELT.down; this._put(l, this._floor(l), false); place.emit('load:land', { platform: l.platform, load: l.id, by: l.by, pos }); const p = ctx.player, q = place.player(l.P);
    if (p?.alive && Math.hypot(q.x - x, q.z - z) < r && q.y > KD - 0.5 && q.y < KD + 2.5) p.damage(MELT.load, { amount: MELT.load, type: 'load', weapon: 'load', by: l.by, on: l.id, team: 'neutral', source: 'load', point: pos.clone(), dir: DOWN.clone(), zone: 'body' });
    place.each(l.P, (e, at) => { l.P.toLocal(at, _l); if (Math.hypot(_l.x - x, _l.z - z) < r && Math.abs(_l.y - KD) < 1) this.crew.hit(e, MELT.loadRobots, 'load', l.by, at); });
  }
  /** Nobody is where it lies: from now on it is solid. */
  _clear(l) { const { half: h, center: k } = l.collider; return !this.place.busy(l.P, [k.x - h.x, KD - 1, k.z - h.z, k.x + h.x, k.y + h.y, k.z + h.z], 0.4); }
  step(dt) {
    for (const l of this.list) {
      if (l.state === 'hung') { if (l.s.stage === 'gone') this._warn(l, l.s.rec.by); continue; }
      if (l.state === 'warn') { if ((l.t -= dt) > 0) continue; l.state = 'falling'; l.v = 0; this._put(l, l.def.at[1], false); this.place.emit('load:fall', { platform: l.platform, load: l.id, by: l.by, pos: this.place.world(l.P, ...l.def.at) }); continue; }
      if (l.state === 'falling') { l.v += G * dt; const y0 = l.collider.center.y, y = y0 - l.v * dt; this.awnings.through(l.P, l.def.ring[0], l.def.ring[1], y0, y - l.def.size[1] / 2); if (y > this._floor(l)) this._put(l, y, false); else this._land(l); continue; }
      if (!l.collider.enabled && this._clear(l)) l.collider.enabled = true; if (l.t > 0) l.t -= dt; else if (l.s.stage === 'whole') this.hang(l);
    }
  }
}
