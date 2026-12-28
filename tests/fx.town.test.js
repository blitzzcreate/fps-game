// Part four's effects in Node: every new name, what the town's events set off, the clock of a falling load, the pools, and nothing left behind.
import { describe, it, expect } from 'vitest'; import { Object3D, Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js';
import { createRopeway } from '../src/stubs/ropeway.js';
import { TD } from '../src/world/layout.js';
const ONE = 'salt_dump salt_land salt_puff plaster_puff plate_ping cable_snap cable_fall bucket_crash panel_breach brine_splash trolley_spark impact_plaster impact_paving impact_wood muzzle_coin impact_slug seal_burst knee_burst lamp_blue_die'.split(' '), RUN = 'bucket_tip steam_column brine_steam steam_drift stack_vent whistle_steam breach_dust stomp_ring coin_spill'.split(' ');
const finite = (a, n = a.length) => { for (let i = 0; i < n; i++) if (!Number.isFinite(a[i])) return false; return true; };
const UP = new Vector3(0, 1, 0);
const town = async (id = 'square') => { const g = await bootHeadless('fx', { models: false }); g.start(); const c = g.ctx; c.convoy.setTrain(4); c.environment.setBiome?.('town', 0); g.step(5); const P = c.convoy.get(id), at = (x, y, z, Q = P) => Q.toWorld(new Vector3(x, y, z)); return { g, c, P, at, fx: c.fx, n: (name) => c.fx.list.filter((e) => e.on && e.name === name).length }; };
const spy = (fx) => { const names = [], spawn = fx.spawn; fx.spawn = (n, o) => { names.push(n); return spawn(n, o); }; return (n) => names.filter((x) => x === n).length; };
const count = (fx, tpl, list) => { let n = 0; const f = fx[list].emit; fx[list].emit = function (T, ...a) { if (tpl.includes(T)) n++; return f.call(this, T, ...a); }; return () => { const x = n; n = 0; return x; }; };
const quiet = (c, fx) => { for (const x of [c.convoyArt, c.enemies]) if (x) x.update = () => {}; void fx; };

describe('fx, part four', () => {
  it('plays every name with only a position, with everything, and on a node, and leaves nothing behind', async () => {
    const { g, c, P, at, fx } = await town(), pos = at(4, TD, 8), node = new Object3D(); quiet(c, fx); P.object3D.add(node); node.position.set(4, TD, 8);
    const errs = await errorsDuring(async () => { for (const n of [...ONE, ...RUN]) { const a = fx.spawn(n, { pos: pos.clone() }), b = fx.spawn(n, { pos: pos.clone(), normal: new Vector3(0, 1, 0), dir: new Vector3(1, 0, 0), to: at(8, 4, 2), scale: 1.4, platform: 'square', color: 0x2244ff, radius: 2, width: 2, length: 6, life: 0.6, time: 0.6 }), d = fx.spawn(n, { node }); for (const h of [a, b, d]) expect(typeof h.stop, n).toBe('function'); g.step(8); g.draw(); b.set({ scale: 0.7, pos: pos.clone(), rate: 0.4 }); d.set({}); g.step(8); g.draw(); for (const [q, m] of [[fx.puffs.ib.array, fx.puffs.live * 20], [fx.lines.ib.array, fx.lines.n * 16], [fx.sparks.ib.array], [fx.tele.ib.array, fx.tele.n * 16], [fx.coins.mesh.instanceMatrix.array]]) expect(finite(q, m), n).toBe(true); a.stop(); b.stop(); d.stop(); expect(a.alive || b.alive || d.alive, n).toBe(false); g.step(30); } });
    expect(errs).toEqual([]); g.step(2400); expect(fx.list.length + fx.beams.size + fx.queue.length + fx.columns.live + fx.debris.live).toBe(0); expect(fx.puffs.n).toBe(0); expect(fx.coins.moving).toBe(0); expect(fx.lights.slots.every((s) => !s.on)).toBe(true); expect(fx.lights.slots.length).toBe(5); expect(fx.trails.list.some((t) => t.open)).toBe(false); fx.reset(); expect(fx.coins.n).toBe(0); expect(fx.coins.mesh.visible).toBe(false);
  });

  it('a load falls by its clock, lands once, and the event may move the moment', async () => {
    const { g, c, P, at, fx } = await town(), seen = spy(fx), floor = at(4, TD, 8), pos = at(3.2, 9, 8), b = {}, s = () => fx.columns.loads.find((x) => x.on); quiet(c, fx); g.step(2);
    fx.spawn('salt_dump', { pos, at: floor, time: 0.9, platform: P }); expect(s().x).toBeCloseTo(floor.x, 5); g.step(14); const top = s().y1; g.step(20); expect(s().y1).toBeLessThan(top); expect(s().y0).toBeGreaterThan(s().y1); expect(seen('salt_land')).toBe(0); g.step(24); expect(seen('salt_land')).toBe(1); g.step(120); expect(fx.columns.live).toBe(0); expect(seen('salt_land')).toBe(1);
    c.events.emit('bucket:release', { bucket: b, by: 'player', pos, at: floor, time: 0.9 }); expect(seen('plate_ping') * seen('bucket_tip')).toBe(1); g.step(30); c.events.emit('bucket:land', { bucket: b, pos: at(4, 5, 8), platform: 'square', caught: true, hits: 0 }); expect(seen('salt_land')).toBe(2); expect(s().floor).toBeCloseTo(at(4, 5, 8).y, 3); g.step(120); expect(seen('salt_land')).toBe(2); expect(fx.columns.live).toBe(0);
    c.events.emit('bucket:land', { bucket: null, pos: floor, platform: 'square', hits: 0 }); expect(seen('salt_land')).toBe(3); // a thrown load has no bucket
    fx.spawn('salt_dump', { pos, platform: P }); expect(s().floor).toBeCloseTo(c.physics.groundBelow(pos.clone().setY(pos.y - 4), 30).point.y, 2); expect(s().T).toBeGreaterThan(0.6); expect(s().T).toBeLessThan(1.2); // worked out
  });

  it('follows the stand-in ropeway through release, hold and cut', async () => {
    const { g, c, fx } = await town(), seen = spy(fx), errs = await errorsDuring(async () => {
      quiet(c, fx); const R = createRopeway(c); c.convoyArt.ropeway = R; R.setActive('square', true); g.step(5); expect(R.release(R.buckets[4], 'player')).toBe(true); expect(seen('salt_dump')).toBe(1); g.step(60); expect(seen('salt_land')).toBe(1); R.release(R.buckets[5], 'script'); expect(seen('plate_ping')).toBe(1); g.step(60);
      R.hold('square', 'e', 1); g.step(80); const k = R.buckets.filter((b) => b.line.id === 'e').length; expect(k).toBeGreaterThan(2); R.cut('square', 'e', 2); g.step(4); expect(seen('cable_snap')).toBe(1); expect(seen('cable_fall')).toBe(5); g.step(150); expect(seen('bucket_crash')).toBeGreaterThan(0); expect(seen('bucket_crash')).toBeLessThanOrEqual(k); R.clear(); c.convoyArt.ropeway = undefined;
    }); expect(errs).toEqual([]);
  });

  it('crashes a cut bucket once although two events say so', async () => {
    const { g, c, at, fx } = await town(), seen = spy(fx), b = { pos: at(4, 9, 8), platform: 'square', full: true }, pos = at(4, TD, 8); quiet(c, fx); c.events.emit('bucket:fall', { bucket: b, pos: b.pos, at: pos, time: 0.8 }); g.step(40); c.events.emit('bucket:crash', { bucket: b, pos, platform: 'square', hits: 0 }); c.events.emit('bucket:gone', { bucket: b, how: 'crash' }); g.step(5); expect(seen('bucket_crash')).toBe(1); c.events.emit('bucket:gone', { bucket: {}, how: 'exit' }); g.step(5); expect(seen('bucket_crash')).toBe(1);
  });

  it('a grate hisses, roars and is quiet again, and the owner may draw it', async () => {
    const { g, c, at, fx, n } = await town(), pos = at(4, TD, 8), ev = (stage, time) => c.events.emit('vent:burst', { platform: 'square', marker: 'vent_s1', pos: pos.clone(), stage, time }), e = () => fx.list.find((x) => x.name === 'steam_column'); quiet(c, fx); ev('telegraph', 1.2); g.step(5); expect(n('steam_column')).toBe(1); expect(e().rate).toBeLessThan(0.6); expect(fx.teles.size).toBe(1); expect(fx.columns.live).toBe(0);
    g.step(68); ev('start', 1.6); g.step(20); expect(n('steam_column')).toBe(1); expect(fx.columns.live).toBe(1); g.draw(); const A = fx.lines.ib.array; let top = 0; for (let i = 0; i < fx.lines.n; i++) if (A[i * 16 + 12] === 10) top = Math.max(top, A[i * 16 + 5]); expect(top).toBeGreaterThan(pos.y + 5); ev('start', 1.6); expect(n('steam_column')).toBe(1); ev('end', 0); g.step(2); expect(n('steam_column')).toBe(0); g.step(40); expect(fx.columns.live).toBe(0);
  });

  it('breaks a panel through its whole opening, once', async () => {
    const { g, c, P, fx } = await town('rows'), seen = spy(fx), col = P.colliders.find((x) => x.kind === 'panel'), pos = P.toWorld(col.center, new Vector3()), thin = col.half.x < col.half.z, dir = new Vector3(thin ? 1 : 0, 0, thin ? 0 : 1), away = []; quiet(c, fx); c.events.emit('enemy:telegraph', { enemy: { type: 'bailiff', platform: P }, kind: 'breach', time: 0.6, pos, dir }); g.step(6); expect(seen('breach_dust')).toBe(1); g.step(40);
    c.events.emit('panel:breach', { platform: 'rows', name: col.name, pos, dir, by: null }); g.step(3); expect(seen('panel_breach')).toBe(1); for (const i of fx.debris.items) if (i.on && /plank|splinter|leaf/.test(i.kind)) away.push(i.v.dot(dir)); expect(away.length).toBeGreaterThan(7); expect(away.filter((v) => v > 0).length / away.length).toBeGreaterThan(0.9); expect(fx.debris.items.some((i) => i.on && i.kind === 'leaf')).toBe(true);
    c.events.emit('panel:breach', { platform: 'rows', name: col.name, by: 'cutscene' }); g.step(3); expect(seen('panel_breach')).toBe(1);
  });

  it('answers the Paymaster without doubling what it places itself, and spills the scrip', async () => {
    const { g, c, P, at, fx, n } = await town(), seen = spy(fx), pos = at(4, 4, 8), names = 'start phase attack hurt part stagger dying dead'.split(' '); quiet(c, fx); c.paymaster.center = pos.clone(); c.paymaster.yaw = 0;
    const errs = await errorsDuring(async () => {
      for (const x of names) { c.events.emit(`paymaster:${x}`, {}); g.step(2); } fx.reset(); g.step(2); c.events.emit('paymaster:part', { name: 'seal_l', pos }); g.step(4); expect(seen('seal_burst')).toBe(1); g.step(60); fx.spawn('knee_burst', { pos: pos.clone(), platform: P }); c.events.emit('paymaster:part', { name: 'knee_fl', pos }); g.step(4); expect(seen('knee_burst')).toBe(1);
      for (const zone of ['core', 'plate', undefined]) c.events.emit('paymaster:hurt', { zone, amount: 60, point: pos.clone() }); c.events.emit('paymaster:part', { name: 'core_1', pos }); c.events.emit('paymaster:stagger', { on: true }); g.step(60); c.events.emit('paymaster:dying', { pos }); g.step(600); c.events.emit('paymaster:dead', {}); g.step(40); expect(n('coin_spill')).toBe(1); g.step(600);
    }); expect(errs).toEqual([]); const C = fx.coins; expect(C.n).toBeGreaterThan(200); expect(C.moving).toBe(0); let out = 0, far = 0; const mouth = at(4, 0, 5.6); for (let i = 0; i < C.n; i++) { const k = C.c[i]; expect(k.py).toBeGreaterThan(TD); expect(k.py).toBeLessThan(TD + 0.6); if (k.roll) expect(Math.abs(C.mesh.instanceMatrix.array[i * 16 + 5])).toBeGreaterThan(1.1); /* fell over */ if (k.pz < mouth.z + 0.3) out++; far = Math.max(far, Math.hypot(k.px - mouth.x, k.pz - mouth.z)); } expect(out / C.n).toBeGreaterThan(0.9); expect(far).toBeGreaterThan(4.5); expect(far).toBeLessThan(13);
    const v = C.mesh.instanceMatrix.version; g.step(60); expect(C.mesh.instanceMatrix.version).toBe(v); /* what lies still costs nothing */ c.convoy.setTrain(3); expect(C.n).toBe(0);
  });

  it('winks where the Paymaster lies open, and the ring runs where the hit test runs', async () => {
    const { g, c, P, at, fx, n } = await town(), pos = at(4, 3, 8), rays = count(fx, [fx.T.rays], 'puffs'); quiet(c, fx); c.camera.position.copy(at(4, 2, 18)); c.cameraRig.override((dt, o) => { o.pos.copy(at(4, 2, 18)); }); g.step(2); rays(); c.events.emit('paymaster:open', { name: 'knee_fl', on: true, time: 4, pos }); g.step(120); expect(rays()).toBeGreaterThan(1); c.events.emit('paymaster:open', { name: 'knee_fl', on: false, time: 0, pos }); g.step(120); expect(rays()).toBe(0); c.events.emit('paymaster:open', { name: 'vault', on: true, time: Infinity, pos }); g.step(60); expect(rays()).toBeGreaterThan(0); c.events.emit('paymaster:dying', {}); rays(); g.step(5); fx.queue.length = 0; rays(); g.step(120); expect(rays()).toBe(0);
    fx.spawn('stomp_ring', { pos: at(4, TD + 0.06, 8), radius: 17, speed: 11, time: 17 / 11, life: 17 / 11, color: [0.06, 0.16, 1], platform: P }); const A = fx.tele.ib.array; for (const t of [0.25, 0.5, 1]) { while (fx.list.find((e) => e.name === 'stomp_ring').t < t - 1e-6) g.step(1); g.draw(); let r = 0; for (let i = 0; i < fx.tele.n; i++) if (A[i * 16 + 11] === 7) r = A[i * 16 + 12]; expect(r).toBeCloseTo(1.6 + 11 * fx.list.find((e) => e.name === 'stomp_ring').t, 3); } g.step(60); expect(n('stomp_ring')).toBe(0);
  });

  it('draws slugs as ink blue: covering, never like the coil', async () => {
    const { g, c, at, fx } = await town(), seen = spy(fx); quiet(c, fx); for (let i = 0; i < 90; i++) c.combat.spawnProjectile({ kind: 'coin_slug', pos: at(-8 + (i % 10) * 1.6, 1 + Math.floor(i / 10) * 0.4, 20), vel: new Vector3(0, 0, -24), team: 'enemy', damage: 0, radius: 0.09, life: 3, scale: 1.4, data: { color: [0.06, 0.16, 1] } }); g.step(5); g.draw(); const A = fx.lines.ib.array; expect(fx.lines.n).toBeGreaterThanOrEqual(180); for (let i = 0; i < 180; i++) expect(A[i * 16 + 10]).toBeGreaterThan(4 * Math.max(A[i * 16 + 8], A[i * 16 + 9])); expect(fx.debris.meshes.token.count).toBe(90); expect(fx.puffs.n).toBeLessThan(20); // no sprite each
    const o = fx.puffs.emit(fx.T.glow, 0, 0, 0, 0, 0, 0, fx.E.reset(), 1); fx.puffs.ink(o, [0.05, 0.15, 1]); expect(fx.puffs.d[o + 20]).toBeGreaterThan(0.5); fx.puffs.ink(fx.puffs.emit(fx.T.glow, 0, 0, 0, 0, 0, 0, fx.E, 1), [0.32, 0.82, 1]); expect(fx.puffs.d[o + 44 + 20]).toBe(0); g.step(200); expect(seen('impact_slug')).toBeGreaterThan(10);
  });

  it('marks stick to the square and to buckets, and go when the bucket comes round again', async () => {
    const { g, c, P, fx } = await town(), R = fx.riders; quiet(c, fx); expect(R.slot(P)).toBeGreaterThan(0); for (const v of c.convoy.buckets) { expect(R.slot(v.platform), v.id).toBeGreaterThan(0); expect(R.uniform.value.length).toBeGreaterThan(R.slot(v.platform)); }
    const v = c.convoy.buckets[11]; c.convoy.put(v.id, 0, 9, P.position.z); g.step(2); fx.decals.add(0, 4, new Vector3(0, 6, P.position.z), UP, 0.2, v.platform, {}); g.step(1); expect(fx.decals.live).toBe(1); c.events.emit('bucket:enter', { bucket: { vehicle: v.platform, pos: v.platform.position.clone(), platform: 'square' } }); expect(fx.decals.live).toBe(0);
  });

  it('boots, slides and rounds on paving, lime and wood; no fire where a scald is meant', async () => {
    const { g, c, P, at, fx } = await town(), T = fx.T, lime = count(fx, [T.lime, T.limeBits], 'puffs'), hot = count(fx, [fx.K.metal, fx.K.fine], 'sparks'), pos = at(4, TD, 8), step = (surface) => { for (let i = 0; i < 12; i++) c.events.emit('player:step', { pos: pos.clone(), speed: 8, surface, platform: P }); return lime(); }; quiet(c, fx);
    const paving = step('paving'), plaster = step('plaster'); expect(paving).toBeGreaterThan(5); expect(plaster).toBeGreaterThan(paving); expect(step('metal')).toBe(0); c.events.emit('player:land', { pos, speed: 14, surface: 'plaster' }); expect(lime()).toBeGreaterThan(1); expect(hot()).toBe(0);
    c.player.teleport(pos.clone()); g.step(20); c.player.update = () => {}; hot(); lime(); c.player.body.vel.set(0, 0, -8); c.events.emit('player:slide', { on: true, surface: 'paving', pos: pos.clone(), dir: new Vector3(0, 0, -1) }); g.step(40); expect(lime()).toBeGreaterThan(4); c.events.emit('player:slide', { on: false });
    const seen = spy(fx); for (const s of ['paving', 'plaster', 'wood']) c.events.emit('impact', { point: pos.clone(), normal: UP.clone(), dir: new Vector3(0, -1, 0), surface: s, weapon: 'kestrel', platform: P }); void seen; expect(lime()).toBeGreaterThan(3);
    let ember = 0; const V = fx.view, s0 = V.scorch.bind(V); V.scorch = (k) => { ember++; s0(k); }; const v = V.puffs.n; for (const weapon of ['brine', 'steam', 'salt']) { c.events.emit('player:damage', { amount: 12, info: { type: weapon === 'salt' ? 'melee' : 'fire', weapon }, health: 50 }); g.step(8); } expect(ember).toBe(0); expect(V.puffs.n).toBeGreaterThan(v); c.events.emit('player:damage', { amount: 12, info: { type: 'fire', weapon: 'slag' }, health: 50 }); expect(ember).toBe(1);
  });

  it('takes the other events of the town with and without their fields', async () => {
    const { g, c, P, at, fx, n } = await town(), errs = await errorsDuring(async () => {
      for (const e of 'bucket:enter bucket:release bucket:land bucket:gone bucket:fall bucket:crash bucket:tippler ropeway:hold ropeway:cut panel:breach vent:burst boilers:vent whistle:pull whistle:blow'.split(' ')) { c.events.emit(e, {}); g.step(3); } c.events.emit('ropeway:hold', { platform: 'square', line: 'f', on: true, seconds: 3 }); g.step(200); fx.reset(); quiet(c, fx); c.events.emit('boilers:vent', { seconds: 8 }); g.step(120); expect(n('stack_vent')).toBeGreaterThan(0);
      for (const type of ['lineman', 'bailiff']) { const root = new Object3D(); root.position.copy(at(0, TD, 5)); c.scene.add(root); const enemy = { type, root, alive: true, platform: P }; for (const kind of ['aim', 'fire', 'breach']) c.events.emit('enemy:telegraph', { enemy, kind, time: 0.4 }); for (const weapon of ['bailiff', 'ram']) c.events.emit('enemy:fire', { enemy, weapon, muzzle: at(0, 1.6, 5), dir: new Vector3(0, 0, -1) }); c.events.emit('enemy:fire', { enemy }); g.step(10); c.events.emit('enemy:death', { enemy, type, pos: root.position.clone(), platform: P, info: { type: 'fall' } }); g.step(30); } const list = c.enemies.list; if (Array.isArray(list)) { list.push({ type: 'lineman', hanging: true, cable: new Vector3(0, 6, 5), v: 4, platform: P }); g.step(120); list.pop(); }
    }); expect(errs).toEqual([]);
  });

  it('keeps the worst case on the square bounded and adds no mesh or light', async () => {
    const { g, c, P, at, fx } = await town(); quiet(c, fx); g.step(5); g.draw(); let meshes = 0; c.scene.traverse(() => meshes++); fx.spawn('steam_drift', { pos: at(0, TD, 0), platform: P }); let most = 0, lines = 0;
    for (let i = 0; i < 300; i++) { if (i % 60 === 0) for (let k = 0; k < 3; k++) fx.spawn('salt_dump', { pos: at(-8 + k * 8, 9, 6), platform: P }); if (i % 120 === 0) { for (let k = 0; k < 4; k++) fx.spawn('steam_column', { pos: at(-9 + k * 6, TD, -8), platform: P, life: 1.6 }); fx.spawn('stomp_ring', { pos: at(0, TD, 12), platform: P }); } for (let k = 0; k < 2; k++) if (i % 2) c.combat.spawnProjectile({ kind: 'coin_slug', pos: at(0, 2, 20), vel: new Vector3(Math.sin(i * 0.07) * 14, 0, -20), team: 'enemy', damage: 0, radius: 0.09, life: 3 }); if (i % 6 === 0) fx.spawn('muzzle_coin', { pos: at(0, 2, 20), dir: new Vector3(0, 0, -1) }); g.step(1); g.draw(); most = Math.max(most, fx.puffs.n); lines = Math.max(lines, fx.lines.n); }
    expect(most).toBeLessThan(1300); expect(lines).toBeLessThan(420); expect(fx.tele.n).toBeLessThan(60); let after = 0; c.scene.traverse(() => after++); expect(after).toBe(meshes); expect(fx.lights.slots.length).toBe(5); console.log(`worst case on the square: ${most} sprites, ${lines} lines, ${fx.debris.live} bodies`);
  });
});
