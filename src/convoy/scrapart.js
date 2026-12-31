// Scrap and heaps (train 12): crates, chain, hatch plates and anchors where they lie, on their way, on the face of a coil and in a heap at its foot. One material, at most sixteen draws. It only looks at convoyArt.scrap.list ({state, at (on its platform), def}) and convoyArt.coils.list; it owns no collider.
// PLACEHOLDER of the ground job: until the art agent of part twelve writes it, src/stubs/magnet.js draws them as boxes (its build()). Whoever takes over sets `api.drawsScrap` and leaves them out there.
export class ScrapArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, api) { this.ctx = ctx; this.arts = arts; this.convoyArt = api; this.api = {}; }
  build() {} update() {} reset() {}
}
