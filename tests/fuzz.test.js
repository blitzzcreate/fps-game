// A clumsy player mashes the controls on every vehicle. Nobody may get trapped, fall through the floor or end up with broken numbers.
import { describe, it, expect } from 'vitest'; import { Vector3 } from 'three'; import { bootHeadless, errorsDuring } from './helpers.js'; import { RNG } from '../src/core/math.js';
const SECONDS = +(process.env.HP_FUZZ ?? 75), v = new Vector3();
describe('fuzz', () => {
  for (const [id, starts] of [['tail', ['player_start', 'cp_tail_mid', 'tail_c_3']], ['refinery', ['cp_refinery', 'ref_2', 'cp_refinery_mid', 'ref_3']], ['crane', ['cp_crane', 'cp_crane_mid', 'crane_7']], ['gundeck', ['cp_gundeck', 'cp_boss', 'health_g3']], ['outrider_a', ['land']], ['outrider_c', ['land']], ['slagcar', ['cp_slagcar', 'cp_slagcar_mid', 'slag_e7']], ['foundry', ['cp_foundry', 'cp_foundry_mid', 'fnd_8', 'cp_foundry_big']], ['casthouse', ['cp_casthouse', 'cp_auditor', 'cast_7']], ['vesper', ['cp_vesper']]]) it(`${id}: no traps`, async () => {
    const traps = []; const errs = await errorsDuring(async () => {
      const g = await bootHeadless('player,convoy,weapons,turrets'); const c = g.ctx, rng = new RNG(id.length * 977 + 5); g.start(); if (['slagcar', 'foundry', 'casthouse', 'vesper'].includes(id)) { const hot = () => { c.convoy.setTrain(2); c.convoyArt.presses?.setActive?.('foundry', true); c.convoyArt.ladles?.setActive?.(id, true); }; hot(); c.events.on('run:start', () => { hot(); }); } if (id === 'outrider_a') c.convoy.place(id, 14, 20); if (id === 'outrider_c') c.convoy.place(id, -14, -84); if (id === 'refinery') c.convoyArt.shutter('refinery', 'shutter_1', false, 0);
      for (const s of starts) {
        const P = c.convoy.get(id); c.player.health = 100; c.player.god = true; c.player.teleport(P.markerWorld(s), rng.range(0, 6.28)); const down = {}; let mx = 0, my = 1, turn = 0, t = 0, next = 0, still = 0; const anchor = new Vector3().copy(P.toLocal(c.player.body.pos, v));
        c.input.bot = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, down };
        for (let i = 0; i < SECONDS * 60; i++, t += 1 / 60) {
          if (t > next) { next = t + rng.range(0.25, 1.3); mx = rng.range(-1, 1); my = rng.range(-0.6, 1); turn = rng.range(-0.05, 0.05); down.sprint = rng.chance(0.7); down.slide = rng.chance(0.25); }
          down.jump = rng.chance(0.03); down.dash = rng.chance(0.01); c.input.bot.move.x = mx; c.input.bot.move.y = my; c.input.bot.look.x = turn; g.step(1); if (g.state !== 'playing') { g.start(); /* god mode is on, so only a script can end up here */ c.player.teleport(P.markerWorld(s)); }
          const b = c.player.body, l = P.toLocal(b.pos, v); if (![b.pos.x, b.pos.y, b.pos.z, b.vel.x, b.vel.y, b.vel.z].every(Number.isFinite)) throw new Error('broken numbers'); expect(b.vel.length()).toBeLessThan(60); expect(l.y).toBeGreaterThan(-0.5); expect(l.y).toBeLessThan(26);
          if (l.distanceTo(anchor) > 0.9 || c.player.tumbling) { anchor.copy(l); still = 0; } else if ((still += 1 / 60) > 9) { traps.push(`${id} ${l.toArray().map((x) => x.toFixed(2))} standing room ${!c.physics.overlapsCapsule(b.pos, b.radius, 1.8)} on ${b.groundCollider?.name} walls ${b.walls.map((w) => w.collider.name)}`); c.player.teleport(P.markerWorld(s)); anchor.copy(P.toLocal(c.player.body.pos, v)); still = 0; }
        }
      }
    }); expect(errs).toEqual([]); expect(traps).toEqual([]);
  });
});
