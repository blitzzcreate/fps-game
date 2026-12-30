// What a live pan does to robots that cannot look after themselves. The real ones do (`ctx.enemies.grounds`): then nothing here touches them.
import { Vector3 } from 'three'; import { TRAIN, teamOf } from './place.js'; import { VOLT } from '../../world/layout.js';
/** Whom it only staggers. */
export const HEAVY = new Set(['bulwark', 'coupler', 'bailiff', 'registrar', 'hewer', 'adjuster', 'diver', 'sealer', 'condenser']);
const _a = new Vector3(), UP = new Vector3(0, 1, 0), /** The stand-ins hang in the middle of their capsule. */ HIP = 0.9;

export class Crew {
  constructor(ctx, place, pillars) { this.ctx = ctx; this.place = place; this.pillars = pillars; }
  step(dt) {
    const { ctx } = this, E = ctx.enemies; if (!E || E.grounds) return; const hip = ctx.game?.using?.enemies === 'real' ? 0 : HIP;
    for (const e of [...(E.list ?? [])]) {
      if (!e.alive || !e.root || e.platform?.def?.train !== TRAIN) continue; if (e.dazed > 0 && (e.dazed -= dt) <= 0) { e.vuln = 1; e.staggered = false; } if (e.jolt > 0) e.jolt -= dt;
      e.root.getWorldPosition(_a); _a.y -= hip; const s = ctx.physics.current.strikes(_a); if (s && !(e.jolt > 0)) this._shock(e, _a.clone(), s.by);
    }
  }
  _shock(e, pos, by) {
    const { ctx } = this, P = e.platform; this.place.emit('enemy:shock', { enemy: e, pos, by });
    if (!HEAVY.has(e.type)) { const l = P.toLocal(pos, new Vector3()); ctx.enemies.kill?.(e, { weapon: 'shock', type: 'shock', team: teamOf(by) }); this.pillars.stand(P.id, l.x, l.z, VOLT.pillar, e.type, by); return; }
    e.jolt = VOLT.live + 0.4; e.dazed = VOLT.stun; e.vuln = 1; e.staggered = true; ctx.combat.damage(e.target, { amount: VOLT.robots, point: pos, normal: UP.clone(), dir: UP.clone(), zone: 'body', weapon: 'shock', team: teamOf(by), source: 'current', type: 'shock', impulse: 0.5 }); e.vuln = VOLT.hurt;
  }
}
