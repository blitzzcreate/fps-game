// The FX module in Node: every effect spawns, lives, dies and resets without errors or bad numbers.
import { describe, it, expect } from 'vitest'; import { Object3D, Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js';
const NAMES = 'muzzle_kestrel, muzzle_anvil, muzzle_longbow, muzzle_enemy, muzzle_battery, muzzle_lance, muzzle_boss, impact_metal, impact_grate, impact_salt, impact_robot, impact_armor, impact_shield, impact_glass, sparks, spark_shower, explosion_small, explosion_medium, explosion_large, explosion_boss, explosion_grenade, explosion_barrel, smoke_puff, smoke_column, smoke_trail, fire, steam_jet, steam_burst, dust_puff, dust_plume, dust_land, salt_spray, casing_kestrel, casing_anvil, casing_battery, debris_metal, debris_robot, beam, laser_sight, electric_arc, shockwave, telegraph_circle, telegraph_strip, speed_lines, flame_stream, fire_patch, molten_pour, molten_splash, slag_surface, ember_drift, ash_fall, heal_beam, mortar_trail, muzzle_thumper, explosion_tank, heat_haze, magnet_drop_dust, press_slam, impact_slag, burning, pilot_flare'.split(', ');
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
const PART2 = 'flame_stream fire_patch molten_pour slag_surface ember_drift ash_fall mortar_trail heat_haze burning pilot_flare'.split(' ');
describe('fx, part two', () => {
  const at = (P, x, y, z) => P.toWorld(new Vector3(x, y, z));
  const vesper = async () => { const g = await boot(), c = g.ctx; c.convoy.setTrain(2); g.step(2); return { g, c, P: c.convoy.get('slagcar') }; };
  it('continuous effects stop, end by life and hand their emitter back', async () => {
    const { g, c, P } = await vesper(), pos = at(P, 3.9, 7, 8.4); const errs = await errorsDuring(async () => {
      for (const n of PART2) { const h = c.fx.spawn(n, { pos: pos.clone(), dir: new Vector3(0, 0, -1), platform: 'slagcar' }); expect(h.alive, n).toBe(true); g.step(20); h.set({ length: 4, radius: 1, width: 0.5, spread: 12, scale: 0.8, pos: pos.clone() }); g.step(5); h.stop(); expect(h.alive, n).toBe(false); g.step(2); expect(c.fx.list.length, n).toBe(0); const k = c.fx.spawn(n, { pos: pos.clone(), life: 0.2 }); g.step(20); expect(k.alive, n).toBe(false); h.set({ scale: 9 }); h.stop(); }
    }); expect(errs).toEqual([]); g.step(1200); expect(c.fx.puffs.n).toBe(0); expect(c.fx.streams.list.length).toBe(0); expect(c.fx.floors.slots.some((s) => s.id)).toBe(false); expect(c.fx.lights.slots.every((s) => !s.on)).toBe(true); expect(c.fx.trails.list.some((t) => t.open)).toBe(false);
  });
  it('fire follows its node, and floors follow their car', async () => {
    const { g, c, P } = await vesper(), n = new Object3D(); P.object3D.add(n); n.position.set(0, 8.5, 5); n.updateWorldMatrix(true, false); const h = c.fx.spawn('flame_stream', { node: n, dir: new Vector3(0, 0, -1), length: 8, spread: 0.2 }); g.step(10); n.position.x = 3; n.rotation.y = Math.PI / 2; g.step(3); const e = c.fx.list[0]; expect(e.pos.distanceTo(new Vector3().setFromMatrixPosition(n.matrixWorld))).toBeLessThan(0.05); expect(e.dir.x).toBeLessThan(-0.95); n.removeFromParent(); g.step(1); expect(h.alive).toBe(false);
    const w = at(P, 3, 7, 10); c.fx.spawn('fire_patch', { pos: w, platform: 'slagcar', radius: 1, life: 9 }); const f = c.fx.floors.slots.find((s) => s.id); expect(f.type).toBe(3); P.object3D.updateWorldMatrix(true, false); g.step(60); expect(f.c.distanceTo(P.toWorld(f.lc))).toBeLessThan(0.05);
  });
  it('slag falls, lands, spreads and finishes falling after the ladle stops', async () => {
    const { g, c, P } = await vesper(), to = at(P, 3.9, 7, 8.4), from = to.clone().add(new Vector3(0, 5, 0)), h = c.fx.spawn('molten_pour', { from, to, platform: 'slagcar' }); g.step(6); const s = c.fx.streams.list[0]; expect(s.head).toBeGreaterThan(0); expect(s.head).toBeLessThan(1); expect(c.fx.floors.slots.some((f) => f.id)).toBe(false);
    g.step(60); expect(s.head).toBe(1); expect(c.fx.floors.slots.filter((f) => f.id && f.type === 2).length).toBe(1); for (let i = 0; i < 60; i++) { to.z -= 0.08; h.set({ from, to }); g.step(1); } expect(c.fx.floors.slots.filter((f) => f.id).length).toBeGreaterThan(2);
    h.stop(); g.step(3); expect(s.tail).toBeGreaterThan(0); expect(s.tail).toBeLessThan(1); g.step(60); expect(c.fx.streams.list.length).toBe(0); expect(c.fx.streams.free.length).toBe(1); c.fx.spawn('molten_pour', { from, to, life: 0.3 }); g.step(2); expect(c.fx.streams.list[0]).toBe(s);
  });
  it('the heal beam tracks both ends and lets go of its lamp', async () => {
    const { g, c, P } = await vesper(), a = new Object3D(), b = new Object3D(); P.object3D.add(a, b); a.position.set(-2, 10, 0); b.position.set(2, 8, -4); const h = c.fx.spawn('heal_beam', { node: a, to: b }); g.step(10); g.draw(); expect(c.fx.beams.size).toBe(1); b.position.x = 4; g.step(2); expect(h.b.distanceTo(new Vector3().setFromMatrixPosition(b.matrixWorld))).toBeLessThan(0.05); expect(h.color[1]).toBeGreaterThan(h.color[0] * 2); h.stop(); g.step(60); expect(c.fx.beams.size).toBe(0); expect(c.fx.lights.slots.some((s) => s.on)).toBe(false);
  });
  it('reacts to ladles and hammers, and does not double what is already drawn', async () => {
    const { g, c, P } = await vesper(), pos = P.markerWorld('pour_s1'), ev = (stage, time) => c.events.emit('ladle:pour', { platform: 'slagcar', marker: 'pour_s1', pos: pos.clone(), stage, time }), n = (name) => c.fx.list.filter((e) => e.name === name).length;
    ev('telegraph', 1.4); g.step(4); expect(c.fx.teles.size).toBe(1); ev('start', 0.5); g.step(4); expect(n('molten_pour')).toBe(1); g.step(60); ev('end'); g.step(4); expect(n('fire_patch')).toBe(1); g.step(300);
    ev('telegraph', 1); c.fx.spawn('telegraph_circle', { pos, radius: 1.5, time: 1, platform: P }); g.step(4); expect(c.fx.teles.size).toBe(1); ev('start', 0.5); c.fx.spawn('molten_pour', { from: pos.clone().setY(pos.y + 4), to: pos, platform: P, life: 0.5 }); g.step(4); expect(n('molten_pour')).toBe(1); ev('end'); c.fx.spawn('fire_patch', { pos, platform: P, life: 1 }); g.step(4); expect(n('fire_patch')).toBe(1);
    const F = c.convoy.get('foundry'), k = c.fx.puffs.n; c.events.emit('press:slam', { platform: 'foundry', name: 'press_1', pos: at(F, 0, 7, 16.5) }); expect(c.fx.puffs.n).toBeGreaterThan(k + 10);
  });
  it('robots of part two fire, burn and die', async () => {
    const { g, c, P } = await vesper(), seen = [], E = c.enemies, pos = at(P, 3.9, 7, 8.4); const errs = await errorsDuring(async () => {
      for (const type of ['stoker', 'thumper', 'mender']) { const e = E.spawn(type, { platform: 'slagcar', marker: 'slag_e1' }); g.step(2); c.events.emit('enemy:telegraph', { enemy: e, kind: 'flame', time: 0.5 }); c.events.emit('enemy:fire', { enemy: e, weapon: type, muzzle: pos.clone(), dir: new Vector3(0, 1, 0) }); c.events.emit('hit', { target: { enemy: e }, amount: 5, type: 'fire', weapon: 'slag' }); expect(c.fx.list.some((x) => x.name === 'burning' && x.on), type).toBe(true); c.events.emit('hit', { target: { enemy: e }, amount: 5, type: 'fire' }); expect(c.fx.list.filter((x) => x.name === 'burning' && x.on).length).toBe(1); E.kill(e, { type: 'fire' }); g.step(150); seen.push(type); }
      const before = c.fx.list.filter((e) => e.name === 'fire_patch').length; c.combat.explode({ pos: pos.clone(), radius: 5, damage: 0, kind: 'medium', source: { type: 'stoker', alive: false }, platform: P }); expect(c.fx.list.filter((e) => e.name === 'fire_patch').length).toBeGreaterThan(before);
    }); expect(errs).toEqual([]); expect(seen.length).toBe(3); g.step(600); expect(c.fx.list.length).toBe(0);
  });
  it('shots into a trough splash slag', async () => {
    const { g, c, P } = await vesper(); let hit = 0; const f = c.fx.sparks.emit; c.fx.sparks.emit = function (T, ...a) { if (T === c.fx.K.molten) hit++; return f.call(this, T, ...a); }; c.combat.hitscan({ origin: at(P, 0, 9, 7), dir: new Vector3(0, -1, 0), damage: 1, team: 'player', weapon: 'kestrel' }); expect(hit).toBeGreaterThan(4); hit = 0; c.combat.hitscan({ origin: at(P, 3, 9, 7), dir: new Vector3(0, -1, 0), damage: 1, team: 'player', weapon: 'kestrel' }); expect(hit).toBe(0); g.step(5);
  });
  it('the ground turns from salt to black grit and back', async () => {
    const g = await boot(), c = g.ctx, T = c.fx.T, white = T.dust.tint[0]; expect(white).toBeGreaterThan(0.8); c.environment.setBiome('char', 0); g.step(3); expect(T.dust.tint[0]).toBeLessThan(0.12); expect(T.salt.tint[0]).toBeLessThan(0.12); expect(T.grit.tint[0]).toBeLessThan(0.12); c.environment.setBiome('salt', 0); g.step(3); expect(T.dust.tint[0]).toBeCloseTo(white, 5); Object.defineProperty(c.environment, 'biome', { value: undefined, configurable: true, writable: true }); g.step(3); c.fx.reset(); expect(T.dust.tint[0]).toBeCloseTo(white, 5);
  });
  it('plays the Auditor falling apart, and embers when the player burns', async () => {
    const { g, c } = await vesper(), P = c.convoy.get('casthouse'), pos = at(P, 0, 12, 0); c.auditor.center = pos.clone(); const errs = await errorsDuring(async () => { for (let i = 0; i < 12; i++) c.events.emit('auditor:hurt', { zone: i % 2 ? 'core' : 'truck', amount: 20, point: pos.clone() }); c.events.emit('auditor:part', { name: 'truck_fl', pos: pos.clone() }); c.events.emit('auditor:stagger', { on: true }); g.step(30); c.events.emit('auditor:dying', { pos: pos.clone() }); g.step(620); c.events.emit('auditor:dead', {}); g.step(60); const v = c.fx.view.puffs.n; c.events.emit('player:damage', { amount: 6, info: { type: 'fire' }, health: 50 }); expect(c.fx.view.puffs.n).toBeGreaterThan(v); }); expect(errs).toEqual([]); expect(c.fx.list.some((e) => e.name === 'ember_drift')).toBe(true); c.fx.reset(); expect(c.fx.list.length + c.fx.streams.list.length).toBe(0); expect(c.fx.floors.slots.some((s) => s.id)).toBe(false);
  });
  it('stays inside the budgets with everything burning at once', async () => {
    const { g, c, P } = await vesper(); for (let i = 0; i < 3; i++) c.fx.spawn('flame_stream', { pos: at(P, -4 + i * 4, 8.3, 6), dir: new Vector3(0, 0, -1), length: 8 }); for (let i = 0; i < 12; i++) c.fx.spawn('fire_patch', { pos: at(P, -5 + (i % 4) * 3, 7, 14 - 4 * Math.floor(i / 4)), platform: P, radius: 1.3 }); c.fx.spawn('molten_pour', { from: at(P, 3, 12, 0), to: at(P, 3, 7, 0), platform: P }); g.step(240); expect(c.fx.puffs.n).toBeLessThan(900); expect(c.fx.puffs.n).toBeGreaterThan(150); expect(c.fx.lights.slots.length).toBe(5); expect(c.fx.lights.slots.filter((s) => s.on && s.hold).length).toBeLessThan(6);
  });
});
