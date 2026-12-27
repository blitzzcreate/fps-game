// Dispatch's attacks: each one hurts a player who stands still and misses one who makes the intended move. Real player movement, real hit volumes, real wagons.
import { describe, it, expect, beforeAll } from 'vitest'; import { Vector3 } from 'three'; import { bootHeadless } from './helpers.js'; import { YD } from '../src/world/layout.js';

let g, ctx, B, taken = 0, kinds = [];
beforeAll(async () => { g = await bootHeadless('dispatch,player,convoy', { models: false }); ctx = g.ctx; B = ctx.dispatch; ctx.events.on('player:damage', ({ amount, info }) => { taken += amount; kinds.push(info.weapon); }); }, 60000);
const F = YD + 0.02;
/** Run attack `name` against a player at x, z. bot(t, s, local) returns the input for each tick; s knows the last event. */
function duel(phase, name, opts, [x, z], bot, { seconds = 16, yaw = 0, y = F, tail = 1, crane = null } = {}) {
  g.start(); ctx.convoy.setTrain(3); g.teleport('tower', [x, y, z], yaw); B.sandbox(phase); if (crane) B.rig.place(...crane); g.step(20); taken = 0; kinds = []; ctx.player.health = 100; const s = { started: -1, stage: '', name: '', carried: false }, off = ctx.events.on('dispatch:attack', (p) => { s.stage = p.stage; s.name = p.name; s.pos = p.pos.clone(); if (p.stage === 'start') s.started = t; }); let t = 0, done = -1, high = 0; const job = B.attack(name, opts);
  for (; t < seconds; t += 1 / 60) { const l = B.arena.player().clone(); high = Math.max(high, l.y); ctx.input.bot = bot ? { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, down: {}, ...bot(t, s, l) } : null; g.step(1); if (job.done) { if (done < 0) done = t; if (t > done + tail) break; } }
  ctx.input.bot = null; off(); g.step(30); return { dmg: taken, kinds: [...kinds], local: B.arena.player().clone(), platform: ctx.player.body.platform?.id ?? null, alive: ctx.player.alive, done: job.done, high };
}
const crouch = () => ({ down: { slide: true } });
/** Walk (or sprint) to x, z, looking along -z. */
const goTo = (x, z, sprint = false) => (t, s, l) => { const dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); return d < 0.25 ? {} : { move: { x: dx / d, y: -dz / d }, down: { sprint } }; };
const told = (bot) => (t, s, l) => (s.stage ? bot(t, s, l) : {});
const SPOTS = [[0, 14], [-9, -6], [14, 26], [6, -12], [-16, 34]];

describe('phase 1: all roads', () => {
  it('wagons: run down whoever stands on their road, and nobody beside it', () => { for (const [r, x, z] of [['g', 2, 22], ['h', -3, 2], ['j', 4, -14]]) { const a = duel(1, 'wagons', { roads: [r] }, [x, z], null, { tail: 6 }); expect(a.dmg, r).toBeGreaterThan(40); expect(a.kinds[0]).toBe('wagon'); expect(duel(1, 'wagons', { roads: [r] }, [x, z], told(goTo(x, z + 4)), { tail: 6 }).dmg, r).toBe(0); } });
  it('container: hits whoever stays in the circle, misses whoever walks out of it', () => { for (const [x, z] of SPOTS) { const r = duel(1, 'container', {}, [x, z]); expect(r.dmg, `${x},${z}`).toBeGreaterThan(15); expect(r.platform).toBe('tower'); } for (const dx of [-5, 5]) expect(duel(1, 'container', { x: 0, z: -2 }, [0, -2], told(goTo(dx, -2))).dmg, `to ${dx}`).toBe(0); });
  it('containers stay as cover, stop bullets, never lie in anything or round anybody, and a wagon clears them', () => {
    for (const [x, z] of [[2, 22], [-9.6, 24], [0, 30], [-3, 11], [12, -5], [6, 27], [1, -8.6]]) { duel(1, 'container', {}, [x, z], null, { tail: 0.3 }); const e = B.boxes.list.find((q) => q.state === 'down'); expect(e, `${x},${z}`).toBeTruthy(); expect(ctx.physics.overlapsCapsule(ctx.player.body.pos, 0.33, 1.7, 0.03), `${x},${z}`).toBe(false); for (const m of B.arena.things) expect(Math.abs(e.x - m.x) < m.hx + 1.45 && Math.abs(e.z - m.z) < m.hz + 0.95, `${x},${z} in ${m.kind}`).toBe(false); }
    duel(1, 'container', { x: 2, z: 2 }, [2, 9], null); const e = B.boxes.list.find((q) => q.state === 'down'), a = B.arena.world(e.x, 0.6, e.z + 4); expect(ctx.physics.raycast(a, new Vector3(0, 0, -1), 6).collider.name).toBe(e.col.name); g.step(60 * 40); expect(e.state).toBe('down'); ctx.convoyArt.wagons.send('tower', 'h', { warn: 0.2 }); g.step(60 * 5); expect(e.state).toBe('free');
  });
  it('out of the reach of the crane it strikes with arcs instead', () => { for (const [x, z] of [[0, -30.4], [-15, -34], [17.5, -36], [19, 8], [-19, 36.6]]) { const r = duel(1, 'container', {}, [x, z]); expect(r.dmg, `${x},${z}`).toBeGreaterThan(10); } });
});

