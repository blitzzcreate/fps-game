// Following the green arrows has to work: sprint along them, jump at the edge, and land on the next vehicle.
import { describe, it, expect } from 'vitest'; import { Vector3 } from 'three'; import { bootHeadless } from './helpers.js';
const CASES = [['sever', 'refinery', 'outrider_a'], ['outriders', 'outrider_a', 'outrider_b'], ['outriders', 'outrider_b', 'crane'], ['crossing', 'outrider_a', 'slagcar'], ['slagcar_mid', 'slagcar', 'foundry'], ['foundry_big', 'foundry', 'casthouse', true], ['brake', 'casthouse', 'vesper', true]];
/** Play on, with the enemies removed, until the mission asks for the leap from one vehicle to another. */
const until = (g, to) => { const c = g.ctx; for (let n = 0; n < 9000; n += 10) { g.step(10); c.player.health = c.player.maxHealth; for (const e of [...(c.enemies.alive ?? [])]) c.enemies.kill(e, { type: 'script' }); if (c.mission.goal?.show === false || /blast door|hammer/.test(c.mission.objective)) { const q = c.mission.goal, P = c.convoy.get(q.platform); c.player.teleport(P.toWorld(q.pos.clone(), new Vector3()), 0, 0); } if (g.cinematic) c.mission.skip(); if (c.mission.goal?.kind === 'leap' && c.mission.goal.platform === to && c.mission.leap.spot) return true; } return false; };
function leap(g, to) {
  const c = g.ctx, p = c.player, P = p.body.platform, s = c.mission.leap.spot, dir = P.dirToWorld(s.to.clone().sub(s.from).normalize(), new Vector3()); p.teleport(P.toWorld(s.from, new Vector3()), Math.atan2(-dir.x, -dir.z), 0); g.step(5);
  const bot = (c.input.bot = { move: { x: 0, y: 1 }, look: { x: 0, y: 0 }, down: { sprint: true } }); let left = null;
  for (let i = 0; i < 180; i++) { const l = P.toLocal(p.body.pos, new Vector3()); if (left === null && l.distanceTo(s.to) < 0.7) { bot.down.jump = true; left = i; } g.step(1); if (left !== null && p.body.grounded && p.body.platform?.id === to) { c.input.bot = null; return true; } } c.input.bot = null; return false;
}
describe('leap guide', () => {
  it('marks a take-off that lands, for every leap between trucks', async () => {
    const g = await bootHeadless('player,mission', { models: false });
    for (const [cp, from, to, fresh] of CASES) {
      if (fresh || g.ctx.mission.goal?.platform !== to && g.ctx.player.body.platform?.id !== from) g.start(cp); expect(until(g, to), `${to} offered`).toBe(true); expect(g.ctx.player.body.platform.id).toBe(from); expect(g.ctx.mission.hints.current?.id).toBe('leap');
      expect(leap(g, to), `${from} to ${to}`).toBe(true); g.step(5); expect(g.ctx.mission.hints.current?.id).not.toBe('leap'); if (g.ctx.mission.goal?.platform === to) expect(g.ctx.mission.leap.spot).toBe(null);
    }
  });
});
