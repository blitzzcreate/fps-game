// The hazards and works of Head Office (train 5): hoists and paternoster, rolling stacks, the boardroom's bays and drawers, the gavel, the blinds. Contract: section 17 of docs/ARCHITECTURE.md; src/stubs/hoists.js and office.js are the plain stand-ins with the same shape.
import { Hoists } from './hoists.js'; import { Stacks } from './stacks.js'; import { Bays } from './bays.js'; import { Drawers } from './drawers.js'; import { Blinds, Gavel } from './gavel.js';
export { doorFor } from './doors.js';

export class Office {
  /** node(id, name): a named node of a hall's model, or null. */
  constructor(ctx, node) {
    const C = ctx.convoy, B = C.get('boardroom'); this.ctx = ctx; this._hoists = new Hoists(ctx, C.trainCars(5)); this._stacks = new Stacks(ctx, C.get('records')); this._bays = new Bays(ctx, B); this._drawers = new Drawers(ctx, B); this._gavel = new Gavel(ctx, B, (n) => node?.('boardroom', n) ?? null); this._blinds = new Blinds(ctx);
    this.hoists = this._hoists.api; this.stacks = this._stacks.api; this.bays = this._bays.api; this.drawers = this._drawers.api; this.gavel = this._gavel.api; this.blinds = this._blinds.api;
    // Everything solid moves here: inside the core's own step, before the player does.
    C.onTick((dt) => { if (C.train !== 5 || !(dt > 0)) return; this._hoists.step(dt); this._stacks.step(dt); this._bays.step(dt); this._drawers.step(dt); }); ctx.events.on('convoy:train', () => this.reset());
  }
  build() { this._hoists.build(); this._gavel.build(); this.reset(); }
  update(dt) { this._hoists.update(dt); this._gavel.update(dt); this._blinds.update(dt); }
  reset() { this._hoists.clear(); this._stacks.reset(); this._bays.reset(); this._drawers.reset(); this._gavel.reset(); this._blinds.reset(); }
}
