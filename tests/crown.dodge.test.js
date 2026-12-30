// The Crown's attacks: each one hurts a player who stands still and misses one who makes the intended move, 0.3 s after there was something to see. Real player movement, the core's own water, real hit volumes.
import { describe, it, expect, beforeAll } from 'vitest'; import { bootHeadless } from './helpers.js'; import { F } from './crown.player.js'; import { CRYPT, FLOOR, MID } from '../src/crown/arena.js'; import { SEAL, SWEEP, WRIT, fromRing } from '../src/crown/attacks.js';

let g, ctx, B, taken = 0, kinds = [], pulls = [];
beforeAll(async () => { g = await bootHeadless('crown,player', { models: false }); ctx = g.ctx; B = ctx.crown; ctx.events.on('player:damage', ({ amount, info }) => { taken += amount; kinds.push(info.weapon); }); ctx.events.on('crown:tribute', (e) => pulls.push(e.stage)); }, 60000);
const POS = { x: 0, y: 0 }, local = () => B.arena.player().clone(), LEVELS = ['story', 'normal', 'hard'], uniq = (a) => [...new Set(a)];
/** Run attack `name` against a player at x, z. bot(t, s, local) returns the input for each tick; s knows the last event. at: where it stands or hangs. holes: bays whose slab has gone, or 'all'. */
function duel(phase, name, opts, [x, z, y = F], bot, { seconds = 16, tail = 1.2, before = null, wait = 20, level = 'normal', yaw = 0, at = null, holes = [], altar = false } = {}) {
  ctx.settings.difficulty = level; g.start(); ctx.convoy.setTrain(11); g.teleport('crossing', [x, y, z]); ctx.player.yaw = yaw; g.step(2); B.sandbox(phase, { altar }); if (at) B.drive.put(at[0], at[1], phase === 1 ? 6.5 : 0); for (const b of B.arena.bays) if (holes === 'all' || holes.includes(b.id)) { ctx.convoyArt.stones.set('crossing', b.id, 'gone'); g.step(1); } before?.(); g.step(wait); taken = 0; kinds = []; pulls = []; ctx.player.health = 100; const s = { stage: '', n: 0 }; let t = 0, done = -1;
  const off = ctx.events.on('crown:attack', (p) => { if (p.name !== name && !(name === 'stamp' && p.name === 'seal')) return; s.stage = p.stage; for (const k of ['gap', 'pos']) if (p[k]) s[k] = B.arena.G.toLocal(p[k].clone()); if (p.lines) s.lines = p.lines; if (p.spout) s.ring = ctx.convoyArt.spouts.get('crossing', p.spout).def.ring; if (p.dir) s.dir = p.dir; if (p.stage === 'telegraph') { s.first ??= t; s.told = t; s.time = p.time; s.n++; } if (p.stage === 'start') s.started = t; }), job = B.attack(name, opts);
  for (; t < seconds; t += 1 / 60) { ctx.input.bot = bot ? { move: POS, look: POS, down: {}, ...bot(t, s, local()) } : null; g.step(1); if (job.done) { if (done < 0) done = t; if (t > done + tail) break; } }
  ctx.input.bot = null; off(); g.step(5); return { dmg: taken, kinds: uniq(kinds), pulls: [...pulls], local: local(), done: job.done, s };
}
const steer = (dx, dz, sprint = false, down = {}) => { const d = Math.hypot(dx, dz); if (d < 0.2) return { down }; /* one runs where one looks */ if (sprint) ctx.player.yaw = Math.atan2(-dx, -dz); const y = ctx.player.yaw, x = dx / d, z = dz / d; return { move: { x: x * Math.cos(y) - z * Math.sin(y), y: -(x * Math.sin(y) + z * Math.cos(y)) }, down: { sprint, ...down } }; };
const goTo = (x, z, sprint = false) => (t, s, l) => steer(x - l.x, z - l.z, sprint);
/** Once there is something to see, 0.3 s later. */ const told = (bot, after = 0.3) => (t, s, l) => (s.first !== undefined && t > s.first + after ? bot(t, s, l) : {});

