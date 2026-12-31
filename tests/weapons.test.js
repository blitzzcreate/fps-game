import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js';
import { D } from '../src/world/layout.js';
import { PLACED, clearDeck } from '../src/weapons/pickups.js';
import { ALL, ORDER, WEAPONS } from '../src/weapons/defs.js';
import { Nav } from '../src/enemies/nav.js';

const DT = 1 / 60;
const NAMES = ['weapon:fire', 'weapon:dry', 'weapon:reload', 'weapon:switch', 'weapon:ads', 'weapon:melee', 'weapon:charge', 'grenade:throw', 'pickup', 'hit', 'impact', 'tracer', 'explosion', 'weapon:casing', 'weapon:stream', 'rivet:plant', 'rivet:detonate', 'enemy:death'];
const boot = async (real = 'player,weapons') => { const g = await bootHeadless(real); g.start(); g.ctx.enemies.clear(); const log = []; for (const n of NAMES) g.ctx.events.on(n, (e) => log.push([n, e])); g.log = log; g.saw = (n) => log.filter((l) => l[0] === n).map((l) => l[1]); g.W = g.ctx.weapons; g.A = g.W.arsenal; g.teleport('gundeck', [0.3, D + 0.02, 28], 0); drive(g, 1, {}); return g; };
const drive = (g, seconds, bot, each) => { let i = 0; g.step(Math.round(seconds / DT), DT, () => { g.ctx.input.bot = typeof bot === 'function' ? bot(i * DT, i) : bot; each?.(i * DT, i); i++; }); };
const stages = (g) => g.saw('weapon:reload').map((e) => e.stage);
const dummy = (g, z, opts = {}) => { const e = g.ctx.enemies.spawn('drudge', { platform: 'gundeck', pos: new Vector3(opts.x ?? 0.3, D, z) }); e.health = opts.health ?? 100; g.step(2); return e; };

describe('kestrel', () => {
  it('fires 12 rounds a second from the magazine and hits what is in the middle of the screen', async () => {
    const g = await boot(); const e = dummy(g, 18, { health: 5000 }); g.ctx.player.lookAt(e.target.aimPoint(new Vector3()).add(new Vector3(0, -0.35, 0)), 0.02); drive(g, 0.4, { down: { ads: true } }); drive(g, 1, { down: { fire: true, ads: true } }); const n = g.saw('weapon:fire').length; expect(n).toBeGreaterThanOrEqual(11); expect(n).toBeLessThanOrEqual(13); expect(g.W.current.mag).toBe(30 - n);
    expect(g.saw('hit').length).toBeGreaterThan(n * 0.7); expect(e.health).toBeLessThan(5000 - 24 * n * 0.6); const f = g.saw('weapon:fire')[0]; expect(f.weapon).toBe('kestrel'); expect(f.viewMuzzle?.name).toBe('muzzle'); expect(f.dir.length()).toBeCloseTo(1, 5); expect(g.saw('tracer')[0].from.distanceTo(g.ctx.player.eyePos)).toBeLessThan(2.5);
  });
  it('climbs under recoil and comes back when the trigger is let go', async () => {
    const g = await boot(), p = g.ctx.player; drive(g, 0.6, { down: { fire: true } }); expect(p.recoil.x).toBeGreaterThan(0.02); expect(p.recoil.x).toBeLessThan(0.12); expect(p.pitch).toBeCloseTo(0, 5); drive(g, 1.2, {}); expect(p.recoil.x).toBeLessThan(0.002);
  });
  it('reloads in stages; an empty magazine also works the bolt', async () => {
    const g = await boot(); drive(g, 0.3, { down: { fire: true } }); g.log.length = 0; const left = g.W.current.mag; expect(left).toBeLessThan(30); drive(g, 0.1, { down: { reload: true } }); expect(g.W.current.reloading).toBe(true); drive(g, 2.2, {}); expect(stages(g)).toEqual(['start', 'mag_out', 'mag_in', 'done']); expect(g.W.current.mag).toBe(30); expect(g.W.current.reserve).toBe(210 - (30 - left));
    g.log.length = 0; drive(g, 2.8, { down: { fire: true } }); drive(g, 3.2, {}); expect(stages(g)).toEqual(['start', 'mag_out', 'mag_in', 'bolt', 'done']); expect(g.W.current.mag).toBe(30);
  });
  it('a cancelled reload carries on where it stopped and loses no rounds', async () => {
    const g = await boot(); drive(g, 0.5, { down: { fire: true } }); const total = g.W.current.mag + g.W.current.reserve; drive(g, 0.7, { down: { reload: true } }); expect(g.A.slot.out).toBe(true); drive(g, 0.1, { down: { weapon2: true } }); drive(g, 1, {}); expect(g.W.current.id).toBe('anvil'); drive(g, 0.1, { down: { weapon1: true } }); drive(g, 0.9, {}); expect(g.W.current.mag).toBe(0); g.log.length = 0; drive(g, 2.6, {}); expect(stages(g)).not.toContain('mag_out'); expect(g.W.current.mag).toBe(30); expect(g.W.current.mag + g.W.current.reserve).toBe(total);
  });
  it('clicks when everything is gone', async () => { const g = await boot(); g.A.slot.mag = 0; g.A.slot.reserve = 0; drive(g, 0.2, { down: { fire: true } }); expect(g.saw('weapon:dry').length).toBe(1); expect(g.saw('weapon:fire').length).toBe(0); expect(g.W.current.reloading).toBe(false); });
  it('damage falls off with distance', async () => {
    const g = await boot(), p = g.ctx.player; const shot = (z) => { g.ctx.enemies.clear(); g.A.slot.mag = 30; const e = dummy(g, z, { health: 5000 }); p.lookAt(e.target.aimPoint(new Vector3()), 0.02); drive(g, 0.6, { down: { ads: true } }); g.log.length = 0; drive(g, 0.02, { down: { ads: true, fire: true } }); drive(g, 0.4, { down: { ads: true } }); return g.saw('hit')[0]?.amount; }; expect(shot(20)).toBeGreaterThanOrEqual(24); const far = shot(-14); expect(far).toBeLessThan(23); expect(far).toBeGreaterThan(12);
  });
});

