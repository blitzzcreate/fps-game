// The hazards of the Lodestar (train 12): coils and their two plates, steel that flies, heaps, robots pinned, the compass. Contract: section 24 of docs/ARCHITECTURE.md; ground: docs/handoff/lodestar.md.
// PLACEHOLDER of the ground job, so that the real convoy module can be used on the ship from the first day: it is the stand-in. The hazards agent of part twelve replaces what is behind this class and keeps its shape.
import { createMagnet } from '../../stubs/magnet.js';
export class Magnet {
  /** api: what convoyArt offers of it: coils, scrap, danger, lodestar. src/convoy/index.js joins `danger` with those of the parts before. */
  constructor(ctx) { const w = createMagnet(ctx); this.api = w.api; this.w = w; }
  /** Part twelve has been fetched: models may be asked for from here on, not before. */
  build() { this.w.build(); }
  update(dt) { this.w.update(dt); }
  reset() { this.w.reset(); }
}
