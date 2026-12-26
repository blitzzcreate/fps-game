import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js';
import { D } from '../src/world/layout.js';
import { DEFS, N, tierWeights } from '../src/perks/defs.js';
import { ICONS } from '../src/perks/icons.js';
import { STORE } from '../src/armoury/defs.js';

const DT = 1 / 60;
const drive = (g, s, bot = {}, each) => { let i = 0; g.step(Math.round(s / DT), DT, () => { g.ctx.input.bot = typeof bot === 'function' ? bot(i * DT, i) : bot; each?.(i * DT, i); i++; }); };
/** A run on the gun deck with these upgrades held: ids, or 'id*2' for two stacks. */
const boot = async (perks = [], real = 'player,weapons,perks', mode = 'run') => {
  const g = await bootHeadless(real, { models: /enemies/.test(real) }); g.mode = mode; g.reset(); g.setState('playing'); g.ctx.enemies.clear(); g.P = g.ctx.perks; g.p = g.ctx.player; g.W = g.ctx.weapons; g.A = g.W.arsenal; const log = []; for (const n of ['hit', 'explosion', 'perk:add', 'perk:offer', 'perk:trigger', 'player:jump', 'player:shield', 'weapon:reload', 'pickup', 'weapon:fire', 'enemy:death', 'player:death']) g.ctx.events.on(n, (e) => log.push([n, e])); g.log = log; g.saw = (n) => log.filter((l) => l[0] === n).map((l) => l[1]);
  g.teleport('gundeck', [0.3, D + 0.02, 28], 0); drive(g, 0.6); hold(g, perks); log.length = 0; return g;
};
const hold = (g, perks) => { for (const s of perks) { const [id, k = 1] = s.split('*'); for (let i = 0; i < +k; i++) g.P.add(id); } };
const robot = (g, x, z, health = 1000, type = 'drudge') => { const e = g.ctx.enemies.spawn(type, { platform: 'gundeck', pos: new Vector3(x, D, z), intro: 'stand' }); e.health = health; if (e.maxHealth) e.maxHealth = health; g.step(1); return e; };
const mid = (e) => e.target.aimPoint(new Vector3());
const strike = (g, e, o = {}) => g.ctx.combat.damage(e.target, { amount: 50, zone: 'body', team: 'player', type: 'bullet', weapon: 'kestrel', point: mid(e), dir: new Vector3(0, 0, -1), normal: new Vector3(0, 0, 1), ...o });
const gun = (g, id) => { g.A.id = id; g.A.action = null; g.A.cool = 0; };
const amounts = (g, weapon) => g.saw('hit').filter((h) => h.weapon === weapon).map((h) => h.amount);
const lift = (g, h = 2, vy = 0) => { const b = g.p.body; b.pos.y = D + h; b.vel.set(0, vy, 0); b.grounded = false; b.airTime = 0.5; g.p.move.jumped = true; };
/** Runs fn without and with the upgrades; returns both results. */
const both = async (perks, fn, real) => [await fn(await boot([], real)), await fn(await boot(perks, real))];