describe('anvil', () => {
  it('fires nine pellets, then pumps', async () => { const g = await boot(); drive(g, 0.1, { down: { weapon2: true } }); drive(g, 1, {}); g.log.length = 0; dummy(g, 24, { health: 5000 }); drive(g, 0.1, { down: { fire: true } }); expect(g.saw('weapon:fire').length).toBe(1); expect(g.saw('impact').length).toBe(9); expect(g.saw('hit').length).toBeGreaterThan(5); drive(g, 0.7, {}); expect(stages(g)).toEqual(['bolt']); expect(g.W.current.reloading).toBe(false); });
  it('holds about 75 shots a minute', async () => { const g = await boot(); drive(g, 0.1, { down: { weapon2: true } }); drive(g, 1, {}); g.log.length = 0; drive(g, 4, (t) => ({ down: { fire: Math.floor(t * 12) % 2 === 0 } })); const n = g.saw('weapon:fire').length; expect(n).toBeGreaterThanOrEqual(4); expect(n).toBeLessThanOrEqual(6); });
  it('loads shell by shell and can be interrupted by firing', async () => {
    const g = await boot(); drive(g, 0.1, { down: { weapon2: true } }); drive(g, 1, {}); g.A.slot.mag = 3; g.log.length = 0; drive(g, 0.1, { down: { reload: true } }); drive(g, 1.25, {}); const n = g.W.current.mag; expect(n).toBeGreaterThanOrEqual(5); expect(n).toBeLessThan(8); drive(g, 0.1, { down: { fire: true } }); drive(g, 1.2, {}); expect(g.W.current.reloading).toBe(false); expect(g.W.current.mag).toBeLessThanOrEqual(n + 1);
    drive(g, 0.1, { down: { fire: true } }); expect(g.saw('weapon:fire').length).toBeGreaterThanOrEqual(1); drive(g, 1, {});
    g.A.slot.mag = 0; g.A.slot.open = true; g.A.action = null; g.log.length = 0; drive(g, 0.1, { down: { reload: true } }); drive(g, 6, {}); const s = stages(g); expect(s.filter((x) => x === 'shell').length).toBe(8); expect(s.at(-2)).toBe('bolt'); expect(s.at(-1)).toBe('done'); expect(g.W.current.mag).toBe(8);
  });
});

describe('longbow', () => {
  it('charges for about half a second, fires on release and pierces', async () => {
    const g = await boot(); drive(g, 0.1, { down: { weapon3: true } }); drive(g, 1.2, {}); const a = dummy(g, 22, { health: 1000 }), b = dummy(g, 18, { health: 1000 }); g.log.length = 0; drive(g, 0.4, { down: { ads: true } }); drive(g, 0.4, { down: { fire: true, ads: true } }); expect(g.saw('weapon:fire').length).toBe(0); expect(g.W.current.charge).toBeGreaterThan(0.5); drive(g, 0.4, { down: { fire: true, ads: true } }); expect(g.W.current.charge).toBe(1); expect(g.saw('weapon:fire').length).toBe(0); drive(g, 0.1, { down: { ads: true } }); expect(g.saw('weapon:fire').length).toBe(1); expect(a.health).toBeLessThanOrEqual(1000 - 190); expect(b.health).toBeLessThanOrEqual(1000 - 190); expect(g.W.current.mag).toBe(4); drive(g, 1, {}); expect(stages(g)).toEqual(['bolt']);
  });
  it('a quick tap still ends in a shot', async () => { const g = await boot(); drive(g, 0.1, { down: { weapon3: true } }); drive(g, 1.2, {}); g.log.length = 0; drive(g, 0.05, { down: { fire: true } }); drive(g, 0.8, {}); expect(g.saw('weapon:fire').length).toBe(1); });
  it('aims through the scope with a zoomed view and a slower mouse', async () => { const g = await boot(); const fov = g.ctx.camera.fov; drive(g, 0.1, { down: { weapon3: true } }); drive(g, 1.2, {}); drive(g, 0.6, { down: { ads: true } }); expect(g.W.current.scoped).toBe(true); expect(g.ctx.camera.fov).toBeLessThan(fov / 2.5); expect(g.ctx.input.lookScale).toBeLessThan(0.4); drive(g, 0.6, {}); expect(g.ctx.camera.fov).toBeCloseTo(fov, 0); expect(g.ctx.input.lookScale).toBeCloseTo(1, 2); });
});

describe('sights', () => {
  it('puts every sight exactly on the middle of the screen', async () => {
    const g = await boot(); for (const id of ALL) { g.W.setLoadout([id]); drive(g, 1.6, {}); drive(g, 2.5, { down: { ads: true } }); const s = g.W.view.guns[id].nodes.get('sight').getWorldPosition(new Vector3()); const px = 540 / Math.tan((28 * Math.PI) / 180); expect(Math.abs((s.x / -s.z) * px)).toBeLessThan(7); expect(Math.abs((s.y / -s.z) * px)).toBeLessThan(7); drive(g, 0.6, {}); }
  });
});

