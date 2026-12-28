// The town's own hazards and works (train 4, Basin Nine): the ropeway, brine pans, breakable panels, steam bursts, boilers, the whistle. Contract: section 16 of docs/ARCHITECTURE.md.
import { Ropeway } from './ropeway.js'; import { Pans } from './pans.js'; import { Panels } from './panels.js'; import { Bursts } from './bursts.js'; import { Boilers, Whistle } from './boilers.js';
export { Cable } from './cable.js';

export class Town {
  /** vents: the ordinary vents (vents.js). node(id, name): a named node of a section's model, or null. */
  constructor(ctx, vents, node) {
    this.vents = vents; const Ps = ctx.convoy.trainCars(4), get = (id) => Ps.find((P) => P.id === id) ?? null;
    this._ropeway = new Ropeway(ctx, Ps); this._pans = new Pans(ctx, Ps); this._panels = new Panels(ctx, Ps); this._bursts = new Bursts(ctx, vents); this._boilers = new Boilers(ctx, get('works')); this._whistle = new Whistle(ctx, get('square'), (n) => node?.('square', n) ?? null);
    this.ropeway = this._ropeway.api; this.pans = this._pans.api; this.panels = this._panels.api; this.boilers = this._boilers.api; this.whistle = this._whistle.api;
  }
  burst(id, marker, o) { return this._bursts.burst(id, marker, o); }
  build() { for (const k of this._ropeway.kits) this._ropeway._looks(k); this._whistle.build(); this.reset(); }
  /** The buckets themselves move in convoy.onTick; this is their look and everything that stands still. */
  update(dt) { this._ropeway.update(dt); this._pans.update(dt); this._bursts.update(dt); this._boilers.update(dt); this._whistle.update(dt); }
  reset() { this.vents?.setActive('square', false); /* there the grates belong to the boss fight */ this._ropeway.clear(); this._pans.reset(); this._panels.reset(); this._bursts.reset(); this._boilers.reset(); this._whistle.reset(); }
}
