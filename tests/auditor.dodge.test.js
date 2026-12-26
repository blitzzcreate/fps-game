// The Auditor's attacks: each one hurts a player who stands still and misses one who makes the intended move. Real player movement, real hit volumes.
import { describe, it, expect, beforeAll } from 'vitest'; import { Vector3 } from 'three'; import { bootHeadless } from './helpers.js';

let g, ctx, B, taken = 0, kinds = [];
beforeAll(async () => { g = await bootHeadless('auditor,player', { models: false }); ctx = g.ctx; B = ctx.auditor; ctx.events.on('player:damage', ({ amount, info }) => { taken += amount; kinds.push(info.weapon); }); }, 60000);

/** Run attack `name` against a player at x, z on the cast house with the crane standing at `crane`. bot(t, s, local) returns the input for each tick. */
function duel(phase, name, opts, [x, z], bot, { seconds = 14, yaw = 0, y = 7, crane = -10, tail = 1.2 } = {}) {
  g.start(); ctx.convoy.setTrain(2); g.teleport('casthouse', [x, y + 0.02, z], yaw); B.sandbox(phase, crane); g.step(20); taken = 0; kinds = []; ctx.player.health = 100; const s = { started: -1, stage: '', name: '' }, off = ctx.events.on('auditor:attack', (p) => { s.stage = p.stage; s.name = p.name; s.pos = p.pos; if (p.stage === 'start') s.started = t; }); let t = 0, done = -1, edge = 0; const job = B.attack(name, opts);
  for (; t < seconds; t += 1 / 60) { const l = B.arena.player().clone(); edge = Math.max(edge, Math.abs(l.x)); ctx.input.bot = bot ? { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, down: {}, ...bot(t, s, l) } : null; g.step(1); if (job.done) { if (done < 0) done = t; if (t > done + tail) break; } }
  ctx.input.bot = null; off(); g.step(30); return { dmg: taken, kinds: [...kinds], local: B.arena.player().clone(), platform: ctx.player.body.platform?.id ?? null, alive: ctx.player.alive, done: job.done, edge };
}
const A_ = (b) => b.arena.slag;
const crouch = () => ({ down: { slide: true } });
/** Walk (or sprint) to x, z in car coordinates, looking along -z. */
const goTo = (x, z, sprint = false) => (t, s, l) => { const dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); return d < 0.25 ? {} : { move: { x: dx / d, y: -dz / d }, down: { sprint } }; };
const after = (when, bot) => (t, s, l) => (when(t, s, l) ? bot(t, s, l) : {});

describe('phase 1: inventory', () => {
  it('magnet drop: hits whoever stays in the circle, misses whoever walks out of it', () => { for (const [x, z] of [[0, 10], [-5, -14], [6.4, 27]]) expect(duel(1, 'drop', {}, [x, z]).dmg, `${x},${z}`).toBeGreaterThan(15); for (const dx of [-4, 4]) expect(duel(1, 'drop', { x: 0, z: 5 }, [0, 5], after((t, s) => s.stage === 'telegraph', goTo(dx, 5))).dmg, `to ${dx}`).toBe(0); });
  it('the bundle stays as cover, stops bullets, and falls apart later', () => {
    duel(1, 'drop', { x: 0, z: 5 }, [4, 20], null); const e = B.bundles.list.find((q) => q.state === 'down'); expect(e.col.enabled).toBe(true); const a = B.arena.world(0, 0.6, 7), h = ctx.physics.raycast(a, new Vector3(0, 0, -1), 10); expect(h.collider?.name).toBe(e.col.name); g.step(60 * 30); expect(e.col.enabled).toBe(false);
  });
  it('a bundle never ends up around the player, nor in a mould', () => { for (const [x, z] of [[-3.6, 24.7], [3.4, 18.2], [0.6, 7.2], [2, 2.5]]) { const r = duel(1, 'drop', {}, [x, z], null, { tail: 0.4 }); expect(ctx.physics.overlapsCapsule(ctx.player.body.pos, 0.33, 1.7, 0.03), `${x},${z}`).toBe(false); const e = B.bundles.list.find((q) => q.state === 'down'); for (const m of B.arena.moulds) expect(Math.abs(e.x - m.x) < m.hx + 0.8 && Math.abs(e.z - m.z) < m.hz + 0.55).toBe(false); expect(r.dmg).toBeGreaterThan(0); } });
  it('guns: hit in the lane, miss between the lanes, stop at a mould', () => { expect(duel(1, 'guns', {}, [0, 12.4]).dmg).toBeGreaterThan(12); expect(duel(1, 'guns', { lanes: 2 }, [5.5, 9], after((t, s) => s.stage !== '', goTo(3.7, 9))).dmg).toBe(0); expect(duel(1, 'guns', { lanes: 2 }, [0.6, 9], crouch).dmg).toBeLessThan(8); });
  it('a perch is no shelter from the guns, and neither are the corners', () => { expect(duel(1, 'guns', {}, [-3.2, -1.5], null, { y: 8.2 }).dmg).toBeGreaterThan(6); for (const [x, z] of [[6.5, 30.5], [-6.5, 30.5], [6.5, -30.5], [-6.5, -30.5]]) expect(duel(1, z > 0 ? 'guns' : 'hook', { lanes: 2 }, [x, z], null, { crane: z > 0 ? 19 : -8 }).dmg, `${x},${z}`).toBeGreaterThan(6); });
  it('hook: hits a standing player from either side, slides pass under it', () => { for (const [z, crane] of [[10, -10], [-10, 10], [28, 5], [-24, -5]]) expect(duel(1, 'hook', {}, [0, z], null, { crane }).dmg, `z ${z}`).toBeGreaterThan(20); expect(duel(1, 'hook', {}, [0, 14], crouch).dmg).toBe(0); expect(duel(1, 'hook', {}, [0, 5.5], (t, s, l) => { const gap = l.z - B.rig.z - 2.6, go = s.started >= 0 && gap < 15; return { move: { x: 0, y: go || ctx.player.sliding ? 1 : 0 }, down: { sprint: go, slide: go && gap < 9.5 } }; }).dmg).toBe(0); });
  it('hook: a step aside is enough too, and a dash passes through', () => { expect(duel(1, 'hook', { x: 0 }, [0, 10], after((t, s) => s.stage === 'telegraph', goTo(3.2, 10))).dmg).toBe(0); let n = 0; expect(duel(1, 'hook', { x: 0 }, [0, 15], (t, s, l) => { const now = s.started >= 0 && l.z - B.rig.here('hook').z < 2.3 && n++ < 3; return { move: { x: 0, y: now ? 1 : 0 }, down: { dash: now } }; }).dmg).toBe(0); });
});