describe('water', () => {
  const PLACES = [[18, 14], [16.4, 13], [15, -10], [-16, -8], [-16, 11.5]];
  it('comes down on whoever stands under a gutter, 1.2 s after its ring, and takes the floor from under them', () => { for (const p of PLACES) { const r = duel(2, 'drench', {}, p, null, { at: [0, 2], tail: 3 }); expect(r.kinds, `${p}`).toEqual(['spout']); expect(r.dmg).toBe(10); expect(r.s.time).toBeCloseTo(1.2); expect(fromRing({ def: { ring: r.s.ring } }, ...p)).toBeLessThan(0.6); expect(B.arena.bays.some((b) => !B.arena.holds(b.x, b.z)), `${p}`).toBe(true); } });
  for (const level of LEVELS) it(`one is out of the ring in time (${level})`, () => { for (const p of PLACES) { const out = (t, s, l) => { const dx = l.x - s.ring[0], dz = l.z - s.ring[1]; return Math.hypot(dx, dz) < 0.3 ? steer(1, 0.6, true) : steer(dx, dz, true); }, bot = told((t, s, l) => (fromRing({ def: { ring: s.ring } }, l.x, l.z) > 1 ? {} : out(t, s, l))); expect(duel(2, 'drench', {}, p, bot, { at: [0, 2], level, tail: 3 }).dmg, `${p}`).toBe(0); } });
  it('never on itself', () => { for (const at of [[-11, 13], [11, 13], [-11, -9], [11, -9]]) { const r = duel(1, 'drench', {}, [at[0], at[1] + 5.5], null, { at }); expect(!r.s.ring || fromRing({ def: { ring: r.s.ring } }, ...at) > 7).toBe(true); } });
});

describe('writs', () => {
  /** Where the player is, where it is. */ const FANS = [[1, [0, 27], [0, 13]], [1, [-24.8, 2], [11, 2]], [1, [0, 13], [11, 13]], [1, [6, 4], [-11, 13]], [2, [0, 13], [0, -2]], [2, [16, -16], [2, 6]], [3, [11, 13], [0, 2]], [3, [0, -9], [0, -27.6]]];
  it('five lines, and one through whoever stands still: once 16', () => { for (const [ph, p, at] of FANS) { const r = duel(ph, 'writ', {}, p, null, { at }); expect(r.kinds, `${ph} ${p}`).toEqual(['crown_writ']); expect(r.dmg, `${ph} ${p}`).toBe(WRIT.amount); expect(r.s.lines.length).toBe(5); } });
  for (const level of LEVELS) it(`a step to the side between two lines, or a jump (${level})`, () => {
    for (const [ph, p, at] of FANS) {
      const u = [p[0] - at[0], p[1] - at[1]], d = Math.hypot(...u), n = [-u[1] / d, u[0] / d], frozen = (t, s) => s.told !== undefined && t > s.told + s.time - WRIT.still + 0.3; for (const q of [1, -1]) expect(duel(ph, 'writ', {}, p, (t, s, l) => { const off = (l.x - p[0]) * n[0] + (l.z - p[1]) * n[1]; return frozen(t, s) && Math.abs(off) < 0.75 ? steer(n[0] * q, n[1] * q) : {}; }, { at, level }).dmg, `side ${ph} ${p} ${q}`).toBe(0);
      const me = () => ctx.combat.projectiles.filter((k) => k.alive && k.kind === 'writ').some((k) => { const l = B.arena.G.toLocal(k.pos.clone()), m = local(); return k.pos.y < 2 && Math.hypot(l.x - m.x, l.z - m.z) < 4.6; }); expect(duel(ph, 'writ', {}, p, () => ({ down: { jump: me() } }), { at, level }).dmg, `jump ${ph} ${p}`).toBe(0);
    }
  });
  it('something solid between is cover', () => { expect(duel(2, 'writ', {}, [11, 26], null, { at: [11, 6] }).dmg).toBe(0); });
});

