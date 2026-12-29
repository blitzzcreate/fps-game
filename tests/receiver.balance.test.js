// How long the fight with the Receiver takes somebody who can die, with the real controls, the real locks and the real robots. Slow, prints numbers, checks only that it ends:
//   HP_PILOT=story,normal,hard HP_RUNS=5 npx vitest run tests/receiver.balance.test.js --reporter=verbose
import { describe, it, expect } from 'vitest'; import { bootHeadless } from './helpers.js'; import { Bidder, stage } from './receiver.player.js';
const levels = (process.env.HP_PILOT ?? '').split(',').filter(Boolean), runs = +(process.env.HP_RUNS ?? 1), real = process.env.HP_REAL ?? 'receiver,player,convoy,enemies';
describe.skipIf(!levels.length)('player against the Receiver', () => {
  for (const level of levels.length ? levels : ['normal']) for (const water of [true, false]) it(`${level}, ${water ? 'water' : 'guns'}`, async () => {
    for (let n = 0; n < runs; n++) {
      const g = await bootHeadless(real, { models: false }), { ctx } = g, B = ctx.receiver, t = [0, 0, 0, 0]; ctx.settings.difficulty = level; stage(g); ctx.rng.s = (n + 1) * 7919; const bot = new Bidder(g, { water, human: true }); let deaths = 0; const died = [0, 0, 0, 0];
      ctx.events.on('receiver:part', () => { if (ctx.player.health < 70) ctx.player.heal(35); }); /* the kit it shakes out */ B.start(1); for (let i = 0; i < 60 * 1200 && !B.dying; i++) { t[B.phase] += 1 / 60; bot.tick(); if (!ctx.player.alive) { deaths++; died[B.phase]++; const p = B.phase; ctx.input.bot = null; stage(g, ['', 'cp_receiver', 'cp_receiver_2', 'cp_receiver_3'][p], { again: true }); bot.forget(); B.start(p); } }
      process.stderr.write(`${level} ${water ? 'water' : 'guns'} ${n + 1}: ${t.slice(1).map((x) => Math.round(x)).join(' ')} sum ${Math.round(t[1] + t[2] + t[3])}, deaths ${deaths} (${died.slice(1).join(' ')}), plates ${bot.plates}, over ${bot.overs} ${JSON.stringify(Object.fromEntries(Object.entries(bot.taken).map(([k, v]) => [k.replace('receiver_', ''), Math.round(v)])))} ${bot.log.join(' ')}\n`); expect(B.dying).toBe(true);
    }
  }, 1800000);
});
