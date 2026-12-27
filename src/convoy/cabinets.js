// The relay cabinets of the arena: when Dispatch lets one breathe (`dispatch:vent`), its louvres swing up and the doors stand ajar, so that the vent it is hit through really is open.
import { damp } from '../core/math.js';
export class Cabinets {
  constructor(ctx, art) { this.ctx = ctx; this.art = art; this.list = []; ctx.events.on('dispatch:vent', ({ name, on }) => { const c = this.list.find((x) => x.name === name); if (c) c.goal = on ? 1 : 0; }); }
  build() { for (const i of [1, 2, 3]) { const get = (k) => ['a', 'b'].map((s) => this.art?.node(`JOINT_relay_${i}_${k}_${s}`)).filter(Boolean), doors = get('door'), vents = get('vent'); if (vents.length) this.list.push({ name: `relay_${i}`, doors, vents, open: 0, goal: 0 }); } }
  update(dt) { if (dt <= 0) return; for (const c of this.list) { if (Math.abs(c.open - c.goal) < 1e-3) continue; c.open = damp(c.open, c.goal, c.goal ? 11 : 6, dt); this._pose(c); } }
  _pose(c) { for (const v of c.vents) v.rotation.z = c.open * 1.25 * (v.userData.side ?? 1); for (const d of c.doors) d.rotation.y = c.open * 0.16 * (d.userData.side ?? 1); }
  reset() { for (const c of this.list) { c.open = c.goal = 0; this._pose(c); } }
}
