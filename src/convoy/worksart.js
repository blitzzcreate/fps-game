// The ice works (train 9) as far as the section art runs them: which section one sees from where, lamps, icicles, what stands in blocks, the crane; and Basin Nine under rime for the opening and the ending (`api`, spread into convoyArt after the hazards' own). It only looks at what src/convoy/ice/ does, through convoyArt; nothing here is solid.
// PLACEHOLDER of the ground job: the section art agent of part nine writes it and keeps the shape (src/convoy/index.js already builds, updates and resets it).
export class WorksArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) {
    this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === 9); this.lamps = lamps; this.convoyArt = api;
    /** frost(v, seconds): how much rime lies on Basin Nine (train 4 on stage, on top of breakfast(true)): the table, the pot, the chairs frozen to the street, the top pound white. Returns the seconds it takes. */ const frost = Object.assign((v = 0) => { frost.v = Math.min(1, Math.max(0, v)); return 0; }, { v: 0 }); this.api = { frost };
  }
  build() {} update() {} reset() { this.api.frost.v = 0; }
}