describe('the list', () => {
  it('has about twenty upgrades that say what they do, each with an icon', () => {
    expect(DEFS.length).toBeGreaterThanOrEqual(20); expect(new Set(DEFS.map((d) => d.id)).size).toBe(DEFS.length); expect(Object.keys(ICONS).sort()).toEqual(DEFS.map((d) => d.id).sort());
    for (const d of DEFS) { expect(['common', 'rare', 'prototype']).toContain(d.tier); expect(d.max).toBeGreaterThan(0); expect(d.text.length).toBeLessThan(95); expect(d.icon).toMatch(/^M[\d\sA-Za-z.,-]+$/); expect(d.icon).not.toMatch(/NaN|undefined/); }
  });
  it('adds, stacks up to max, announces and resets', async () => {
    const g = await boot(), P = g.P; expect(P.list).toEqual([]); expect(P.has('drum')).toBe(false); expect(P.stacks('drum')).toBe(0); expect(P.add('drum')).toBe(true); P.add('drum'); expect(P.add('drum')).toBe(false); expect(P.add('nonsense')).toBe(false); expect(P.stacks('drum')).toBe(2); expect(P.list).toEqual([{ def: P.defs.find((d) => d.id === 'drum'), stacks: 2 }]); expect(g.saw('perk:add').map((e) => [e.id, e.stacks])).toEqual([['drum', 1], ['drum', 2]]);
    P.add('ballast'); g.reset(); expect(P.list).toEqual([]); expect(g.p.maxHealth).toBe(100); expect(g.p.health).toBe(100); expect(g.W.current.magSize).toBe(30); expect(g.W.grenades).toBe(2); expect(g.A.slots.kestrel.mag).toBe(30);
  });
  it('mod gives back exactly the base with nothing held, and for keys nobody touches', async () => {
    const g = await boot(); for (const b of [0, 0.1 + 0.2, 1 / 3, 57.123456789]) { for (const d of DEFS) for (const [k] of d.mods?.(1) ?? []) expect(Object.is(g.P.mod(k, b), b)).toBe(true); expect(Object.is(g.P.mod('no.such.key', b), b)).toBe(true); }
    g.P.add('unsafe'); expect(g.P.mod('player.speed', 5.4)).toBe(5.4); expect(g.P.mod('weapon.damage', 24)).toBe(36);
  });
  it('multiplies across upgrades', async () => { const g = await boot(['unsafe', 'stim']); g.ctx.events.emit('pickup', { kind: 'health', amount: 25, pos: new Vector3() }); expect(g.P.mod('weapon.damage', 100)).toBeCloseTo(100 * 1.5 * 1.35, 8); expect(g.P.stim).toBeGreaterThan(9); drive(g, N.stim.time + 0.1); expect(g.P.mod('weapon.damage', 100)).toBe(150); expect(g.P.stim).toBe(0); });
  it('does nothing in the campaign', async () => {
    const g = await boot([], undefined, 'campaign'); for (const d of DEFS) expect(g.P.add(d.id)).toBe(false); expect(g.P.list).toEqual([]); expect(g.P.offer(3, 5)).toEqual([]); expect(g.P.mod('weapon.damage', 24)).toBe(24); expect(g.p.shieldMax).toBe(0);
    g.mode = 'run'; g.reset(); g.setState('playing'); g.P.add('unsafe'); g.start(); expect(g.P.list).toEqual([]); expect(g.P.mod('weapon.damage', 24)).toBe(24);
  });
});

describe('offers', () => {
  it('are different, still takeable, useful, and never three of a family while there is a choice', async () => {
    const g = await boot(); for (let i = 0; i < 400; i++) { if (i % 40 === 0) { g.P.reset(); } const o = g.P.offer(3, 1 + (i % 20)); expect(o.length).toBe(3); expect(new Set(o).size).toBe(3); for (const d of o) { expect(g.P.stacks(d.id)).toBeLessThan(d.max); if (d.needs) expect(d.needs.some(g.P.has)).toBe(true); } expect(new Set(o.map((d) => d.family)).size).toBeGreaterThan(1); if (i % 40 < 30) g.P.add(o[0].id); }
    expect(g.saw('perk:offer').length).toBe(400);
  });
  it('leave out guns the player does not have, and wildfire without fire', async () => { const g = await boot(); g.W.loadout(['kestrel']); const seen = new Set(); for (let i = 0; i < 500; i++) for (const d of g.P.offer(3, 12)) seen.add(d.id); for (const id of ['dragon', 'arc', 'double_load', 'capacitor', 'hang_time', 'kickback', 'wildfire']) expect(seen.has(id)).toBe(false); expect(seen.has('drum')).toBe(true); g.P.add('pilot_light'); for (let i = 0; i < 300; i++) for (const d of g.P.offer(3, 12)) seen.add(d.id); expect(seen.has('wildfire')).toBe(true); });
  it('get rarer later', async () => { const g = await boot(), share = (r) => { let n = 0; for (let i = 0; i < 400; i++) n += g.P.offer(3, r).filter((d) => d.tier !== 'common').length; return n / 1200; }; expect(share(12)).toBeGreaterThan(share(1) + 0.15); expect(tierWeights(1).prototype).toBeLessThan(tierWeights(12).prototype); });
  it('repeat with the same seed', async () => { const g = await boot(), take = () => { g.ctx.rng.s = 77; return [1, 2, 3, 4, 5].map((r) => g.P.offer(3, r).map((d) => d.id)); }; expect(take()).toEqual(take()); });
  it('run dry without breaking', async () => { const g = await boot(); let i = 0; for (; i < 200; i++) { const o = g.P.offer(3, 9); if (!o.length) break; g.P.add(o[0].id); } expect(i).toBe(DEFS.reduce((s, d) => s + (STORE.includes(d.gun) ? 0 : d.max), 0)); });
});

