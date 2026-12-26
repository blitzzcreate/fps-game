// Every attack hurts a player who stands still and misses one who makes the intended move. Real player movement, real hit volumes.
import { describe, it, expect, beforeAll } from 'vitest'; import { bootHeadless } from './helpers.js';

let g, ctx, B, taken = 0;
beforeAll(async () => { g = await bootHeadless('boss,turrets,player', { models: false }); ctx = g.ctx; B = ctx.boss; ctx.events.on('player:damage', ({ amount }) => (taken += amount)); }, 60000);

/** Run attack `name` against a player at gun-deck x, z. bot(t, s) returns the input for each tick. Returns damage taken. */
function duel(phase, name, opts, [x, z], bot, { seconds = 6.5, yaw = 0, y = 7 } = {}) {
  g.start(); g.teleport('gundeck', [x, y, z], yaw); B.sandbox(phase); if (phase === 3) { B.rig.doors.reset(1); } g.step(20); taken = 0; ctx.player.health = 100; const job = B.attack(name, opts); let t = 0, done = -1; const s = { started: -1, wheel: null, stage: '' }; const off = ctx.events.on('boss:attack', (p) => { s.stage = p.stage; if (p.stage === 'start') s.started = t; });
  for (; t < seconds; t += 1 / 60) { const l = B.arena.player().clone(); ctx.input.bot = bot ? { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, down: {}, ...bot(t, s, l) } : null; g.step(1); if (job.done) { if (done < 0) done = t; if (t > done + (name === 'fist' ? 2 : 0.8)) break; } }
  ctx.input.bot = null; off(); return { dmg: taken, local: B.arena.player().clone(), platform: ctx.player.body.platform?.id ?? null, alive: ctx.player.alive };
}
const hubZ = () => B.arena.G.toLocal(B.rig.armR.H.clone()).z, /** Local z of the gantry where it crosses the player's x. */ barZ = (x) => { const W = B.arena.G.toLocal(B.rig.armR.W.clone()), E = B.arena.G.toLocal(B.rig.armR.cur.E.clone()); return W.z + ((E.z - W.z) * (W.x - x)) / (W.x - E.x); };

describe('phase 2: the wheel', () => {
  it('high sweep: hits a standing player', () => { for (const z of [12, 2, -8]) expect(duel(2, 'high', { from: 1 }, [0, z]).dmg, `z ${z}`).toBeGreaterThan(20); });
  it('high sweep: a slide towards it passes underneath', () => { for (const [z, from] of [[-6, 1], [0, 1], [2, -1]]) { const dir = from > 0 ? 180 : 0; const r = duel(2, 'high', { from }, [0, z], (t, s, l) => { const gap = Math.abs(hubZ() - l.z), go = s.started >= 0 && gap < 17; return { move: { x: 0, y: go || ctx.player.sliding ? 1 : 0 }, down: { sprint: go, slide: go && gap < 13.5 } }; }, { yaw: dir }); expect(r.dmg, `z ${z}`).toBe(0); expect(r.alive).toBe(true); } });
  it('high sweep: crouching or the trench is enough', () => { expect(duel(2, 'high', { from: 1 }, [0, 2], () => ({ down: { slide: true } })).dmg).toBe(0); expect(duel(2, 'high', { from: 1 }, [2.7, 2], () => ({}), { y: 5.9 }).dmg).toBe(0); });
  it('low sweep: hits a standing or crouching player', () => { for (const [bay, z] of [['rear', 14], ['mid', 0], ['front', -13]]) expect(duel(2, 'low', { bay, from: 0 }, [-1, z]).dmg, bay).toBeGreaterThan(18); expect(duel(2, 'low', { bay: 'mid', from: 0 }, [-1, 0], () => ({ down: { slide: true } })).dmg).toBeGreaterThan(18); });
  it('low sweep: a jump clears it', () => { for (const [bay, z, from] of [['rear', 14, 0], ['mid', 0, 0], ['mid', 3.4, 1], ['front', -13, 0]]) { const r = duel(2, 'low', { bay, from }, [-1, z], (t, s, l) => ({ down: { jump: s.started >= 0 && Math.abs(barZ(l.x) - l.z) < 2.9 } })); expect(r.dmg, `${bay} ${z}`).toBe(0); } });
  it('saw run: hits in its lane, misses one step aside', () => { expect(duel(2, 'thrust', { z: 1 }, [0, 1]).dmg).toBeGreaterThan(20); expect(duel(2, 'thrust', { z: 1 }, [0, 1], (t, s) => ({ move: { x: 0, y: s.stage === 'telegraph' && t < 2.2 ? 1 : 0 } })).dmg).toBe(0); });
  it('saw run: a dash at the last moment works', () => { let did = false; const r = duel(2, 'thrust', { z: 1 }, [2.0, 1], (t, s) => { const x = B.arena.G.toLocal(B.rig.armR.H.clone()).x, now = s.started >= 0 && x > -7.5 && !did; if (now) did = true; return { move: { x: 0, y: s.started >= 0 && x > -7.5 && x < 2 ? 1 : 0 }, down: { dash: now } }; }); expect(r.dmg).toBe(0); });
  it('slam: hits inside the circle, misses outside', () => { expect(duel(2, 'slam', {}, [0, 2]).dmg).toBeGreaterThan(15); expect(duel(2, 'slam', {}, [0, 2], (t, s) => ({ move: { x: 0, y: t > 0.8 ? 1 : 0 }, down: { sprint: true } })).dmg).toBe(0); });
  it('knockback never throws the player off the open side', () => { for (const [n, o, x, z] of [['slam', {}, -7, 3], ['thrust', { z: 1 }, -7, 1], ['high', { from: 1 }, -7, 2], ['low', { bay: 'mid', from: 0 }, -7, 1]]) { const r = duel(2, n, o, [x, z]); expect(r.platform, n).toBe('gundeck'); expect(r.dmg, n).toBeGreaterThan(0); } });
});

