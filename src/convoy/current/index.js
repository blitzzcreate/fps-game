// The hazards and works of the electric works (train 10): pans, bars and their breakers, standpipes, motors and what they drive, pillars, the station, the main earthing switch. Contract: section 22 of docs/ARCHITECTURE.md; ground: docs/handoff/current.md.
// PLACEHOLDER of the ground job, so that the real convoy module can be used on the pan fields from the first day: it is the stand-in. The hazards agent of part ten replaces what is behind this class and keeps its shape.
import { createCurrent } from '../../stubs/current.js';
export class Current {
  constructor(ctx) { const w = createCurrent(ctx); /** What convoyArt offers of it: pans, bars, pipes, motors, danger, station, earthswitch. (`rainfall` is stationart.js's, `crust` crystalart.js's.) src/convoy/index.js joins `pans` and `danger` with those of the parts before. */ this.api = w.api; this.w = w; }
  update(dt) { this.w.update(dt); }
  reset() { this.w.reset(); }
}