describe('carbine', () => {
  it('drum: 20 more rounds a stack, loaded by the next reload', async () => { const g = await boot(['drum*2']); expect(g.W.current.magSize).toBe(70); expect(g.W.list[0].magSize).toBe(70); g.A.reload(); drive(g, 2.6); expect(g.W.current.mag).toBe(70); expect(g.W.current.reserve).toBe(210 - 40); });
  it('last third: faster and harder, only there', async () => {
    const run = async (g, mag) => { gun(g, 'kestrel'); const e = robot(g, 0.3, 20, 1e6); g.p.lookAt(mid(e), 0.02); drive(g, 0.3, { down: { ads: true } }); g.A.slot.mag = mag; g.log.length = 0; drive(g, 0.4, { down: { ads: true, fire: true } }); return [g.saw('weapon:fire').length, Math.max(...amounts(g, 'kestrel'))]; };
    const a = await boot(), b = await boot(['last_third']); expect(await run(b, 30)).toEqual(await run(a, 30)); const [n0, d0] = await run(a, 10), [n1, d1] = await run(b, 10); expect(n1).toBeGreaterThan(n0); expect(d1 / d0).toBeCloseTo(1.5, 5);
  });
});

describe('shotgun', () => {
  const shoot = (g, bot = {}) => { gun(g, 'anvil'); g.log.length = 0; drive(g, 0.1, { down: { fire: true }, ...bot }); };
  it('double load: four more pellets a stack', async () => { const pellets = async (g) => { let n = 0; const h = g.ctx.combat.hitscan; g.ctx.combat.hitscan = function (o) { n++; return h.call(this, o); }; shoot(g); return n; }; expect(await both(['double_load*2'], pellets)).toEqual([9, 17]); });
  it("dragon's breath: burns, then goes out", async () => {
    const [a, b] = await both(['dragon'], (g) => { const e = robot(g, 0.3, 24, 1e5); shoot(g); const h = e.health; drive(g, 4); return h - e.health; }); expect(a).toBe(0); expect(b).toBeCloseTo(N.dragon.dps * N.dragon.time, 0);
  });
  it('recoil policy: thrown back in the air, not on the ground', async () => {
    const fly = (g) => { g.p.pitch = -1.2; lift(g); shoot(g); return g.p.body.vel.y; }; const [a, b] = await both(['kickback'], fly); expect(a).toBeLessThan(0); expect(b).toBeGreaterThan(4); const g = await boot(['kickback']); shoot(g); expect(Math.hypot(g.p.body.vel.x, g.p.body.vel.z)).toBeLessThan(0.1);
  });
});

