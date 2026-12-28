// What comes down from the ropeway and what it does to whoever stands there.
import { Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { playerOn, robotsOn } from '../harm.js';
const _from = new Vector3(), _aim = new Vector3(), UP = new Vector3(0, 1, 0);
/** Seconds the heavy ones reel under a load. */ const REEL = { bailiff: 3, bulwark: 2 };
/** Is a pair of feet (platform space) under something that lands at p? Things on a roof above it, or behind a house wall, are not. */
function under(ctx, P, p, l, r, tall) {
  const dy = l.y - p.y; if (Math.hypot(l.x - p.x, l.z - p.z) > r || dy < -1 || dy > 2) return false;
  P.toWorld(_from.set(p.x, p.y + 2.3, p.z), _from); P.toWorld(_aim.set(l.x, l.y + tall, l.z), _aim); return ctx.physics.clearLine(_from, _aim, { platforms: [P] });
}
/** Robots and the player that something landing at p (platform space) would hit: calls onRobot(target, feet) and onPlayer(player, feet). */
export function reach(ctx, P, p, r, onRobot, onPlayer) { robotsOn(ctx, P, (l, t) => { if (under(ctx, P, p, l, r, 1)) onRobot(t, l); }); if (onPlayer) playerFeet(ctx, P, p, r, onPlayer); }
/** The player counts wherever they stand: on the ground of this section or in the air over it. */
function playerFeet(ctx, P, p, r, fn) { playerOn(ctx, P, (l, pl) => { if (under(ctx, P, p, l, r, 1)) fn(pl, l); }); }

/** Hurt everything within r of p. Returns the targets that were hit. spare: leave the player alone. */
export function strike(ctx, P, p, { r, robots, player, weapon, push = 5, spare = false }) {
  const hit = [], out = (l) => { const d = new Vector3(l.x - p.x, 0, l.z - p.z); if (d.lengthSq() < 0.01) d.set(1, 0, 0); return d.normalize(); };
  reach(ctx, P, p, r, (t, l) => hit.push([t, l.clone()]), spare ? null : (pl, l) => {
    const d = out(l), w = P.dirToWorld(d, new Vector3()), point = pl.body.pos.clone(); point.y += 1.5;
    pl.damage(player, { amount: player, weapon, type: 'melee', point, normal: UP.clone(), dir: w.clone(), origin: P.toWorld(p, new Vector3()), team: TEAM.NEUTRAL, source: weapon, zone: 'body', impulse: 6 }); if (pl.alive) pl.knockback?.(w.multiplyScalar(push).setY(3.4)); hit.push([pl.target]);
  });
  for (const [t, l] of hit) {
    if (!l) continue; const d = out(l), e = t.enemy, dir = P.dirToWorld(d, new Vector3()); dir.y = -0.6; dir.normalize();
    ctx.combat.damage(t, { amount: robots, point: t.aimPoint ? t.aimPoint(new Vector3()) : P.toWorld(l, new Vector3()), normal: UP.clone(), dir, zone: 'body', weapon, team: TEAM.NEUTRAL, source: weapon, type: 'melee', impulse: 10 });
    if (t.alive && e) { e.shove?.(d.x, d.z, 5); const s = REEL[e.type]; if (s) e.stagger?.(s); }
  }
  for (const b of ctx.convoyArt?.barrels ?? []) if (b.platform === P && b.state === 'ok' && Math.hypot(b.root.position.x - p.x, b.root.position.z - p.z) < r * 0.7 && Math.abs(b.root.position.y - p.y) < 1.5) ctx.combat.damage(b.target, { amount: robots, point: b.target.aimPoint(new Vector3()), normal: UP.clone(), dir: UP.clone().negate(), zone: 'body', weapon, team: TEAM.NEUTRAL, source: weapon, type: 'melee', impulse: 1 });
  return hit.map(([t]) => t);
}
