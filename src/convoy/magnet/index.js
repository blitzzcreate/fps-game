// The hazards of the Lodestar (train 12): coils and their two amber plates, steel that flies, heaps, plating, robots pinned, the compass. Contract: section 24 of docs/ARCHITECTURE.md; ground: docs/handoff/lodestar.md; this: docs/handoff/magnet.md. src/stubs/magnet.js is the same rules with boxes to look at.
// rules.js joins coils, scrap and crew, and all of it goes through ctx.physics.magnet; marks.js lays the lanes and rings on the floor. What one sees of coils, plates, stanchions and plating is gear.js and skins.js, which only look; scrap and heaps are ../scrapart.js's, field lines, sparks and noise src/fx's.
import { Gear } from './gear.js'; import { Marks } from './marks.js'; import { Rules } from './rules.js';

export class Magnet {
  constructor(ctx) { this.ctx = ctx; this.rules = new Rules(ctx, () => this.marks?.sync()); this.marks = new Marks(this.rules.place, this.rules.scrap, (id) => this.rules.danger(id)); /** What convoyArt offers of it. src/convoy/index.js joins `danger` with those of the parts before. */ this.api = this.rules.api; ctx.events.on('convoy:train', () => this.reset()); this.reset(); }
  /** Part twelve has been fetched: only now is anything made to look at. */
  build() { if (!this.ctx.headless || this.ctx.assets?.reader) this.gear ??= new Gear(this.ctx, this.rules); }
  update(dt) { if (!this.gear) return; if (this.rules.place.on) this.gear.update(dt); else if (this.shown) this.gear.hide(); this.shown = this.rules.place.on; }
  reset() { this.marks.clear(); this.rules.reset(); this.marks.clear(); this.gear?.reset(); }
}