describe('phase 2: write-off', () => {
  it('pour: runs down anyone in the lane, wherever that is', () => { for (const [x, z, crane] of [[0, 12, -5], [-5, -16, 0], [6.4, 30, 14], [0, -9.5, -10], [-6.3, -30, -15]]) expect(duel(2, 'pour', {}, [x, z], null, { crane }).dmg, `${x},${z}`).toBeGreaterThan(20); });
  it('pour: a step out of the lane, a mould, or a bundle to stand on', () => { expect(duel(2, 'pour', {}, [0, 14], after((t, s) => s.stage === 'telegraph' && t > 1.05 || s.started >= 0, goTo(3.4, 14)), { crane: -5 }).dmg).toBe(0); expect(duel(2, 'pour', {}, [-3.2, -1.5], null, { y: 8.2, crane: -14 }).dmg).toBe(0); });
  it('pour: the lane burns whoever walks back into it, for a while', () => { duel(2, 'pour', { x: 0, z: 14 }, [5, 14], null, { crane: -5, tail: 0 }); taken = 0; expect(B.embers.list.length).toBeGreaterThan(3); g.teleport('casthouse', [0, 7.02, 12], 0); g.step(40); expect(taken).toBeGreaterThan(5); expect(taken).toBeLessThan(25); g.step(60 * 4); expect(B.embers.list.length).toBe(0); });
  it('curtain: burns a standing or crouching player, passes one who stands in the gap', () => { for (const [x, z, crane] of [[0, 10, -8], [6.5, -14, 6], [-6.5, 0, 14]]) for (const bot of [null, crouch]) expect(duel(2, 'curtain', {}, [x, z], bot, { crane }).dmg, `${x},${z}`).toBeGreaterThan(18); for (const [x, z, crane] of [[0, 14, -8], [5, -9, 8]]) expect(duel(2, 'curtain', {}, [x, z], after((t) => t > 0.3 && B.gapX !== null, (t, s, l) => goTo(B.gapX, l.z, true)(t, s, l)), { crane }).dmg, `gap from ${x},${z}`).toBe(0); });
  it('curtain: the gap is never over a trough of slag beside the player', () => { for (const [x, z] of [[-3, 6], [-3.6, 9], [3, -9], [3.4, -12]]) for (let n = 0; n < 6; n++) { g.start(); ctx.convoy.setTrain(2); g.teleport('casthouse', [x, 7.02, z]); B.sandbox(2, z > 0 ? -6 : 6); B.attack('curtain'); g.step(5); expect(B.gapX, `${x},${z}`).not.toBe(null); expect(A_(B).some((s) => Math.abs(s.z - z) < s.hz + 1 && Math.abs(s.x - B.gapX) < s.hx + 0.6)).toBe(false); } });
  it('curtain: a dash goes through it', () => { let n = 0; expect(duel(2, 'curtain', { gap: 5 }, [-2, 6], (t, s, l) => { const d = l.z - (B.rig.z + 3.4), now = s.started >= 0 && d < 1.9 && n < 3; if (now) n++; return { move: { x: 0, y: now ? 1 : 0 }, down: { dash: now } }; }, { crane: -8 }).dmg).toBe(0); });
});

