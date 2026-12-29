// What moves on the Underwriter as far as one sees it: cells that sag and fill, netting, rip panels, streamers and gauges, blisters, blocks. It only looks at what src/convoy/air/ does, through convoyArt; nothing here is solid.
// PLACEHOLDER of the ground job: the ship art agent of part seven writes it and keeps the shape (src/convoy/index.js already builds, updates and resets it).
export class ShipArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) { this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === 7); this.lamps = lamps; this.api = api; }
  build() {} update() {} reset() {}
}
