// How long the fight with the Chairman takes somebody who can die, with the real controls, the real room and the real robots. Slow, prints numbers, checks only that it ends:
//   HP_PILOT=story,normal,hard HP_RUNS=5 npx vitest run tests/chairman.balance.test.js --reporter=verbose
import { describe, it, expect } from 'vitest'; import { bootHeadless } from './helpers.js'; import { Member, stage } from './chairman.player.js';
const levels = (process.env.HP_PILOT ?? '').split(',').filter(Boolean), runs = +(process.env.HP_RUNS ?? 1);
describe.skipIf(!levels.length)('player against the Chairman', () => {
  for (const level of levels.length ? levels : ['normal']) for (const hoists of [true, false]) it(`${level}, ${hoists ? 'hoists' : 'guns'}`, async () => {
    for (let n = 0; n < runs; n++) {
      const g = await bootHeadless('chairman,player,convoy,enemies', { models: false }), { ctx } = g, B = ctx.chairman, t = [0, 0, 0, 0]; ctx.settings.difficulty = level; stage(g); ctx.rng.s = (n + 1) * 7919; const bot = new Member(g, { hoists, human: true }); let deaths = 0; const died = [0, 0, 0, 0];
      ctx.events.on('chairman:part', () => { if (ctx.player.health < 70) ctx.player.heal(35); }); /* the kit he shakes out */ B.start(1); for (let i = 0; i < 60 * 1200 && !B.dying; i++) { t[B.phase] += 1 / 60; bot.tick(); if (!ctx.player.alive) { deaths++; died[B.phase]++; const p = B.phase; ctx.input.bot = null; stage(g, undefined, { again: true }); bot.marks.clear(); bot.pen = bot.beam = bot.gap = null; B.start(p); } }
      process.stderr.write(`${level} ${hoists ? 'hoists' : 'guns  '} ${n + 1}: ${t.slice(1).map((x) => Math.round(x)).join(' ')} sum ${Math.round(t[1] + t[2] + t[3])}, deaths ${deaths} (${died.slice(1).join(' ')}), drops ${bot.drops} low ${bot.low.toFixed(2)} ${JSON.stringify(Object.fromEntries(Object.entries(bot.taken).map(([k, v]) => [k.replace('chairman_', ''), Math.round(v)])))} ${bot.log.join(' ')}\n`); expect(B.dying).toBe(true);
    }
  }, 1800000);
});
