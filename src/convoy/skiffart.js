// Lark's skiff as one stands on it (convoy.skiff, platform 'skiff'), and what is seen of supper at the end: lamps in the windows of Basin Nine and people in the street (`api`, spread into convoyArt).
// PLACEHOLDER of the ground job: plain boxes for the deck. The skiff art agent of part seven writes it and keeps the shape (src/convoy/index.js already builds, updates and resets it).
import { blockout, blockoutMesh } from './blockout.js';
export class SkiffArt {
  constructor(ctx) { this.ctx = ctx; this.gates = []; /** supper(on, seconds): the lamps in the windows and the people in the streets of the town (train 4), for the ending. */ this.api = { supper() { return 0; } }; }
  build() { const P = this.ctx.convoy.skiff.platform; P.object3D.add(blockout(P)); for (const c of P.colliders) if (c.kind === 'gate') { const m = blockoutMesh(c); P.object3D.add(m); this.gates.push([c, m]); } }
  update() { for (const [c, m] of this.gates) m.visible = c.enabled; } reset() {}
}