describe('melee and grenades', () => {
  it('strikes a robot in reach', async () => { const g = await boot(); const e = dummy(g, 26.2); drive(g, 0.05, { down: { melee: true } }); drive(g, 0.4, {}); expect(g.saw('weapon:melee')[0].hit).toBe(true); expect(e.health).toBeLessThan(40); });
  it('throws a grenade that goes off', async () => { const g = await boot(); g.ctx.player.pitch = 0.1; drive(g, 0.05, { down: { grenade: true } }); drive(g, 0.6, {}); expect(g.saw('grenade:throw').length).toBe(1); expect(g.W.grenades).toBe(1); drive(g, 2.6, {}); expect(g.saw('explosion').length).toBe(1); });
  it('melee cancels a reload', async () => { const g = await boot(); drive(g, 0.3, { down: { fire: true } }); drive(g, 0.2, { down: { reload: true } }); drive(g, 0.05, { down: { melee: true } }); expect(stages(g)).toContain('cancel'); expect(g.W.current.reloading).toBe(false); });
});

describe('supplies', () => {
  const drop = (g, o) => { const P = g.ctx.convoy.get('gundeck'); return g.W.pickups.spawn({ platform: P, pos: P.toWorld(new Vector3(0.3, D + 0.5, 25.6)), ...o }); };
  it('drops fly to the player and restock', async () => { const g = await boot(), P = g.ctx.convoy.get('gundeck'); g.A.slots.kestrel.reserve = 0; g.W.pickups.spawn({ kind: 'ammo', platform: P, pos: P.toWorld(new Vector3(0.3, D + 0.5, 25.6)) }); drive(g, 2.5, {}); expect(g.saw('pickup').length).toBe(1); expect(g.A.slots.kestrel.reserve).toBeGreaterThan(20); expect(g.W.pickups.list.length).toBe(0); });
  it('a drop that is not needed stays on the deck and rides along', async () => { const g = await boot(), P = g.ctx.convoy.get('gundeck'); const p = g.W.pickups.spawn({ kind: 'health', platform: 'gundeck', pos: P.toWorld(new Vector3(0.3, D + 1.5, 26)) }); drive(g, 2.5, {}); expect(p.rest).toBe(true); expect(p.pos.y).toBeCloseTo(D, 1); g.ctx.player.damage(40, { type: 'bullet' }); drive(g, 1.5, {}); expect(g.saw('pickup')[0].kind).toBe('health'); });
  it('dropped ammunition is left alone while every gun is full', async () => { const g = await boot(); for (const s of Object.values(g.A.slots)) s.reserve = s.def.maxReserve; g.W.grenades = 0; const p = drop(g, { kind: 'ammo' }); drive(g, 2.5, {}); expect(g.W.pickups.list).toEqual([p]); expect(p.rest).toBe(true); });
  it('amount multiplies what a drop gives', async () => { const g = await boot(); for (const [amount, health] of [[1, 35], [2, 60]]) { g.ctx.player.health = 10; drop(g, { kind: 'health', amount }); drive(g, 2, {}); expect(g.saw('pickup').at(-1)).toMatchObject({ kind: 'health', amount: 25 * amount }); expect(g.ctx.player.health).toBeGreaterThanOrEqual(health); expect(g.ctx.player.health).toBeLessThanOrEqual(health + 25); } });
  it('a drop hands back an object its owner can follow, and look: charge hides the model', async () => {
    const g = await boot(); g.ctx.player.health = 40; const pushed = (p) => { const S = g.W.pickups; let n = 0; const set = () => ({ begin() {}, end() {}, push() { n++; } }), was = S.sets, placed = S.placed; S.sets = { ammo: set(), health: set(), grenade: set() }; S.placed = []; g.ctx.headless = false; try { S.draw(); } finally { g.ctx.headless = true; S.sets = was; S.placed = placed; } return n; };
    const a = drop(g, { kind: 'health' }); expect(pushed()).toBe(1); a.dead = true; g.W.pickups.list.length = 0; const p = drop(g, { kind: 'health', look: 'charge' }); expect(p.look).toBe('charge'); expect(pushed()).toBe(0); expect(p).toMatchObject({ rest: false, dead: false, pull: 0 }); expect(p.pos).toBeInstanceOf(Vector3); drive(g, 2.5, {}); expect(p.dead).toBe(true); expect(g.saw('pickup').length).toBe(1);
  });
  it('menders are left out of the loot', async () => { const g = await boot(), P = g.ctx.convoy.get('gundeck'); g.ctx.player.health = 1; g.W.grenades = 0; for (const s of Object.values(g.A.slots)) s.mag = s.reserve = 0; const die = (type) => { for (let i = 0; i < 30; i++) g.ctx.events.emit('enemy:death', { enemy: {}, type, platform: P, pos: P.toWorld(new Vector3(0, D + 1, 0)), info: {} }); return g.W.pickups.list.length; }; expect(die('mender')).toBe(0); expect(die('drudge')).toBeGreaterThan(5); });
  it('everything is drawn by a handful of instanced meshes', async () => { const g = await boot(); let n = 0; g.ctx.scene.traverse((o) => { if (o.isInstancedMesh && o.name === 'props') n++; }); expect(n).toBeGreaterThan(2); expect(n).toBeLessThanOrEqual(6); });
});