describe('phase 3: final account', () => {
  it('charge: the core hits the middle lane, the legs hit the edges', () => { for (const [x, z] of [[0, 0], [-3, 20], [3.2, -14]]) expect(duel(3, 'charge', {}, [x, z], null, { crane: -27 }).dmg, `${x},${z}`).toBeGreaterThan(25); for (const [x, crane] of [[6.8, -27], [-6.9, 27]]) { const r = duel(3, 'charge', { x: 0 }, [x, 4], null, { crane }); expect(r.dmg, `edge ${x}`).toBeGreaterThan(20); expect(r.platform).toBe('casthouse'); expect(Math.abs(r.local.x)).toBeLessThan(6.9); } });
  it('charge: between the lanes nothing touches you, and a crouch is enough for the core', () => { for (const x of [-4.2, 4.2]) expect(duel(3, 'charge', { x: 0 }, [x, 5], null, { crane: -27 }).dmg).toBe(0); expect(duel(3, 'charge', {}, [0, 5], crouch, { crane: -27 }).dmg).toBe(0); expect(duel(3, 'charge', {}, [0, 5], after((t, s) => s.stage === 'telegraph' && t > 1.1 || s.started >= 0, goTo(4.3, 5, true)), { crane: -27 }).dmg).toBe(0); });
  it('charge: from the middle of the car it goes to an end first', () => { const r = duel(3, 'charge', {}, [0, 12], null, { crane: 0 }); expect(r.done).toBe(true); expect(r.dmg).toBeGreaterThan(25); expect(Math.abs(B.rig.z)).toBeGreaterThan(26); });
});

describe('nobody is thrown off or crushed', () => {
  it('knockback stays on the car', () => {
    for (const [phase, name, opts, x, z, crane] of [[1, 'hook', {}, 6.6, 10, -10], [1, 'hook', {}, -6.6, 22, 5], [1, 'hook', {}, 3, -25, 0], [1, 'drop', {}, 6.8, 5, -5], [1, 'drop', {}, -6.8, 28, 10], [2, 'pour', {}, 6.8, 8, -5], [2, 'pour', {}, -6.8, 30, 10], [3, 'charge', {}, 6.9, 0, -27], [3, 'charge', {}, -3.4, 29, -27], [3, 'charge', {}, 3.4, -29, 27]]) { const r = duel(phase, name, opts, [x, z], null, { crane }); expect(r.platform, `${name} ${x},${z}`).toBe('casthouse'); expect(r.alive).toBe(true); expect(r.dmg, `${name} ${x},${z}`).toBeGreaterThan(0); expect(Math.abs(r.local.x)).toBeLessThan(7.3); }
  });
  it('trucks rolling past ease a player off the rail without hurting or trapping them', () => {
    for (const side of [1, -1]) for (const [x, y] of [[6.9, 7], [7.6, 7.45]]) { g.start(); ctx.convoy.setTrain(2); g.teleport('casthouse', [side * x, y + 0.02, 0], 0); B.sandbox(1, -14); g.step(5); taken = 0; B.rig.drive(20, { max: 5 }); for (let i = 0; i < 60 * 9; i++) { g.step(1); expect(ctx.player.body.pos.y).toBeGreaterThan(6.8); } expect(taken).toBe(0); expect(ctx.player.body.platform?.id).toBe('casthouse'); expect(Math.abs(B.arena.player().x)).toBeLessThan(7.3); expect(ctx.physics.overlapsCapsule(ctx.player.body.pos, 0.35, 1.8, 0.03)).toBe(false); }
  });
  it('a player walking into the trucks all the time gets nowhere bad', () => { g.start(); ctx.convoy.setTrain(2); g.teleport('casthouse', [5, 7.02, 0], -90); B.sandbox(1, -8); B.rig.drive(24, { max: 4 }); ctx.input.bot = { move: { x: 0, y: 1 }, look: { x: 0, y: 0 }, down: { jump: true } }; for (let i = 0; i < 60 * 3; i++) { g.step(1); if (B.arena.player().z > B.rig.z + 4) break; } ctx.input.bot = null; g.step(30); expect(ctx.player.alive).toBe(true); });
});
