// How long the fight with the Lift takes somebody who can die, with the real controls. One run on normal is always made, and has to end within the length the bosses of this house have; more of them, with numbers:
//   HP_PILOT=story,normal,hard HP_RUNS=3 HP_REAL=lift,player,convoy,enemies npx vitest run tests/lift.balance.test.js --reporter=verbose
import { describe, it, expect } from 'vitest'; import { bootHeadless } from './helpers.js'; import { Salvor, stage } from './lift.player.js';
const pilot = (process.env.HP_PILOT ?? '').split(',').filter(Boolean), levels = pilot.length ? pilot : ['normal'], runs = +(process.env.HP_RUNS ?? 1), real = process.env.HP_REAL ?? 'lift,player', ways = (process.env.HP_WAY ?? 'coils,guns').split(',');
/** Seconds of fight, deaths included, on normal. */ const LENGTH = { coils: [90, 200], guns: [120, 270] };
describe('player against the Lift', () => {
  for (const level of levels) for (const way of ways) it(`${level}, ${way}`, async () => {
    for (let n = 0; n < runs; n++) {
      const g = await bootHeadless(real, { models: false }), { ctx } = g, B = ctx.lift, t = [0, 0, 0, 0], low = [0, 100, 100, 100]; ctx.settings.difficulty = level; stage(g); ctx.rng.s = (n + 1) * 7919; for (let k = 0; k < 40 * n; k++) g.step(1); g.teleport('magnethouse', [[4.4, 0.62, 31.6], [-7, 0.62, 17], [7, 0.62, 17]][n % 3]); g.step(5); const bot = new Salvor(g, { coils: way === 'coils', human: true }); let deaths = 0; const died = [0, 0, 0, 0];
      ctx.events.on('lift:part', () => { if (ctx.player.health < 70) ctx.player.heal(35); }); /* the kit it shakes out */ B.start(1); for (let i = 0; i < 60 * 900 && !B.dying; i++) { t[B.phase] += 1 / 60; low[B.phase] = Math.min(low[B.phase], ctx.player.health); bot.tick(); if (!ctx.player.alive) { deaths++; died[B.phase]++; const p = B.phase; ctx.input.bot = null; stage(g, ['', 'cp_lift', 'cp_lift_2', 'cp_lift_3'][p], { again: true }); bot.forget(); B.start(p); } } const sum = t[1] + t[2] + t[3];
      process.stderr.write(`${level} ${way} ${n + 1}: ${t.slice(1).map((x) => Math.round(x)).join(' ')} sum ${Math.round(sum)}, health left ${Math.round(ctx.player.health)}, lowest ${low.slice(1).map(Math.round).join(' ')}, deaths ${deaths} (${died.slice(1).join(' ')}), plates ${bot.plates}, bent ${bot.bent} ${JSON.stringify(Object.fromEntries(Object.entries(bot.taken).map(([k, v]) => [k.replace('lift_', ''), Math.round(v)])))} ${bot.log.join(' ')}\n`); expect(B.dying).toBe(true); if (level === 'normal') { expect(sum).toBeGreaterThan(LENGTH[way][0]); expect(sum).toBeLessThan(LENGTH[way][1]); }
    }
  }, 1800000);
});
