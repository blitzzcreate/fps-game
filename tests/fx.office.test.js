// Part five's effects in Node: every new name, what the hoists, stacks, bays, drawers and the Chairman set off, paper that falls and lies, ink on the floor, the pools, and nothing left behind.
import { describe, it, expect, onTestFinished } from 'vitest'; import { Object3D, Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js';
import { FX } from '../src/fx/effects.js'; import { HD } from '../src/world/layout.js';
const ONE = 'lift_crash brake_ping brake_sparks weight_top cable_whip stack_shut paper_burst ledger_plant ledger_break tube_cough canister_burst ink_splash ink_pool seal_stamp drawer_slam bay_dust governor_burst housing_burst glass_crack lamp_blue_die impact_marble impact_lino impact_carpet impact_paper'.split(' '), RUN = 'lift_fall weight_launch hoist_dust paper_drift pen_sweep seal_open'.split(' ');
const UP = new Vector3(0, 1, 0), finite = (a, n = a.length) => { for (let i = 0; i < n; i++) if (!Number.isFinite(a[i])) return false; return true; };
const tower = async (id = 'boardroom') => { const g = await bootHeadless('fx', { models: false }); g.start(); const c = g.ctx; c.convoy.setTrain(5); c.environment.setBiome('office', 0); c.mission.update = () => {}; g.step(5); const P = c.convoy.get(id), at = (x, y, z, Q = P) => Q.toWorld(new Vector3(x, y, z)), look = (p) => c.cameraRig.override((dt, o) => { o.pos.copy(p); }); return { g, c, P, at, look, fx: c.fx, n: (name) => c.fx.list.filter((e) => e.on && e.name === name).length }; };
const spy = (fx) => { const names = [], spawn = fx.spawn; fx.spawn = (n, o) => { names.push(n); return spawn(n, o); }; return (n) => names.filter((x) => x === n).length; };
/** Recipes by name, also those index.js plays itself. */ const played = () => { const names = [], undo = {}; for (const k of Object.keys(FX)) { undo[k] = FX[k]; FX[k] = (fx, s) => { names.push(k); return undo[k](fx, s); }; } onTestFinished(() => Object.assign(FX, undo)); return (n) => names.filter((x) => x === n).length; };
const count = (fx, tpl, list) => { let n = 0; const f = fx[list].emit; fx[list].emit = function (T, ...a) { if (tpl.includes(T)) n++; return f.call(this, T, ...a); }; return () => { const x = n; n = 0; return x; }; };
/** No sheets of its own accord. */ const still = (fx) => { fx.paper.hallAt = () => null; };

describe('fx, part five', () => {
  it('plays every name with only a position, with everything, and on a node, and leaves nothing behind', async () => {
    const { g, c, P, at, fx } = await tower(), pos = at(8, HD, 14), node = new Object3D(); still(fx); P.object3D.add(node); node.position.set(8, HD, 14);
    const errs = await errorsDuring(async () => { for (const n of [...ONE, ...RUN]) { const a = fx.spawn(n, { pos: pos.clone() }), b = fx.spawn(n, { pos: pos.clone(), normal: UP.clone(), dir: new Vector3(1, 0, 0), to: at(12, HD, 8), scale: 1.4, platform: 'boardroom', radius: 2, width: 2, length: 6, height: 5, life: 0.6, time: 0.6, can: true, end: true, decal: true }), d = fx.spawn(n, { node }); for (const h of [a, b, d]) expect(typeof h.stop, n).toBe('function'); g.step(8); g.draw(); b.set({ scale: 0.7, pos: pos.clone(), rate: 0.4 }); d.set({}); g.step(8); g.draw(); for (const [q, m] of [[fx.puffs.ib.array, fx.puffs.live * 20], [fx.lines.ib.array, fx.lines.n * 16], [fx.sparks.ib.array], [fx.tele.ib.array, fx.tele.n * 16], [fx.paper.mesh.instanceMatrix.array]]) expect(finite(q, m), n).toBe(true); a.stop(); b.stop(); d.stop(); expect(a.alive || b.alive || d.alive, n).toBe(false); g.step(20); } });
    expect(errs).toEqual([]); expect(fx.paper.n).toBeGreaterThan(20); g.step(3000); expect(fx.list.length + fx.beams.size + fx.queue.length + fx.columns.live + fx.debris.live + fx.ink.live + fx.paper.air).toBe(0); expect(fx.puffs.n).toBe(0); expect(fx.lights.slots.every((s) => !s.on)).toBe(true); fx.reset(); expect(fx.paper.n + fx.paper.mesh.count).toBe(0); expect(fx.paper.mesh.visible).toBe(false); void c;
  }, 60000);

  it('sheets drift, land on what is under them, lie still for free, and a gust takes them up again', async () => {
    const { g, at, fx } = await tower('records'); still(fx); fx.paper.burst(60, at(0, HD + 3, 0), UP, 1, 1, 4, 0.5); g.step(1); const n = fx.paper.air; expect(n).toBeGreaterThan(40); const y0 = Math.max(...fx.paper.c.filter((s) => s.on).map((s) => s.p.y)); g.step(60); expect(Math.max(...fx.paper.c.filter((s) => s.on).map((s) => s.p.y))).toBeGreaterThan(at(0, HD, 0).y + 1); /* still falling after a second */ expect(y0).toBeGreaterThan(0);
    g.step(900); expect(fx.paper.air).toBe(0); expect(fx.paper.live).toBe(n); for (const s of fx.paper.c) if (s.on) { const f = g.ctx.physics.groundBelow(s.p.clone().setY(s.p.y + 0.1), 3); expect(s.p.y - f.point.y).toBeLessThan(0.05); } const v = fx.paper.mesh.instanceMatrix.version; g.step(30); expect(fx.paper.mesh.instanceMatrix.version).toBe(v);
    const s = fx.paper.c.find((x) => x.on); expect(fx.paper.stir(s.p.clone(), 4, 5)).toBeGreaterThan(0); g.step(3); expect(fx.paper.air).toBeGreaterThan(0); g.ctx.convoy.setTrain(4); g.step(1); expect(fx.paper.n).toBe(0);
  });

  it('never takes more sheets than it has, and reuses those that lie', async () => {
    const { g, at, fx } = await tower('counting'); still(fx); for (let i = 0; i < 40; i++) { fx.paper.burst(40, at(0, HD + 6, 0), UP, 1, 1, 6, 1); g.step(4); } expect(fx.paper.n).toBeLessThanOrEqual(560); expect(fx.paper.live).toBeLessThanOrEqual(560); expect(finite(fx.paper.mesh.instanceMatrix.array)).toBe(true);
  });

  it('follows a dropped car from the plate to the pit and its weight to the top', async () => {
    const { g, c, look, fx, n } = await tower('lobby'), seen = spy(fx), H = c.convoyArt.hoists, errs = await errorsDuring(async () => {
      H.setActive('lobby'); const h = H.list.find((x) => x.id === 'a'); for (let i = 0; i < 1500 && h.car.y < h.def.y1 - 1; i++) g.step(1); look(h.car.pos.clone().add(new Vector3(0, -4, 8))); g.step(2); expect(H.release(h.car, 'player')).toBe(true); expect(seen('brake_ping') * seen('brake_sparks')).toBe(1); expect(n('lift_fall') * n('weight_launch')).toBe(1); g.step(20); const e = fx.list.find((x) => x.name === 'lift_fall'); expect(e.pos.y).toBeCloseTo(h.car.pos.y, 1); g.step(140); expect(seen('lift_crash')).toBe(1); expect(seen('weight_top')).toBe(1); expect(n('lift_fall') + n('weight_launch')).toBe(0); expect(seen('brake_ping')).toBe(1);
      g.step(900); H.hold('lobby', 'a', 1); g.step(80); H.release(h.car, 'script'); expect(seen('brake_ping')).toBe(1); g.step(200); H.clear();
    }); expect(errs).toEqual([]);
  });

  it('a rope that parts drops car and weight, each lands once', async () => {
    const { g, c, look, fx } = await tower(), seen = spy(fx), H = c.convoyArt.hoists; H.setActive('boardroom'); const h = H.list.find((x) => x.platform === 'boardroom' && x.id === 'g'); g.step(400); look(h.car.pos.clone().add(new Vector3(4, 0, 6))); H.kill('boardroom', 'g'); g.step(200); c.events.emit('weight:land', { weight: h.weight, pos: h.weight.pos.clone(), platform: 'boardroom', hits: 0 }); g.step(5); expect(seen('cable_whip')).toBe(1); expect(seen('lift_crash')).toBe(2); expect(h.state).toBe('dead'); g.step(300); expect(seen('lift_crash')).toBe(2);
  });

  it('rolling stacks blow their aisles; bays and drawers likewise, once each', async () => {
    const { g, c, at, look, fx } = await tower('records'), seen = spy(fx), errs = await errorsDuring(async () => {
      look(at(0, HD + 2, 14)); c.convoyArt.stacks.setActive('records', true); g.step(330); expect(seen('stack_shut')).toBeGreaterThan(4); expect(seen('stack_shut')).toBeLessThan(9); expect(fx.paper.n).toBeGreaterThan(40); c.convoyArt.stacks.setActive('records', false);
      const B = c.convoy.get('boardroom'); look(B.toWorld(new Vector3(0, HD + 2, 20))); c.convoyArt.bays.set('bay_l3a', 1); g.step(150); expect(seen('bay_dust')).toBe(2); c.convoyArt.drawers.fire('drawer_l1'); g.step(150); expect(seen('drawer_slam')).toBe(2); expect(seen('telegraph_strip')).toBe(0); /* laid by src/convoy/office */
    }); expect(errs).toEqual([]);
  });

  it('a canister flies in ink blue and bursts once although three events say so', async () => {
    const { g, c, at, look, fx } = await tower(), seen = played(); look(at(0, HD + 2, 20)); g.step(2); c.combat.spawnProjectile({ kind: 'tube_canister', pos: at(2, HD + 6, 10), vel: new Vector3(0, -8, 0), gravity: 9, team: 'enemy', damage: 0, radius: 0.1, life: 5, splash: { radius: 2, damage: 1 } }); g.step(4); g.draw(); expect(seen('tube_cough')).toBe(1); expect(fx.debris.meshes.canister.count).toBe(1); const A = fx.lines.ib.array; let blue = 0; for (let i = 0; i < fx.lines.n; i++) if (A[i * 16 + 10] > 3.5 * Math.max(A[i * 16 + 8], A[i * 16 + 9])) blue++; expect(blue).toBeGreaterThan(1);
    g.step(60); expect(seen('canister_burst')).toBe(1); expect(seen('explosion_medium')).toBe(0); c.combat.explode({ pos: at(2, HD + 0.2, 10), radius: 3, damage: 1 }); expect(seen('explosion_medium')).toBe(1); expect(fx.ink.live).toBe(1); g.draw(); let pools = 0; for (let i = 0; i < fx.tele.n; i++) if (fx.tele.ib.array[i * 16 + 11] === 8) pools++; expect(pools).toBe(1); fx.ink.lift(at(2, HD, 10), 3, 3); g.step(30); expect(fx.ink.live).toBe(0);
  });

  it('answers the Chairman, opens and shuts his back, and dies for ten seconds', async () => {
    const { g, c, at, look, fx, n } = await tower(), seen = spy(fx), ev = (x, e = {}) => c.events.emit(`chairman:${x}`, e); look(at(0, HD + 2, 0)); still(fx); const errs = await errorsDuring(async () => {
      for (const x of 'start phase attack hurt part stagger dying dead'.split(' ')) { ev(x); g.step(2); } fx.reset(); ev('start'); for (const zone of ['governor_g', 'shutter', 'seal', undefined]) ev('hurt', { zone, amount: 60, point: at(0, 6, -30) }); ev('part', { name: 'governor_g', pos: at(-14.5, HD + 1, 2) }); g.step(4); expect(seen('governor_burst')).toBe(1); fx.spawn('housing_burst', { pos: at(6, 5, 4), platform: 'boardroom' }); ev('part', { name: 'elbow_l', pos: at(6, 5, 4) }); g.step(4); expect(seen('housing_burst')).toBe(1); ev('attack', { name: 'beam', stage: 'telegraph', time: 1 }); g.step(60);
      const rays = count(fx, [fx.T.rays], 'puffs'); ev('open', { name: 'governor_h', on: true, time: 3, pos: at(14.5, 1, 2) }); g.step(100); expect(rays()).toBeGreaterThan(1); ev('open', { name: 'governor_h', on: false }); expect(n('seal_open')).toBe(0); ev('phase', { phase: 3 }); g.step(100); expect(n('seal_open')).toBe(1); expect(fx.list.find((e) => e.name === 'seal_open').rate).toBeLessThan(0.6); c.chairman.phase = 3; ev('stagger', { on: true }); g.step(5); expect(fx.list.find((e) => e.name === 'seal_open').rate).toBe(1); g.draw(); expect(fx.lines.n).toBeGreaterThan(8); ev('stagger', { on: false }); g.step(5); expect(n('seal_open')).toBe(1);
      const lamps = seen('lamp_blue_die'); ev('dying'); g.step(2); expect(n('seal_open')).toBe(0); let most = 0; for (let i = 0; i < 600; i++) { g.step(1); most = Math.max(most, fx.puffs.n); } expect(seen('lamp_blue_die') - lamps).toBe(12); expect(seen('tube_cough')).toBeGreaterThan(12); expect(fx.paper.live).toBeGreaterThan(200); expect(most).toBeLessThan(700); ev('dead'); g.step(120); fx.reset(); g.step(10); expect(fx.paper.n + fx.list.length + fx.queue.length).toBe(0);
    }); expect(errs).toEqual([]);
  }, 60000);

  it('robots: the ledger is planted and broken once, a registrar dies in its own files', async () => {
    const { g, c, P, at, look, fx } = await tower('counting'), seen = spy(fx), errs = await errorsDuring(async () => {
      look(at(0, HD + 2, 6)); for (const type of ['usher', 'registrar']) { const root = new Object3D(); root.position.copy(at(0, HD, -2)); c.scene.add(root); const enemy = { type, root, alive: true, platform: P }; for (const kind of ['aim', 'fire', 'plant']) c.events.emit('enemy:telegraph', { enemy, kind, time: 0.3 }); c.events.emit('enemy:ledger', { enemy, stage: 'plant', pos: at(0, HD + 0.8, -3), dir: new Vector3(0, 0, 1), platform: P }); c.events.emit('enemy:fire', { enemy, muzzle: at(0, HD + 1.4, -2), dir: new Vector3(0, 0, 1) }); c.events.emit('enemy:fire', { enemy }); g.step(30); c.events.emit('enemy:ledger', { enemy, stage: 'take', pos: at(0, HD + 0.8, -3) }); c.events.emit('enemy:ledger', { enemy, stage: 'break' }); g.step(5); c.events.emit('enemy:death', { enemy, type, pos: root.position.clone(), platform: P, info: { type: 'melee', weapon: 'lift' } }); g.step(30); fx.reset(); }
      expect(seen('ledger_plant')).toBe(2); expect(seen('ledger_break')).toBe(2);
    }); expect(errs).toEqual([]);
  });

  it('boots throw nothing on lino and marble, a little on carpet; rounds know the surfaces', async () => {
    const { g, c, P, at, fx } = await tower(), T = fx.T, any = count(fx, Object.values(T), 'puffs'), hot = count(fx, Object.values(fx.K), 'sparks'), seen = played(), pos = at(8, HD, 14), step = (surface) => { any(); for (let i = 0; i < 12; i++) c.events.emit('player:step', { pos: pos.clone(), speed: 8, surface, platform: P }); return any(); }; still(fx);
    expect(step('lino') + step('marble')).toBe(0); const soft = step('carpet'); expect(soft).toBeGreaterThan(5); expect(soft).toBeLessThan(20); hot(); c.events.emit('player:land', { pos, speed: 14, surface: 'marble' }); expect(hot()).toBe(0);
    for (const s of ['marble', 'lino', 'carpet', 'paper', 'glass']) c.events.emit('impact', { point: pos.clone(), normal: UP.clone(), dir: new Vector3(0, -1, 0), surface: s, weapon: 'kestrel', platform: P }); for (const s of ['impact_marble', 'impact_lino', 'impact_carpet', 'impact_paper', 'glass_crack']) expect(seen(s), s).toBe(1); g.step(1);
  });

  it('marks stick to every platform of the tower, and the sun comes through the windows', async () => {
    const { c, P, at, fx } = await tower(), R = fx.riders; expect(c.convoy.lifts.length).toBe(18); for (const v of c.convoy.lifts) expect(R.slot(v.platform ?? v), v.id).toBeGreaterThan(0); expect(R.slot(P)).toBeGreaterThan(0); expect(R.uniform.value.length).toBeGreaterThan(c.physics.platforms.length - c.convoy.trainCars(7).length - 1) /* the airship and the skiff are platforms 60 to 64 and have no slot yet: the fx agent of part seven gives them one (docs/ARCHITECTURE.md, section 19) and takes the subtraction out */;
    const { inSun } = await import('../src/fx/util.js'), w = P.colliders.find((x) => x.kind === 'window' && x.def.part !== 'screen'), side = Math.sign(w.center.x) || 1, p = at(w.center.x - side * 1, w.center.y, w.center.z), dir = new Vector3(side, 0.05, 0).normalize(); expect(inSun(c.physics, p, dir)).toBe(true); expect(inSun(c.physics, p, UP)).toBe(false);
    const Q = c.convoy.get('records'), s = Q.colliders.find((x) => x.kind === 'window' && x.def.part === 'screen'), thin = s.half.x < s.half.z, d = new Vector3(thin ? 1 : 0, 0, thin ? 0 : 1); expect(inSun(c.physics, Q.toWorld(s.center, new Vector3()).addScaledVector(d, -0.5), d)).toBe(false);
  });

  it('takes the events of the tower without their fields, and keeps the worst case bounded', async () => {
    const { g, c, at, look, fx } = await tower(), errs = await errorsDuring(async () => { for (const e of 'lift:stop lift:leave lift:release lift:land weight:launch weight:top lift:wind lift:ready hoist:hold hoist:kill stack:shut bay:move drawer:fire enemy:ledger projectile:hit weight:land stack:warn gavel:strike gavel:blow blinds:set'.split(' ')) { c.events.emit(e, {}); g.step(3); } }); expect(errs).toEqual([]);
    look(at(0, HD + 3, 24)); fx.reset(); let meshes = 0; c.scene.traverse(() => meshes++); let most = 0, lines = 0, tele = 0;
    for (let i = 0; i < 360; i++) { if (i % 90 === 0) fx.spawn('lift_crash', { pos: at(-14.5, HD, 2), platform: 'boardroom' }); if (i % 60 === 0) { fx.spawn('drawer_slam', { pos: at(-6, HD + 1, 11), dir: new Vector3(1, 0, 0), platform: 'boardroom', length: 12 }); fx.spawn('bay_dust', { pos: at(6, HD, 6), platform: 'boardroom' }); fx.spawn('pen_sweep', { from: at(-10, HD, -8), to: at(10, HD, -8), time: 0.9, platform: 'boardroom' }); } if (i % 20 === 0) fx.spawn('canister_burst', { pos: at(8 - (i % 100) / 6, HD, 14), platform: 'boardroom' }); if (i % 120 === 60) fx.spawn('seal_stamp', { pos: at(3, HD, 0), platform: 'boardroom', radius: 2 }); g.step(1); g.draw(); most = Math.max(most, fx.puffs.n); lines = Math.max(lines, fx.lines.n); tele = Math.max(tele, fx.tele.n); }
    let after = 0; c.scene.traverse(() => after++); expect(after).toBe(meshes); expect(fx.lights.slots.length).toBe(5); console.log(`worst case in the boardroom: ${most} sprites, ${lines} lines, ${tele} marks, ${fx.paper.live} sheets, ${fx.debris.live} bodies`); expect(most).toBeLessThan(1500); expect(lines).toBeLessThan(200); expect(tele).toBeLessThan(100);
  }, 60000);
});
