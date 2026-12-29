// The hazards and works of the Cut (train 8): pounds, gates and their races, the barges on them, the back-pumps, the capstan of the sea gate. Contract: section 20 of docs/ARCHITECTURE.md; ground: docs/handoff/canal.md.
// PLACEHOLDER of the ground job, so that the real convoy module can be used on the Cut from the first day: it is the stand-in. The hazards agent of part eight replaces what is behind this class and keeps its shape.
import { createWater } from '../../stubs/water.js';
export class Water {
  constructor(ctx) { const w = createWater(ctx); /** What convoyArt offers of it: pounds, gates, pumps, capstan. */ this.api = w.api; this.w = w; }
  update(dt) { this.w.update(dt); }
  reset() { this.w.reset(); }
}