describe('coil rifle', () => {
  const full = (g) => { gun(g, 'longbow'); let t = 0; drive(g, 0.02, { down: { fire: true } }); while (g.A.charge < 1 && t++ < 100) drive(g, DT, { down: { fire: true } }); return t; };
  it('capacitor: faster charge, and a kill puts the round back', async () => {
    const [a, b] = await both(['capacitor'], full); expect(b / a).toBeCloseTo(0.6, 1);
    const [m0, m1] = await both(['capacitor'], (g) => { const e = robot(g, 0.3, 20, 10); g.p.lookAt(mid(e), 0.02); drive(g, 0.1); full(g); drive(g, 0.1); expect(e.alive).toBe(false); return g.A.slots.longbow.mag; }); expect([m0, m1]).toEqual([4, 5]);
  });
  it('arc: two more robots for half, four with two stacks, never out of reach', async () => {
    const f = (g) => { const e = robot(g, 0, 20, 1e5); for (const x of [-2, 2, -4, 4]) robot(g, x, 19, 1e5); const far = robot(g, 0, -20, 1e5); g.log.length = 0; g.ctx.events.emit('weapon:fire', { weapon: 'longbow', team: 'player' }); strike(g, e, { weapon: 'longbow', amount: 190 }); drive(g, 0.2); expect(far.health).toBe(1e5); return amounts(g, 'arc'); };
    const [a, b] = await both(['arc'], f); expect(a).toEqual([]); expect(b).toEqual([95, 95]); expect(f(await boot(['arc*2'])).length).toBe(4);
  });
  it('hang time: slow only while charging in the air, and not for ever', async () => {
    const f = (g) => { gun(g, 'longbow'); let low = 1, slow = 0; lift(g, 3, 9); drive(g, 0.6, { down: { fire: true } }, () => { low = Math.min(low, g.ctx.time.scale); if (g.ctx.time.scale < 0.6) slow++; }); return low; }; const [a, b] = await both(['hang_time'], f); expect(a).toBe(1); expect(b).toBeLessThan(0.45);
    const g = await boot(['hang_time']); gun(g, 'longbow'); drive(g, 1, { down: { fire: true } }); expect(g.ctx.time.scale).toBe(1); let slow = 0; drive(g, 8, { down: { fire: true } }, () => { lift(g, 3); g.A.chargeHold = 0; if (g.ctx.time.scale < 0.6) slow++; }); expect(slow / 60).toBeLessThan(N.hang.budget + 0.4); expect(g.ctx.time.scale).toBe(1);
  });
});

describe('store guns', () => {
  const slot = (g, id, mag) => { g.W.setLoadout([id]); g.A.slot.mag = mag; return g.A.slot; };
  it('are offered only while the gun is carried, and wildfire comes with the ladle', async () => { const g = await boot(), ids = (guns) => { g.W.setLoadout(guns); const s = new Set(); for (let i = 0; i < 500; i++) for (const d of g.P.offer(3, 12)) s.add(d.id); return ['piecework', 'long_pour', 'final_demand', 'back_feed', 'wildfire', 'drum'].filter((id) => s.has(id)); }; expect(ids(['kestrel'])).toEqual(['drum']); expect(ids(['riveter', 'notice'])).toEqual(['piecework', 'final_demand']); expect(ids(['ladle', 'splicer'])).toEqual(['long_pour', 'back_feed', 'wildfire']); });
  it('piecework and long pour: more in the gun', async () => { const g = await boot(['piecework*2', 'long_pour']); const s = g.A.slots; expect(s.riveter.size).toBe(s.riveter.def.magSize + 6); expect(s.ladle.size).toBe(s.ladle.def.magSize * 1.5); expect(g.P.mod('riveter.planted', 6)).toBe(12); });
  it('final demand: two rounds for a kill to the head, none for the body, never too many', async () => { const f = (g, zone, mag) => { const s = slot(g, 'notice', mag); strike(g, robot(g, 0, 20, 5), { weapon: 'notice', zone }); return s.mag; }; const [a, b] = await both(['final_demand'], (g) => f(g, 'head', 2)); expect([a, b]).toEqual([2, 4]); const g = await boot(['final_demand']); expect(f(g, 'body', 2)).toBe(2); expect(f(g, 'head', 5)).toBe(6); });
  it('back-feed: a quarter of the cell for every kill', async () => { expect(await both(['back_feed'], (g) => { const s = slot(g, 'splicer', 4); strike(g, robot(g, 0, 20, 5), { weapon: 'splicer', type: 'beam' }); return s.mag; })).toEqual([4, 14]); });
  it('what an upgrade finishes still says which gun began it', async () => { const g = await boot(['dragon', 'arc']); const e = robot(g, 0, 20, 5), o = robot(g, 2, 19, 5), x = robot(g, -14, 5, 3); strike(g, x, { weapon: 'anvil', amount: 1 }); drive(g, 1); g.ctx.events.emit('weapon:fire', { weapon: 'longbow', team: 'player' }); strike(g, e, { weapon: 'longbow' }); drive(g, 0.3); expect(g.saw('enemy:death').map((d) => [d.info.weapon, d.info.gun ?? null])).toEqual([['burn', 'anvil'], ['longbow', null], ['arc', 'longbow']]); expect(o.alive).toBe(false); });
});

