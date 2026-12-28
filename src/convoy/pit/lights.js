// The lighting mains: one a district, thrown at a box where there is one. Only a word and a number here: the art and the renderer make the light.
import { Vector3 } from 'three'; const NEAR = 5 /* m round a lamp that burns by itself */;
export class Lights {
  constructor(ctx, place) {
    this.place = place; this.mains = place.Ps.map((P) => ({ platform: P.id, on: P.def.main.on, /** 0..1, follows `on` in the seconds given. */ level: +P.def.main.on, rate: 0, P })); this.glow = new Map(place.Ps.map((P) => [P.id, P.markersOf('light').map((m) => ({ pos: P.toWorld(m.pos, new Vector3()), on: true, own: !!m.own }))]));
    for (const m of this.mains) if (m.P.def.main.box) { const c = m.P.collider('main_box').center; place.use({ label: () => (m.on ? 'Lights off' : 'Lights on'), pos: (o) => m.P.toWorld(c, o), radius: 2.4, hold: 0.6, enabled: () => place.on && m.P.enabled, onUse: () => this.set(m.platform, !m.on, 0.6, 'player') }); }
    const me = this; this.api = { mains: this.mains, set: (id, on, seconds, by) => me.set(id, on, seconds, by), lit: (p) => me.lit(p), lamps: (id) => me.lamps(id), reset: () => me.reset() };
  }
  main(id) { return this.mains.find((m) => m.platform === id) ?? null; }
  set(id, on, seconds = 0.6, by = 'script') { const m = this.main(id); if (!m || m.on === !!on) return false; m.on = !!on; m.rate = seconds > 0 ? 1 / seconds : 0; if (!m.rate) m.level = +m.on; this.place.emit('lights:set', { platform: id, on: m.on, by, seconds }); return true; }
  lit(p) { const P = this.place.district(p); return !!P && (this.main(P.id).on || this.glow.get(P.id).some((l) => l.own && l.pos.distanceTo(p) < NEAR)); }
  lamps(id) { const m = this.main(id), l = this.glow.get(id) ?? []; for (const x of l) x.on = x.own || m.on; return l; }
  update(dt) { for (const m of this.mains) { const d = +m.on - m.level; if (d) m.level = Math.abs(d) <= m.rate * dt ? +m.on : m.level + Math.sign(d) * m.rate * dt; } }
  reset() { for (const m of this.mains) { m.on = m.P.def.main.on; m.level = +m.on; m.rate = 0; } }
}
