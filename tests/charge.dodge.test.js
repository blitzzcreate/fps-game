// The Charge's attacks: each one hurts a player who stands still and misses one who makes the intended move, 0.3 s after there was something to see. Real player movement, the real current, real hit volumes.
import { describe, it, expect, beforeAll } from 'vitest'; import { bootHeadless } from './helpers.js'; import { F, T } from './charge.player.js'; import { JOINTS } from '../src/charge/arena.js'; import { VOLT } from '../src/world/layout.js';

let g, ctx, B, taken = 0, kinds = [], holds = [];
beforeAll(async () => { g = await bootHeadless('charge,player', { models: false }); ctx = g.ctx; B = ctx.charge; ctx.events.on('player:damage', ({ amount, info }) => { taken += amount; kinds.push(info.weapon); }); ctx.events.on('player:held', (e) => holds.push(e)); }, 60000);
const POS = { x: 0, y: 0 }, local = () => B.arena.player().clone(), LEVELS = ['story', 'normal', 'hard'], uniq = (a) => [...new Set(a)];
/** Run attack `name` against a player at x, z. bot(t, s, local) returns the input for each tick; s knows the last event. */
function duel(phase, name, opts, [x, z, y = F], bot, { seconds = 16, tail = 1.2, before = null, wait = 20, level = 'normal', yaw = 0, at = null } = {}) {
  ctx.settings.difficulty = level; g.start(); ctx.convoy.setTrain(10); g.teleport('beds', [x, y, z]); ctx.player.yaw = yaw; g.step(2); B.sandbox(phase); if (at !== null) { B.drive.s = at * B.drive.length; B.drive._put(); } before?.(); g.step(wait); taken = 0; kinds = []; holds = []; ctx.player.health = 100; const s = { started: -1, told: -1, stage: '', n: 0 }; let t = 0, done = -1;
  const off = ctx.events.on('charge:attack', (p) => { if (p.name !== name) return; s.stage = p.stage; for (const k of ['from', 'to', 'gap', 'pos']) if (p[k]) s[k] = B.arena.G.toLocal(p[k].clone()); for (const k of ['still', 'pans', 'joint', 'bar', 'pipe']) s[k] = p[k] ?? s[k]; if (p.stage === 'telegraph') { s.first ??= t; s.told = t; s.time = p.time; s.n++; } if (p.stage === 'start') s.started = t; }), job = B.attack(name, opts);
  for (; t < seconds; t += 1 / 60) { ctx.input.bot = bot ? { move: POS, look: POS, down: {}, ...bot(t, s, local()) } : null; g.step(1); if (job.done) { if (done < 0) done = t; if (t > done + tail) break; } }
  ctx.input.bot = null; off(); g.step(5); return { dmg: taken, kinds: uniq(kinds), holds: [...holds], local: local(), done: job.done, s };
}
const steer = (dx, dz, sprint = false, down = {}) => { const d = Math.hypot(dx, dz); if (d < 0.2) return { down }; /* one runs where one looks */ if (sprint) ctx.player.yaw = Math.atan2(-dx, -dz); const y = ctx.player.yaw, x = dx / d, z = dz / d; return { move: { x: x * Math.cos(y) - z * Math.sin(y), y: -(x * Math.sin(y) + z * Math.cos(y)) }, down: { sprint, ...down } }; };
const goTo = (x, z, sprint = false) => (t, s, l) => steer(x - l.x, z - l.z, sprint);
/** Once there is something to see, 0.3 s later. */ const told = (bot, after = 0.3) => (t, s, l) => (s.first !== undefined && t > s.first + after ? bot(t, s, l) : {});
const frozen = (t, s) => s.told >= 0 && t > s.told + s.time - (s.still ?? 0.8) + 0.3;
const side = (s) => { const dx = s.to.x - s.from.x, dz = s.to.z - s.from.z, d = Math.hypot(dx, dz); return [-dz / d, dx / d]; };

