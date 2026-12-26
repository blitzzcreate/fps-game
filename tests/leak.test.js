// Restarting again and again must not pile up objects, listeners, targets or colliders.
import { describe, it, expect } from 'vitest'; import { bootHeadless, errorsDuring } from './helpers.js';
const census = (g) => { const c = g.ctx; let objects = 0, listeners = 0; c.scene.traverse(() => objects++); c.viewScene.traverse(() => objects++); for (const s of c.events.map.values()) listeners += s.size; return { objects, listeners, targets: c.combat.targets.size, colliders: c.physics.platforms.reduce((n, p) => n + p.colliders.length, 0), projectiles: c.combat.projectiles.length, interactions: c.interact.items.size }; };
describe('restarts', () => {
  it('leave nothing behind', async () => {
    const errs = await errorsDuring(async () => {
      const g = await bootHeadless('all'); g.ctx.player.god = true; const round = () => { for (const cp of [null, 'refinery_big', 'outriders', 'crane_mid', 'battery', 'boss', 'boss_3']) { g.start(cp); g.step(240); g.ctx.combat.explode({ pos: g.ctx.player.body.pos.clone().setX(4), radius: 5, damage: 500, kind: 'large', team: 'player', selfDamage: 0 }); g.step(60); } g.toMenu(); g.step(120); };
      round(); round(); const a = census(g); for (let i = 0; i < 4; i++) round(); const b = census(g); console.log('after 2 rounds', JSON.stringify(a), '\nafter 6 rounds', JSON.stringify(b));
      for (const k of ['listeners', 'targets', 'colliders', 'projectiles', 'interactions']) expect(b[k], k).toBeLessThanOrEqual(a[k] + 2); expect(b.objects).toBeLessThan(a.objects * 1.05 + 40);
    }); expect(errs).toEqual([]);
  });
});
