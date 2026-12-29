// The barges one stands on (convoy.barges, platforms 'barge_1' ..), and what is seen of breakfast at the very end: Basin Nine at first light, the cafe open, a table with two chairs (`api`, spread into convoyArt).
// PLACEHOLDER of the ground job: plain boxes for the barges. The barge art agent of part eight writes it and keeps the shape (src/convoy/index.js already builds, updates and resets it).
import { blockout } from './blockout.js';
export class BargeArt {
  constructor(ctx, arts) { this.ctx = ctx; this.arts = arts; /** breakfast(on, seconds): the street in the morning (train 4 on stage). Returns the seconds it takes. */ const breakfast = Object.assign((on = true) => { breakfast.on = !!on; return 0; }, { on: false }); this.api = { breakfast }; }
  build() { for (const v of this.ctx.convoy.barges) v.platform.object3D.add(blockout(v.platform)); }
  update() {} reset() { this.api.breakfast.on = false; }
}