describe('what it fires through the works', () => {
  /** A pan that rests wet, one that rests dry, and a place beside the copper on the bank. */ const PANS = [[-13, 17], [13, 15.4], [12, -12], [0, 14], [-12, 5]];
  it('a bar goes live under whoever stands in the brine, a dry pan is wetted first, and the frame is there for 1.2 s', () => {
    for (const p of PANS) { const r = duel(1, 'fire', {}, p, null); expect(r.kinds, `${p}`).toEqual(['shock']); expect(r.s.time).toBe(VOLT.warnBy); } const r = duel(1, 'fire', {}, [-14.6, 28.4], null); expect(r.kinds).toEqual([]); expect(r.s.bar, 'the copper nearest to them').toBe('b_n1');
  });
  for (const level of LEVELS) it(`from there one gets to the boards or a bank in time, 0.3 s after the frame has come (${level})`, () => { for (const p of PANS) for (const phase of [1, 2]) { if (phase === 2 && Math.abs(p[1]) < 6) continue; const go = (t, s, l) => { const n = [...JOINTS.map(([x0, z0, x1]) => (x0 === x1 ? [x0, l.z] : [l.x, z0])), [l.x < 0 ? -21 : 21, l.z]].sort((a, b) => Math.hypot(a[0] - l.x, a[1] - l.z) - Math.hypot(b[0] - l.x, b[1] - l.z))[0]; return s.bar ? goTo(...n, true)(t, s, l) : {}; }; const bot = (t, s, l) => { if (s.bar && s.barAt === undefined) s.barAt = t; return s.barAt !== undefined && t > s.barAt + 0.3 ? go(t, s, l) : {}; }; expect(duel(phase, 'fire', {}, p, bot, { level }).dmg, `${phase} ${p}`).toBe(0); } });
  it('the demand takes whoever stands in any wet pan, but for the one it stands in; boards, banks and a dry pan are safe', () => {
    for (const p of [[-13, 17], [13, 15], [-13, -12], [13, -14]]) expect(duel(2, 'surge', {}, p, null).kinds, `${p}`).toEqual(['shock']); for (const p of [[-6.8, 16, T], [13, 8.3, T], [0, 30], [0, 15], [2, 5.4]]) expect(duel(2, 'surge', {}, p, null).dmg, `${p}`).toBe(0);
    for (const level of LEVELS) expect(duel(2, 'surge', {}, [-13.6, 16.6], told(goTo(-13.6, 8.3, true)), { level }).dmg, level).toBe(0); // from the very middle of a pan
  });
  it('the sweep leaves the boards and the banks; every pan has its turn, and one can stand in any of them until its own frame comes', () => {
    for (const kind of ['spiral', 'counter', 'across']) { const r = duel(3, 'sweep', { kind }, [-6.8, 16, T], null, { wait: 100 }); expect(r.dmg, kind).toBe(0); expect([...r.s.pans].sort()).toEqual(['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9']); for (const p of [[-13, 17], [0, 15], [13, -5], [-13, -14], [3, -15]]) expect(duel(3, 'sweep', { kind }, p, null, { wait: 100 }).kinds, `${kind} ${p}`).toEqual(['shock']); }
  });
});

