// The Lift's attacks: each one hurts a player who stands still and misses one who makes the intended move, 0.3 s after there was something to see. Real player movement, real hit volumes, the coils and the plating of the ship.
import { describe, it, expect, beforeAll } from 'vitest'; import { bootHeadless } from './helpers.js'; import { F, stage } from './lift.player.js'; import { DECK, ROOM } from '../src/lift/arena.js'; import { CHAIN, DROP, RIVET, SALVAGE, SWEEP } from '../src/lift/attacks.js';

let g, ctx, B, taken = 0, kinds = []; const TAU = Math.PI * 2;
beforeAll(async () => { g = await bootHeadless('lift,player', { models: false }); ctx = g.ctx; B = ctx.lift; ctx.events.on('player:damage', ({ amount, info }) => { taken += amount; kinds.push(info.weapon); }); }, 60000);
const POS = { x: 0, y: 0 }, local = () => B.arena.player().clone(), LEVELS = ['story', 'normal', 'hard'];
/** Run attack `name` against a player at x, z. bot(t, s, local) returns the input for each tick; s knows the last event. at: where the Lift stands or hangs. */
function duel(phase, name, opts, [x, z, y = F], bot, { seconds = 16, tail = 1.2, before = null, level = 'normal', at = null } = {}) {
  ctx.settings.difficulty = level; stage(g); g.teleport(ROOM, [x, y, z]); ctx.player.yaw = 0; g.step(2); B.sandbox(phase); if (at) B.drive.put(at[0], at[1], B.drive.keel); before?.(); g.step(20); taken = 0; kinds = []; ctx.player.health = 100; const s = { stage: '' }; let t = 0, done = -1;
  const off = ctx.events.on('lift:attack', (p) => { if (p.name !== name && !(name === 'stamp' && p.name === 'drop')) return; s.stage = p.stage; s.pos = B.arena.G.toLocal(p.pos.clone()); if (p.side) s.side = p.side; if (p.dir) s.dir = p.dir; if (p.stage === 'telegraph') { s.first ??= t; s.told = t; s.time = p.time; } }), job = B.attack(name, opts);
  for (; t < seconds; t += 1 / 60) { ctx.input.bot = bot ? { move: POS, look: POS, down: {}, ...bot(t, s, local()) } : null; g.step(1); if (job.done) { if (done < 0) done = t; if (t > done + tail) break; } }
  ctx.input.bot = null; off(); g.step(2); return { dmg: taken, kinds: [...new Set(kinds)], local: local(), done: job.done, s };
}
const steer = (dx, dz, sprint = false, down = {}) => { const d = Math.hypot(dx, dz); if (d < 0.15) return { down }; if (sprint) ctx.player.yaw = Math.atan2(-dx, -dz); const y = ctx.player.yaw, x = dx / d, z = dz / d; return { move: { x: x * Math.cos(y) - z * Math.sin(y), y: -(x * Math.sin(y) + z * Math.cos(y)) }, down: { sprint, ...down } }; };

