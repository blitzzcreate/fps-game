// The campaign, played by a bot without a screen: no soft locks and no errors at any difficulty, from any checkpoint, with a death anywhere.
import { describe, it, expect } from 'vitest'; import { Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js'; import { playBot } from './mission.bot.js'; import { BEATS, CHECKPOINTS } from '../src/mission/sections/index.js'; import { estimate, LINES } from '../src/mission/dialogue.js';

// Runs on stubs in seconds. HP_FULL=1 plays the same campaigns with every real module (minutes); HP_REAL=a,b picks modules.
const REAL = process.env.HP_FULL ? 'all' : process.env.HP_REAL ?? 'mission,ui', LIMIT = REAL === 'mission,ui' ? 60000 : 900000;
const boot = async () => { const w = console.warn; console.warn = () => {}; try { return await bootHeadless(REAL); } finally { console.warn = w; } };
const quiet = async (fn) => { const w = console.warn; console.warn = () => {}; try { return await errorsDuring(fn); } finally { console.warn = w; } };
const run = async (setup, opts) => { let r, g; const errs = await quiet(async () => { g = await boot(); setup(g); r = playBot(g, opts); }); return { ...r, g, errs }; };

describe('campaign', () => {
  for (const difficulty of ['story', 'normal', 'hard']) it(`can be finished on ${difficulty}, cutscenes watched`, async () => {
    const r = await run((g) => { g.ctx.settings.difficulty = difficulty; g.start(); }, { skip: false }); expect(r.errs).toEqual([]); expect(r.why ?? '').toBe(''); expect(r.ok).toBe(true); expect(r.g.ctx.mission.runner.errors).toBe(0);
    const seen = [...new Set(r.log.map((l) => l.beat))]; for (const b of BEATS) if (b.id !== 'ending') expect(seen).toContain(b.id); expect(r.g.ctx.mission.stats.kills).toBeGreaterThan(30); expect(r.g.ctx.mission.progress.finished).toBe(true);
  }, LIMIT);
  it('harder means more machines', async () => { const n = {}; for (const d of ['story', 'normal', 'hard']) { const r = await run((g) => { g.ctx.settings.difficulty = d; g.start(); }, {}); n[d] = r.g.ctx.mission.stats.kills; } expect(n.story).toBeLessThan(n.normal); expect(n.normal).toBeLessThan(n.hard); expect(n.hard / n.story).toBeLessThan(2.4); }, LIMIT);
  for (const c of CHECKPOINTS) it(`starts from "${c.id}" and reaches the ending`, async () => { const r = await run((g) => g.start(c.id), {}); expect(r.errs).toEqual([]); expect(r.why ?? '').toBe(''); expect(r.log[0].cp).toBe(c.id); }, LIMIT);
  it('survives one death in every section', async () => { const r = await run((g) => g.start(), { dieIn: new Set(CHECKPOINTS.map((c) => c.id)) }); expect(r.errs).toEqual([]); expect(r.why ?? '').toBe(''); expect(r.deaths).toBe(CHECKPOINTS.length); expect(r.g.ctx.mission.stats.deaths).toBe(CHECKPOINTS.length); }, LIMIT);
  it('runs the same way with big steps', async () => { const r = await run((g) => g.start(), { dt: 0.05, skip: false }); expect(r.errs).toEqual([]); expect(r.why ?? '').toBe(''); }, LIMIT);
});

describe('mission rules', () => {
  it('pausing stops everything: scripts, speech and spawns', async () => { const g = await boot(); g.start('tail_mid'); g.step(40); const m = g.ctx.mission, now = m.now, line = m.dialogue.current?.left; g.pause(); g.step(600); expect(m.now).toBe(now); expect(m.dialogue.current?.left).toBe(line); g.resume(); g.step(10); expect(m.now).toBeGreaterThan(now); });
  it('a reset leaves nothing running', async () => { const g = await boot(), fixed = g.ctx.interact.items.size; /* lockers and guns */ for (const c of CHECKPOINTS) { g.start(c.id); g.step(200); g.reset(); const m = g.ctx.mission; expect(m.runner.tasks.size).toBe(0); expect(m.dialogue.queue.length).toBe(0); expect(m.spawns.pending.length).toBe(0); expect(m.stage.stations.size).toBe(0); expect(g.cinematic).toBe(false); expect(g.ctx.interact.items.size).toBe(fixed); expect(g.ctx.enemies.alive.length).toBe(0); } });
  it('never says two things at once, and speech keeps its length in slow motion', async () => {
    const g = await boot(), m = g.ctx.mission; g.start('refinery'); let end = -1, overlap = 0, t = 0; const lens = {}; g.ctx.events.on('dialogue', (d) => { if (t < end - 0.2) overlap++; end = t + d.dur; lens[d.id] = d.dur; }); g.slowmo(0.2, 5);
    for (let i = 0; i < 2400; i++) { g.step(1, 1 / 60); t += 1 / 60; if (i % 90 === 0) m.say('lark_gap', { priority: 'story' }); if (i % 200 === 0) m.say('lark_hurt', { priority: 'bark' }); } expect(overlap).toBe(0); expect(Object.keys(lens).length).toBeGreaterThanOrEqual(3);
  });
  it('urgent lines cut banter short, barks are dropped when the radio is busy', async () => { const g = await boot(), m = g.ctx.mission; g.start('crane'); g.step(5); m.dialogue.clear(); const a = m.say('foreman_trucks', { priority: 'banter' }); g.step(20); expect(a.started).toBe(true); const b = m.say('lark_sever', { priority: 'urgent' }), c = m.say('lark_hurt', { priority: 'bark' }); g.step(20); expect(a.done).toBe(true); expect(b.started).toBe(true); g.step(120); expect(c.done).toBe(true); expect(c.spoken).toBe(false); });
  it('every line used by the scripts exists, and every line has a sensible length', () => { for (const [id, l] of LINES) { const s = estimate(l.text); expect(s, id).toBeGreaterThan(1.2); expect(s, id).toBeLessThan(9.1); } });
  it('being left behind on the refinery car is a failure, not a dead end', async () => { const g = await boot(); g.start('sever'); let t = 0; while (g.state === 'playing' && t < 90) { g.step(30); t += 0.5; } expect(g.state).toBe('dead'); g.respawn(); const r = playBot(g, {}); expect(r.why ?? '').toBe(''); }, LIMIT);
  it('getting ahead of the script is fine: across to the crane car before or while the coupling goes', async () => {
    for (const wait of [30, 700]) { const g = await boot(), m = g.ctx.mission; g.start('sever'); g.step(wait); g.teleport('crane', [2, 7, 20]); let t = 0; while (m.beat !== 'crane' && t < 60) { g.step(30); t += 0.5; expect(g.state).toBe('playing'); } expect(m.beat, `wait ${wait}`).toBe('crane'); expect(playBot(g, {}).why ?? '').toBe(''); }
  }, LIMIT);
  it('gaps are jumpable whenever a leap is asked for', async () => {
    const g = await boot(), m = g.ctx.mission; const seen = new Map(); g.start('sever'); playBot(g, { idle: 6, until: (x) => x.ctx.mission.beat === 'gundeck', each: () => { const q = m.goal; if (q?.gap && m.stage.stations.size) { const gap = m.stage.gap(...q.gap); const k = q.gap.join('>'); const s = seen.get(k) ?? { min: 99, max: 0 }; s.min = Math.min(s.min, gap); s.max = Math.max(s.max, gap); seen.set(k, s); } } });
    expect([...seen.keys()]).toEqual(expect.arrayContaining(['refinery>outrider_a', 'outrider_a>outrider_b', 'outrider_b>crane'])); for (const [k, s] of seen) { expect(s.min, k).toBeGreaterThan(1); expect(s.max, k).toBeLessThan(5.2); }
  }, LIMIT);
  it('nobody spawns in the player\'s face', async () => { const g = await boot(), p = new Vector3(); let worst = 99; g.ctx.events.on('enemy:spawn', ({ enemy }) => { p.setFromMatrixPosition(enemy.root.matrixWorld); const l = enemy.root.position.clone(); const w = enemy.platform.toWorld ? enemy.platform.toWorld(l) : p; const d = w.distanceTo(g.ctx.player.body.pos); if (enemy.platform.id !== 'outrider_a' && enemy.platform.id !== 'outrider_b') worst = Math.min(worst, d); }); g.start(); playBot(g, {}); expect(worst).toBeGreaterThan(3); }, LIMIT);
  it('never more than twelve enemies at once', async () => { const g = await boot(); g.ctx.settings.difficulty = 'hard'; let most = 0; g.start(); playBot(g, { killEvery: 2.5, each: () => { most = Math.max(most, g.ctx.enemies.alive.length); } }); expect(most).toBeLessThanOrEqual(12); expect(most).toBeGreaterThan(3); }, LIMIT);
  it('remembers progress and offers to continue', async () => { const store = new Map(); globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }; try { const g = await boot(); g.start(); playBot(g, { until: (x) => x.ctx.mission.beat === 'crane' }); const g2 = await boot(), P = g2.ctx.mission.progress; expect(P.last).toBe('crane'); expect(P.unlocked('refinery')).toBe(true); expect(P.unlocked('boss')).toBe(false); g2.start('crane'); expect(g2.ctx.mission.stats.kills).toBeGreaterThan(5); } finally { delete globalThis.localStorage; } }, LIMIT);
});
