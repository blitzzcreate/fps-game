import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js';
import { D } from '../src/world/layout.js';

const DT = 1 / 60;
const NAMES = ['weapon:fire', 'weapon:dry', 'weapon:reload', 'weapon:switch', 'weapon:ads', 'weapon:melee', 'weapon:charge', 'grenade:throw', 'pickup', 'hit', 'impact', 'tracer', 'explosion'];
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
    const g = await boot(); for (const id of ['kestrel', 'anvil', 'longbow']) { g.W.select(id); drive(g, 1.6, {}); drive(g, 2.5, { down: { ads: true } }); const s = g.W.view.guns[id].nodes.get('sight').getWorldPosition(new Vector3()); const px = 540 / Math.tan((28 * Math.PI) / 180); expect(Math.abs((s.x / -s.z) * px)).toBeLessThan(7); expect(Math.abs((s.y / -s.z) * px)).toBeLessThan(7); drive(g, 0.6, {}); }
  });
});

describe('melee and grenades', () => {
  it('strikes a robot in reach', async () => { const g = await boot(); const e = dummy(g, 26.2); drive(g, 0.05, { down: { melee: true } }); drive(g, 0.4, {}); expect(g.saw('weapon:melee')[0].hit).toBe(true); expect(e.health).toBeLessThan(40); });
  it('throws a grenade that goes off', async () => { const g = await boot(); g.ctx.player.pitch = 0.1; drive(g, 0.05, { down: { grenade: true } }); drive(g, 0.6, {}); expect(g.saw('grenade:throw').length).toBe(1); expect(g.W.grenades).toBe(1); drive(g, 2.6, {}); expect(g.saw('explosion').length).toBe(1); });
  it('melee cancels a reload', async () => { const g = await boot(); drive(g, 0.3, { down: { fire: true } }); drive(g, 0.2, { down: { reload: true } }); drive(g, 0.05, { down: { melee: true } }); expect(stages(g)).toContain('cancel'); expect(g.W.current.reloading).toBe(false); });
});

describe('supplies', () => {
  it('drops fly to the player and restock', async () => { const g = await boot(), P = g.ctx.convoy.get('gundeck'); g.A.slots.kestrel.reserve = 0; g.W.pickups.spawn({ kind: 'ammo', platform: P, pos: P.toWorld(new Vector3(0.3, D + 0.5, 25.6)) }); drive(g, 2.5, {}); expect(g.saw('pickup').length).toBe(1); expect(g.A.slots.kestrel.reserve).toBeGreaterThan(20); expect(g.W.pickups.list.length).toBe(0); });
  it('a drop that is not needed stays on the deck and rides along', async () => { const g = await boot(), P = g.ctx.convoy.get('gundeck'); const p = g.W.pickups.spawn({ kind: 'health', platform: 'gundeck', pos: P.toWorld(new Vector3(0.3, D + 1.5, 26)) }); drive(g, 2.5, {}); expect(p.rest).toBe(true); expect(p.pos.y).toBeCloseTo(D, 1); g.ctx.player.damage(40, { type: 'bullet' }); drive(g, 1.5, {}); expect(g.saw('pickup')[0].kind).toBe('health'); });
  it('lockers restock, run out and recharge', async () => {
    const g = await boot(), l = g.W.pickups.lockers.find((x) => x.marker.name === 'ammo_g1'), empty = () => { for (const s of Object.values(g.A.slots)) s.reserve = 0; }, use = () => { drive(g, 0.3, {}); drive(g, 0.7, { down: { interact: true } }); }; expect(g.W.pickups.lockers.length).toBeGreaterThan(12); empty(); g.W.grenades = 0; g.teleport('gundeck', [l.front.x - 0.9, D + 0.02, l.front.z], -90); use(); expect(g.A.slots.kestrel.reserve).toBe(300); expect(g.W.grenades).toBe(2); expect(l.uses).toBe(1); empty(); use(); expect(l.uses).toBe(0); empty(); use(); expect(g.A.slots.kestrel.reserve).toBe(0); drive(g, 41, {}); expect(l.uses).toBeGreaterThan(0);
  });
  it('lockers and pickups are a handful of instanced meshes', async () => { const g = await boot(); let n = 0; g.ctx.scene.traverse((o) => { if (o.isInstancedMesh && o.name === 'props') n++; }); expect(n).toBeLessThanOrEqual(10); });
});

describe('handling', () => {
  it('sprinting blocks fire, firing breaks the sprint', async () => { const g = await boot(), p = g.ctx.player; drive(g, 0.5, { move: { x: 0, y: 1 }, down: { sprint: true } }); expect(p.sprinting).toBe(true); g.log.length = 0; drive(g, 0.04, { move: { x: 0, y: 1 }, down: { sprint: true, fire: true } }); expect(g.saw('weapon:fire').length).toBe(0); drive(g, 0.3, { move: { x: 0, y: 1 }, down: { sprint: true, fire: true } }); expect(g.saw('weapon:fire').length).toBeGreaterThan(0); expect(p.sprinting).toBe(false); });
  it('goes quiet while mounted and in cutscenes', async () => { const g = await boot(); g.ctx.player.mount({ id: 'x', camera: (o) => { o.pos.set(0, 9, -80); o.quat.identity(); o.fov = 60; }, canExit: false }); drive(g, 0.5, { down: { fire: true } }); expect(g.saw('weapon:fire').length).toBe(0); expect(g.W.view.rig.visible).toBe(false); g.ctx.player.dismount(new Vector3(0, D + 0.05, -80)); g.setCinematic(true); drive(g, 0.3, { down: { fire: true } }); expect(g.saw('weapon:fire').length).toBe(0); g.setCinematic(false); drive(g, 1, {}); expect(g.W.view.rig.visible).toBe(true); });
  it('draws the hands and gun in few meshes', async () => { const g = await boot(); let n = 0; g.W.view.rig.traverseVisible((o) => { if (o.isMesh) n++; }); expect(n).toBeLessThanOrEqual(18); });
  it('survives a minute of random play without errors', async () => {
    let g; const errs = await errorsDuring(async () => { g = await boot('player,weapons'); const r = Math.random; let bot = {}; drive(g, 60, (t, i) => { if (i % 12 === 0) { const a = ['fire', 'fire', 'ads', 'reload', 'weapon1', 'weapon2', 'weapon3', 'swap', 'melee', 'grenade', 'sprint', 'jump', 'slide', 'dash']; const down = {}; for (let k = 0; k < 3; k++) down[a[Math.floor(r() * a.length)]] = true; bot = { move: { x: r() * 2 - 1, y: r() * 1.6 - 0.4 }, look: { x: (r() - 0.5) * 0.1, y: (r() - 0.5) * 0.01 }, down }; } if (i % 600 === 0) g.W.addAmmo('all', 9); return bot; }, () => { if (!g.ctx.player.alive) g.respawn(); const q = g.W.view.Q; expect(Number.isFinite(q.x + q.y + q.z + q.w + g.W.view.P.x)).toBe(true); }); }); expect(errs).toEqual([]);
  });
});
