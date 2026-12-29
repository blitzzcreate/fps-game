// The electric works (train 10) as far as the section art runs them: which section one sees from where, lamps, the wind pumps, the hum in the insulators; and Basin Nine in the rain for the ending (`api`, spread into convoyArt after the hazards' own). It only looks at what src/convoy/current/ does, through convoyArt; nothing here is solid.
// PLACEHOLDER of the ground job: the section art agent of part ten writes it and keeps the shape (src/convoy/index.js already builds, updates and resets it).
export class StationArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) {
    this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === 10); this.lamps = lamps; this.convoyArt = api;
    /** rainfall(on): the town in the rain (train 4 on stage, on top of breakfast(true)): the street wet, the awning out, the gutters running. */ const rainfall = Object.assign((on = true) => { rainfall.v = on ? 1 : 0; return 0; }, { v: 0 }); this.api = { rainfall };
  }
  build() {} update() {} reset() { this.api.rainfall.v = 0; }
}