describe('movement', () => {
  it('travel expenses: a kill gives a dash back, not more often than it should', async () => {
    const f = (g) => { g.p.dashCharges = 0; g.p.dashRecharge = 0; const e = [robot(g, 0, 10), robot(g, 2, 10)]; for (const x of e) strike(g, x, { amount: 1e6 }); return g.p.dashCharges; }; expect(await both(['expense'], f)).toEqual([0, 1]);
  });
  it('bull bars: a dash hurts and staggers what it goes through, once', async () => {
    const f = (g) => { const e = robot(g, 0.3, 26, 1000); let stun = 0; const s = e.stagger; e.stagger = (t) => { stun = t; s?.call(e, t); }; drive(g, 0.4, (t) => ({ move: { x: 0, y: 1 }, down: { dash: t < 0.05 } })); return [1000 - e.health, stun]; }; expect(await both(['ram*2'], f)).toEqual([[0, 0], [120, N.ram.stagger]]);
  });
  it('moving parts: sliding fills the magazine, and only then', async () => {
    const slide = (g) => { gun(g, 'anvil'); g.A.slot.mag = 1; const all = g.A.slot.mag + g.A.slot.reserve; drive(g, 0.9, (t) => ({ move: { x: 0, y: 1 }, down: { sprint: true, slide: t > 0.4 } })); expect(g.A.slot.mag + g.A.slot.reserve).toBe(all); return g.A.slot.mag; }; expect(await both(['slide_reload'], slide)).toEqual([1, 8]);
    const g = await boot(['slide_reload']); g.A.slot.mag = 3; g.A.slot.open = true; drive(g, 0.9, (t) => ({ move: { x: 0, y: 1 }, down: { sprint: true, slide: t > 0.4 } })); expect(g.A.slot.mag).toBe(30); expect(g.A.slot.open).toBe(false); expect(g.saw('weapon:reload').at(-1).stage).toBe('done');
  });
  it('step change: one more jump, and another after a kill in the air', async () => {
    const f = (g, kill) => { g.log.length = 0; const tap = (t) => ({ down: { jump: t < 0.25 || (t > 0.3 && t < 0.35) || (t > 0.42 && t < 0.5) } }); const e = robot(g, 0, 10); drive(g, 0.55, tap, (t) => { if (kill && t > 0.36 && e.alive) strike(g, e, { amount: 1e6 }); }); return g.saw('player:jump').length; }; expect(await both(['step_change'], f)).toEqual([1, 2]); expect(f(await boot(['step_change']), true)).toBe(3);
  });
  it('heavy landing: hurts close by, more from higher, not from a kerb', async () => {
    const f = (g, h = 1.4, x = 2) => { drive(g, 0.6); const e = robot(g, x, 28, 1000); lift(g, h); g.p.move.jumped = false; drive(g, 1); return 1000 - e.health; }; const [a, b] = await both(['heavy_landing'], (g) => f(g)); expect(a).toBe(0); expect(b).toBeGreaterThan(35); expect(b).toBeLessThan(50); const g = await boot(['heavy_landing']); expect(f(g, 5)).toBeGreaterThan(b * 1.4); expect(f(g, 0.4)).toBe(0); expect(f(g, 1.4, 7)).toBe(0);
  });
});

