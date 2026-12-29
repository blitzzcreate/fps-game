// How long the fight with the Trustee takes somebody who can die, with the real controls, the real ice and the real robots. Slow, prints numbers, checks only that it ends:
//   HP_PILOT=story,normal,hard HP_RUNS=5 npx vitest run tests/trustee.balance.test.js --reporter=verbose
import { describe, it, expect } from 'vitest'; import { bootHeadless } from './helpers.js'; import { Ward, stage } from './trustee.player.js';
const levels = (process.env.HP_PILOT ?? '').split(',').filter(Boolean), runs = +(process.env.HP_RUNS ?? 1), real = process.env.HP_REAL ?? 'trustee,player,convoy,enemies';
describe.skipIf(!levels.length)('player against the Trustee', () => {
  for (const level of levels.length ? levels : ['normal']) for (const salt of [true, false]) it(`${level}, ${salt ? 'salt' : 'guns'}`, async () => {
    for (let n = 0; n < runs; n++) {
      const g = await bootHeadless(real, { models: false }), { ctx } = g, B = ctx.trustee, t = [0, 0, 0, 0]; ctx.settings.difficulty = level; stage(g); ctx.rng.s = (n + 1) * 7919; for (let k = 0; k < 40 * n; k++) g.step(1); g.teleport('pond', [[0, 6, 32.4], [-12, 6, 30], [14, 6, 29]][n % 3]); g.step(5); const bot = new Ward(g, { salt, human: true }); let deaths = 0; const died = [0, 0, 0, 0];
      ctx.events.on('trustee:part', () => { if (ctx.player.health < 70) ctx.player.heal(35); }); /* the kit it shakes out */ B.start(1); for (let i = 0; i < 60 * 900 && !B.dying; i++) { t[B.phase] += 1 / 60; bot.tick(); if (!ctx.player.alive) { deaths++; died[B.phase]++; const p = B.phase; ctx.input.bot = null; stage(g, ['', 'cp_trustee', 'cp_trustee_2', 'cp_trustee_3'][p], { again: true }); bot.forget(); B.start(p); } }
      process.stderr.write(`${level} ${salt ? 'salt' : 'guns'} ${n + 1}: ${t.slice(1).map((x) => Math.round(x)).join(' ')} sum ${Math.round(t[1] + t[2] + t[3])}, deaths ${deaths} (${died.slice(1).join(' ')}), plates ${bot.plates}, dunked ${bot.dunked} ${JSON.stringify(Object.fromEntries(Object.entries(bot.taken).map(([k, v]) => [k.replace('trustee_', ''), Math.round(v)])))} ${bot.log.join(' ')}\n`); expect(B.dying).toBe(true);
    }
  }, 1800000);
});
