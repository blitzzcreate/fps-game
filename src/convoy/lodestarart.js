// The Lodestar (train 12) as far as the section art runs it: which section one sees from where, lamps, the horizon that rolls, the binnacle and its needle (convoyArt.lodestar.dev), the buoy; and what is seen of her from the skiff on the way out. It only looks at what src/convoy/magnet/ does, through convoyArt and ctx.physics.magnet; nothing here is solid.
// Models: lodestar_<section>.glb (vehicle.js loads them; a missing one is drawn as boxes). Coils, plating, plates and scrap are drawn by src/convoy/magnet/ and scrapart.js, the Lift by src/lift.
// PLACEHOLDER of the ground job: the art agent of part twelve writes it and keeps the shape (src/convoy/index.js already builds, updates and resets it, after the hazards).
export class LodestarArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) { this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === 12); this.lamps = lamps; this.convoyArt = api; /** Spread into convoyArt after the hazards' own. */ this.api = {}; }
  build() {} update() {} reset() {}
}