describe('explosives and fire', () => {
  const throwOne = (g) => { g.log.length = 0; drive(g, 4, (t) => ({ down: { grenade: t < 0.05 } })); return g.saw('explosion'); };
  it('satchel: one more grenade, bigger blasts', async () => { const g = await boot(['satchel*2']); expect(g.W.maxGrenades).toBe(4); expect(g.W.grenades).toBe(4); expect(throwOne(g)[0].radius).toBeCloseTo(6 * 1.5625, 5); const h = await boot(); expect(h.W.maxGrenades).toBe(2); expect(throwOne(h)[0].radius).toBe(6); });
  it('cluster: three bomblets a stack that do not split again', async () => { expect(await both(['cluster'], (g) => throwOne(g).length)).toEqual([1, 4]); expect(throwOne(await boot(['cluster*2'])).length).toBe(7); });
  it('pressure vessel: only kills to the head or core, and the blast spares the player', async () => {
    const f = (g, zone = 'head') => { const e = robot(g, 0.3, 26.5, 10), o = robot(g, 1.5, 26, 1000); strike(g, e, { zone, amount: 60 }); drive(g, 0.3); expect(g.p.health).toBe(100); return 1000 - o.health; }; const [a, b] = await both(['pressure'], (g) => f(g)); expect(a).toBe(0); expect(b).toBeGreaterThan(20); expect(f(await boot(['pressure']), 'body')).toBe(0);
  });
  it('chain of command: goes on for three links and stops', async () => {
    const f = (g) => { const row = Array.from({ length: 9 }, (_, i) => robot(g, 0, 20 - i * 3.4, 5)); strike(g, row[0], { type: 'explosive', weapon: 'grenade' }); drive(g, 2); return row.filter((e) => !e.alive).length; }; expect(await both(['chain'], f)).toEqual([1, 4]);
  });
  it('a full deck of exploding robots stays within its limits', async () => {
    const g = await boot(['chain', 'pressure*2', 'satchel*2', 'pilot_light', 'wildfire']); for (let i = 0; i < 40; i++) robot(g, (i % 8) - 4, 20 - Math.floor(i / 8) * 2, 5); let worst = 0, before = 0; const err = await errorsDuring(() => { for (const e of g.ctx.enemies.alive.slice(0, 5)) strike(g, e, { zone: 'head', amount: 60 }); drive(g, 6, {}, () => { const n = g.saw('explosion').length; worst = Math.max(worst, n - before); before = n; }); }); expect(err).toEqual([]); expect(worst).toBeLessThanOrEqual(N.perTick); expect(g.P.debug.queue.length).toBe(0); expect(g.P.debug.depth).toBe(0); expect(g.P.debug.fires.size).toBe(0);
  });
  it('pilot light: explosions ignite, and fire hurts half as much', async () => {
    const f = (g) => { const e = robot(g, 0, 15, 1e5); strike(g, e, { type: 'explosive', amount: 10 }); drive(g, 5); const h = g.p.health; g.p.damage(10, { type: 'fire' }); return [Math.round(1e5 - 10 - e.health), h - g.p.health]; }; expect(await both(['pilot_light'], f)).toEqual([[0, 10], [40, 5]]);
  });
  it('wildfire: passes on when a burning robot dies, a limited number of times', async () => {
    const f = (g) => { const row = Array.from({ length: 8 }, (_, i) => robot(g, 0, 20 - i * 4.5, 3)); strike(g, row[0], { type: 'explosive', amount: 1 }); drive(g, 6); return row.filter((e) => !e.alive).length; }; expect(f(await boot(['pilot_light']))).toBe(1); expect(f(await boot(['pilot_light', 'wildfire']))).toBe(1 + N.wildfire.depth);
  });
});