describe('ammunition boxes and med kits on the deck', () => {
  const box = (g, name, i = 0) => g.W.pickups.placed.filter((b) => b.marker.name === name)[i], twins = (g, name) => g.W.pickups.placed.filter((b) => b.marker.name === name);
  /** Stand 3 m further in along the car and walk over the boxes of a marker. */
  const cross = (g, name) => { const [a, b] = twins(g, name), z = (a.pos.z + b.pos.z) / 2, x = a.pos.x; g.teleport(a.platform.id, [x, a.pos.y + 0.02, z + 3], 0); drive(g, 0.2, {}); drive(g, 1.1, { move: { x: 0, y: 1 } }); };
  const full = (g) => { for (const s of Object.values(g.A.slots)) s.reserve = s.def.maxReserve; g.W.grenades = 2; };
  const dry = (g) => { for (const s of Object.values(g.A.slots)) s.reserve = 0; g.W.grenades = 0; };
  it('stand at every marker of both trains, the yard, the town, the tower, the pit, the airship, the canal, the ice works, the electric works, the minster and the Lodestar, on solid deck, clear of slag, hammers and each other, where a person can walk', async () => {
    const g = await boot(), all = g.W.pickups.placed, C = g.ctx.convoy, navs = new Map(); let marks = 0; for (const P of [...C.cars, ...C.outriders]) for (const kind of ['ammo', 'health']) for (const m of P.markersOf(kind)) { marks++; const own = all.filter((b) => b.marker === m); expect(own.length, m.name).toBe(PLACED.each); for (const b of own) { expect(b.kind).toBe(kind); expect(b.platform).toBe(P); } }
    expect(marks).toBeGreaterThan(30); expect(all.length).toBe(marks * PLACED.each); expect(new Set(all.map((b) => b.platform.def.train))).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));
    for (const b of all) {
      const P = b.platform, { x, y, z } = b.pos, id = `${P.id}:${b.marker.name}`; if (P.def.train !== C.train) C.setTrain(P.def.train); expect(Math.hypot(x - b.marker.pos.x, z - b.marker.pos.z), id).toBeLessThan(2.5); expect(clearDeck(P, x, y, z), id).toBe(true);
      const h = g.ctx.physics.raycast(P.toWorld(new Vector3(x, y + 0.5, z)), new Vector3(0, -1, 0), 2, { solidOnly: true }); expect(h?.platform, id).toBe(P); expect(h.distance, id).toBeCloseTo(0.5, 1);
      for (const c of P.colliders) if (c.kind === 'slag' || c.kind === 'press') expect(x > c.aabb.min.x - 0.3 && x < c.aabb.max.x + 0.3 && z > c.aabb.min.z - 0.3 && z < c.aabb.max.z + 0.3, `${id} in ${c.name}`).toBe(false);
      for (const o of all) if (o !== b && o.platform === P) expect(o.pos.distanceTo(b.pos), `${id} and ${o.marker.name}`).toBeGreaterThan(0.7); if (!navs.has(P)) navs.set(P, new Nav(P).build()); expect(navs.get(P).fits('human', x, y, z), id).toBe(true);
    }
  });
  it('walking over a med kit heals fully and uses it up; the one beside it stays for later', async () => {
    const g = await boot(), [a, b] = twins(g, 'health_g1'); full(g); g.ctx.player.health = 20; cross(g, 'health_g1'); expect(g.ctx.player.health).toBe(100); expect([a, b].filter((x) => x.taken).length).toBe(1); const got = g.saw('pickup'); expect(got.length).toBe(1); expect(got[0].kind).toBe('health'); expect(got[0].amount).toBeGreaterThan(50); expect(got[0].pos).toBeInstanceOf(Vector3);
    g.ctx.player.health = 20; cross(g, 'health_g1'); expect(g.ctx.player.health).toBe(100); expect(a.taken && b.taken).toBe(true); g.ctx.player.health = 20; cross(g, 'health_g1'); expect(g.ctx.player.health).toBeLessThan(60); expect(g.saw('pickup').length).toBe(2);
  });
  it('walking over an ammunition box fills every gun and the grenades', async () => { const g = await boot(); dry(g); cross(g, 'ammo_g1'); for (const s of Object.values(g.A.slots)) if (s.owned) expect(s.reserve).toBe(s.def.maxReserve); expect(g.W.grenades).toBe(2); expect(twins(g, 'ammo_g1').filter((b) => b.taken).length).toBe(1); expect(g.saw('pickup')[0]).toMatchObject({ kind: 'ammo', amount: 386 }); });
  it('full health leaves the med kit, full reserves leave the ammunition box, and nobody needs a button', async () => { const g = await boot(), items = g.ctx.interact.items.size; full(g); cross(g, 'health_g1'); cross(g, 'ammo_g1'); expect(g.saw('pickup').length).toBe(0); expect(g.W.pickups.placed.some((b) => b.taken)).toBe(false); const none = await bootHeadless('player'); expect(items).toBe(none.ctx.interact.items.size); });
  it('a scratch or a few spent rounds do not use up a whole box', async () => { const g = await boot(); full(g); g.A.slots.kestrel.reserve -= 12; g.ctx.player.health = 95; cross(g, 'health_g1'); cross(g, 'ammo_g1'); expect(g.saw('pickup').length).toBe(0); g.A.slots.kestrel.reserve = 270; cross(g, 'ammo_g1'); expect(g.saw('pickup')).toMatchObject([{ kind: 'ammo', amount: 30 }]); });
  it('ride with their car and are not taken from a hidden train', async () => {
    const g = await boot(), a = box(g, 'health_s1'), P = a.platform, at = a.pos.clone(); full(g); g.ctx.player.health = 20; expect(P.enabled).toBe(false); g.ctx.player.body.pos.copy(P.toWorld(a.pos)); g.W.pickups.update(DT); expect(a.taken).toBe(false); g.ctx.convoy.setTrain(2); g.teleport('slagcar', [0, D + 0.02, a.pos.z + 12], 0); drive(g, 5, {}); expect(a.taken).toBe(false); expect(a.pos).toEqual(at); expect(P.toLocal(P.toWorld(a.pos)).distanceTo(at)).toBeLessThan(1e-4); g.ctx.player.health = 20; cross(g, 'health_s1'); expect(g.saw('pickup').length).toBe(1);
  });
  it('a new run and a respawn put them all back', async () => { const g = await boot(), all = g.W.pickups.placed; for (const again of [() => g.start('tail'), () => g.respawn()]) { g.teleport('gundeck', [0.3, D + 0.02, 28], 0); dry(g); cross(g, 'ammo_g1'); expect(all.filter((b) => b.taken).length).toBe(1); again(); expect(all.some((b) => b.taken || b.wait || b.cool)).toBe(false); } });
  it('used ones come back on a timer on any car, in plain view, one at a time', async () => {
    const g = await boot(), S = g.W.pickups; full(g); g.teleport('crane', [0, D + 0.02, 0], 0);
    for (const [name, kind] of [['ammo_k1', 'ammo'], ['health_g1', 'health']]) { const [a, b] = twins(g, name), T = PLACED.restock[kind]; S._use(a); drive(g, 5, {}); S._use(b); drive(g, T - 6, {}); expect([a.taken, b.taken], name).toEqual([true, true]); drive(g, 2, {}); expect([a.taken, b.taken], name).toEqual([false, true]); expect(a.grow, name).toBe(1); drive(g, T - 3, {}); expect(b.taken, name).toBe(true); drive(g, 4, {}); expect(b.taken, name).toBe(false); }
  });
  it('one that was taken off the car for good stays away', async () => { const g = await boot(), a = box(g, 'ammo_g1'); a.taken = true; a.cool = 0; drive(g, PLACED.restock.ammo + 2, {}); expect(a.taken).toBe(true); });
});

