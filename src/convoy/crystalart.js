// Crystal: what the current leaves behind. The pillars of salt on the pan fields (they keep the outline of what they were: `pans.pillars`, events `pillar:*`), the crust on what the Charge has fixed, and Basin Nine under crystal for the opening and its going for the ending (`api`, spread into convoyArt after the hazards' own). It looks; it owns no collider.
// PLACEHOLDER of the ground job: the crystal agent of part ten writes it (models in crystal.glb, material from ctx.render.crystal) and keeps the shape (src/convoy/index.js already builds, updates and resets it).
export class CrystalArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, api) {
    this.ctx = ctx; this.arts = arts; this.convoyArt = api;
    /** crust(v, seconds): how much crystal stands on Basin Nine (train 4 on stage, on top of breakfast(true)): the stove, the table, the rails of the halt, the pipes of the brine works. Returns the seconds it takes. */ const crust = Object.assign((v = 0) => { crust.v = Math.min(1, Math.max(0, v)); return 0; }, { v: 0 }); this.api = { crust };
  }
  build() {} update() {} reset() { this.api.crust.v = 0; }
}
