// What the ice does to robots that cannot look after themselves. The real ones do (`ctx.enemies.skids`): then nothing here touches them. And who stands under a load of salt, which concerns everybody.
import { Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { inHole } from '../../core/ice.js'; import { HOPPER, ICE } from '../../world/layout.js'; import { teamOf } from './place.js';
/** Whom ice holds only for a moment and no hole drowns. */
export const HEAVY = new Set(['bulwark', 'coupler', 'bailiff', 'registrar', 'hewer', 'adjuster', 'diver', 'sealer']);
const _a = new Vector3(), /** The stand-ins hang in the middle of their capsule. */ HIP = 0.9;
const where = (e) => e.root.getWorldPosition(new Vector3());

export class Crew {
  constructor(ctx, place) { this.ctx = ctx; this.place = place; }
  get own() { return !this.ctx.enemies?.skids; }
  /** fn(robot, feet on the platform) for everybody on the box of a sheet, or in one hole of it. */
  _on(s, hole, fn) {
    if (!this.own) return; const [x0, z0, x1, z1] = s.def.box; for (const e of [...(this.ctx.enemies?.list ?? [])]) {
      if (!e.alive || !e.root || e.platform !== s.P) continue; e.root.getWorldPosition(_a); _a.y -= HIP; const l = s.P.toLocal(_a, new Vector3()); if (l.x >= x0 && l.x <= x1 && l.z >= z0 && l.z <= z1 && (!hole || inHole(hole, l.x, l.z))) fn(e, l);
    }
  }
  _kill(e, weapon, by) { this.ctx.enemies.kill?.(e, { weapon, type: weapon === 'frozen' ? 'cold' : 'water', team: teamOf(by) }); }
  /** Whoever is in the water when it sets: held in the shallow, done for in the deep. */
  caught(s, by, hole = null) {
    this._on(s, hole, (e, l) => { if (l.y > s.def.level - 0.1) return; if (!s.def.shallow) return this._kill(e, 'frozen', by); const heavy = HEAVY.has(e.type); e.stuck = heavy ? ICE.holdHeavy : ICE.hold; e.vuln = heavy ? ICE.hurtHeavy : ICE.hurt; e.held = true; e.on = s; this.place.emit('enemy:held', { enemy: e, on: true, pos: where(e), by }); });
  }
  /** Whoever stands on ice that goes. */
  through(s, by, hole = null) {
    this._on(s, hole, (e, l) => { if (Math.abs(l.y - s.def.level) > 0.15) return; if (!s.def.shallow) { this.place.emit('enemy:through', { enemy: e, pos: where(e), by }); if (!HEAVY.has(e.type)) return this._kill(e, 'drowned', by); } e.root.position.y = s.def.bed + HIP; });
  }
  step(dt) {
    if (!this.own) return; for (const e of this.ctx.enemies?.list ?? []) { if (!e.alive || !(e.stuck > 0)) continue; if ((e.stuck -= dt) > 0 && e.on.state !== 'water') continue; e.stuck = 0; e.vuln = 1; e.held = false; if (e.on.state !== 'water') e.root.position.y = e.on.def.level + HIP; this.place.emit('enemy:held', { enemy: e, on: false, pos: where(e), by: null }); }
  }

  /** A load of salt lands at x, y, z of a platform: robots and the player alike, r metres round. */
  strike(P, x, y, z, r, by) {
    const { combat } = this.ctx, at = this.place.world(P, x, y, z); for (const t of [...(combat?.targets ?? [])]) {
      if (!t.alive || (t.team !== TEAM.ENEMY && t.team !== TEAM.PLAYER)) continue; if (t.aimPoint) t.aimPoint(_a); else _a.setFromMatrixPosition(t.root.matrixWorld); if (Math.hypot(_a.x - at.x, _a.z - at.z) > r || Math.abs(_a.y - at.y) > 3) continue; const me = t.team === TEAM.PLAYER;
      combat.damage(t, { amount: me ? HOPPER.player : HOPPER.robots, point: _a.clone(), normal: new Vector3(0, 1, 0), dir: new Vector3(0, -1, 0), zone: 'body', weapon: 'salt', team: me ? TEAM.NEUTRAL : teamOf(by), source: 'hopper', type: 'melee', impulse: 1 }); if (t.alive && HEAVY.has(t.enemy?.type)) t.enemy.stagger?.(HOPPER.stagger);
    }
  }
}
