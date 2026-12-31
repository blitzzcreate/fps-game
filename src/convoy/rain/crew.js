// What water, a floor that goes and a load do to robots that cannot look after themselves. The real ones do (`ctx.enemies.washes`): then only the loads touch them.
import { Vector3 } from 'three'; import { KD, MELT } from '../../world/layout.js'; import { teamOf } from './place.js';
/** Whom a stream only slows, and who falls harder. */ export const HEAVY = new Set(['bulwark', 'coupler', 'bailiff', 'registrar', 'hewer', 'adjuster', 'diver', 'sealer', 'condenser', 'mason', 'keeper']); const _l = new Vector3();

export class Crew {
  constructor(ctx, place) { this.ctx = ctx; this.place = place; }
  get mine() { return !this.ctx.enemies?.washes; }
  hit(e, amount, weapon, by, pos) { return this.ctx.combat.damage(e.target, { amount, point: pos, normal: new Vector3(0, 1, 0), dir: new Vector3(0, -1, 0), zone: 'body', weapon, team: teamOf(by), source: weapon, type: weapon, impulse: 0.5 }); }
  /** A slab has gone: whoever stood on it is in the crypt. */
  drop(s) {
    if (!this.mine) return; const { ctx } = this, [x0, , z0, x1, , z1] = s.def.box, by = s.rec.by, real = ctx.game?.using?.enemies === 'real'; this.place.each(s.P, (e, pos) => {
      s.P.toLocal(pos, _l); if (_l.x < x0 || _l.x > x1 || _l.z < z0 || _l.z > z1 || Math.abs(_l.y - KD) > 0.3) return; this.place.emit('enemy:fell', { enemy: e, pos, by }); this.hit(e, HEAVY.has(e.type) ? MELT.fallHeavy : MELT.fall, 'fall', by, pos); if (!e.alive) return;
      if (real) ctx.enemies.kill?.(e, { weapon: 'fall', type: 'fall', team: teamOf(by) }); else { e.root.position.y -= MELT.crypt; e.root.updateWorldMatrix(true, false); }
    });
  }
  /** Who stands under a spout that runs: once each run. */
  drench(g) { if (!this.mine) return; this.place.each(g.P, (e, pos) => { if (g.had.has(e) || this.ctx.physics.melt.streamAt(pos) !== g.rec) return; g.had.add(e); this.place.emit('enemy:drenched', { enemy: e, pos, by: g.by }); if (!HEAVY.has(e.type)) this.hit(e, MELT.drench, 'spout', g.by, pos); }); }
}
