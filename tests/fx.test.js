// The FX module in Node: every effect spawns, lives, dies and resets without errors or bad numbers.
import { describe, it, expect } from 'vitest'; import { Object3D, Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js';
const NAMES = 'muzzle_kestrel, muzzle_anvil, muzzle_longbow, muzzle_enemy, muzzle_battery, muzzle_lance, muzzle_boss, impact_metal, impact_grate, impact_salt, impact_robot, impact_armor, impact_shield, impact_glass, sparks, spark_shower, explosion_small, explosion_medium, explosion_large, explosion_boss, explosion_grenade, explosion_barrel, smoke_puff, smoke_column, smoke_trail, fire, steam_jet, steam_burst, dust_puff, dust_plume, dust_land, salt_spray, casing_kestrel, casing_anvil, casing_battery, debris_metal, debris_robot, beam, laser_sight, electric_arc, shockwave, telegraph_circle, telegraph_strip, speed_lines'.split(', ');
const finite = (a, n = a.length) => { for (let i = 0; i < n; i++) if (!Number.isFinite(a[i])) return false; return true; };
const boot = async () => { const g = await bootHeadless('fx', { models: false }); g.start(); g.step(5); return g; };
describe('fx', () => {
  it('plays every contract name with only a position, and with everything', async () => {
    const g = await boot(), c = g.ctx, errs = await errorsDuring(async () => {
      const P = c.convoy.get('tail'), pos = P.markerWorld('cp_tail_mid'); const node = new Object3D(); P.object3D.add(node); node.position.copy(P.toLocal(pos));
      for (const n of NAMES) { const a = c.fx.spawn(n, { pos: pos.clone() }), b = c.fx.spawn(n, { pos: pos.clone(), normal: new Vector3(0, 1, 0), dir: new Vector3(0, 0, -1), to: pos.clone().add(new Vector3(0, 1, -5)), scale: 1.5, platform: 'tail', color: 0xff8800, life: 0.5 }), d = c.fx.spawn(n, { node }); g.step(12); expect(typeof a.stop).toBe('function'); b.set({ scale: 0.5, pos: pos.clone() }); d.set({}); g.step(6); a.stop(); b.stop(); d.stop(); expect(finite(c.fx.puffs.ib.array, c.fx.puffs.live * 20), n).toBe(true); expect(finite(c.fx.lines.ib.array, c.fx.lines.n * 16), n).toBe(true); expect(finite(c.fx.sparks.ib.array), n).toBe(true); g.step(20); }
    }); expect(errs).toEqual([]);
  });
  it('lets everything die out and resets cleanly', async () => {
    const g = await boot(), c = g.ctx, pos = c.convoy.get('tail').markerWorld('cp_tail_mid'); for (const n of ['fire', 'smoke_column', 'dust_plume', 'explosion_large', 'steam_jet']) c.fx.spawn(n, { pos, platform: 'tail', life: 1 }); g.step(60); expect(c.fx.puffs.n).toBeGreaterThan(40); expect(c.fx.lights.slots.some((s) => s.on)).toBe(true);
    g.step(900); expect(c.fx.list.length).toBe(0); expect(c.fx.puffs.n).toBe(0); expect(c.fx.lights.slots.every((s) => s.l.intensity === 0)).toBe(true); c.fx.spawn('fire', { pos }); c.fx.spawn('beam', { pos, to: pos }); g.step(5); c.fx.reset(); expect(c.fx.puffs.n + c.fx.list.length + c.fx.beams.size).toBe(0);
  });
  it('reacts to events and draws projectiles', async () => {
    const g = await boot(), c = g.ctx, pos = c.convoy.get('tail').markerWorld('cp_tail_mid'), errs = await errorsDuring(async () => {
      for (const kind of ['bolt', 'heavybolt', 'grenade', 'rocket', 'missile', 'shell', 'harpoon', 'lance', 'plasma', 'debris']) c.combat.spawnProjectile({ kind, pos: pos.clone().add(new Vector3(0, 3, 0)), vel: new Vector3(2, 1, -20), life: 0.6, splash: { radius: 3, damage: 1 }, gravity: 5 }); g.step(4); expect(c.fx.lines.n).toBeGreaterThan(3); g.step(60); for (const kind of ['small', 'medium', 'large', 'boss', 'grenade', 'barrel']) c.combat.explode({ pos: pos.clone(), radius: 4, damage: 1, kind });
      for (const w of ['kestrel', 'anvil', 'longbow']) { const m = new Object3D(); m.position.set(0.1, -0.1, -0.6); c.viewScene.add(m); c.events.emit('weapon:fire', { weapon: w, origin: pos.clone(), dir: new Vector3(0, 0, -1), muzzle: pos.clone(), viewMuzzle: m, team: 'player' }); g.step(8); } c.combat.hitscan({ origin: pos.clone().add(new Vector3(0, 1, 0)), dir: new Vector3(0, -0.4, -1).normalize(), damage: 1, team: 'player', weapon: 'kestrel' });
      c.events.emit('player:slide', { on: true, surface: 'metal', pos, dir: new Vector3(0, 0, -1) }); c.events.emit('player:land', { speed: 9, pos }); c.events.emit('player:step', { pos, speed: 8, surface: 'metal' }); c.events.emit('player:salt', { pos }); c.events.emit('player:dash', { dir: new Vector3(1, 0, 0) }); for (const type of ['drudge', 'skitter', 'bulwark', 'wasp', 'lancer']) c.events.emit('enemy:death', { type, pos: pos.clone(), platform: c.convoy.get('tail') }); c.events.emit('turret:fire', { id: 'battery', muzzle: pos, dir: new Vector3(-1, 0, 0) }); g.step(120);
    }); expect(errs).toEqual([]); expect(c.fx.debris.live).toBeGreaterThan(0);
  });
  it('does not pile up sprites while paused', async () => {
    const g = await boot(), c = g.ctx, pos = c.convoy.get('tail').markerWorld('cp_tail_mid'); c.fx.spawn('beam', { pos, to: pos.clone().add(new Vector3(0, 2, -9)) }); c.fx.spawn('laser_sight', { pos, to: pos.clone().add(new Vector3(2, 2, -9)) }); c.combat.spawnProjectile({ kind: 'missile', pos: pos.clone().add(new Vector3(0, 4, 0)), vel: new Vector3(0, 0, -5), life: 9 }); g.step(10); g.pause(); g.step(1); const n = c.fx.puffs.n, l = c.fx.lines.n; g.step(120); expect(c.fx.puffs.n).toBe(n); expect(c.fx.lines.n).toBe(l); expect(l).toBeGreaterThan(2); g.resume(); g.step(5); expect(c.fx.puffs.n).toBeLessThan(n + 40);
  });
  it('keeps the light count constant and never leaks trails', async () => {
    const g = await boot(), c = g.ctx, count = () => { let n = 0; c.scene.traverse((o) => { if (o.isLight) n++; }); c.viewScene.traverse((o) => { if (o.isLight) n++; }); return n; }, n0 = count(), pos = c.convoy.get('tail').markerWorld('cp_tail_mid');
    for (let i = 0; i < 12; i++) { c.combat.explode({ pos: pos.clone(), radius: 4, damage: 0, kind: 'large' }); c.combat.spawnProjectile({ kind: 'rocket', pos: pos.clone().add(new Vector3(0, 5, 0)), vel: new Vector3(5, 1, -9), life: 0.5 }); g.step(10); } expect(count()).toBe(n0); g.step(400); expect(c.fx.trails.list.filter((t) => t.open).length).toBe(0); c.fx.reset(); expect(c.fx.trails.list.some((t) => t.on)).toBe(false);
  });
  it('carries emitters with a severed car', async () => {
    const g = await boot(), c = g.ctx, P = c.convoy.get('tail'), pos = P.markerWorld('cp_tail_mid'); c.fx.spawn('fire', { pos, platform: 'tail' }); g.step(10); c.convoy.sever(['tail']); g.step(240); const e = c.fx.list[0]; expect(e.pos.z).toBeGreaterThan(pos.z + 10); expect(e.pos.distanceTo(P.toWorld(e.off))).toBeLessThan(0.01);
  });
});
