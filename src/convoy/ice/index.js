// The hazards and works of the ice works (train 9): sheets, holes and grit, cold plates on their brine mains, salt hoppers and their chain, the compressors, the main stop valve. Contract: section 21 of docs/ARCHITECTURE.md; ground: docs/handoff/ice.md; this: docs/handoff/sheets.md. src/stubs/ice.js is the plain stand-in with the same shape.
// The rules are in place, sheets, colds, hoppers, crew and plant; what one sees of them is surface.js (every sheet, holes and their rims), salt.js (salt falling and lying) and gear.js (mains, plates, hoppers, chain, valve, dial), which only look.
import { HOPPER, ICE } from '../../world/layout.js'; import { Colds } from './colds.js'; import { Crew } from './crew.js'; import { Gear } from './gear.js'; import { Hoppers } from './hoppers.js'; import { Place } from './place.js'; import { Plant, StopValve } from './plant.js'; import { Salt } from './salt.js'; import { Sheets } from './sheets.js'; import { Surface } from './surface.js';

export class Ice {
  constructor(ctx) {
    this.ctx = ctx; const place = (this.place = new Place(ctx)), crew = (this.crew = new Crew(ctx, place)), sheets = (this.sheets = new Sheets(ctx, place, crew)), colds = (this.colds = new Colds(ctx, place, sheets)), hoppers = (this.hoppers = new Hoppers(ctx, place, sheets, crew)), plant = (this.plant = new Plant()), valve = (this.valve = new StopValve(ctx, place, sheets, plant));
    /** What to keep out of, by section: made once and kept until the next tick or the next change. */ this.hot = new Map(); sheets.changed = () => this.hot.clear(); colds.dry = () => valve.api.turned; this.looks = [];
    /** What convoyArt offers of it. (`frost` is worksart.js's.) */ this.api = { sheets: sheets.api, colds: colds.api, hoppers: hoppers.api, danger: (id) => this.danger(id), plant: plant.api, stopvalve: valve.api };
    ctx.convoy.onTick((dt) => { if (!place.on || !(dt > 0)) return; this.hot.clear(); hoppers.step(dt); colds.step(dt); sheets.step(dt); crew.step(dt); plant.step(dt); valve.step(dt); });
    ctx.events.on('convoy:train', () => this.reset()); Gear.load(ctx); this.reset();
  }
  /** [{kind: 'freeze' | 'fall' | 'hole', id, rect | circle: [x, z, r], t (seconds until it comes, 0: it is there), by}] on the platform. */
  danger(id) {
    let out = this.hot.get(id); if (out) return out; out = []; for (const c of this.colds.list) if (c.platform === id && c.state === 'warn') out.push({ kind: 'freeze', id: c.sheet, rect: c.s.def.box, t: c.t + ICE.set, by: c.by });
    for (const s of this.sheets.list) { if (s.platform !== id) continue; if (s.t > 0) out.push({ kind: s.state === 'freezing' ? 'freeze' : 'hole', id: s.id, rect: s.def.box, t: s.t, by: s.by }); for (const h of s.holes) out.push({ kind: 'hole', id: s.id, ...(h.rect ? { rect: h.rect } : { circle: [h.x, h.z, h.r] }), t: h.state === 'melt' ? h.t : 0, by: h.by }); }
    for (const h of this.hoppers.list) if (h.platform === id && (h.state === 'warn' || h.state === 'falling')) out.push({ kind: 'fall', id: h.id, circle: h.fall, t: h.t + (h.state === 'warn' ? HOPPER.fall : 0), by: h.by }); this.hot.set(id, out); return out;
  }
  /** What one sees. The first update() does it, when every model is there. */
  build() { if (!this.looks.length) this.looks.push(new Surface(this.ctx, this), new Salt(this.ctx, this), new Gear(this.ctx, this)); }
  update(dt) { this.build(); if (this.place.on) for (const l of this.looks) l.update(dt); else if (this.shown) for (const l of this.looks) l.hide?.(); this.shown = this.place.on; }
  reset() { const { place } = this; this.sheets.clear(); this.colds.clear(); this.hoppers.clear(); this.plant.api.clear(); this.valve.clear(); this.hot.clear(); place.staff(place.on); for (const l of this.looks) l.reset(); }
}
