// What the hazards built into the cars have in common: finding who stands in a volume of a platform, and hurting them.
import { Vector3 } from 'three'; import { TEAM } from '../core/config.js';
const _w = new Vector3(), _l = new Vector3();
/** Calls fn(feet in platform space, player) if the player is on foot near this platform. */
export function playerOn(ctx, P, fn) { const p = ctx.player, b = p?.body; if (!b || !p.alive || p.mounted || ctx.game.cinematic || !P.enabled) return; fn(P.toLocal(b.pos, _l), p); }
/** Calls fn(feet in platform space, target) for every robot on a platform. Boss parts are not robots: they carry no `enemy`. */
export function robotsOn(ctx, P, fn) { for (const t of ctx.combat.targets) { if (!t.alive || t.team !== TEAM.ENEMY || t.platform !== P || !(t.enemy || t.kind === 'robot' || ctx.enemies?.list?.some?.((e) => e.target === t))) continue; fn(P.toLocal(_w.setFromMatrixPosition(t.root.matrixWorld), _l), t); } }
/** Fire on the player. push: optional shove in platform space. */
export function burnPlayer(ctx, P, amount, weapon, from, type = 'fire') {
  const p = ctx.player, point = p.body.pos.clone(); point.y += 0.5; const dir = P.toLocal(p.body.pos, new Vector3()).sub(from).setY(0); if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1); dir.normalize().transformDirection(P.matrix);
  p.damage(amount, { amount, weapon, type, point, normal: new Vector3(0, 1, 0), dir, origin: P.toWorld(from, new Vector3()), team: TEAM.NEUTRAL, source: weapon, zone: 'body', impulse: 0.5 }); return dir;
}
export function burnRobot(ctx, t, amount, weapon, type = 'fire') { const point = t.aimPoint ? t.aimPoint(new Vector3()) : new Vector3().setFromMatrixPosition(t.root.matrixWorld); ctx.combat.damage(t, { amount, point, normal: new Vector3(0, 1, 0), dir: new Vector3(0, 1, 0), zone: 'body', weapon, team: TEAM.NEUTRAL, source: weapon, type, impulse: type === 'fire' ? 0.4 : 14 }); }
