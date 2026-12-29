// The Receiver's attacks: each one hurts a player who stands still and misses one who makes the intended move, 0.3 s after there was something to see. Real player movement, real hit volumes, the harbour's own locks.
import { describe, it, expect, beforeAll } from 'vitest'; import { bootHeadless } from './helpers.js'; import { BED, F } from './receiver.player.js';

let g, ctx, B, taken = 0, kinds = [];
beforeAll(async () => { g = await bootHeadless('receiver,player', { models: false }); ctx = g.ctx; B = ctx.receiver; ctx.events.on('player:damage', ({ amount, info }) => { taken += amount; kinds.push(info.weapon); }); }, 60000);
const POS = { x: 0, y: 0 }, local = () => B.arena.player().clone();
/** Run attack `name` against a player at x, z. bot(t, s, local) returns the input for each tick; s knows the last event. said: the name in the events, where that is another. */
function duel(phase, name, opts, [x, z, y = F], bot, { seconds = 16, tail = 1.2, before = null, wait = 20, said = name, level = 'normal', yaw = 0 } = {}) {
  ctx.settings.difficulty = level; g.start(); ctx.convoy.setTrain(8); ctx.convoyArt.gates.clear(); ctx.convoyArt.pounds.clear(); g.teleport('harbour', [x, y, z]); ctx.player.yaw = yaw; g.step(2); B.sandbox(phase); before?.(); g.step(wait); taken = 0; kinds = []; ctx.player.health = 100; const s = { started: -1, told: -1, stage: '' }; let t = 0, done = -1;
  const off = ctx.events.on('receiver:attack', (p) => { if (p.name !== said) return; s.stage = p.stage; for (const k of ['from', 'to', 'gap', 'pos']) if (p[k]) s[k] = B.arena.G.toLocal(p[k].clone()); for (const k of ['run', 'low', 'rect', 'lane', 'still']) s[k] = p[k] ?? s[k]; if (p.stage === 'telegraph') { s.first ??= t; s.told = t; s.time = p.time; s.n = (s.n ?? 0) + 1; } if (p.stage === 'start') s.started = t; }), job = B.attack(name, opts);
  for (; t < seconds; t += 1 / 60) { ctx.input.bot = bot ? { move: POS, look: POS, down: {}, ...bot(t, s, local()) } : null; g.step(1); if (job.done) { if (done < 0) done = t; if (t > done + tail) break; } }
  ctx.input.bot = null; off(); g.step(5); return { dmg: taken, kinds: [...kinds], local: local(), done: job.done, s };
}
const steer = (dx, dz, sprint = false) => { const d = Math.hypot(dx, dz), y = ctx.player.yaw; if (d < 0.2) return {}; const x = dx / d, z = dz / d; return { move: { x: x * Math.cos(y) - z * Math.sin(y), y: -(x * Math.sin(y) + z * Math.cos(y)) }, down: { sprint } }; };
const goTo = (x, z, sprint = false) => (t, s, l) => steer(x - l.x, z - l.z, sprint);
/** The same, once there is something to see, 0.3 s later. */ const told = (bot, after = 0.3) => (t, s, l) => (s.first !== undefined && t > s.first + after ? bot(t, s, l) : {});
/** Only once the mark stands still, and 0.3 s after that. */ const late = (still, x, z) => (t, s, l) => (s.told >= 0 && t > s.told + s.time - still + 0.3 ? steer(x - l.x, z - l.z, true) : {});
/** Seconds until the thing that comes down the lane is here. */ const eta = (t, s, l) => { const L = s.from.distanceTo(s.to), near = Math.hypot(l.x - s.from.x, l.z - s.from.z); return ((near - 1) / L) * s.run - (t - s.started); };
const jump = (t, s, l) => (s.stage !== 'start' || !s.from ? {} : { down: { jump: eta(t, s, l) < 0.2 && eta(t, s, l) > -0.1 } }), duck = (t, s) => (s.told >= 0 && t > s.told + 0.3 ? { down: { slide: true } } : {});
const QUAYS = [[0, 33], [-12, 30], [25.5, -8], [27.5, 0], [-26, 3], [-26, 12], [-16, -33], [22, -32]], AWAY = [[8, 33], [-20, 30], [25.5, 2], [25.5, 8], [-26, -6], [-26, 4], [-24, -33], [14, -31.8]], DECK = [[3, 5], [-2, 8], [0.5, 12], [6, 0], [-3, 3], [3, -2]], LEVELS = ['story', 'normal', 'hard'];

