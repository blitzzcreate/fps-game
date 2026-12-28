// Who is hit in Head Office, and how the player is got out of the way: a car that lands, a stack that shuts, a drawer that comes out of the wall.
import { Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { playerOn, robotsOn } from '../harm.js';
const UP = new Vector3(0, 1, 0), _p = new Vector3(), _q = new Vector3(), _w = new Vector3();
/** Seconds the heavy ones reel under a car. */ const REEL = { bulwark: 2, bailiff: 3, registrar: 3 };
/** The robot behind a target (the stand-ins do not say so themselves). */
export const robotOf = (ctx, t) => t.enemy ?? ctx.enemies?.list?.find?.((e) => e.target === t) ?? null;

/** Hurt the player. dir: platform space, level, unit length. push: m/s along it, lift: m/s upwards. */
export function hurtPlayer(ctx, P, amount, weapon, dir, from, push, lift) {
  const pl = ctx.player, w = P.dirToWorld(dir, new Vector3()), point = pl.body.pos.clone(); point.y += 1.3;
  pl.damage(amount, { amount, weapon, type: 'melee', point, normal: UP.clone(), dir: w.clone(), origin: P.toWorld(from, new Vector3()), team: TEAM.NEUTRAL, source: weapon, zone: 'body', impulse: 6 }); if (pl.alive && push) pl.knockback?.(w.multiplyScalar(push).setY(lift));
}
export function hurtRobot(ctx, P, t, amount, weapon, dir, push) {
  const e = robotOf(ctx, t), w = P.dirToWorld(dir, new Vector3()); w.y = -0.6; w.normalize(); ctx.combat.damage(t, { amount, point: t.aimPoint ? t.aimPoint(new Vector3()) : new Vector3().setFromMatrixPosition(t.root.matrixWorld), normal: UP.clone(), dir: w, zone: 'body', weapon, team: TEAM.NEUTRAL, source: weapon, type: 'melee', impulse: 10 });
  if (t.alive && e) e.shove?.(dir.x, dir.z, push); return e;
}
/** Level unit vector from p to l; any direction will do for somebody right in the middle. */
export const outwards = (p, l) => { const d = new Vector3(l.x - p.x, 0, l.z - p.z); return d.lengthSq() < 0.0025 ? d.set(1, 0, 0) : d.normalize(); };

/** Something heavy comes down at p (platform space): everybody within r, on the ground there or just above it. ride: the platform that fell; robots on it are hit too, the player on it is not. met: who has had it already. Returns the targets. */
export function crush(ctx, P, p, { r, robots, player, weapon = 'lift', ride = null, met = null, push = 9 }) {
  const hit = [], near = (l) => Math.hypot(l.x - p.x, l.z - p.z) <= r && l.y - p.y > -1 && l.y - p.y < 2, seen = (l, t) => { if (!met?.has(t) && near(l)) hit.push([t, l.clone()]); };
  robotsOn(ctx, P, seen); if (ride) robotsOn(ctx, ride, (l, t) => { if (!met?.has(t)) hit.push([t, P.toLocal(ride.toWorld(l, _w), new Vector3())]); });
  if (ctx.player?.body?.platform !== ride || !ride) playerOn(ctx, P, (l, pl) => { if (!near(l) || met?.has(pl.target)) return; hurtPlayer(ctx, P, player, weapon, outwards(p, l), p, push, 3); hit.push([pl.target, null]); });
  for (const [t, l] of hit) if (l) { const e = hurtRobot(ctx, P, t, robots, weapon, outwards(p, l), 6), s = t.alive && e && REEL[e.type]; if (s) e.stagger?.(s); }
  for (const b of ctx.convoyArt?.barrels ?? []) if (b.platform === P && b.state === 'ok' && Math.hypot(b.root.position.x - p.x, b.root.position.z - p.z) < r && Math.abs(b.root.position.y - p.y) < 1.5) ctx.combat.damage(b.target, { amount: robots, point: b.target.aimPoint(new Vector3()), normal: UP.clone(), dir: UP.clone().negate(), zone: 'body', weapon, team: TEAM.NEUTRAL, source: weapon, type: 'melee', impulse: 1 });
  const out = hit.map(([t]) => t); if (met) for (const t of met) out.push(t); return out;
}

/** The player's body if it is on foot, whatever else is going on: nothing solid may close round it, not even in a cutscene. */
export const footed = (ctx) => (ctx.player?.body && !ctx.player.mounted ? ctx.player.body : null);
/** Can the player stand at x, z (platform space) at the height they are at now? */
export function free(ctx, P, x, z) { const b = footed(ctx); P.toLocal(b.pos, _p); return !ctx.physics.overlapsCapsule(P.toWorld(_q.set(x, _p.y + 0.02, z), _q), b.radius, b.height, 0.05); }
/** Slide the player along the ground towards x, z (platform space), no faster than speed. True once they are there. Call it from convoy.onTick, before they move themselves. */
export function slide(ctx, P, x, z, speed, dt) { const b = footed(ctx); P.toLocal(b.pos, _p); const dx = x - _p.x, dz = z - _p.z, d = Math.hypot(dx, dz), s = Math.min(1, (speed * dt) / (d || 1)); _p.x += dx * s; _p.z += dz * s; P.toWorld(_p, b.pos); return d <= speed * dt; }
