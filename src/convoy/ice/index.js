// The hazards and works of the ice works (train 9): sheets, holes and grit, cold plates on their brine mains, salt hoppers and their conveyor, the compressors, the main stop valve. Contract: section 21 of docs/ARCHITECTURE.md; ground: docs/handoff/ice.md.
// PLACEHOLDER of the ground job, so that the real convoy module can be used on the mole from the first day: it is the stand-in. The hazards agent of part nine replaces what is behind this class and keeps its shape.
import { createIce } from '../../stubs/ice.js';
export class Ice {
  constructor(ctx) { const w = createIce(ctx); /** What convoyArt offers of it: sheets, colds, hoppers, danger, plant, stopvalve. (`frost` is worksart.js's.) */ this.api = w.api; this.w = w; }
  update(dt) { this.w.update(dt); }
  reset() { this.w.reset(); }
}