describe('handling', () => {
  it('sprinting blocks fire, firing breaks the sprint', async () => { const g = await boot(), p = g.ctx.player; drive(g, 0.5, { move: { x: 0, y: 1 }, down: { sprint: true } }); expect(p.sprinting).toBe(true); g.log.length = 0; drive(g, 0.04, { move: { x: 0, y: 1 }, down: { sprint: true, fire: true } }); expect(g.saw('weapon:fire').length).toBe(0); drive(g, 0.3, { move: { x: 0, y: 1 }, down: { sprint: true, fire: true } }); expect(g.saw('weapon:fire').length).toBeGreaterThan(0); expect(p.sprinting).toBe(false); });
  it('goes quiet while mounted and in cutscenes', async () => { const g = await boot(); g.ctx.player.mount({ id: 'x', camera: (o) => { o.pos.set(0, 9, -80); o.quat.identity(); o.fov = 60; }, canExit: false }); drive(g, 0.5, { down: { fire: true } }); expect(g.saw('weapon:fire').length).toBe(0); expect(g.W.view.rig.visible).toBe(false); g.ctx.player.dismount(new Vector3(0, D + 0.05, -80)); g.setCinematic(true); drive(g, 0.3, { down: { fire: true } }); expect(g.saw('weapon:fire').length).toBe(0); g.setCinematic(false); drive(g, 1, {}); expect(g.W.view.rig.visible).toBe(true); });
  it('draws the hands and gun in few meshes', async () => { const g = await boot(); let n = 0; g.W.view.rig.traverseVisible((o) => { if (o.isMesh) n++; }); expect(n).toBeLessThanOrEqual(18); });
  it('survives a minute of random play without errors', async () => {
    let g; const errs = await errorsDuring(async () => { g = await boot('player,weapons'); const r = Math.random; let bot = {}; drive(g, 60, (t, i) => { if (i % 12 === 0) { const a = ['fire', 'fire', 'ads', 'reload', 'weapon1', 'weapon2', 'weapon3', 'swap', 'melee', 'grenade', 'sprint', 'jump', 'slide', 'dash']; const down = {}; for (let k = 0; k < 3; k++) down[a[Math.floor(r() * a.length)]] = true; bot = { move: { x: r() * 2 - 1, y: r() * 1.6 - 0.4 }, look: { x: (r() - 0.5) * 0.1, y: (r() - 0.5) * 0.01 }, down }; } if (i % 600 === 0) g.W.addAmmo('all', 9); return bot; }, () => { if (!g.ctx.player.alive) g.respawn(); const q = g.W.view.Q; expect(Number.isFinite(q.x + q.y + q.z + q.w + g.W.view.P.x)).toBe(true); }); }); expect(errs).toEqual([]);
  });
});

describe('without upgrades', () => {
  it('sizes and limits are the ones in defs.js', async () => { const g = await boot(); for (const s of Object.values(g.A.slots)) { expect(s.size).toBe(s.def.magSize); expect(s.maxReserve).toBe(s.def.maxReserve); } expect(g.W.maxGrenades).toBe(2); g.W.grenades = 9; expect(g.W.grenades).toBe(2); });
  it('quickReload keeps count of the rounds, also in the middle of a reload', async () => { const g = await boot(), s = g.A.slot, all = () => s.mag + s.reserve; s.mag = 4; const n = all(); g.A.reload(); drive(g, 0.6, {}); expect(s.out).toBe(true); expect(g.A.quickReload()).toBe(true); expect(s.mag).toBe(30); expect(all()).toBe(n); expect(s.out).toBe(false); expect(g.W.current.reloading).toBe(false); expect(g.A.quickReload()).toBe(false); });
});

// ── the store guns
const arm = async (...ids) => { const g = await boot(); g.W.setLoadout(ids); drive(g, 1, {}); g.log.length = 0; return g; };
const look = (g, e) => { g.ctx.player.lookAt(e.target.aimPoint(new Vector3()), 0.02); drive(g, 0.05, {}); };
/** Sets the numbers an upgrade or attachment would change. */
const fit = (g, o) => { const was = g.ctx.perks.mod; g.ctx.perks.mod = (k, b) => (k in o ? o[k] : was(k, b)); };
const ids = (g, n) => new Set(g.saw(n).map((e) => e.weapon));

