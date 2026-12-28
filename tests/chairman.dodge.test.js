// The Chairman's attacks: each one hurts a player who stands still and misses one who makes the intended move. Real player movement, real hit volumes, the real hoists, bays and drawers.
import { describe, it, expect, beforeAll } from 'vitest'; import { bootHeadless } from './helpers.js'; import { HD } from '../src/world/layout.js';

let g, ctx, B, taken = 0, kinds = [];
beforeAll(async () => { g = await bootHeadless('chairman,player,convoy', { models: false }); ctx = g.ctx; B = ctx.chairman; ctx.events.on('player:damage', ({ amount, info }) => { taken += amount; kinds.push(info.weapon); }); }, 60000);
const F = HD + 0.02, G1 = F + 4, BOX = F + 8, POS = { x: 0, y: 0 };
/** Run attack `name` against a player at x, z. bot(t, s, local) returns the input for each tick; s knows the last event. */
function duel(phase, name, opts, [x, z, y = F], bot, { seconds = 16, tail = 1.2, before = null, wait = 20 } = {}) {
  g.start(); ctx.convoy.setTrain(5); g.teleport('boardroom', [x, y, z]); g.step(2); B.sandbox(phase); before?.(); g.step(wait); taken = 0; kinds = []; ctx.player.health = 100; const s = { started: -1, told: -1, stage: '', name: '', low: 9 }; let t = 0, done = -1;
  const off = ctx.events.on('chairman:attack', (p) => { if (p.name === 'canisters' && name !== 'canisters') return; s.stage = p.stage; s.name = p.name; s.pos = B.arena.G.toLocal(p.pos.clone()); for (const k of ['from', 'to', 'gap']) if (p[k]) s[k] = B.arena.G.toLocal(p[k].clone()); s.run = p.run ?? s.run; if (p.stage === 'telegraph') s.told = t; if (p.stage === 'start') s.started = t; }), job = B.attack(name, opts);
  for (; t < seconds; t += 1 / 60) { const l = B.arena.player().clone(); s.low = Math.min(s.low, l.y); ctx.input.bot = bot ? { move: POS, look: POS, down: {}, ...bot(t, s, l) } : null; g.step(1); if (job.done) { if (done < 0) done = t; if (t > done + tail) break; } }
  ctx.input.bot = null; off(); g.step(30); return { dmg: taken, kinds: [...kinds], local: B.arena.player().clone(), alive: ctx.player.alive, done: job.done, low: s.low, s };
}
const goTo = (x, z, sprint = false) => (t, s, l) => { const dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); return d < 0.25 ? {} : { move: { x: dx / d, y: -dz / d }, down: { sprint } }; };
/** The same, once there is something to see, 0.3 s later. */ const told = (bot, after = 0.3) => (t, s, l) => (s.told >= 0 && t > s.told + after ? bot(t, s, l) : {});
const SPOTS = [[-6, 12], [6, -4], [-14, -9], [10, 26], [0, 27]];