describe('survival and supply', () => {
  it('ballast: more health, slower', async () => { const f = (g) => { drive(g, 0.6, { move: { x: 0, y: 1 } }); return [g.p.maxHealth, g.p.health, Math.hypot(g.p.body.vel.x, g.p.body.vel.z)]; }; const [a, b] = await both(['ballast*3'], f); expect(a.slice(0, 2)).toEqual([100, 100]); expect(b.slice(0, 2)).toEqual([220, 220]); expect(b[2] / a[2]).toBeCloseTo(0.857, 2); });
  it('dividend: overheal becomes shield, takes hits first; a charge adds to it', async () => {
    const f = (g) => { g.p.heal(100, 'medkit'); const s = g.p.shield; g.p.damage(30, {}); return [s, g.p.shield, g.p.health]; }; expect(await both(['dividend'], f)).toEqual([[0, 0, 70], [40, 10, 100]]); const g = await boot(['dividend*2']); g.p.health = 75; g.W.pickups.spawn({ kind: 'health', platform: 'gundeck', pos: g.p.body.pos.clone(), vel: new Vector3(), look: 'charge' }); drive(g, 1); expect(g.p.health).toBe(100); expect(g.p.shield).toBe(N.dividend.charge); g.p.damage(1000, { lethal: true }); expect(g.p.alive).toBe(false); g.reset(); expect(g.p.shield).toBe(0);
  });
  it('off-label use: a pickup of health, for ten seconds', async () => { const f = (g) => { g.p.health = 50; g.W.pickups.spawn({ kind: 'health', platform: 'gundeck', pos: g.p.body.pos.clone(), vel: new Vector3() }); drive(g, 1); return [g.P.mod('weapon.damage', 1), g.P.mod('weapon.reload', 1)]; }; expect(await both(['stim'], f)).toEqual([[1, 1], [1.35, 0.7]]); });
  it('faster hands really reload faster', async () => { const g = await boot(['stim']), time = () => { g.A.slot.mag = 5; g.A.reload(); let t = 0; while (g.A.reloading && t < 5) { drive(g, DT); t += DT; } return t; }; const slow = time(); g.ctx.events.emit('pickup', { kind: 'health' }); expect(time() / slow).toBeCloseTo(0.7, 1); });
  it('spare parts: trickles only at full health, up to a higher limit', async () => {
    const f = (g) => { g.A.slots.kestrel.reserve = 0; drive(g, 10); return g.A.slots.kestrel.reserve; }; const [a, b] = await both(['spare_parts'], f); expect(a).toBe(0); expect(b).toBeGreaterThanOrEqual(11); expect(b).toBeLessThanOrEqual(13); const g = await boot(['spare_parts']); expect(g.A.slots.kestrel.maxReserve).toBe(390); g.p.health = 70; g.p.vitals.calm = -99; expect(f(g)).toBe(0);
  });
  it('salvage: hits harder by hand and drops ammo', async () => {
    const f = (g, hp) => { const e = robot(g, 0.3, 26.4, hp); g.p.lookAt(mid(e), 0.02); drive(g, 0.1); g.log.length = 0; drive(g, 0.6, (t) => ({ down: { melee: t < 0.05 } })); return [amounts(g, 'melee')[0], g.saw('perk:trigger').filter((x) => x.id === 'salvage').length]; }; const [a, b] = await both(['salvage'], (g) => f(g, 1000)); expect(b[0] / a[0]).toBeCloseTo(1.8, 5); expect(b[1]).toBe(0); expect((await both(['salvage'], (g) => f(g, 20))).map((x) => x[1])).toEqual([0, 1]);
  });
  it('second wind: once, then again next shift', async () => {
    const f = (g) => { g.p.health = 20; g.p.damage(500, { lethal: true }); return g.p.alive; }; expect(await both(['second_wind'], f)).toEqual([false, true]);
    const g = await boot(['second_wind']); expect(g.P.secondWind).toBe(true); f(g); expect(g.p.health).toBe(40); expect(g.P.secondWind).toBe(false); expect(g.p.damage(50, {})).toBe(0); drive(g, 4); g.ctx.events.emit('shift:start', { round: 2 }); expect(f(g)).toBe(true); drive(g, 4); expect(f(g)).toBe(false);
  });
  it('guards removed: deals and takes more', async () => { const f = (g) => { const e = robot(g, 0.3, 22, 1e5); g.p.lookAt(mid(e), 0.02); drive(g, 0.3, { down: { ads: true } }); g.log.length = 0; drive(g, 0.02, { down: { fire: true, ads: true } }); g.p.damage(10, {}); return [amounts(g, 'kestrel')[0], 100 - g.p.health]; }; const [a, b] = await both(['unsafe'], f); expect(b[0] / a[0]).toBeCloseTo(1.5, 5); expect(b[1] / a[1]).toBeCloseTo(1.4, 5); });
});

