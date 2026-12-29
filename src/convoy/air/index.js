// The hazards and works of the Underwriter (train 7): gas cells, gusts, ballast, gun blisters, the settling valve. Contract: section 19 of docs/ARCHITECTURE.md, docs/handoff/gas.md; src/stubs/air.js is the plain stand-in with the same shape.
// Nothing is drawn here: src/convoy/shipart.js looks at what this does.
import { Ballast } from './ballast.js'; import { Blisters } from './blisters.js'; import { Cells } from './cells.js'; import { Gusts } from './gusts.js'; import { Place } from './place.js';
/** Seconds the big valve blows. */ const SETTLE = 4;

export class Air {
  constructor(ctx) {
    const C = ctx.convoy, place = (this.place = new Place(ctx)), blisters = (this.blisters = new Blisters(ctx, place)), cells = (this.cells = new Cells(ctx, place, (c) => blisters.torn(c))), gusts = (this.gusts = new Gusts(ctx, place)), ballast = (this.ballast = new Ballast(ctx, place));
    const settle = { pulled: false, /** Opens the settling valve, once a run. Returns the seconds it takes. */ pull() { if (settle.pulled) return 0; settle.pulled = true; place.emit('settle:pull', { pos: C.get('bow').markerWorld('settle'), seconds: SETTLE }); return SETTLE; } };
    /** What convoyArt offers of it. */ this.api = { cells: cells.api, gusts: gusts.api, ballast: ballast.api, blisters: blisters.api, settle };
    // Everything solid and every draught changes here: inside the core's own step, before the player moves.
    C.onTick((dt) => { if (!place.on || !(dt > 0)) return; cells.step(dt); gusts.step(dt); ballast.step(dt); blisters.step(dt); }); ctx.events.on('convoy:train', () => this.reset()); place.staff(place.on);
  }
  update() {}
  reset() { this.cells.clear(); this.gusts.clear(); this.ballast.clear(); this.blisters.clear(); this.api.settle.pulled = false; this.place.staff(this.place.on); }
}