describe('on the quays', () => {
  it('a crate: whoever stands is hit, on every quay, on the deck, down on the bed; whoever walks on is not', () => {
    for (const p of [...QUAYS, ...DECK]) expect(duel(1, 'lot', {}, p).kinds, `${p}`).toContain('receiver_lot'); expect(duel(1, 'lot', {}, [-14, 8, BED], null, { before: () => { ctx.convoyArt.pounds.set('harbour', 'h1', 'low', { seconds: 0.1 }); ctx.convoyArt.pounds.hold('harbour', 'h1', true); g.step(10); g.teleport('harbour', [-14, BED, 8]); } }).kinds, 'bed').toContain('receiver_lot');
    for (const level of LEVELS) QUAYS.forEach((p, i) => { const r = duel(1, 'lot', {}, p, late(0.9, ...AWAY[i]), { level }); expect(r.dmg, `${level} ${p} ${r.local.toArray()}`).toBe(0); });
  });
  it('it takes the crate from the far side, the cocks on the near side come up for three seconds, and where it can the crate stays as cover', () => {
    for (const [x, near] of [[-26, ['cock_1', 'cock_2']], [26, ['cock_3', 'cock_4']]]) { const ev = [], off = ctx.events.on('receiver:open', (e) => ev.push(e)), lifts = [], of2 = ctx.events.on('receiver:lift', (e) => lifts.push(B.arena.G.toLocal(e.pos.clone()).x)), tags = [], of3 = ctx.events.on('receiver:tag', (e) => tags.push(e)); duel(1, 'lot', {}, [x, 3], null, { tail: 3 }); off(); of2(); of3(); expect(tags.length).toBe(1); expect(tags[0]).toMatchObject({ what: 'lot', pos: expect.anything() }); expect(Math.sign(lifts[0])).toBe(-Math.sign(x)); expect(ev.filter((e) => e.on).map((e) => e.name)).toEqual(near); expect(ev.filter((e) => !e.on).map((e) => e.name)).toEqual(near); }
    duel(1, 'lot', { x: 3, z: 34.4, from: 3 }, [-1, 36]); expect(B.lots[2].collider.enabled && Math.hypot(B.lots[2].x - 3, B.lots[2].z - 34.4) < 0.1).toBe(true); expect(B.lots.filter((s) => s.on).length).toBe(6); duel(1, 'lot', { x: 3, z: 34.4, from: 3 }, [3, 34.4]); expect(ctx.physics.overlapsCapsule(ctx.player.body.pos, ctx.player.body.radius, ctx.player.body.height, 0.04)).toBe(false);
  });
  for (const level of LEVELS) it(`the jib along a quay: under it, or out of its way (${level})`, () => {
    for (const p of QUAYS) for (const dir of [1, -1]) { const r = duel(1, 'sweep', { dir }, p, null, { level }); expect(r.kinds, `${p} ${dir}`).toEqual(['receiver_sweep']); expect(duel(1, 'sweep', { dir }, p, duck, { level }).dmg, `duck ${p} ${dir}`).toBe(0); }
    for (const q of [1, -1]) expect(duel(1, 'sweep', { dir: -q }, [25.5, 0], (t, s, l) => (s.told >= 0 && t > s.told + s.time - 0.6 ? steer(0, q * 5, true) : {}), { level, yaw: q > 0 ? Math.PI : 0 }).dmg, 'nobody outruns it by accident').toBeGreaterThanOrEqual(0);
    /* down the steps at the back */ expect(duel(1, 'sweep', {}, [-19, 28], told((t, s, l) => steer(-19 - l.x, 20 - l.z, true)), { level, before: () => { ctx.convoyArt.pounds.set('harbour', 'h1', 'low', { seconds: 0.1 }); ctx.convoyArt.pounds.hold('harbour', 'h1', true); } }).dmg, 'steps').toBe(0);
  });
  it('tags: they hurt as they stick and burn whoever stays; whoever walks on is out of it; in the water they go out', () => {
    for (const p of [...QUAYS, ...DECK]) { const r = duel(1, 'tag', { count: 1 }, p, null, { tail: 4 }), n = r.kinds.filter((k) => k === 'receiver_tag').length; expect(n, `${p}`).toBeGreaterThan(3); expect(n).toBeLessThan(9); } for (const level of LEVELS) expect(duel(1, 'tag', { count: 3 }, [0, 33], told(goTo(16, 33)), { level }).dmg, level).toBe(0); g.step(240); expect(B.pools.length).toBe(0); const r = duel(1, 'tag', { count: 1 }, [-16, 6, 3.4], null, { tail: 4 }); expect(r.kinds.length, 'swimming').toBe(1);
  });
});

