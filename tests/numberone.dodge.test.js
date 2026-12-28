// Number One's attacks: each one hurts a player who stands still and misses one who makes the intended move. Real player movement, real hit volumes, the real props, bays and belts.
import { describe, it, expect, beforeAll } from 'vitest'; import { bootHeadless } from './helpers.js'; import { B1, F } from './numberone.player.js';

let g, ctx, B, taken = 0, kinds = [];
beforeAll(async () => { g = await bootHeadless('numberone,player,convoy', { models: false }); ctx = g.ctx; B = ctx.numberone; ctx.events.on('player:damage', ({ amount, info }) => { taken += amount; kinds.push(info.weapon); }); }, 60000);
const POS = { x: 0, y: 0 };
/** Run attack `name` against a player at x, z. bot(t, s, local) returns the input for each tick; s knows the last event. */
function duel(phase, name, opts, [x, z, y = F], bot, { seconds = 16, tail = 1.2, before = null, wait = 20, lamp = true } = {}) {
  g.start(); ctx.convoy.setTrain(6); g.teleport('face', [x, y, z]); if (lamp) ctx.player.giveLamp(); g.step(2); B.sandbox(phase); before?.(); g.step(wait); taken = 0; kinds = []; ctx.player.health = 100; const s = { started: -1, told: -1, stage: '' }; let t = 0, done = -1;
  const off = ctx.events.on('numberone:attack', (p) => { if (p.name !== name) return; s.stage = p.stage; for (const k of ['from', 'to', 'gap', 'pos']) if (p[k]) s[k] = B.arena.G.toLocal(p[k].clone()); s.run = p.run ?? s.run; s.bay = p.bay ?? s.bay; s.bays = p.bays ?? s.bays; s.over = p.over ?? s.over; if (p.stage === 'telegraph') s.told = t; if (p.stage === 'start') s.started = t; }), job = B.attack(name, opts);
  for (; t < seconds; t += 1 / 60) { const l = B.arena.player().clone(); ctx.input.bot = bot ? { move: POS, look: POS, down: {}, ...bot(t, s, l) } : null; g.step(1); if (job.done) { if (done < 0) done = t; if (t > done + tail) break; } }
  ctx.input.bot = null; off(); g.step(20); return { dmg: taken, kinds: [...kinds], local: B.arena.player().clone(), alive: ctx.player.alive, done: job.done, s };
}
const goTo = (x, z, sprint = false) => (t, s, l) => { const dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); return d < 0.25 ? {} : { move: { x: dx / d, y: -dz / d }, down: { sprint } }; };
/** The same, once there is something to see, 0.3 s later. */ const told = (bot, after = 0.3) => (t, s, l) => (s.told >= 0 && t > s.told + after ? bot(t, s, l) : {});
/** Square to the line of a mark, starting from where it is. */ const across = (q, after = 0.3) => { let to = null; return told((t, s, l) => { if (!to) { const dx = s.to.x - s.from.x, dz = s.to.z - s.from.z, d = Math.hypot(dx, dz) || 1; to = [l.x + (q * dz * 3.4) / d, l.z - (q * dx * 3.4) / d]; } return goTo(to[0], to[1], true)(t, s, l); }, after); };
const SPOTS = [[-3.4, 9], [4, -1], [-14.6, -5], [14.6, 13], [0, -21.5]];

