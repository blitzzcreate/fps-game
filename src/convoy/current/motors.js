// What hangs on a bar: shutters that go up and a walkway that runs out while it is live and for a while after. They never shut on anybody.
import { Vector3 } from 'three'; import { VOLT } from '../../world/layout.js';
const _l = new Vector3(), _w = new Vector3();

export class Motors {
  constructor(ctx, place, bars) {
    this.ctx = ctx; this.place = place;
    /** state: 'shut' | 'opening' | 'open' | 'shutting'; t: seconds it still runs; k: how far it has come, 0..1. */
    this.list = place.Ps.flatMap((P) => P.def.motors.map((d) => { const c = P.collider(d.collider); return { id: d.id, platform: P.id, bar: d.bar, kind: d.kind, state: 'shut', t: 0, k: 0, collider: c, def: d, P, /** Height of its middle when shut. */ home: c.center.y, b: bars.get(P.id, d.bar) }; }));
    const me = this; this.api = { list: this.list, get: (id, mid) => me.get(id, mid), /** Without its bar, for so long. */ run(id, mid, seconds = VOLT.run) { const m = me.get(id, mid); if (!m || !place.on) return false; m.t = Math.max(m.t, seconds); return true; }, clear: () => me.clear() };
  }
  get(id, mid) { return this.list.find((m) => m.platform === id && m.id === mid) ?? null; }
  _pose(m) { const c = m.collider, up = m.kind === 'shutter'; if (up) c.center.y = m.home + c.half.y * 2 * m.k; c.enabled = up ? m.k < 1 : m.k >= 1; c.refresh(); }
  /** Is anybody in the way of it, or on it? */
  _taken(m) {
    const c = m.collider, up = m.kind === 'shutter', x = c.half.x + 0.5, z = c.half.z + 0.6, y0 = (up ? m.home - c.half.y : c.center.y) - 0.5, y1 = up ? m.home + c.half.y - 0.3 : c.center.y + 1.3; const is = (p) => { m.P.toLocal(p, _l); return Math.abs(_l.x - c.center.x) < x && Math.abs(_l.z - c.center.z) < z && _l.y > y0 && _l.y < y1; };
    if (this.ctx.player?.body && is(this.ctx.player.body.pos)) return true; for (const e of this.ctx.enemies?.list ?? []) if (e.alive && e.root && e.platform === m.P && is(e.root.getWorldPosition(_w))) return true; return false;
  }
  _tell(m, on) { this.place.emit('motor:run', { platform: m.platform, motor: m.id, kind: m.kind, on, pos: m.P.toWorld(new Vector3().copy(m.collider.center).setY(m.home)) }); }
  step(dt) {
    for (const m of this.list) {
      if (m.b.state === 'live') m.t = VOLT.run; else if (m.t > 0) m.t = Math.max(0, m.t - dt); const go = m.t > 0;
      if (go && (m.state === 'shut' || m.state === 'shutting')) { m.state = 'opening'; this._tell(m, true); } else if (!go && m.state === 'open' && !this._taken(m)) { m.state = 'shutting'; this._tell(m, false); } else if (m.state === 'shutting' && this._taken(m)) m.state = 'opening';
      if (m.state === 'opening') { m.k = Math.min(1, m.k + dt / VOLT.shift); if (m.k >= 1) m.state = 'open'; this._pose(m); } else if (m.state === 'shutting') { m.k = Math.max(0, m.k - dt / VOLT.shift); if (m.k <= 0) m.state = 'shut'; this._pose(m); }
    }
  }
  clear() { for (const m of this.list) { m.t = m.k = 0; m.state = 'shut'; this._pose(m); } }
}
