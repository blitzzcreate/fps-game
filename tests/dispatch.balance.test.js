// How long the fight with Dispatch takes a pilot with the real controls and every real module. Slow, prints numbers, checks nothing about balance:
//   HP_PILOT=normal,hard HP_RUNS=2 npx vitest run tests/dispatch.balance.test.js --reporter=verbose
import { describe, it, expect } from 'vitest'; import { bootHeadless } from './helpers.js'; import { fly } from './mission.pilot.js';
const levels = (process.env.HP_PILOT ?? '').split(',').filter(Boolean), runs = +(process.env.HP_RUNS ?? 1), from = process.env.HP_FROM ?? 'dispatch';
describe.skipIf(!levels.length)('pilot against Dispatch', () => {
  for (const level of levels.length ? levels : ['normal']) for (let n = 0; n < runs; n++) it(`${level} ${n + 1}`, async () => {
    const g = await bootHeadless('all', { models: false }), { ctx } = g, D = ctx.dispatch; ctx.settings.difficulty = level; ctx.rng.s = (n + 1) * 7919; g.start(from); const f = {}, at = (p = D.phase) => (f[p] ??= { t: 0, open: 0, foe: 0, dealt: 0, parts: [], att: {} }); let last = 0;
    ctx.events.on('tick', () => {}); ctx.events.on('dispatch:hurt', () => {}); ctx.events.on('hit', (h) => { if (/^dispatch_(relay|feeder|core)/.test(h.target.id ?? '')) at().dealt += h.amount; }); ctx.events.on('dispatch:part', (p) => at().parts.push(`${p.name}@${Math.round(at().t)}`)); ctx.events.on('dispatch:attack', (p) => { if (p.stage === 'start') at().att[p.name] = (at().att[p.name] ?? 0) + 1; });
    const res = fly(g, { seconds: 2400, stuck: 400, until: () => { if (D.active && !D.dying && g.state === 'playing') { const q = at(), dt = 1 / 60; q.t += dt; if (Object.values(D.phase === 1 ? D.relays : D.feeders).some((r) => r.alive && r.open > 0) || D.open) q.open += dt; if (ctx.enemies.alive.some((e) => e.target.alive && e.target.aimPoint?.(ctx.player.eyePos.clone()).distanceTo(ctx.player.eyePos) < 15)) q.foe += dt; } last = D.phase; return D.dying; } });
    console.info(`PILOT ${level} ${n + 1}: deaths ${res.deaths} ${res.why ?? ''}\n` + Object.entries(f).map(([p, q]) => `  phase ${p}: ${q.t.toFixed(0)} s, something open ${q.open.toFixed(0)} s, robot close ${q.foe.toFixed(0)} s, dealt ${q.dealt.toFixed(0)} ${q.parts.join(' ')} ${JSON.stringify(q.att)}`).join('\n') + `\n  ${Object.entries(res.beats).map(([k, b]) => `${k} ${b.deaths} deaths ${JSON.stringify(b.by)}`).join('; ')}`); expect(last).toBeGreaterThan(0);
  }, 1800000);
});
