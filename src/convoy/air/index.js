// The hazards and works of the Underwriter (train 7): gas cells, gusts, ballast, gun blisters, the settling valve. Contract: section 19 of docs/ARCHITECTURE.md; ground: docs/handoff/airship.md.
// PLACEHOLDER of the ground job, so that the real convoy module can be used on the ship from the first day: it is the stand-in. The hazards agent of part seven replaces what is behind this class and keeps its shape.
import { createAir } from '../../stubs/air.js';
export class Air {
  constructor(ctx) { const a = createAir(ctx); /** What convoyArt offers of it: cells, gusts, ballast, blisters, settle. */ this.api = a.api; this.a = a; }
  update(dt) { this.a.update(dt); }
  reset() { this.a.reset(); }
}