describe('rivets', () => {
  /** Phase, where the player is, where it is. */ const FANS = [[1, [0, 20], [0, 3]], [1, [-17, 0], [9, 12]], [1, [6, -10], [-9, 12]], [1, [0, 14], [0, 10]], [2, [0, 20], [0, 3]], [2, [13, 7], [-6, -4]], [3, [-7, 16], [0, 3]], [3, [6, -10], [0, 3]]];
  it('five lines, and one through whoever stands still: once 14', () => { for (const [ph, p, at] of FANS) { const r = duel(ph, 'rivet', {}, p, null, { at }); expect(r.kinds, `${ph} ${p}`).toEqual(['lift_rivet']); expect(r.dmg, `${ph} ${p}`).toBe(RIVET.amount); } });
  for (const level of LEVELS) it(`a step to the side, between two lines (${level})`, () => { for (const [ph, p, at] of FANS) for (const q of [1, -1]) { const r = duel(ph, 'rivet', {}, p, (t, s, l) => { if (s.told === undefined || t < s.told + s.time - RIVET.still + 0.3) return {}; const n = s.side, off = (l.x - p[0]) * n.x + (l.z - p[1]) * n.z; return Math.abs(off) < RIVET.gap / 2 - 0.18 ? steer(n.x * q, n.z * q) : {}; }, { at, level }); expect(r.dmg, `${ph} ${p} ${q}`).toBe(0); } });
  it('something solid between is cover', () => { expect(duel(2, 'rivet', {}, [-23.6, 7], null, { at: [6, 7] }).dmg).toBe(0); });
});
describe('what it drops', () => {
  const PLACES = [[0, 20], [-7, 16], [13, 7], [-17, 0], [6, -10], [0, 3]];
  it('comes down where the player stood: 34', () => { for (const p of PLACES) { const r = duel(1, 'stamp', {}, p, null, { at: [0, 3] }); expect(r.kinds, `${p}`).toEqual(['lift_drop']); expect(r.dmg).toBe(DROP.amount); expect(Math.hypot(r.s.pos.x - p[0], r.s.pos.z - p[1])).toBeLessThan(0.3); } });
  for (const level of LEVELS) it(`one runs out of its ring (${level})`, () => { for (const p of PLACES) { const r = duel(1, 'stamp', {}, p, (t, s, l) => { if (s.first === undefined || t < s.first + 0.3 || s.stage !== 'telegraph') return {}; const dx = l.x - s.pos.x, dz = l.z - s.pos.z, d = Math.hypot(dx, dz); return d > DROP.r + 0.8 ? {} : steer(d < 0.3 ? 1 : dx, d < 0.3 ? 0.3 : dz, true); }, { at: [0, 3], level }); expect(r.dmg, `${p}`).toBe(0); } });
  it('and lays the plate nearest to the player bare', () => { duel(1, 'stamp', {}, [0, 20], null, { at: [0, 3], seconds: 2.6 }); const q = B.parts.filter((k) => k.open); expect(q.length).toBe(1); expect(q[0].cause).toBe('drop'); });
});
/** Seconds until each arm is here. */ const arms = (l) => { const s = B.arms, P = Math.atan2(l.x - s.x, l.z - s.z); return s.arms.map((q) => { const d = (P - q.angle) * s.dir; return { low: q.low, t: (((d % TAU) + TAU) % TAU) / Math.max(0.6, s.v), turn: TAU / Math.max(0.6, s.v) }; }); }, hop = (l) => !!B.arms && arms(l).some((q) => q.low && q.t < 0.22), duck = (l) => !!B.arms && arms(l).some((q) => !q.low && (q.t < 0.4 || q.t > q.turn - 0.12));
describe('the anchor on its chain', () => {
  const PLACES = [[1, [0, 20], [0, 3]], [1, [-13, 7], [0, 3]], [1, [6, -10], [-3, 1]], [2, [0, 12], [0, 3]], [2, [11, -3], [0, 3]], [3, [-7, 16], [0, 3]]];
  it('takes whoever stands there by the ankles, once a turn', () => { for (const dir of [1, -1]) for (const [ph, p, at] of PLACES) { const r = duel(ph, 'chain', { dir, turns: 1 }, p, null, { at }); expect(r.kinds, `${ph} ${p}`).toEqual(['lift_chain']); expect(r.dmg, `${ph} ${p}`).toBe(CHAIN.amount); } });
  for (const level of LEVELS) it(`a jump (${level})`, () => { for (const dir of [1, -1]) for (const [ph, p, at] of PLACES) expect(duel(ph, 'chain', { dir }, p, (t, s, l) => ({ down: { jump: hop(l) } }), { at, level }).dmg, `${dir} ${ph} ${p}`).toBe(0); });
  it('a bulkhead between is cover', () => { expect(duel(1, 'chain', {}, [-23.6, 7], null, { at: [0, 3] }).dmg).toBe(0); });
});
describe('the sweep', () => {
  const PLACES = [[0, 20], [-13, 7], [6, -10], [0, 8]];
  it('one at the ankles, one at the head, and then a gap', () => { for (const dir of [1, -1]) for (const p of PLACES) { const r = duel(3, 'sweep', { dir, turns: 1 }, p, () => { ctx.player.health = 100; return {}; }); expect(r.kinds, `${p}`).toEqual(['lift_sweep']); expect(r.dmg, `${p}`).toBeGreaterThanOrEqual(SWEEP.amount * 2 - 1); } });
  it('jumping is not enough, nor ducking', () => { expect(duel(3, 'sweep', { turns: 1 }, [0, 20], (t, s, l) => ({ down: { jump: hop(l) } })).dmg).toBe(SWEEP.amount); expect(duel(3, 'sweep', { turns: 1 }, [0, 20], () => ({ down: { slide: !!B.arms } })).dmg).toBe(SWEEP.amount); });
  for (const level of LEVELS) it(`jump the low one, get under the high one (${level})`, () => { for (const dir of [1, -1]) for (const p of PLACES) expect(duel(3, 'sweep', { dir }, p, (t, s, l) => ({ down: { jump: hop(l), slide: duck(l) } }), { level }).dmg, `${dir} ${p}`).toBe(0); });
});
describe('salvage', () => {
  const PLACES = [[[0, 20], [0, 3]], [[-13, 7], [0, 3]], [[18, 17], [0, 3]], [[6, -10], [-5, 6]], [[-17, 0], [4, 3]], [[0, -16], [0, 3]]];
  it('comes through whoever stands there: 35', () => { for (const [p, at] of PLACES) { const r = duel(2, 'haul', {}, p, null, { at }); expect(r.kinds, `${p}`).toEqual(['lift_salvage']); expect(r.dmg, `${p}`).toBe(SALVAGE.amount); } });
  for (const level of LEVELS) it(`one gets out of the lane (${level})`, () => { for (const [p, at] of PLACES) for (const q of [1, -1]) { const u = [p[0] - at[0], p[1] - at[1]], d = Math.hypot(...u), n = [u[1] / d, -u[0] / d]; let first = -1; expect(duel(2, 'haul', {}, p, (t, s, l) => { if (B.pull && first < 0) first = t; const off = Math.abs((l.x - p[0]) * n[0] + (l.z - p[1]) * n[1]); return first >= 0 && t > first + 0.3 && off < SALVAGE.r + 0.75 ? steer(n[0] * q, n[1] * q) : {}; }, { at, level }).dmg, `${p} ${q}`).toBe(0); } });
  it('and one foot is stuck under all that', () => { duel(2, 'haul', {}, [0, 20], null, { at: [0, 3], seconds: 4 }); const q = B.parts.filter((k) => k.open); expect(q.length).toBe(1); expect(q[0].cause).toBe('salvage'); });
});
describe('plating', () => {
  it('lets go a second after its frame, and the fall costs nothing', () => {
    ctx.settings.difficulty = 'normal'; stage(g); g.teleport(ROOM, [-19.5, F, 7]); B.sandbox(2); ctx.convoyArt.coils.fire(ROOM, 'm_c1', 'player', { warn: 0.05 }); ctx.player.yaw = Math.PI / 2; for (let i = 0; i < 120 && !ctx.player.plate; i++) { ctx.input.bot = { move: { x: 0, y: 1 }, look: POS, down: {} }; g.step(1); } ctx.input.bot = null; expect(ctx.player.plate).toBeTruthy(); const ev = [], off = ctx.events.on('lift:plating', (e) => ev.push([e.stage, e.plating])); taken = 0; B.attack('plating'); g.step(50); expect(ctx.player.plate).toBeTruthy(); g.step(90); off(); expect(ev.map((e) => e[0])).toEqual(['warn', 'off']); expect(ev[0][1]).toBe('m_l1'); expect(ctx.player.plate).toBeFalsy(); expect(local().y).toBeLessThan(DECK + 1.5); expect(taken).toBe(0);
  });
  it('and goes on again where it wants its scrap, but never under its own feet', () => { stage(g); g.teleport(ROOM, [13, F, 7]); B.sandbox(2); const ev = [], off = ctx.events.on('lift:plating', (e) => ev.push(e.stage)); B.attack('plating'); g.step(150); off(); expect(ev).toEqual(['on']); expect(ctx.convoyArt.coils.get(ROOM, 'm_c2').by).toBe('lift'); expect(B.open).toBe(false); });
});
it('nobody who is dashing, or has only just been put back, is hurt', () => { expect(duel(1, 'stamp', {}, [0, 20], () => { ctx.player.invuln = 1; return {}; }, { at: [0, 3] }).dmg).toBe(0); });