describe('attacks', () => {
  it('drawers: across the lane; two steps along the room clear them', () => { for (const x of [-10, 10, -18]) { expect(duel(1, 'drawers', {}, [x, 11]).kinds, `${x}`).toContain('drawer'); expect(duel(1, 'drawers', {}, [x, 11], told(goTo(x, 14.2))).dmg, `${x}`).toBe(0); } });
  it('canisters: whoever stands is hit, on every level; whoever keeps moving is not', () => { for (const p of [...SPOTS, [-18.8, 12, G1], [18.8, -8, G1], [18.8, 4, BOX], [18.8, 12], [1, 10, F + 1]]) expect(duel(1, 'canisters', { count: 3 }, p).dmg, `${p}`).toBeGreaterThan(17); expect(duel(1, 'canisters', { count: 4 }, [8, 20], (t, s, l) => goTo(l.z > 0 && t < 3 ? 9 : 5, l.z > -8 && t < 9 ? -12 : 20)(t, s, l)).dmg).toBe(0); });
  it('press: comes down on the circle; walk out of it', () => { for (const p of [[6, 12], [12, -4], [0, 27], [18.8, 14, G1], [18.8, 4, BOX]]) expect(duel(1, 'press', {}, p).kinds, `${p}`).toContain('chairman_press'); expect(duel(1, 'press', {}, [6, 12], told((t, s, l) => goTo(6, l.z - 3, true)(t, s, l), 1.2)).dmg).toBe(0); expect(duel(2, 'press', {}, [18.8, 14, G1], told((t, s, l) => goTo(18.8, l.z - 3, true)(t, s, l), 1.2)).dmg).toBe(0); });
  it('pen: runs along the line on the floor, on a gallery and under one', () => { for (const p of [[-6, 12], [0, 27], [-18.8, 14, G1], [-18.8, 3, BOX], [-18.8, 12]]) for (const dir of [1, -1]) expect(duel(2, 'pen', { dir }, p).kinds, `${p} ${dir}`).toContain('chairman_pen'); });
  it('pen: step off the line, or jump the wave', () => {
    for (const dir of [1, -1]) {
      expect(duel(2, 'pen', { axis: 'z', dir }, [-6, 24], told(goTo(-10, 24, true), 1.15)).dmg).toBe(0);
      const jump = (t, s, l) => { if (s.stage !== 'start' || !s.from) return {}; const L = s.from.distanceTo(s.to), near = Math.hypot(l.x - s.from.x, l.z - s.from.z), v = L / s.run, eta = (near - 1) / v - (t - s.started); return { down: { jump: eta < 0.2 && eta > -0.1 } }; }; expect(duel(2, 'pen', { axis: 'z', dir }, [-6, 24], jump).dmg, `jump ${dir}`).toBe(0); expect(duel(2, 'pen', { axis: 'x', dir }, [-8, 26], jump).dmg, `jump x ${dir}`).toBe(0);
    }
  });
  it('after a blow the housings of that hand lie open for four seconds', () => { const open = []; const off = ctx.events.on('chairman:open', (e) => open.push([e.name, e.on, B.script.now])); duel(2, 'pen', {}, [-6, 12]); expect(open.map((o) => o[0]).sort()).toEqual(['elbow_l', 'elbow_l', 'wrist_l', 'wrist_l']); expect(open[2][2] - open[0][2]).toBeGreaterThan(3.8); open.length = 0; duel(2, 'press', {}, [6, 12]); off(); expect(open.map((o) => o[0]).sort()).toEqual(['elbow_r', 'elbow_r', 'wrist_r', 'wrist_r']); });
  it('reach: knocks a rider off a car or a weight, and misses one who jumps', () => {
    for (const [id, what] of [['g', 'car'], ['h', 'weight'], ['h', 'car'], ['j', 'weight']]) {
      const on = () => { for (let i = 0; i < 1200; i++) { const e = B.entry(id), o = e[what]; if (e.car.state === 'dwell' && e.car.stop === (what === 'car' ? 0 : 1) && e.car.t > 1) { ctx.player.teleport(o.pos.clone().setY(o.pos.y + 0.03)); g.step(6); if (B.arena.riding()?.id === id) return; } g.step(1); } throw new Error('never aboard'); };
      const r = duel(2, 'reach', { hoist: id }, [6, 12], null, { before: on, wait: 1 }); expect(r.kinds, `${id} ${what}`).toContain('chairman_reach'); const s = duel(2, 'reach', { hoist: id }, [6, 12], told((t, q, l) => goTo(id === 'j' ? -8 : 0, id === 'j' ? l.z : what === 'weight' ? 12 : l.z, true)(t, q, l), 0.8), { before: on, wait: 1 }); expect(s.kinds, `${id} ${what} left`).not.toContain('chairman_reach');
    }
  });
  it('carpet: hits whoever stays, and there is one place it does not', () => { for (const p of [...SPOTS, [-18.8, 12, G1], [18.8, 3, BOX]]) for (const seed of [0.1, 0.6]) { const r = duel(3, 'carpet', { seed }, p); expect(r.dmg, `${p} ${seed}`).toBeGreaterThan(15); const q = r.s.gap; expect(duel(3, 'carpet', { seed }, p, told(goTo(q.x, q.z, true), 0.4)).dmg, `gap ${p} ${seed}`).toBe(0); } });
  it('beam: at the height of a chest, over one level; duck, or leave the level', () => {
    for (const p of [...SPOTS, [-18.8, 12, G1], [18.8, 3, BOX]]) for (const dir of [1, -1]) { expect(duel(3, 'beam', { dir }, p).kinds, `${p} ${dir}`).toEqual(['chairman_beam']); expect(duel(3, 'beam', { dir }, p, told(() => ({ down: { crouch: true, slide: true } }))).dmg, `duck ${p} ${dir}`).toBe(0); }
    expect(duel(3, 'beam', {}, [-15.4, 26, G1], told(goTo(-8, 26, true))).dmg, 'down').toBe(0);
  });
  it('beam: a sunk bay is cover', () => { expect(duel(3, 'beam', {}, [-10.5, 7], null, { before: () => { B.floor.set('bay_l3b', -1); g.step(150); } }).dmg).toBe(0); });
  it('aisles: all the drawers, and room between them', () => { expect(duel(3, 'aisles', {}, [10, 11], null, { seconds: 20 }).kinds).toContain('drawer'); expect(duel(3, 'aisles', {}, [10, 24], null, { seconds: 20 }).kinds).not.toContain('drawer'); });
  it('bays: carry the player up and down, hurt nobody and swallow nobody', () => { for (const [x, z] of [[-6, 12], [10, 7], [5, -10], [-11, 20], [8.2, 4]]) for (let i = 0; i < 2; i++) { const r = duel(1, 'bays', {}, [x, z], (t) => ({ move: { x: Math.sin(t * 3), y: Math.cos(t * 2) } }), { tail: 9 }); expect(r.low, `${x},${z}`).toBeGreaterThan(HD - 1.1); expect(r.local.y).toBeGreaterThan(HD - 1.1); expect(r.kinds).not.toContain(undefined); } });
});