describe('with everything else', () => {
  it('all upgrades at full stacks work on real robots without errors', async () => {
    const g = await boot([], 'player,weapons,enemies,fx,perks'); const err = await errorsDuring(() => {
      for (let k = 0; k < 2; k++) for (const d of DEFS) while (g.P.stacks(d.id) < d.max) g.P.add(d.id);
      const types = ['drudge', 'skitter', 'bulwark', 'wasp', 'lancer', 'stoker', 'thumper', 'mender']; types.forEach((t, i) => g.ctx.enemies.spawn(t, { platform: 'gundeck', pos: new Vector3((i % 4) * 2 - 3, D + (t === 'wasp' || t === 'mender' ? 2.5 : 0), 20 - Math.floor(i / 4) * 5) }));
      drive(g, 12, (t, i) => { const e = g.ctx.enemies.alive[0]; if (e && i % 20 === 0) g.p.lookAt(mid(e), 0.1); return { move: { x: Math.sin(t), y: Math.sin(t * 0.7) }, down: { fire: i % 50 < 30, jump: i % 90 < 10, dash: i % 70 < 4, slide: i % 130 > 110, sprint: true, grenade: i % 200 < 3, melee: i % 160 < 3, weapon1: i % 720 === 5, weapon2: i % 720 === 240, weapon3: i % 720 === 480 } }; }, () => { if (g.p.health < 60) g.p.heal(100); });
    }); expect(err).toEqual([]); expect(g.ctx.enemies.alive.length).toBeLessThan(8); g.reset(); expect(g.P.list.length).toBe(0); expect(g.P.debug.fires.size).toBe(0);
  });
  it('a bull-bar dash staggers a real robot and fire kills one', async () => {
    const g = await boot(['ram', 'pilot_light'], 'player,weapons,enemies,perks'), e = robot(g, 0.3, 26, 1000); drive(g, 0.25, (t) => ({ move: { x: 0, y: 1 }, down: { dash: t < 0.05 } })); expect(e.stun).toBeGreaterThan(0.5); e.health = 8; strike(g, e, { type: 'explosive', amount: 1 }); drive(g, 2); expect(e.alive).toBe(false); expect(e.info.type).toBe('fire'); expect(g.saw('hit').filter((h) => h.killed && h.weapon === 'burn').length).toBe(1);
  });
  it('survives stubs for everything around it', async () => {
    const g = await bootHeadless('perks', { models: false }); const err = await errorsDuring(() => { g.mode = 'run'; g.reset(); g.setState('playing'); for (const d of DEFS) for (let i = 0; i < d.max; i++) g.P = g.ctx.perks.add(d.id); g.ctx.perks.offer(3, 4); g.teleport('gundeck', [0, D + 0.02, 28], 0); const e = robot(g, 0, 24, 30); for (const type of ['bullet', 'melee', 'explosive', 'fire']) for (const weapon of ['kestrel', 'anvil', 'longbow', 'melee', 'grenade']) strike(g, e, { type, weapon, zone: 'head', amount: 5 }); const n = { pos: new Vector3(0, D, 28), point: new Vector3(0, D, 28) }; for (const [k, v] of [['player:land', { ...n, speed: 9 }], ['player:slide', { on: true, ...n }], ['pickup', { kind: 'health', look: 'charge', ...n }], ['projectile:hit', { p: { kind: 'grenade', team: 'player' }, ...n }], ['shift:start', {}], ['player:jump', { air: true, ...n }]]) g.ctx.events.emit(k, v); g.ctx.perks.catchDeath({}); drive(g, 3, { move: { x: 0, y: 1 }, down: { fire: true } }); g.reset(); }); expect(err).toEqual([]);
  });
});