describe('riveter', () => {
  it('sticks rivets in robots and deck, and reloading sets them off', async () => {
    const g = await arm('riveter'), e = dummy(g, 20, { health: 5000 }); look(g, e); drive(g, 1.2, { down: { fire: true } }); drive(g, 0.3, {}); const n = g.saw('weapon:fire').length; expect(n).toBeGreaterThanOrEqual(2); expect(n).toBeLessThanOrEqual(4); expect(g.saw('hit').length).toBe(n); expect(ids(g, 'hit')).toEqual(new Set(['riveter'])); expect(g.W.current.planted).toBe(n); expect(g.saw('rivet:plant')[0].target).toBe(e.target);
    const health = e.health; drive(g, 0.05, { down: { reload: true } }); drive(g, 1, {}); expect(g.saw('rivet:detonate')).toEqual([{ n }]); expect(g.saw('explosion').length).toBe(n); expect(g.W.current.planted).toBe(0); expect(health - e.health).toBeGreaterThan(60 * n); expect(ids(g, 'hit')).toEqual(new Set(['riveter'])); drive(g, 2.4, {}); expect(stages(g)).toEqual(['start', 'mag_out', 'mag_in', 'done']); expect(g.W.current.mag).toBe(12);
  });
  it('the reload key does it with a full magazine too', async () => { const g = await arm('riveter'); g.ctx.player.pitch = -0.4; drive(g, 0.1, { down: { fire: true } }); drive(g, 0.6, {}); g.A.slot.mag = 12; expect(g.W.current.planted).toBe(1); drive(g, 0.05, { down: { reload: true } }); drive(g, 0.5, {}); expect(g.saw('explosion').length).toBe(1); expect(g.W.current.reloading).toBe(false); });
  it('rides along with what it is stuck in', async () => { const g = await arm('riveter'), e = dummy(g, 22, { health: 5000 }); look(g, e); drive(g, 0.1, { down: { fire: true } }); drive(g, 0.3, {}); const r = g.A.special.rivets[0], at = r.pos.clone(), n = r.node; const root = e.root ?? n; root.position.x += 1; root.updateMatrixWorld(true); g.A.special.update(DT); expect(r.pos.distanceTo(at)).toBeGreaterThan(0.5); });
  it('holds six; the oldest fall out', async () => { const g = await arm('riveter'), e = dummy(g, 20, { health: 9000 }); look(g, e); fit(g, { 'riveter.planted': 3 }); drive(g, 2.6, { down: { fire: true } }); drive(g, 0.2, {}); expect(g.saw('rivet:plant').length).toBeGreaterThan(3); expect(g.W.current.planted).toBe(3); expect(g.saw('explosion').length).toBe(0); });
});

describe('ladle', () => {
  it('pours a stream that hurts, burns on, and stops when let go', async () => {
    const g = await arm('ladle'), e = dummy(g, 22, { health: 5000 }); look(g, e); drive(g, 1, { down: { fire: true } }); expect(g.ctx.combat.projectiles.some((p) => p.kind === 'slag')).toBe(true); drive(g, 0.8, {}); const used = 50 - g.W.current.mag; expect(used).toBeGreaterThanOrEqual(8); expect(used).toBeLessThanOrEqual(11); expect(g.saw('weapon:stream').map((x) => x.on)).toEqual([true, false]); expect(g.saw('hit').length).toBeGreaterThan(4); expect(g.saw('hit')[0]).toMatchObject({ weapon: 'ladle', type: 'fire' });
    const h = e.health; drive(g, 1.5, {}); expect(h - e.health).toBeGreaterThan(20); drive(g, 8, {}); const l = e.health; drive(g, 2, {}); expect(e.health).toBe(l);
  });
  it('falls short of a target far away', async () => { const g = await arm('ladle'), e = dummy(g, 4, { health: 500 }); look(g, e); drive(g, 1.5, { down: { fire: true } }); drive(g, 1, {}); expect(e.health).toBe(500); });
  it('leaves burning floor that hurts the player and goes out', async () => {
    const g = await arm('ladle'), p = g.ctx.player; p.pitch = -0.7; drive(g, 1.2, { down: { fire: true } }); const S = g.A.special; expect(S.pools.length).toBeGreaterThan(0); expect(S.pools.length).toBeLessThanOrEqual(3); const q = S.pools[0], h = p.health; g.teleport('gundeck', [q.at.x, q.at.y + 0.02, q.at.z], 0); drive(g, 1, {}); expect(p.health).toBeLessThan(h - 5); g.teleport('gundeck', [0.3, D + 0.02, 40], 0); drive(g, 5, {}); expect(S.pools.length).toBe(0);
  });
  it('a robot that burns to death is still its kill', async () => { const g = await arm('ladle'), e = dummy(g, 22, { health: 30 }); g.A.special.ignite(e.target); drive(g, 3, {}); expect(e.alive).toBe(false); expect(g.saw('hit').at(-1)).toMatchObject({ killed: true, weapon: 'ladle', team: 'player' }); });
  it('runs dry, clicks and changes the tank', async () => { const g = await arm('ladle'); g.A.slot.mag = 4; drive(g, 1, { down: { fire: true } }); expect(g.W.current.mag).toBe(0); expect(g.A.streaming).toBe(false); drive(g, 3.4, {}); expect(g.W.current.mag).toBe(50); expect(g.W.current.reserve).toBe(150); expect(stages(g)).toEqual(['start', 'mag_out', 'mag_in', 'done']); });
});

