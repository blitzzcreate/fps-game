// Moving air (part seven, section 19 of docs/ARCHITECTURE.md): gusts across the back of the ship, jets out of a gas cell, risers. A draught is a box on a platform and a direction; whoever runs it writes `speed` (m/s, 0 = still) from convoy.onTick().
// The player is pushed through moveBody (body.push), robots ask at() or in() themselves. Something solid close upwind holds it off: that is what rails, cowls and windbreaks are for.
import { Vector3 } from 'three';
const _l = new Vector3(), _o = new Vector3(), _d = new Vector3();

export class Draughts {
  constructor(physics) { this.physics = physics; /** [{name, kind, platform, x0, z0, x1, z1, y0, y1, dir, speed, reach, by}] */ this.list = []; }
  /**
   * o: {name, kind: 'gust' | 'jet' | 'riser', platform (Platform), rect: [x0, z0, x1, z1], y0, y1, dir: [x, y, z] (unit, platform space), reach (metres upwind that are looked at for shelter)}. Returns the draught; write its `speed`.
   */
  add({ name = '', kind = 'gust', platform, rect, y0, y1, dir, reach = 2.6 }) { const d = { name, kind, platform, x0: rect[0], z0: rect[1], x1: rect[2], z1: rect[3], y0, y1, dir: new Vector3(...dir), speed: 0, reach, /** Who let it loose: 'player', 'enemy', 'script', 'wind'. Whoever is blown overboard by it is theirs. */ by: null }; this.list.push(d); return d; }
  remove(d) { const i = this.list.indexOf(d); if (i >= 0) this.list.splice(i, 1); }
  /** Nothing blows any more (a reset, a change of train). */
  still() { for (const d of this.list) d.speed = 0; }
  _in(d, l, pad = 0) { return l.x > d.x0 - pad && l.x < d.x1 + pad && l.z > d.z0 - pad && l.z < d.z1 + pad && l.y > d.y0 && l.y < d.y1; }
  /** The lane a world point (feet) lies in, whether it blows or not, or null. pad: metres round it. */
  lane(p, pad = 0) { for (const d of this.list) if (d.platform.enabled && this._in(d, d.platform.toLocal(p, _l), pad)) return d; return null; }
  /** Is somebody whose feet are at p and who is `height` tall sheltered from d? A ray from the chest, upwind. */
  sheltered(d, p, height) { if (d.dir.y > 0.5) return false; d.platform.dirToWorld(d.dir, _d).negate(); _o.copy(p); _o.y += height * 0.62; let reach = d.reach; if (d.kind === 'jet') { /* a jet is held off by anything between here and the valve */ const l = d.platform.toLocal(p, _l); reach = Math.max(0.1, d.dir.x > 0.5 ? l.x - d.x0 : d.dir.x < -0.5 ? d.x1 - l.x : d.dir.z > 0.5 ? l.z - d.z0 : d.z1 - l.z); } return !!this.physics.raycast(_o, _d, reach, { solidOnly: true, salt: false }); }
  /** What blows at a body: writes the push (world, m/s, level) to out and returns {lift (m/s upwards, 0 if none), by: the strongest draught or null}. */
  at(p, height, out) {
    out.set(0, 0, 0); let lift = 0, by = null; for (const d of this.list) {
      if (!d.speed || !d.platform.enabled || !this._in(d, d.platform.toLocal(p, _l)) || this.sheltered(d, p, height)) continue; if (!by || d.speed > by.speed) by = d; if (d.dir.y > 0.5) { lift = Math.max(lift, d.speed); continue; } out.addScaledVector(d.platform.dirToWorld(d.dir, _d), d.speed);
    } _r.lift = lift; _r.by = by; return _r;
  }
}
const _r = { lift: 0, by: null };