describe('the seal', () => {
  const PLACES = [[-5.5, 7.5], [16, 18], [0, 13], [11, 2], [-14, -12], [0, 2]];
  it('comes down on the bay nearest to the player, costs 34 and takes the slab with it', () => { for (const p of PLACES) for (const phase of [1, 2]) { const r = duel(phase, 'stamp', {}, p, null, { at: [0, -8] }); expect(r.kinds, `${phase} ${p}`).toEqual(['crown_seal']); expect(r.dmg).toBe(SEAL.amount); if (B.arena.bay(r.s.pos.x, r.s.pos.z)) expect(B.arena.holds(r.s.pos.x, r.s.pos.z)).toBe(false); else expect(ctx.physics.melt._sec('crossing').slabs.filter((q) => q.stage !== 'whole').length).toBe(4); } });
  for (const level of LEVELS) it(`one runs out of its ring, 0.3 s after it is there (${level})`, () => { for (const p of [[-5.5, 7.5], [5.5, -3.5], [0, 13], [11, 2]]) for (const phase of [1, 2]) { const run = told((t, s, l) => { const dx = l.x - s.pos.x, dz = l.z - s.pos.z, d = Math.hypot(dx, dz); return d > SEAL.r + 0.8 ? {} : steer(d < 0.3 ? 1 : dx, d < 0.3 ? 0.6 : dz, true); }); expect(duel(phase, 'stamp', {}, p, run, { at: [0, -8], level }).dmg, `${phase} ${p}`).toBe(0); } });
  it('lays the two nearest ribs bare for three seconds, or takes the gilt off the nearest plate', () => { duel(1, 'stamp', {}, [0, 27], null, { at: [0, 13], seconds: 3 }); let q = B.parts.filter((k) => k.open); expect(q.map((k) => k.phase)).toEqual([1, 1]); duel(2, 'stamp', {}, [0, 27], null, { at: [0, 2], seconds: 3 }); q = B.parts.filter((k) => k.open); expect(q.length).toBe(1); const l = local(), d = (k) => { const p = B.rig.here(k.name); return Math.hypot(p.x - l.x, p.z - l.z); }; expect(Math.min(...B.left(2).map(d))).toBeCloseTo(d(q[0]), 1); });
  it('puts whoever stands under it aside, onto something', () => { duel(2, 'stamp', {}, [5.5, 7.5], () => { ctx.player.invuln = 1; return {}; }, { at: [0, -8] }); const l = local(); expect(Math.hypot(l.x - B.drive.x, l.z - B.drive.z) > 6.2 || l.y < FLOOR - 1).toBe(true); });
});

describe('tribute', () => {
  const PLACES = [[0, 16], [15, 2], [-11, -9], [0, 27]];
  it('draws whoever does nothing six metres nearer and costs 14', () => { for (const p of PLACES) { const r = duel(2, 'tribute', {}, p, null, { at: [0, 2] }), d0 = Math.hypot(p[0], p[1] - 2), d1 = Math.hypot(r.local.x, r.local.z - 2); expect(r.kinds, `${p}`).toEqual(['crown_tribute']); expect(d0 - d1, `${p}`).toBeGreaterThan(3); expect(d0 - d1).toBeLessThan(7.5); expect(r.pulls).toEqual(['warn', 'pull', 'end']); } });
  for (const level of LEVELS) it(`a dash breaks it (${level})`, () => { for (const p of PLACES) { let at = -1; const r = duel(2, 'tribute', {}, p, (t, s, l) => { if (s.stage === 'start' && at < 0) at = t; return at >= 0 && t > at + 0.3 && t < at + 0.36 ? steer(l.x, l.z - 2, false, { dash: true }) : {}; }, { at: [0, 2], level }); expect(r.dmg, `${p}`).toBe(0); } });
  it('and a pier between breaks it too', () => { expect(duel(2, 'tribute', {}, [11, 26.4], null, { at: [11, 10] }).dmg).toBe(0); });
});