describe('what it throws', () => {
  /** Where the player is, where on its round it is (0: over the rear pan, a quarter: over the right one). */
  const LANES = [[[0, 31], 0.5], [[24, 6], 0.75], [[-24, -8], 0.1], [[-6.8, 15, T], 0.5], [[12, 8.3, T], 0.75], [[-13, 18], 0.4], [[5, -30], 0]];
  it('a bolt hits whoever stands in its lane, along the boards or off them', () => { for (const [p, at] of LANES) { const r = duel(1, 'bolt', {}, p, null, { at }); expect(r.kinds, `${p}`).toEqual(['charge_bolt']); expect(r.s.joint, `${p}`).toBe(p[2] === T); } expect(duel(2, 'bolt', {}, [0, 30], null).kinds).toEqual(['charge_bolt']); });
  for (const level of LEVELS) it(`the lane stands still for 0.8 s: one gets out of it on foot, and with one dash later than that (${level})`, () => {
    for (const [p, at] of LANES) for (const q of [1, -1]) { const o = { at, level }, n = `${p} ${q}`, out = (s) => side(s).map((v) => v * 5 * q); expect(duel(1, 'bolt', {}, p, (t, s) => (frozen(t, s) ? steer(...out(s), true) : {}), o).dmg, `foot ${n}`).toBe(0); expect(duel(1, 'bolt', {}, p, (t, s) => (s.told >= 0 && t > s.told + s.time - 0.25 ? steer(...out(s), true, { dash: true }) : {}), o).dmg, `dash ${n}`).toBe(0); }
  });
  it('something solid between is cover from a bolt off the boards: a rick, a length of crystal', () => { expect(duel(2, 'bolt', {}, [29.25, -1.5], null).kinds).toEqual([]); expect(duel(2, 'bolt', {}, [13, 10.1], null, { before: () => B.crystal.raise(B.crystal.list.find((w) => w.x === 10 && w.z > 0)) }).kinds).toEqual([]); });
  it('fixing holds whoever stands for two and a half seconds; whoever moves on finds a pillar there; a dash gets out of it', () => {
    for (const phase of [1, 2, 3]) for (const p of [[0, 16], [18, -12], [26, 10], [-6.8, 14, T]]) { const r = duel(phase, 'fix', { count: 1 }, p, null, { tail: 4 }); expect(r.kinds, `${phase} ${p}`).toEqual(['charge_fix']); expect(r.holds.map((h) => h.on)).toEqual([true, false]); expect(r.holds[0]).toMatchObject({ by: 'fix', seconds: 2.5 }); expect(r.holds[1].reason).toBe('time'); }
    for (const level of LEVELS) { expect(duel(1, 'fix', { count: 1 }, [0, 28], (t, s) => (frozen(t, s) ? steer(1, 0, true) : {}), { level }).dmg, level).toBe(0); expect(B.stands.length, level).toBe(1); const run = (t, s) => (s.told >= 0 && t < s.told + s.time - 0.5 ? steer(1, 0, true) : steer(0, -1, true)); /* the one that comes down ahead of whoever runs: turn off once it stands still */ expect(duel(1, 'fix', { count: 1, ahead: true }, [-8, 32], told(goTo(20, 32, true), 0), { level }).kinds, level).toEqual(['charge_fix']); expect(duel(1, 'fix', { count: 1, ahead: true }, [-8, 32], run, { level }).dmg, level).toBe(0); }
    const r = duel(1, 'fix', { count: 1 }, [0, 28], () => (holds.length ? steer(1, 0, false, { dash: true }) : {}), { tail: 2 }); expect(r.holds.at(-1).reason).toBe('dash');
  });
  for (const level of LEVELS) it(`the ring of bolts has one gap, and it can be reached (${level})`, () => { for (const p of [[0, 16], [13, 5], [-26, -4], [4, -30], [-6.8, 14, T]]) for (const seed of [0.1, 0.6]) { const r = duel(3, 'ring', { seed }, p, null, { level }), q = r.s.gap; expect(r.kinds, `${p} ${seed}`).toContain('charge_bolt'); expect(duel(3, 'ring', { seed }, p, told(goTo(q.x, q.z, true), 0.4), { level }).dmg, `gap ${p} ${seed}`).toBe(0); } });
  for (const level of LEVELS) it(`lightning comes down where the circle was: whoever keeps going is not there (${level})`, () => { for (const p of [[0, 28], [26, 14], [-6.8, 14, T]]) { expect(duel(3, 'strike', {}, p, null, { level }).kinds, `${p}`).toEqual(['charge_strike']); const s0 = Math.sign(p[1]); expect(duel(3, 'strike', { count: 1 }, p, told((t, s, l) => steer(p[0] > 20 ? 0 : p[0] < -3 ? 1 : 1, p[0] > 20 ? -s0 : 0, true)), { level }).dmg, `${p}`).toBe(0); } });
});
it('nobody who is dashing, or has only just been put back, is hurt', () => { const r = duel(1, 'bolt', {}, [0, 31], () => { ctx.player.invuln = 1; return {}; }, { at: 0.5 }); expect(r.dmg).toBe(0); });