describe('phase 3: the furnace', () => {
  const crouch = () => ({ down: { slide: true } });
  it('high beam: hits a standing player anywhere on the deck', () => { for (const [x, z] of [[0, 10], [6.5, 0], [-4, -4], [0, -16]]) expect(duel(3, 'beam', { mode: 'high', from: 1 }, [x, z]).dmg, `${x},${z}`).toBeGreaterThan(18); });
  it('high beam: crouch, slide or trench', () => { for (const [x, z] of [[0, 10], [6.5, 0], [-4, -4]]) expect(duel(3, 'beam', { mode: 'high', from: 1 }, [x, z], crouch).dmg, `${x},${z}`).toBe(0); expect(duel(3, 'beam', { mode: 'high', from: 1 }, [2.7, 0], crouch, { y: 5.9 }).dmg).toBe(0); });
  it('low beam: hits in the open, not behind a bulwark or in the trench', () => { expect(duel(3, 'beam', { mode: 'low', from: 1 }, [-0.5, 2]).dmg).toBeGreaterThan(18); expect(duel(3, 'beam', { mode: 'low', from: 1 }, [2.7, 2], crouch, { y: 5.9 }).dmg).toBe(0); });
  it('low beam: a jump clears it', () => { const r = duel(3, 'beam', { mode: 'low', from: 1 }, [-0.5, 4], (t, s, l) => { const e = B.beamEnd; return { down: { jump: s.started >= 0 && !!e && B.arena.G.toLocal(e.clone()).z - l.z < 3.1 && B.arena.G.toLocal(e.clone()).z > l.z } }; }); expect(r.dmg).toBe(0); });
  it('rake: hits whoever stays in its lane, wherever that is', () => { for (const [x, z] of [[-2, -10], [0.5, -12], [-6, -9.5], [1, -3]]) expect(duel(3, 'rake', {}, [x, z]).dmg, `${x},${z}`).toBeGreaterThan(15); });
  it('rake: walk out of the lane, or be in the trench, on the far side or beside a bulwark', () => { for (const y of [1, -1]) expect(duel(3, 'rake', {}, [-2, -11], (t) => ({ move: { x: 0, y: t > 0.6 ? y : 0 } })).dmg, `walking ${y}`).toBe(0); expect(duel(3, 'rake', {}, [2.7, -8.5], null, { y: 5.9 }).dmg, 'trench').toBe(0); expect(duel(3, 'rake', {}, [5.6, -10]).dmg, 'far side').toBe(0); expect(duel(3, 'rake', {}, [-0.6, -6]).dmg, 'bulwark').toBe(0); });
  it('rake: throws the player up and back, never off the open side', () => { for (const x of [-7, -4, 0]) { const r = duel(3, 'rake', {}, [x, -10]); expect(r.dmg, `x ${x}`).toBeGreaterThan(0); expect(r.platform, `x ${x}`).toBe('gundeck'); } });
  it('a high perch is no shelter from its guns', () => { for (const [x, z] of [[5.6, -24.4], [5.6, -28.2]]) { expect(duel(3, 'cannon', { shots: 1 }, [x, z], null, { y: 9.25 }).dmg, `shell ${z}`).toBeGreaterThan(15); expect(duel(3, 'strafe', {}, [x, z], null, { y: 9.25 }).dmg, `bullets ${z}`).toBeGreaterThan(6); } });
  it('its rage finds a player who hides at the back of the deck', () => { let far = 0; const r = duel(3, 'rage', { round: 0 }, [-3, 12], () => { far = Math.max(far, B.arena.G.toLocal(B.rig.armL.S.clone()).z); return {}; }, { seconds: 12 }); expect(far).toBeGreaterThan(-6); expect(r.dmg).toBeGreaterThan(30); });
  it('fist: hits on the spot, and its shock ring is jumped', () => { expect(duel(3, 'fist', {}, [-2, -10]).dmg).toBeGreaterThan(15); const ring = (bot) => duel(3, 'fist', { x: -4, z: -14 }, [0, -3], bot); expect(ring().dmg).toBeGreaterThan(5); expect(ring((t, s, l) => ({ down: { jump: !!B.ringR && Math.hypot(l.x + 4, l.z + 14) - B.ringR < 3 && B.ringR > 0 } })).dmg).toBe(0); });
});

describe('phase 1: from the deck', () => {
  it('shells are aimed at the rail under a gunner, not at the seat', () => {
    g.start(); g.teleport('gundeck', [-4, 7, 3]); ctx.turrets.setActive('battery', true); g.step(5); ctx.turrets.get('battery').use(); g.step(50); expect(ctx.player.mounted?.id).toBe('battery'); expect(B.arena.perch()).toBe(0); B.sandbox(1); g.step(20); taken = 0; ctx.player.health = 100; const job = B.attack('cannon', { shots: 1 }); for (let i = 0; i < 300 && !job.done; i++) g.step(1); g.step(30); expect(taken).toBeLessThan(20); ctx.turrets.get('battery').leave();
  });
  it('missiles and shells hit where the circles are and nowhere else', () => { expect(duel(1, 'volley', { count: 4, pod: 'l' }, [0, 2], null, { seconds: 7 }).dmg).toBeGreaterThan(10); expect(duel(1, 'cannon', { shots: 1 }, [0, 13], null, { seconds: 4 }).dmg).toBeGreaterThan(10); expect(duel(1, 'cannon', { shots: 1 }, [0, 13], (t) => ({ move: { x: 0, y: t > 1.0 ? 1 : 0 }, down: { sprint: true } }), { seconds: 4 }).dmg).toBe(0); });
});