describe('the coronation', () => {
  const PLACES = [[0, 13], [0, -9], [11, 2], [-24.8, 2], [0, 27], [-16, 20]];
  /** Seconds until each chain is here: [low, high]. */ const arms = (s, l) => { const P = Math.atan2(l.x - MID[0], l.z - MID[1]); return [Math.PI / 4, (5 * Math.PI) / 4].map((a) => { const d = (P - a - B.drive.yaw) * s.dir; return (((d % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / Math.max(0.5, Math.abs(B.drive.w)); }); };
  const hop = (s, l) => arms(s, l)[0] < 0.22, /* and one stays down until it has gone by */ duck = (s, l) => arms(s, l)[1] < 0.45 || arms(s, l)[1] > (2 * Math.PI) / Math.max(0.5, Math.abs(B.drive.w)) - 0.12;
  it('takes whoever stands there, once for the ankles and once for the head', () => { for (const dir of [1, -1]) for (const p of PLACES) { const r = duel(3, 'coronation', { dir, turns: 1 }, p, () => { ctx.player.health = 100; return {}; }, {}); expect(r.kinds, `${p}`).toEqual(['crown_sweep']); expect(r.dmg, `${p}`).toBeGreaterThanOrEqual(SWEEP.amount * 2); } });
  it('jumping is not enough, nor ducking', () => { expect(duel(3, 'coronation', { turns: 1 }, [0, 13], (t, s, l) => (s.stage === 'start' ? { down: { jump: hop(s, l) } } : {})).dmg).toBe(SWEEP.amount); expect(duel(3, 'coronation', { turns: 1 }, [0, 13], () => ({ down: { slide: true } })).dmg).toBe(SWEEP.amount); });
  for (const level of LEVELS) it(`jump the low one, get under the high one (${level})`, () => { for (const dir of [1, -1]) for (const p of PLACES) for (const holes of [[], 'all']) { if (holes === 'all' && p[1] === 20) continue; expect(duel(3, 'coronation', { dir }, p, (t, s, l) => (s.stage === 'start' ? { down: { jump: hop(s, l), slide: duck(s, l) } } : {}), { level, holes }).dmg, `${dir} ${p} ${holes}`).toBe(0); } });
  it('the crypt is out of its reach, and so is whatever is behind a pier', () => { expect(duel(3, 'coronation', {}, [-5.5, 12, CRYPT + 0.02], null).dmg).toBe(0); expect(duel(3, 'coronation', {}, [12.2, 26.6], null).dmg).toBe(0); });
});

describe('the rain of writs', () => {
  const PLACES = [[0, 13], [0, -9], [11, 2], [-24.8, 2], [0, 27], [8, 8]];
  for (const level of LEVELS) it(`has one gap, and one can walk there, also when there is only granite left (${level})`, () => { for (const p of PLACES) for (const holes of p[0] === 8 ? [[]] : [[], 'all']) for (const seed of [0.1, 0.6]) { const r = duel(3, 'hail', { seed }, p, null, { level, holes }), q = r.s.gap; expect(r.kinds, `${p} ${seed} ${holes}`).toEqual(['crown_writ']); expect(duel(3, 'hail', { seed }, p, told(goTo(q.x, q.z, true), 0.4), { level, holes }).dmg, `gap ${p} ${seed} ${holes}`).toBe(0); } });
  it('a floor that still holds keeps it off whoever is under it', () => { expect(duel(3, 'hail', {}, [-5.5, 16, CRYPT + 0.02], null).dmg).toBe(0); expect(duel(3, 'hail', {}, [-5.5, 16, CRYPT + 0.02], null, { holes: 'all' }).kinds).toEqual(['crown_writ']); });
});
it('nobody who is dashing, or has only just been put back, is hurt', () => { expect(duel(1, 'stamp', {}, [0, 13], () => { ctx.player.invuln = 1; return {}; }, { at: [0, 2] }).dmg).toBe(0); });