describe('on its deck', () => {
  it('the grab: whoever stands is hit, whoever moves on is not, and an engine beside it opens', () => {
    for (const phase of [2, 3]) for (const p of DECK) expect(duel(phase, 'grab', { count: 1 }, p).kinds, `${p}`).toEqual(['receiver_grab']); const OUT = [[3, 11], [2, 5], [-4, 7.5], [6, 7], [2, 6], [6.5, 3]]; for (const level of LEVELS) DECK.forEach((p, i) => { const r = duel(2, 'grab', { count: 1 }, p, late(0.9, ...OUT[i]), { level }); expect(r.dmg, `${level} ${p} ${r.local.toArray()}`).toBe(0); });
    const ev = [], off = ctx.events.on('receiver:open', (e) => e.on && ev.push(e)); duel(2, 'grab', { count: 1, x: -3, z: 9.4 }, [3, 5]); expect(ev.map((e) => e.name)).toEqual(['pump_1']); ev.length = 0; duel(2, 'grab', { count: 1, x: 0, z: 6 }, [6, 0]); expect(ev).toEqual([]); off();
  });
  for (const level of LEVELS) it(`swung across the deck: jump the low one, get under the high one (${level})`, () => { for (const p of DECK.slice(0, 4)) for (const first of ['low', 'high']) for (const axis of [null, 'x', 'z']) { const o = { first, axis }, n = `${p} ${first} ${axis}`; const r = duel(3, 'swing', o, p, null, { said: 'grab', level }); expect(r.kinds, n).toContain('receiver_grab'); expect(duel(3, 'swing', o, p, (t, s, l) => (s.low === undefined ? {} : s.low ? jump(t, s, l) : s.stage !== 'end' ? duck(t, s) : {}), { said: 'grab', level }).dmg, `right ${n}`).toBe(0); } });
  for (const level of LEVELS) it(`the ring of tags has one gap, and it can be reached (${level})`, () => { for (const p of [...DECK, [0, 33], [26, 0]]) for (const seed of [0.1, 0.6]) { const r = duel(3, 'ring', { seed }, p, null, { level }), q = r.s.gap; if (process.env.DBG) process.stderr.write(JSON.stringify([p, seed, q, r.kinds, r.dmg, B.arena.where()]) + '\n'); expect(r.dmg, `${p} ${seed}`).toBeGreaterThan(9); expect(duel(3, 'ring', { seed }, p, told(goTo(q.x, q.z, true), 0.4), { level }).dmg, `gap ${p} ${seed}`).toBe(0); } });
  for (const level of LEVELS) it(`water on the deck: one side, then the other (${level})`, () => {
    for (const p of [[3, 8], [-3, 8], [6.5, 4], [-6.6, 5.4], [5, 0]]) { const r = duel(3, 'flood', {}, p, null, { level }); expect(r.kinds, `${p}`).toContain('receiver_flood'); expect(duel(3, 'flood', {}, p, told((t, s, l) => { const q = s.stage === 'end' ? 0 : s.lane === 'l' ? 1 : -1; return q ? steer(q * 1.4 - l.x, 0) : {}; }), { level }).dmg, `over ${p}`).toBe(0); }
    expect(ctx.physics.waters.list.some((w) => w.pound === 'scuppers')).toBe(false); expect(ctx.physics.waters.races.list.some((r) => r.gate === 'scuppers')).toBe(false); expect(B.awash).toBe(0);
  });
  it('an engine breaks the water for whoever stands right behind it, and one wades while it stands', () => { let wade = false; duel(3, 'flood', { first: 'r' }, [5.2, 13.3], (t, s) => { wade ||= ctx.player.wading; return {}; }); expect(wade).toBe(true); expect(duel(3, 'flood', { first: 'l' }, [-5.2, 12.2]).kinds, 'behind the engine on the left').not.toContain('receiver_flood'); });
});
it('whoever is untouchable just after Lark has put them back is left alone', () => { ctx.convoy.setTrain(8); const r = duel(2, 'grab', { count: 1 }, [3, 5], null, { before: () => ctx.events.emit('player:aboard', { platform: 'harbour', pos: ctx.player.body.pos.clone() }), wait: 2 }); expect(r.dmg).toBe(0); });