describe('notice', () => {
  const fan = (g, s) => drive(g, s, { down: { fire: true } });
  it('fans all six from the hip, wild; aimed it wants the trigger pulled each time', async () => {
    const g = await arm('notice'); fan(g, 1.1); expect(g.saw('weapon:fire').length).toBe(6); drive(g, 3.2, {}); expect(g.W.current.mag).toBe(6); expect(g.saw('weapon:casing')).toMatchObject([{ weapon: 'notice', n: 6 }]); expect(stages(g)).toEqual(['start', 'open', 'eject', 'load', 'close', 'done']);
    g.log.length = 0; drive(g, 0.5, { down: { ads: true } }); expect(g.A.spreadDeg).toBeCloseTo(0, 5); drive(g, 1.5, { down: { ads: true, fire: true } }); expect(g.saw('weapon:fire').length).toBe(1);
  });
  it('hits heads far harder than bodies, and fanned rounds hit softer', async () => {
    const g = await arm('notice'), e = dummy(g, 20, { health: 9000 }); look(g, e); drive(g, 0.5, { down: { ads: true } }); drive(g, 0.05, { down: { ads: true, fire: true } }); const body = g.saw('hit')[0]; expect(body.amount).toBeCloseTo(85 * (body.zone === 'head' ? 9 : 1), 0); g.log.length = 0; drive(g, 1.2, {}); const real = g.ctx.combat.raycastTargets.bind(g.ctx.combat); g.ctx.combat.raycastTargets = (...a) => { const h = real(...a); if (h) h.zone = 'head'; return h; }; drive(g, 0.5, { down: { ads: true } }); drive(g, 0.05, { down: { ads: true, fire: true } }); expect(g.saw('hit')[0].amount).toBeCloseTo(85 * 1.6, 0); g.ctx.combat.raycastTargets = real; g.log.length = 0; drive(g, 1, {}); drive(g, 0.05, { down: { fire: true } }); const soft = g.saw('hit')[0]; if (soft) expect(soft.amount).toBeCloseTo(85 * 0.72, 0);
  });
  it('a reload broken off half way loses nothing and carries on', async () => { const g = await arm('notice'); fan(g, 0.3); const all = () => g.A.slot.mag + g.A.slot.reserve, n = all(); drive(g, 1, { down: { reload: true } }); expect(g.A.slot.out).toBe(true); drive(g, 0.05, { down: { melee: true } }); drive(g, 4.5, {}); expect(g.W.current.mag).toBe(6); expect(all()).toBe(n); });
});

describe('splicer', () => {
  it('jumps to robots near the one it holds, grows, and drains the cell', async () => {
    const g = await arm('splicer'), es = [0, 1, 2, 3, 4].map((i) => dummy(g, 20 - i * 2, { x: 0.3 + (i % 2) * 2, health: 9000 })); look(g, es[0]); drive(g, 0.5, { down: { fire: true } }); const first = 9000 - es[0].health; expect(first).toBeGreaterThan(20); drive(g, 1.5, { down: { fire: true } }); const h = es[0].health; drive(g, 0.5, { down: { fire: true } }); expect(h - es[0].health).toBeGreaterThan(first * 1.3); expect(es.filter((e) => e.health < 9000).length).toBe(4); expect(g.A.special.links.length).toBe(3); expect(g.W.current.mag).toBeLessThan(18); expect(ids(g, 'hit')).toEqual(new Set(['splicer'])); drive(g, 0.1, {}); expect(g.A.special.links.length).toBe(0);
  });
  it('is short', async () => { const g = await arm('splicer'), e = dummy(g, 8, { health: 500 }); look(g, e); drive(g, 1, { down: { fire: true } }); expect(e.health).toBe(500); });
  it('attachments change the jumps and the drain', async () => { const g = await arm('splicer'), es = [0, 1, 2].map((i) => dummy(g, 20 - i * 2, { health: 9000 })); fit(g, { 'splicer.jumps': 1, 'splicer.drain': 0.5 }); look(g, es[0]); drive(g, 2, { down: { fire: true } }); expect(es.filter((e) => e.health < 9000).length).toBe(2); expect(g.W.current.mag).toBeGreaterThan(28); });
});