describe('attacks', () => {
  it('blocks: whoever stands is hit, wherever that is; whoever keeps moving is not', () => {
    for (const p of [...SPOTS, [-19.4, 12, B1], [19.4, -8, B1], [-14, 34], [-9, 6.4], [-9, 24]]) { const r = duel(1, 'blocks', { count: 3 }, p); expect(r.kinds, `${p}`).toContain('numberone_block'); expect(r.dmg, `${p}`).toBeGreaterThan(19); }
    for (const phase of [1, 3]) expect(duel(phase, 'blocks', { count: 4 }, [5.5, 22], (t, s, l) => goTo(5.5, -20)(t, s, l)).dmg).toBe(0);
  });
  it('a block stays as cover in the first phase, and never on top of anybody', () => { duel(1, 'blocks', { count: 1 }, [-4, 0]); const on = B.stones.filter((s) => s.on); expect(on.length).toBe(1); expect(on[0].collider.enabled).toBe(true); expect(ctx.physics.overlapsCapsule(ctx.player.body.pos, ctx.player.body.radius, ctx.player.body.height, 0.04)).toBe(false); duel(3, 'blocks', { count: 1 }, [-4, 0]); expect(B.stones.some((s) => s.on)).toBe(false); });
  it('strike: along the lane; step out of it', () => { for (const p of [[-3.4, 3], SPOTS[1], SPOTS[2], SPOTS[4], [-19.4, -12, B1], [19.4, -16, B1]]) { expect(duel(1, 'strike', {}, p).kinds, `${p}`).toEqual(['numberone_boom']); } for (const q of [1, -1]) expect(duel(1, 'strike', {}, [-4, 0], across(q, 0.95)).dmg, `${q}`).toBe(0); });
  it('strike: a pillar is in the way of a boom', () => { const r = duel(1, 'strike', { boom: 'l' }, [-9, -6.8]); expect(r.kinds).not.toContain('numberone_boom'); });
  it('sweep: hits whoever stands on the strip; step off it, or jump', () => {
    for (const p of [[-4, 0], [4, -1], [0, -21.5], [-19.4, -8, B1]]) for (const dir of [1, -1]) expect(duel(2, 'sweep', { dir }, p).kinds, `${p} ${dir}`).toContain('numberone_sweep');
    for (const dir of [1, -1]) { expect(duel(2, 'sweep', { axis: 'z', dir }, [-4, 0], across(1, 1.15)).dmg).toBe(0); const jump = (t, s, l) => { if (s.stage !== 'start' || !s.from) return {}; const L = s.from.distanceTo(s.to), near = Math.hypot(l.x - s.from.x, l.z - s.from.z), eta = ((near - 1) / L) * s.run - (t - s.started); return { down: { jump: eta < 0.2 && eta > -0.1 } }; }; expect(duel(2, 'sweep', { axis: 'z', dir }, [-4, 0], jump).dmg, `jump ${dir}`).toBe(0); expect(duel(2, 'sweep', { axis: 'x', dir }, [2, -21.5], jump).dmg, `jump x ${dir}`).toBe(0); }
  });
  it('without its lamp a boom strikes slower and wider', () => { const run = (blind) => { const r = duel(2, 'strike', { boom: 'l' }, [4, 0], null, { before: () => { if (blind) B._lampHit('lamp_l', { amount: 60 }); } }); return r.s.started - r.s.told; }; const a = run(false), b = run(true); expect(b / a).toBeGreaterThan(1.25); });
  it('robbing: two bays come down one after the other on marked rectangles, the one over the boom does not, and both housings lie open for four seconds', () => {
    const open = [], falls = [], off = [ctx.events.on('numberone:open', (e) => open.push([e.name, e.on, B.script.now])), ctx.events.on('roof:fall', (e) => falls.push(e.bay))]; const r = duel(2, 'rob', { boom: 'l', cut: 0 }, [-14.6, -11]); expect(r.kinds).toContain('roof'); expect(falls.sort()).toEqual([...r.s.bays].sort()); expect(falls.length).toBe(2); expect(falls).not.toContain(r.s.over); expect(open.map((o) => o[0]).sort()).toEqual(['knuckle_l', 'knuckle_l', 'slew_l', 'slew_l']); expect(open[2][2] - open[0][2]).toBeGreaterThan(3.8); for (const f of off) f();
    expect(duel(2, 'rob', { boom: 'l', cut: 0 }, [-14.6, -11], (t, s, l) => (s.started >= 0 && t > s.started + 0.3 ? goTo(-14.6, -17, true)(t, s, l) : {})).dmg).toBe(0);
  });
  it('rows: the roof hits whoever stays, and there is one place it does not', () => { for (const p of [...SPOTS, [-19.4, 12, B1], [-9, 24]]) for (const seed of [0.1, 0.6]) { const r = duel(3, 'rows', { seed }, p); expect(r.dmg, `${p} ${seed}`).toBeGreaterThan(15); const q = r.s.gap; expect(duel(3, 'rows', { seed }, p, told(goTo(q.x, q.z, true), 0.4)).dmg, `gap ${p} ${seed}`).toBe(0); } });
  it('fan: hits whoever stays; the gap and the back of a pillar are safe', () => { for (const p of [[-3.4, 9], [4, -1], [2, -21.5], [-11, -20], [4, 27]]) { const r = duel(3, 'fan', {}, p); expect(r.kinds, `${p}`).toContain('numberone_spray'); const q = r.s.gap; expect(duel(3, 'fan', {}, p, told(goTo(q.x, q.z, true), 0.4)).dmg, `gap ${p}`).toBe(0); } expect(duel(3, 'fan', {}, [-4, 1], told(goTo(-5.6, -7, true))).kinds.length).toBeLessThan(2); });
  it('in the dark it strikes where it last saw the player, until a lamp finds them or they shoot', () => {
    const dark = (bot, shoot = false) => { let gone = null; return duel(2, 'strike', { boom: 'r' }, [-3.4, -11], (t, s, l) => { if (shoot && t > 0.4) ctx.player.lastShot = ctx.time.now; gone = s.pos ?? gone; return bot?.(t, s, l) ?? {}; }, { lamp: false, before: () => { ctx.player.lastShot = ctx.time.now; g.step(5); ctx.player.lastShot = -99; B.lamps.all(0); for (const l of B.lamps.list) l.level = 0; g.step(80); g.teleport('face', [-3.4, F, 3.5]); g.step(30); } }); };
    const a = dark(null); expect(B.lamps).toBeTruthy(); expect(a.dmg).toBe(0); expect((a.s.from.z + a.s.to.z) / 2).toBeLessThan(-7); const b = dark(null, true); expect(b.kinds).toContain('numberone_boom');
  });
});