describe('phase 2: overhead line', () => {
  it('arcs: hit whoever stands still, miss whoever keeps moving', () => { for (const [x, z] of [...SPOTS, [0, -33], [19, -37]]) expect(duel(2, 'arcs', {}, [x, z]).dmg, `${x},${z}`).toBeGreaterThan(30); expect(duel(2, 'arcs', {}, [-6, 14], (t, s, l) => goTo(l.x + (t > 0.3 ? 5 : 0), 14)(t, s, l)).dmg).toBe(0); });
  it('wire: hits a standing player anywhere, high and low', () => { for (const low of [false, true]) for (const [x, z] of [...SPOTS, [19, 5], [-19, 20], [17, -20]]) { const r = duel(2, 'wire', { low }, [x, z]); expect(r.dmg, `${low} ${x},${z}`).toBeGreaterThan(20); expect(r.kinds[0]).toBe('dispatch_wire'); } });
  it('wire: the high one passes over a crouch or a slide, the low one does not', () => { for (const [x, z] of SPOTS) expect(duel(2, 'wire', { low: false }, [x, z], crouch).dmg, `${x},${z}`).toBe(0); expect(duel(2, 'wire', { low: true }, [0, 14], crouch).dmg).toBeGreaterThan(20); });
  const hop = (lead) => (t, s, l) => { const S = B.spans.find((q) => q.on); const d = S ? Math.abs(S.z - l.z) : 99; return { down: { jump: s.started >= 0 && d < lead } }; };
  it('wire: a jump clears the low one, not the high one', () => { for (const [x, z] of SPOTS) expect(duel(2, 'wire', { low: true }, [x, z], hop(2.6)).dmg, `${x},${z}`).toBe(0); expect(duel(2, 'wire', { low: false }, [0, 14], hop(2.6)).dmg).toBeGreaterThan(20); });
  it('wire: a dash goes through it', () => { let n = 0; expect(duel(2, 'wire', { low: false }, [0, 14], (t, s, l) => { const S = B.spans.find((q) => q.on), now = s.started >= 0 && S && Math.abs(S.z - l.z) < 2.4 && n++ < 3; return { move: { x: 0, y: S && S.z > l.z ? (now ? -1 : 0) : now ? 1 : 0 }, down: { dash: now } }; }).dmg).toBe(0); });
  it('wire: it opens the feeder that drove it, for a while', () => { duel(2, 'wire', {}, [0, 14], crouch, { tail: 0 }); const open = Object.values(B.feeders).filter((f) => f.open > 0); expect(open.length).toBe(1); g.step(60 * 5); expect(Object.values(B.feeders).filter((f) => f.open > 0).length).toBe(0); });
  it('grab: picks up whoever stands in its lane, and puts them down on the floor', () => { for (const [x, z, crane] of [[0, 14, [-4, 0]], [-9, -6, [20, 5]], [12, 26, [0, 0]], [-3, -16, [0, 0]]]) { const r = duel(2, 'grab', {}, [x, z], null, { crane, tail: 2 }); expect(r.dmg, `${x},${z}`).toBeGreaterThan(20); expect(r.high).toBeGreaterThan(2.2); expect(r.platform).toBe('tower'); expect(ctx.physics.overlapsCapsule(ctx.player.body.pos, 0.33, 1.7, 0.03)).toBe(false); } });
  it('grab: slides pass under it, a step aside is enough, a dash tears free', () => { expect(duel(2, 'grab', {}, [0, 14], crouch, { crane: [-4, 0] }).dmg).toBe(0); expect(duel(2, 'grab', { x: 0 }, [0, 14], told(goTo(4, 14)), { crane: [-4, 0] }).dmg).toBe(0); const r = duel(2, 'grab', { x: 0 }, [0, 14], () => ({ move: { x: 1, y: 0 }, down: { dash: taken > 0 } }), { crane: [-4, 0] }); void r; const q = duel(2, 'grab', {}, [0, 14], (t) => ({ move: taken > 0 ? { x: 1, y: 0 } : { x: 0, y: 0 }, down: { dash: taken > 0 && Math.floor(t * 60) % 2 === 0 } }), { crane: [-4, 0], tail: 2 }); expect(q.dmg).toBeLessThan(20); expect(q.dmg).toBeGreaterThan(10); });
});

describe('phase 3: last departure', () => {
  it('beam: sweeps over whoever stands still, wherever that is', () => { for (const [x, z] of [...SPOTS, [0, -17], [15, 35], [-17, -10]]) for (const side of [1, -1]) expect(duel(3, 'beam', { side }, [x, z]).dmg, `${x},${z} ${side}`).toBeGreaterThan(20); });
  it('beam: leaving the marked patch is enough, on foot, either way', () => { for (const side of [1, -1]) for (const to of [-7.5, 7.5]) expect(duel(3, 'beam', { side }, [0, 14], told((t, s, l) => (t > 0.75 ? goTo(to, 14, true)(t, s, l) : {}))).dmg, `${side} ${to}`).toBe(0); });
  it('beam: cover stops it, and a dash goes through', () => { expect(duel(3, 'beam', {}, [-12, 32.2], crouch).dmg, 'sleepers').toBe(0); expect(duel(3, 'beam', {}, [-3, 12.2], crouch).dmg).toBe(0); });
  it('beam: under the cabin it strikes with arcs instead', () => { for (const [x, z] of [[0, -30.4], [6, -35]]) expect(duel(3, 'beam', {}, [x, z]).dmg, `${x},${z}`).toBeGreaterThan(10); });
  it('all roads at once: there is room between them', () => { for (const [x, z] of [[0, 14], [-10, -6], [0, 32]]) expect(duel(3, 'wagons', { roads: ['g', 'h', 'j'] }, [x, z], null, { tail: 7 }).dmg, `${x},${z}`).toBe(0); });
});