describe('carrying', () => {
  it('starts with the three service guns on their own keys, whatever the campaign has given', async () => {
    const g = await boot(); expect(g.W.carried).toEqual(ORDER); expect(g.W.give('riveter')).toBe(false); g.W.loadout(['kestrel', 'longbow']); expect(g.W.carried).toEqual(['kestrel', 'longbow']); drive(g, 0.1, { down: { weapon2: true } }); drive(g, 0.8, {}); expect(g.W.current.id).toBe('kestrel'); drive(g, 0.1, { down: { weapon3: true } }); drive(g, 1, {}); expect(g.W.current.id).toBe('longbow'); expect(WEAPONS.kestrel).toMatchObject({ rpm: 720, damage: 24, magSize: 30, reserve: 210, maxReserve: 300 }); expect(WEAPONS.anvil).toMatchObject({ damage: 13, pellets: 9, magSize: 8, reserve: 40 }); expect(WEAPONS.longbow).toMatchObject({ damage: 190, magSize: 5, charge: 0.55, pierce: 4 });
  });
  it('setLoadout carries exactly those, full, in key order; give adds up to three', async () => {
    const g = await boot(); fit(g, { 'weapon.notice.magSize': 8 }); g.W.setLoadout(['notice']); expect(g.W.carried).toEqual(['notice']); expect(g.W.current).toMatchObject({ id: 'notice', mag: 8, reserve: 54 }); expect(g.W.give('notice')).toBe(false); expect(g.W.give('kestrel')).toBe(true); expect(g.W.give('splicer')).toBe(true); expect(g.W.give('ladle')).toBe(false); expect(g.W.give('nonsense')).toBe(false); expect(g.W.carried).toEqual(['notice', 'kestrel', 'splicer']); expect(g.W.list.map((w) => w.id)).toEqual(['notice', 'kestrel', 'splicer']);
    drive(g, 1, {}); drive(g, 0.1, { down: { weapon3: true } }); drive(g, 1, {}); expect(g.W.current.id).toBe('splicer'); drive(g, 0.1, { down: { weapon2: true } }); drive(g, 1, {}); expect(g.W.current.id).toBe('kestrel'); g.start('tail'); expect(g.A.slots.notice.owned).toBe(false);
  });
  it('ammunition goes to what is carried, whatever it is', async () => { const g = await arm('ladle', 'notice'); for (const s of Object.values(g.A.slots)) s.reserve = 0; const P = g.ctx.convoy.get('gundeck'); g.W.pickups.spawn({ kind: 'ammo', platform: P, pos: P.toWorld(new Vector3(0.3, D + 0.5, 25.6)) }); drive(g, 2.5, {}); expect(g.A.slots.ladle.reserve).toBeGreaterThan(15); expect(g.A.slots.notice.reserve).toBeGreaterThan(2); expect(g.A.slots.kestrel.reserve).toBe(0); });
  it('every gun takes the general keys', async () => {
    for (const id of ALL) { const g = await boot(); fit(g, { [`weapon.${id}.magSize`]: 7, [`weapon.${id}.reserve`]: 11, [`weapon.${id}.damage`]: 1000 }); g.W.setLoadout([id]); drive(g, 1, {}); expect(g.W.current, id).toMatchObject({ id, mag: 7, reserve: 11 }); const e = dummy(g, 22, { health: 90000 }); look(g, e); drive(g, 0.9, { down: { fire: true } }); drive(g, 0.5, {}); expect(90000 - e.health, id).toBeGreaterThan(500); for (const n of ['hit', 'weapon:fire']) expect(ids(g, n), id).toEqual(new Set([id])); }
  }, 60000);
  it('anvil.shells loads several shells a stroke without making any up', async () => { const g = await arm('anvil'); fit(g, { 'anvil.shells': 2 }); g.A.slot.mag = 1; const n = 1 + g.A.slot.reserve; drive(g, 0.05, { down: { reload: true } }); drive(g, 4, {}); expect(g.saw('weapon:reload').filter((e) => e.stage === 'shell').length).toBe(4); expect(g.A.slot.mag).toBe(8); expect(g.A.slot.mag + g.A.slot.reserve).toBe(n); });
});

describe('the armourer', () => {
  it('repaints every gun and takes the paint off again', async () => {
    const g = await boot(); for (const id of ALL) { const gun = g.W.view.guns[id], m = []; gun.model.traverse((o) => { if (o.isMesh && o.material.name === 'M_view_gun') m.push(o.geometry.attributes.masks.array); }); expect(m.length, id).toBeGreaterThan(0); const was = m.map((a) => a.slice()); expect(gun.nodes.get('skin_on')?.visible, id).toBe(false); expect(g.W.setSkin(id, 'mastery')).toBe(true); expect(g.W.skin(id)).toBe('mastery'); expect(gun.nodes.get('skin_on').visible).toBe(true); let n = 0; m.forEach((a, i) => a.forEach((v, k) => { if (v !== was[i][k]) n++; })); expect(n, id).toBeGreaterThan(500); g.W.setSkin(id, null); expect(gun.nodes.get('skin_on').visible).toBe(false); m.forEach((a, i) => expect(a).toEqual(was[i])); } expect(g.W.setSkin('nonsense', 'x')).toBe(false);
  });
  it('has every part the animations move', async () => { const g = await boot(); for (const id of ALL) { const gun = g.W.view.guns[id], R = gun.rig, need = new Set(['muzzle', 'eject', 'sight', 'grip_r', 'grip_l', 'trigger', R.mag ?? (R.revolver || id === 'anvil' ? 'trigger' : 'mag')]); for (const c of Object.values(R.clips)) { for (const n in c.parts ?? {}) need.add(n); for (const k of [...(c.lh ?? []), ...(c.rh ?? [])]) if (k[1] !== 'hold' && k[1] !== 'view') need.add(k[1]); if (c.carry) need.add(c.carry.node); } for (const n in R.empty ?? {}) need.add(n); for (const n of need) expect(gun.nodes.has(n), `${id}: ${n}`).toBe(true); } });
  it('survives a minute of random play with the store guns', async () => {
    const errs = await errorsDuring(async () => { const g = await boot(), r = Math.random; g.W.setLoadout(['riveter', 'ladle', 'notice']); let bot = {}; for (let i = 0; i < 6; i++) dummy(g, 22 - i * 3, { x: (i % 3) * 2 - 2, health: 400 }); drive(g, 60, (t, i) => { if (i === 1800) g.W.setLoadout(['splicer', 'notice', 'riveter']); if (i % 12 === 0) { const a = ['fire', 'fire', 'fire', 'ads', 'reload', 'weapon1', 'weapon2', 'weapon3', 'swap', 'melee', 'grenade', 'sprint', 'jump', 'slide', 'dash'], down = {}; for (let k = 0; k < 3; k++) down[a[Math.floor(r() * a.length)]] = true; bot = { move: { x: r() * 2 - 1, y: r() * 1.6 - 0.4 }, look: { x: (r() - 0.5) * 0.1, y: (r() - 0.5) * 0.01 }, down }; } if (i % 600 === 0) g.W.addAmmo('all', 9); return bot; }, () => { if (!g.ctx.player.alive) g.respawn(); const q = g.W.view.Q; expect(Number.isFinite(q.x + q.y + q.z + q.w + g.W.view.P.x)).toBe(true); for (const id of g.W.carried) { const s = g.A.slots[id]; expect(s.mag >= 0 && s.reserve >= 0 && s.mag <= s.size).toBe(true); } }); }); expect(errs).toEqual([]);
  });
});
