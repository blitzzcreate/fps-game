// What moves on the Cut as far as one sees it and the hazards do not draw it: depth posts, gauges, the pumps at work, lot labels, lamps on the water. It only looks at what src/convoy/water/ does, through convoyArt; nothing here is solid.
// PLACEHOLDER of the ground job: the canal art agent of part eight writes it and keeps the shape (src/convoy/index.js already builds, updates and resets it).
export class CanalArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) { this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === 8); this.lamps = lamps; this.api = api; }
  build() {} update() {} reset() {}
}
