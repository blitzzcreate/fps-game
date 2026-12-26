// Part two: the Vesper's hazards (slag, ladles, presses, brake, blast door) and everything that has to cope with two trains of which one is hidden.
import { describe, it, expect } from 'vitest'; import { Vector3 } from 'three'; import { bootHeadless, errorsDuring } from './helpers.js'; import { CARS2, D } from '../src/world/layout.js';
const boot = async (models = false, real = 'convoy') => { const g = await bootHeadless(real, { models }); start(g); return g; };
const start = (g) => { g.start(); g.ctx.convoy.setTrain(2); for (const id of ['slagcar', 'foundry']) g.ctx.convoyArt.ladles.setActive(id, false); };
const put = (g, id, x, z, y = D) => { g.ctx.player.teleport(g.ctx.convoy.get(id).toWorld(new Vector3(x, y, z))); };
const at = (g, id) => g.ctx.convoy.get(id).toLocal(g.ctx.player.body.pos);
const press = (g, n) => g.ctx.convoyArt.presses.state('foundry', n);
const until = (g, fn, max = 1200) => { let i = 0; while (!fn() && i++ < max) g.step(1); expect(i, 'never happened').toBeLessThan(max); return i; };

describe('the Vesper', () => {
  it('boots with models for every car and switches trains without errors', async () => {
    let g; const errs = await errorsDuring(async () => { g = await boot(true); g.step(400); g.ctx.convoy.setTrain(1); g.step(30); g.respawn(); g.step(60); }); expect(errs).toEqual([]); const arts = g.ctx.convoyArt.arts, need = { slagcar: ['DYN_blast_door', 'JOINT_ladle1_tip', 'JOINT_ladle2_x', 'ladle2_lip'], foundry: ['DYN_press_1', 'DYN_press_2', 'JOINT_ladle1', 'spout_pour_f4'], casthouse: [], vesper: ['JOINT_brake'] };
    for (const [id, names] of Object.entries(need)) { const a = arts.find((x) => x.id === id); expect(a.complete, id).toBe(true); expect(a.platform.visualBVH, id).toBeTruthy(); expect(a.spins.length, id).toBeGreaterThan(3); for (const n of names) expect(a.locators.has(n), `${id} ${n}`).toBe(true); }
    // Warning lamps are found by name: four on each press, two on each ladle, two at the brake, two at each steam vent. They light up for the warning.
    const lamps = g.ctx.convoyArt.lamps; for (const [n, id, k] of [['press_1', 'foundry', 4], ['press_2', 'foundry', 4], ['ladle1_warn', 'slagcar', 2], ['ladle2_warn', 'slagcar', 2], ['brake', 'vesper', 2], ['vent_1', 'refinery', 2]]) expect(lamps.find(n, g.ctx.convoy.get(id)).length, n).toBe(k);
    g.ctx.convoy.setTrain(2); const one = lamps.find('press_1', g.ctx.convoy.get('foundry')); until(g, () => press(g, 'press_1').phase === 'up'); g.step(1); expect(one.some((l) => l.on)).toBe(false); until(g, () => press(g, 'press_1').phase === 'warn'); g.step(1); expect(one.every((l) => l.on && l.level > 1)).toBe(true);
    // Bullets stop where the cover is. Slag says so.
    g.ctx.convoy.setTrain(2); g.step(2);
    for (const [id, names] of Object.entries({ slagcar: ['cont_s1', 'ingot_s1', 'ingot_s4', 'ingot_s5', 'crate_s1', 'mould_1', 'skip_1', 'bulk_l', 'kiln_1', 'kiln_2'], foundry: ['ingot_f0', 'ingot_f1', 'mould_f1', 'crate_f2', 'press_1_block_l', 'press_2_block_r', 'press_1_head', 'kiln_f1'], casthouse: ['mould_1', 'mould_4', 'mould_9', 'stand_1', 'track_l'], vesper: ['brake_console', 'crate_v1'] })) { const P = g.ctx.convoy.get(id); for (const n of names) { const c = P.collider(n); for (const sg of [1, -1]) { const o = c.center.clone(); o.z += sg * (c.half.z + 0.6); o.x += 0.07; if (c.type !== 'cyl') o.y += 0.12; const h = g.ctx.physics.raycast(P.toWorld(o), P.dirToWorld(new Vector3(0, 0, -sg)), 3, { visual: true, platforms: [P], salt: false }); if (h && h.distance < 0.4) continue; expect(h, `${id}/${n} ${sg}`).toBeTruthy(); expect(Math.abs(h.distance - 0.6), `${id}/${n} ${sg}`).toBeLessThan(0.2); } } }
    for (const z of g.ctx.convoyArt.slag.zones()) { const h = g.ctx.physics.raycast(z.platform.toWorld(new Vector3(z.center.x + 0.17, D + 2, z.center.z + 0.13)), new Vector3(0, -1, 0), 4, { visual: true, platforms: [z.platform] }); expect(['slag', 'metal'], z.name).toContain(h?.surface); expect(Math.abs(h.distance - 2), z.name).toBeLessThan(0.15); }
  }, 90000);
  it('only the train on stage has drums to shoot, smoke and couplings', async () => {
    const g = await boot(), a = g.ctx.convoyArt; g.step(3); const alive = () => new Set(a.barrels.filter((b) => b.target.alive).map((b) => b.platform.id)); expect(alive().has('slagcar')).toBe(true); expect(alive().has('tail')).toBe(false);
    g.ctx.convoy.setTrain(1); expect(alive().has('slagcar')).toBe(false); expect(alive().has('tail')).toBe(true); for (const L of a.couplings.links) expect(L.back.vehicle.def.train).toBe(L.ahead.vehicle.def.train); expect(a.couplings.links.length).toBe(4 + 3);
  });
  it('slag burns whoever stands in it, and nobody who jumps over', async () => {
    const g = await boot(), a = g.ctx.convoyArt, pl = g.ctx.player, infos = []; g.ctx.events.on('player:damage', (e) => infos.push(e.info)); expect(a.slag.zones('slagcar').map((z) => z.name)).toEqual(['slag_1', 'slag_2', 'slag_3']); expect(a.slag.zones('casthouse').length).toBe(2);
    put(g, 'slagcar', 0, 7); g.step(62); expect(100 - pl.health).toBeGreaterThan(13); expect(100 - pl.health).toBeLessThan(23); expect(infos[0].weapon).toBe('slag'); expect(infos[0].type).toBe('fire');
    start(g); put(g, 'slagcar', 4.2, 7); g.step(120); expect(pl.health).toBe(100); // the dry lane
    // Across slag_2 (2.2 m) at a run.
    start(g); put(g, 'slagcar', -3, -0.9); g.step(2); g.ctx.input.bot = { move: { x: 0, y: 1 }, down: { sprint: true } }; until(g, () => at(g, 'slagcar').z < -1.6); g.ctx.input.bot = { move: { x: 0, y: 1 }, down: { sprint: true, jump: true }, pressed: { jump: true } }; until(g, () => at(g, 'slagcar').z < -4.6, 120); g.ctx.input.bot = null; expect(pl.health).toBe(100);
    start(g); const e = g.ctx.enemies.spawn('drudge', { platform: 'slagcar', pos: new Vector3(0, D, 7) }); e.root.position.y = D; g.step(120); expect(e.alive).toBe(false);
    g.ctx.convoy.setTrain(1); pl.reset(); g.step(5); expect(a.slag.zones('slagcar')[0].platform.enabled).toBe(false);
  });
  it('the presses keep their beat, out of step with each other', async () => {
    const g = await boot(), slams = []; g.ctx.events.on('press:slam', (e) => slams.push({ n: e.name, t: g.ctx.time.now, P: e.platform.id })); const c = g.ctx.convoy.get('foundry').collider('press_1'), seen = {}; let lo = 99, hi = -99;
    for (let i = 0; i < 60 * 14; i++) { g.step(1); const s = press(g, 'press_1'); seen[s.phase] = (seen[s.phase] ?? 0) + 1 / 60; lo = Math.min(lo, c.aabb.min.y); hi = Math.max(hi, c.aabb.min.y); expect(s.y).toBeGreaterThanOrEqual(0); expect(s.y).toBeLessThanOrEqual(1); }
    const one = slams.filter((s) => s.n === 'press_1').map((s) => s.t), two = slams.filter((s) => s.n === 'press_2').map((s) => s.t); expect(one.length).toBeGreaterThanOrEqual(3); expect(one[1] - one[0]).toBeCloseTo(3.42, 1); expect(one[2] - one[1]).toBeCloseTo(3.42, 1); const lag = (((two[0] - one[0]) % 3.42) + 3.42) % 3.42; expect(lag).toBeGreaterThan(1); expect(lag).toBeLessThan(2.4); expect(slams[0].P).toBe('foundry');
    expect(lo).toBeCloseTo(D + 0.05, 1); expect(hi).toBeCloseTo(D + 2.6, 1); expect(seen.warn / seen.up).toBeCloseTo(0.45 / 1.5, 1); expect(seen.down / seen.up).toBeCloseTo(0.5 / 1.5, 1);
    g.ctx.convoyArt.presses.setActive('foundry', false); g.step(240); slams.length = 0; g.step(300); expect(slams.length).toBe(0); expect(press(g, 'press_1').phase).toBe('up');
  });
  it('a press flattens what is under it and throws the player clear', async () => {
    const g = await boot(), pl = g.ctx.player; until(g, () => press(g, 'press_1').phase === 'up'); put(g, 'foundry', 0.4, 16.9); g.step(2); const e = g.ctx.enemies.spawn('drudge', { platform: 'foundry', pos: new Vector3(-1.4, D, 16.2) }); e.root.position.y = D; until(g, () => press(g, 'press_1').phase === 'down'); expect(pl.health).toBeCloseTo(30, 0); expect(pl.alive).toBe(true); expect(at(g, 'foundry').z).toBeGreaterThan(17.7); expect(e.alive).toBe(false); g.step(60); expect(pl.health).toBeCloseTo(30, 0);
    start(g); until(g, () => press(g, 'press_1').phase === 'rise'); until(g, () => press(g, 'press_1').phase === 'up'); put(g, 'foundry', 0, 18.6); g.step(1); g.ctx.input.bot = { move: { x: 0, y: 1 }, down: { sprint: true } }; until(g, () => at(g, 'foundry').z < 14.6, 200); g.ctx.input.bot = null; expect(pl.health).toBe(100); // enough time to run through
  });
  it('a ladle rolls to its marker, warns, pours, and leaves a fire', async () => {
    const g = await boot(true), a = g.ctx.convoyArt, pl = g.ctx.player, P = g.ctx.convoy.get('slagcar'), ev = []; g.ctx.events.on('ladle:pour', (e) => ev.push({ ...e, at: g.ctx.time.now })); const m = P.marker('pour_s3').pos; put(g, 'slagcar', m.x, m.z); g.step(2); expect(a.ladles.pour('slagcar', 'pour_s3')).toBe(true); expect(a.ladles.pour('slagcar', 'nowhere')).toBe(false);
    until(g, () => ev.length === 1); expect(ev[0].stage).toBe('telegraph'); expect(ev[0].marker).toBe('pour_s3'); expect(ev[0].pos.distanceTo(P.toWorld(m.clone()))).toBeLessThan(0.05); expect(pl.health).toBe(100); until(g, () => ev.length === 2); expect(ev[1].stage).toBe('start'); expect(ev[1].at - ev[0].at).toBeCloseTo(1.4, 1); g.step(2); expect(pl.health).toBeCloseTo(68, 0);
    // The lip really is over the marker while it pours.
    const lip = a.ladles.list.find((L) => L.target?.name === 'pour_s3').lip; g.step(20); lip.updateWorldMatrix(true, false); const l = P.toLocal(new Vector3().setFromMatrixPosition(lip.matrixWorld)); expect(Math.hypot(l.x - m.x, l.z - m.z)).toBeLessThan(0.35); expect(l.y).toBeGreaterThan(D + 2.4);
    until(g, () => ev.length === 3); expect(ev[2].stage).toBe('end'); expect(ev[2].at - ev[1].at).toBeCloseTo(1.2, 1); expect(a.ladles.patches.length).toBe(1); pl.health = 100; put(g, 'slagcar', m.x, m.z); g.step(60); expect(pl.health).toBeLessThan(93); expect(pl.health).toBeGreaterThan(86); g.step(60 * 4); expect(a.ladles.patches.length).toBe(0);
    // Stepping aside in time costs nothing; every marker of both cars can be reached.
    start(g); ev.length = 0; put(g, 'slagcar', m.x, m.z); a.ladles.pour('slagcar', 'pour_s3'); until(g, () => ev.length === 1); put(g, 'slagcar', m.x - 2.6, m.z + 1); until(g, () => ev.length === 3); expect(pl.health).toBe(100);
    for (const id of ['slagcar', 'foundry']) for (const n of g.ctx.convoy.get(id).markersOf('pour')) expect(a.ladles.markers(id)).toContain(n.name);
  }, 60000);
  it('ladles pour by themselves only on the car the player is on, and stop when told to', async () => {
    const g = await boot(), a = g.ctx.convoyArt, ev = []; g.ctx.events.on('ladle:pour', (e) => ev.push(e)); g.ctx.player.god = true; put(g, 'foundry', -5, 22); a.ladles.setActive('slagcar', true); g.step(60 * 12); expect(ev.length).toBe(0); put(g, 'slagcar', 5, 17); g.step(60 * 14); expect(ev.filter((e) => e.stage === 'start').length).toBeGreaterThanOrEqual(1); a.ladles.setActive('slagcar', false); g.step(60 * 9); ev.length = 0; g.step(60 * 12); expect(ev.length).toBe(0);
    a.ladles.pour('foundry', 'pour_f4'); until(g, () => ev.some((e) => e.stage === 'end' && e.marker === 'pour_f4'), 600); // the fixed spout
  });
  it('blast door, brake and reset', async () => {
    const g = await boot(true), a = g.ctx.convoyArt, c = g.ctx.convoy.get('slagcar').collider('blast_door'), lever = a.node('vesper', 'JOINT_brake'), x0 = lever.rotation.x; expect(a.isOpen('slagcar', 'blast_door')).toBe(false); a.door('slagcar', 'blast_door', true, 1.4); g.step(110); expect(c.aabb.min.y).toBeGreaterThan(D + 2.69);
    expect(a.brake.pull()).toBeGreaterThan(1); expect(a.brake.pull()).toBe(0); g.step(120); expect(lever.rotation.x).toBeLessThan(x0 - 0.8); a.ladles.pour('slagcar', 'pour_s1'); until(g, () => press(g, 'press_1').phase === 'down');
    g.respawn(); expect(g.ctx.convoy.train).toBe(1); expect(c.aabb.min.y).toBeCloseTo(D, 2); expect(lever.rotation.x).toBeCloseTo(x0, 3); expect(a.brake.pulled).toBe(false); expect(a.ladles.patches.length).toBe(0); expect(a.ladles.list.every((l) => l.state === 'rest')).toBe(true); expect(g.ctx.convoy.get('foundry').collider('press_1').aabb.min.y).toBeCloseTo(D + 2.6, 2);
    const ev = []; for (const n of ['press:slam', 'ladle:pour']) g.ctx.events.on(n, () => ev.push(n)); g.step(600); expect(ev).toEqual([]); // nothing runs behind the curtain
  }, 60000);
  it('every car of the layout is covered by the art', () => { expect(CARS2.map((c) => c.id)).toEqual(['slagcar', 'foundry', 'casthouse', 'vesper']); });
});
