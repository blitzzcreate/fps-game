// The hazards and works of the Cut (train 8): pounds, gates and their races, the leaves, the barges on the water, the back-pumps, the capstan of the sea gate. Contract: section 20 of docs/ARCHITECTURE.md; ground: docs/handoff/canal.md; this: docs/handoff/locks.md. src/stubs/water.js is the plain stand-in with the same shape.
// The rules are in place, pounds, gates and works; what one sees of them is surface.js (every sheet of water, foam, the wet line on the walls) and gear.js (leaves, paddle gear and plates, capstan, pumps, dials), which only look.
import { Gates } from './gates.js'; import { Gear } from './gear.js'; import { Place } from './place.js'; import { Leaf, Pounds } from './pounds.js'; import { Surface } from './surface.js'; import { Capstan, Pumps } from './works.js';

export class Water {
  constructor(ctx) {
    const C = ctx.convoy, place = (this.place = new Place(ctx)), pounds = (this.pounds = new Pounds(ctx, place)), gates = (this.gates = new Gates(ctx, place, pounds)); this.ctx = ctx;
    const leaves = (this.leaves = place.Ps.flatMap((P) => P.def.leaves.map((d) => new Leaf(place, pounds, P, d)))), hung = leaves.map((l) => (l.def.gate ? gates.get(l.platform, l.def.gate) : null)); this.pumps = new Pumps(); this.capstan = new Capstan(ctx, place, pounds, leaves);
    /** What convoyArt offers of it. */ this.api = { pounds: pounds.api, gates: gates.api, pumps: this.pumps.api, capstan: this.capstan.api }; this.looks = [];
    // Every level, race, leaf and barge changes here: inside the core's own step, before the player moves.
    C.onTick((dt) => {
      if (!place.on || !(dt > 0)) return; gates.hot.clear(); for (const g of gates.list) gates.step(g, dt); for (const p of pounds.list) pounds.step(p, dt); for (let i = 0; i < leaves.length; i++) leaves[i].step(hung[i]); gates.drown(dt); this.pumps.step(dt); this.capstan.step(dt);
    }); ctx.events.on('convoy:train', () => this.reset()); Gear.load(ctx); this.reset();
  }
  /** What one sees. Before the lamps are built: the plates have theirs in the common list. */
  build() { if (this.looks.length) return; this.looks.push(new Surface(this.ctx, this), new Gear(this.ctx, this)); }
  update(dt) { if (!this.looks.length) this.build(); if (this.place.on) for (const l of this.looks) l.update(dt); }
  reset() { const { place, pounds } = this; this.gates.clear(); pounds.clear(); this.pumps.api.clear(); this.capstan.clear(); for (const l of this.leaves) l.clear(); place.staff(place.on); if (place.on) for (const p of pounds.list) pounds.float(p, true); for (const l of this.looks) l.reset(); }
}
