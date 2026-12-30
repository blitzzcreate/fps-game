// How long the fight with the Crown takes somebody who can die, with the real controls, the core's own water and the real robots. Slow, prints numbers, checks only that it ends:
//   HP_PILOT=story,normal,hard HP_RUNS=5 npx vitest run tests/crown.balance.test.js --reporter=verbose
import { describe, it, expect } from 'vitest'; import { bootHeadless } from './helpers.js'; import { Usher, stage } from './crown.player.js';
const levels = (process.env.HP_PILOT ?? '').split(',').filter(Boolean), runs = +(process.env.HP_RUNS ?? 1), real = process.env.HP_REAL ?? 'crown,player,convoy,enemies', ways = (process.env.HP_WAY ?? 'rain,guns').split(',');
describe.skipIf(!levels.length)('player against the Crown', () => {
  for (const level of levels.length ? levels : ['normal']) for (const way of ways) it(`${level}, ${way}`, async () => {
    for (let n = 0; n < runs; n++) {
      const g = await bootHeadless(real, { models: false }), { ctx } = g, B = ctx.crown, t = [0, 0, 0, 0], low = [0, 100, 100, 100]; ctx.settings.difficulty = level; stage(g); ctx.rng.s = (n + 1) * 7919; for (let k = 0; k < 40 * n; k++) g.step(1); g.teleport('crossing', [[0, 0.62, 31.6], [-12, 0.62, 27], [14, 0.62, 27]][n % 3]); g.step(5); const bot = new Usher(g, { rain: way === 'rain', human: true }); let deaths = 0; const died = [0, 0, 0, 0];
      ctx.events.on('crown:part', () => { if (ctx.player.health < 70) ctx.player.heal(35); }); /* the kit it shakes out */ B.start(1); for (let i = 0; i < 60 * 900 && !B.dying; i++) { t[B.phase] += 1 / 60; low[B.phase] = Math.min(low[B.phase], ctx.player.health); bot.tick(); if (!ctx.player.alive) { deaths++; died[B.phase]++; const p = B.phase; ctx.input.bot = null; stage(g, ['', 'cp_crown', 'cp_crown_2', 'cp_crown_3'][p], { again: true }); bot.forget(); B.start(p); } }
      process.stderr.write(`${level} ${way} ${n + 1}: ${t.slice(1).map((x) => Math.round(x)).join(' ')} sum ${Math.round(t[1] + t[2] + t[3])}, health left ${Math.round(ctx.player.health)}, lowest ${low.slice(1).map(Math.round).join(' ')}, deaths ${deaths} (${died.slice(1).join(' ')}), falls ${bot.falls}, plates ${bot.plates} ${JSON.stringify(Object.fromEntries(Object.entries(bot.taken).map(([k, v]) => [k.replace('crown_', ''), Math.round(v)])))} ${bot.log.join(' ')}\n`); expect(B.dying).toBe(true);
    }
  }, 1800000);
});
