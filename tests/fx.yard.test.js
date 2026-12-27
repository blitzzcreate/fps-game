// Part three's effects in Node: every new name, what the yard's events set off, a world that stands still, and nothing left behind.
import { describe, it, expect } from 'vitest'; import { Object3D, Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js';
const ONE = 'wagon_crash explosion_tanker points_throw hook_impact arc_strike wire_fall relay_burst feeder_burst container_drop_dust gravel_puff impact_gravel impact_concrete lamp_die'.split(' '), RUN = 'wagon_dust live_arc sand_plume signal_flare wire_arc chain'.split(' ');
const finite = (a, n = a.length) => { for (let i = 0; i < n; i++) if (!Number.isFinite(a[i])) return false; return true; };
const YD = 0.6;
const yard = async () => { const g = await bootHeadless('fx', { models: false }); g.start(); const c = g.ctx; c.convoy.setTrain(3); c.environment.setBiome('yard', 0); g.step(5); const P = c.convoy.get('throat'), at = (x, y, z, Q = P) => Q.toWorld(new Vector3(x, y, z)); return { g, c, P, at, fx: c.fx, n: (name) => c.fx.list.filter((e) => e.on && e.name === name).length }; };
const count = (fx, tpl, list) => { let n = 0; const f = fx[list].emit; fx[list].emit = function (T, ...a) { if (tpl.includes(T)) n++; return f.call(this, T, ...a); }; return () => { const x = n; n = 0; return x; }; };
/** A wagon as the hazards module hands it out, rolling along `dir`. */
const wagon = (P, x, z, kind = 'box') => { const node = new Object3D(); node.position.set(x, YD, z); node.rotation.y = -Math.PI / 2; P.object3D.add(node); node.updateWorldMatrix(true, false); return { id: 1, platform: P.id, kind, track: 'a', node, pos: node.position, state: 'rolling', speed: 9 }; };

describe('fx, part three', () => {
  it('plays every name with only a position, with everything, and on a node', async () => {
    const { g, c, P, at, fx } = await yard(), pos = at(0, YD, 8), node = new Object3D(); P.object3D.add(node); node.position.set(0, YD, 8);
    const errs = await errorsDuring(async () => { for (const n of [...ONE, ...RUN]) { const a = fx.spawn(n, { pos: pos.clone() }), b = fx.spawn(n, { pos: pos.clone(), normal: new Vector3(0, 1, 0), dir: new Vector3(1, 0, 0), to: at(4, 1, 2), scale: 1.4, platform: 'throat', color: 0xff2200, radius: 2, width: 2, length: 6, life: 0.6 }), d = fx.spawn(n, { node }); for (const h of [a, b, d]) expect(typeof h.stop, n).toBe('function'); g.step(8); b.set({ scale: 0.7, pos: pos.clone(), rate: 0.4 }); d.set({}); g.step(8); expect(finite(fx.puffs.ib.array, fx.puffs.live * 20), n).toBe(true); expect(finite(fx.lines.ib.array, fx.lines.n * 16), n).toBe(true); expect(finite(fx.sparks.ib.array), n).toBe(true); a.stop(); b.stop(); d.stop(); expect(a.alive || b.alive || d.alive, n).toBe(false); g.step(30); } });
    expect(errs).toEqual([]); g.step(2400); expect(fx.list.length).toBe(0); expect(fx.beams.size + fx.chains.list.length + fx.arcs.live + fx.queue.length + fx.puffs.n + fx.debris.live).toBe(0); expect(fx.lights.slots.every((s) => !s.on)).toBe(true); expect(fx.floors.slots.filter((s) => s.id).map((s) => [s.type, s.t, s.life])).toEqual([]); expect(fx.trails.list.some((t) => t.open)).toBe(false); expect(fx.lights.slots.length).toBe(5);
  });

  it('draws a road along its points, with mitred joints, and follows the points when they are thrown', async () => {
    const { g, c, at, fx } = await yard(), path = [at(-17, YD, 3), at(-5, YD, 3), at(0, YD, 1.6), at(5, YD, -2.5)], h = fx.spawn('telegraph_strip', { path, from: path[0], to: path[3], width: 3, time: 1, platform: 'throat' }); g.step(3); g.draw(); const A = fx.tele.ib.array; expect(fx.tele.n).toBe(3);
    for (let i = 0; i < 3; i++) { expect(A[i * 16 + 11]).toBe(4); expect(A[i * 16 + 3]).toBeCloseTo(1.5); if (i) { expect(A[i * 16 + 8]).toBeCloseTo(A[(i - 1) * 16 + 9], 5); expect(A[i * 16 + 7]).toBeGreaterThan(A[(i - 1) * 16 + 7]); } } expect(A[10]).toBeCloseTo(path.reduce((a, p, i) => a + (i ? p.distanceTo(path[i - 1]) : 0), 0), 3); expect(finite(A, 48)).toBe(true);
    const t = [...fx.teles][0].t; h.set({ points: [path[0], path[1], at(17, YD, 3)] }); g.step(1); g.draw(); expect(fx.tele.n).toBe(2); expect(A[16 + 4]).toBeCloseTo(at(17, 0, 3).x, 2); expect([...fx.teles][0].t).toBeGreaterThan(t); g.step(90); g.draw(); expect(h.alive).toBe(false); expect(fx.teles.size).toBe(0); fx.spawn('telegraph_strip', { points: path, time: 1 }); g.step(2); g.draw(); expect(fx.tele.n).toBe(3); fx.reset(); expect(fx.tele.n).toBe(0);
  });

  it('marks the road of a wagon only when nobody else has, and moves the mark with the points', async () => {
    const { g, c, P, at, fx } = await yard(), warn = () => c.events.emit('wagon:warn', { wagon: null, platform: 'throat', track: 'a', route: 'a_main', time: 1.6 }); warn(); g.step(6); expect(fx.teles.size).toBe(1); const T = [...fx.teles][0], end = () => P.toLocal(T.path.w[T.path.n - 1], new Vector3()); expect(end().x).toBeCloseTo(17, 1);
    c.convoyArt.points = { state: () => 1 }; c.events.emit('points:throw', { platform: 'throat', id: 'pa', state: 1, by: 'player' }); g.step(3); expect(end().z).toBeCloseTo(-16, 1); g.step(120); expect(fx.teles.size).toBe(0);
    fx.spawn('telegraph_strip', { path: [at(-17, YD, 3), at(-5, YD, 3), at(17, YD, 3)], width: 3, time: 1.6, platform: P }); warn(); g.step(6); expect(fx.teles.size).toBe(1);
  });

  it('throws ballast from a rolling wagon, sparks in a bend, nothing when it stands', async () => {
    const { g, c, P, at, fx, n } = await yard(), w = wagon(P, -12, 3), sparks = count(fx, [fx.K.flange], 'sparks'), dust = count(fx, [fx.T.dust, fx.T.hang], 'puffs'); c.player.teleport(at(0, YD, 8)); g.step(5); c.events.emit('wagon:roll', { wagon: w }); c.events.emit('wagon:roll', { wagon: w }); expect(n('wagon_dust')).toBe(1); g.step(30); expect(dust()).toBe(0);
    for (let i = 0; i < 60; i++) { w.node.position.x += 0.15; g.step(1); } const straight = sparks(); expect(dust()).toBeGreaterThan(10); expect(straight).toBeGreaterThan(0); for (let i = 0; i < 60; i++) { const a = i / 60; w.node.position.x += 0.15 * Math.cos(a); w.node.position.z -= 0.15 * Math.sin(a); g.step(1); } expect(sparks()).toBeGreaterThan(straight * 1.8);
    c.events.emit('wagon:gone', { wagon: w }); expect(n('wagon_dust')).toBe(0);
  });

  it('breaks a wagon up once, whichever event comes first, and burns a tank', async () => {
    const { g, c, P, fx, n } = await yard(), spawned = [], spawn = fx.spawn, tick = () => g.step(4), fire = count(fx, [fx.T.blast], 'puffs'); fx.spawn = (name, o) => { spawned.push(name); return spawn(name, o); }; const w = wagon(P, 9.5, -14.4), t = wagon(P, 0, 8, 'tank'); c.convoyArt.wagons = { list: [w, t] }; const pw = w.node.getWorldPosition(new Vector3()), pt = t.node.getWorldPosition(new Vector3());
    c.combat.explode({ pos: pw.clone(), radius: 5, damage: 0, kind: 'medium', platform: P, source: 'wagon' }); c.events.emit('wagon:crash', { wagon: w, pos: pw.clone(), kind: 'medium' }); tick(); expect(spawned.filter((x) => x === 'wagon_crash').length).toBe(1); expect(fire()).toBe(0); expect(fx.debris.items.filter((i) => i.on && /plank|splinter/.test(i.kind)).length).toBeGreaterThan(12); g.step(60);
    c.combat.explode({ pos: pw.clone(), radius: 5, damage: 0, kind: 'medium', platform: P }); expect(fire()).toBeGreaterThan(3); // something else going off beside the wreck is itself
    c.events.emit('wagon:crash', { wagon: t, pos: pt.clone(), kind: 'large' }); c.combat.explode({ pos: pt.clone(), radius: 7, damage: 0, kind: 'large', platform: P, source: 'wagon' }); tick(); expect(spawned.filter((x) => x === 'explosion_tanker').length).toBe(1); expect(n('fire_patch')).toBeGreaterThan(2);
    fire(); c.combat.explode({ pos: P.toWorld(new Vector3(-10, YD, -20)), radius: 5, damage: 0, kind: 'barrel' }); expect(fire()).toBeGreaterThan(3); fx.spawn = spawn;
  });

  it('live rail warns, arcs and goes out, over the whole strip', async () => {
    const { g, c, fx, n } = await yard(), D = c.convoy.get('depot'), ev = (phase) => c.events.emit('live:phase', { platform: 'depot', name: 'live_1', phase }), arcs = count(fx, [fx.T.knot], 'puffs'); c.player.teleport(D.toWorld(new Vector3(0, YD, 14))); g.step(5); ev('off'); expect(n('live_arc')).toBe(0); ev('warn'); g.step(36); const quiet = arcs(); expect(n('live_arc')).toBe(1); expect(fx.floors.slots.some((s) => s.id)).toBe(false);
    ev('on'); g.step(36); expect(n('live_arc')).toBe(1); const e = fx.list.find((x) => x.name === 'live_arc'); expect(e.len).toBeCloseTo(13.2, 1); expect(e.width).toBeCloseTo(2.2, 1); expect(Math.abs(e.dir.x)).toBeCloseTo(1, 3); expect(arcs()).toBeGreaterThan(quiet * 3); expect(fx.arcs.live).toBeGreaterThan(2); expect(fx.floors.slots.filter((s) => s.id && s.type === 5).length).toBe(1);
    for (const s of fx.arcs.slots) if (s.on) for (const p of [s.a, s.b]) { expect(p.x).toBeGreaterThan(-4.5); expect(p.x).toBeLessThan(9.3); expect(p.z).toBeGreaterThan(9.4); expect(p.z).toBeLessThan(12); } ev('off'); g.step(20); expect(n('live_arc') + fx.arcs.live).toBe(0); expect(fx.floors.slots.some((s) => s.id)).toBe(false);
  });

  it('hangs a chain, pulls it tight, lets it fall and breaks it', async () => {
    const { g, c, P, at, fx } = await yard(), a = new Object3D(), b = new Object3D(); P.object3D.add(a, b); a.position.set(-5, 2, 8); b.position.set(5, 2, 8); const M = fx.debris.meshes.link, low = () => { let y = 99; for (let i = 0; i < M.count; i++) y = Math.min(y, M.instanceMatrix.array[i * 16 + 13]); return y; };
    const h = fx.spawn('chain', { node: a, to: b, slack: 0.5 }); g.step(20); g.draw(); expect(M.count).toBeGreaterThan(50); expect(low()).toBeLessThan(1.6); expect(low()).toBeGreaterThan(YD); h.set({ sag: 0.12 }); g.step(10); g.draw(); expect(low()).toBeCloseTo(2 - 1.2, 1); h.set({ sag: 0 }); g.step(60); g.draw(); expect(low()).toBeGreaterThan(1.9); b.position.z = 2; g.step(1); g.draw(); expect(M.instanceMatrix.array[(M.count - 1) * 16 + 14]).toBeCloseTo(at(0, 0, 2).z, 0);
    h.stop(); expect(h.alive).toBe(false); g.step(70); expect(fx.chains.list.length).toBe(0); const k = fx.spawn('chain', { node: a, to: b }); g.step(3); a.removeFromParent(); g.step(2); expect(k.alive).toBe(false); g.step(70); expect(fx.chains.list.length).toBe(0);
    const p = c.player.body.pos.clone().setY(c.player.body.pos.y + 1), s = fx.spawn('chain', { from: at(0, 2, 0), to: p }); g.step(3); c.events.emit('player:tether', { on: false, reason: 'dash' }); expect(s.alive).toBe(false); expect(fx.debris.items.some((i) => i.on && i.kind === 'link')).toBe(true); s.set({ slack: 1 }); s.stop();
    for (let i = 0; i < 4; i++) fx.spawn('chain', { from: at(-14, 3, 20), to: at(14, 3, -20) }); g.step(2); g.draw(); expect(M.count).toBeLessThanOrEqual(380); fx.reset(); expect(fx.chains.list.length).toBe(0);
  });

  it('answers Dispatch, without doubling what the tower places itself', async () => {
    const { g, c, fx } = await yard(), P = c.convoy.get('tower'), pos = P.toWorld(new Vector3(18.3, 2, 10.5)), names = [], spawn = fx.spawn; fx.spawn = (n, o) => { names.push(n); return spawn(n, o); }; const seen = (n) => names.filter((x) => x === n).length;
    const errs = await errorsDuring(async () => {
      c.events.emit('dispatch:part', { name: 'relay_1', pos: pos.clone() }); g.step(4); expect(seen('relay_burst')).toBe(1); g.step(60); fx.spawn('relay_burst', { pos: pos.clone(), platform: P }); c.events.emit('dispatch:part', { name: 'relay_1', pos: pos.clone() }); g.step(4); expect(seen('relay_burst')).toBe(2); c.events.emit('dispatch:part', { name: 'feeder_l2', pos: pos.clone() }); g.step(4); expect(seen('feeder_burst')).toBe(1);
      const v = count(fx, [fx.K.violet], 'sparks'); g.step(120); v(); c.dispatch.center = P.toWorld(new Vector3(0, 14, -30)); c.events.emit('dispatch:hurt', { zone: 'core', amount: 60, point: c.dispatch.center.clone() }); expect(v()).toBeGreaterThan(5); for (const name of ['shutter_1', 'crane', 'core_1', 'cabin', undefined]) c.events.emit('dispatch:part', { name, pos: pos.clone() }); c.events.emit('dispatch:stagger', { on: true }); c.events.emit('dispatch:stagger', {}); g.step(60);
      c.events.emit('dispatch:dying', { pos: c.dispatch.center.clone() }); g.step(300); expect(v()).toBeGreaterThan(80); g.step(320); c.events.emit('dispatch:dead', {}); g.step(30); expect(fx.puffs.n).toBeLessThan(1600); for (const n of ['start', 'phase', 'attack', 'hurt', 'part', 'stagger', 'dying', 'dead']) c.events.emit(`dispatch:${n}`, {}); g.step(5);
    }); expect(errs).toEqual([]); fx.reset(); expect(fx.list.length + fx.queue.length + fx.arcs.live).toBe(0); fx.spawn = spawn;
  });

  it('takes the other events of the yard with and without their fields', async () => {
    const { g, c, P, at, fx, n } = await yard(), errs = await errorsDuring(async () => {
      for (const e of ['wagon:warn', 'wagon:roll', 'wagon:hit', 'wagon:crash', 'wagon:gone', 'wagon:halt', 'points:throw', 'live:phase', 'matins:depart', 'matins:derail', 'player:tether']) { c.events.emit(e, {}); g.step(3); } const w = wagon(P, 0, 3); c.events.emit('wagon:hit', { wagon: w, target: {}, enemy: {}, pos: at(0, 1, 3) }); c.events.emit('wagon:halt', { wagon: w, doors: [at(1, 1, 3), at(-1, 1, 3)] }); c.events.emit('points:throw', { platform: 'throat', id: 'pa', state: 1 }); g.step(3); expect(fx.recent('points_throw', at(-5, YD, 3), 0.5)).toBe(true);
      const m = new Object3D(); c.scene.add(m); c.convoyArt.matins = { node: m }; c.events.emit('matins:depart', {}); g.step(200); c.events.emit('matins:derail', { pos: new Vector3(52, 0, 200) }); expect(n('sand_plume')).toBe(1); g.step(300); expect(fx.puffs.n).toBeGreaterThan(40); g.step(2000); expect(n('sand_plume')).toBe(0);
      for (const type of ['pointsman', 'coupler']) { const root = new Object3D(); root.position.copy(at(0, YD, 5)); c.scene.add(root); const enemy = { type, root, alive: true, platform: P }; for (const kind of ['lever', 'baton', 'hook']) c.events.emit('enemy:telegraph', { enemy, kind, time: 0.4 }); c.events.emit('enemy:fire', { enemy, weapon: 'x', muzzle: at(0, 1.6, 5), dir: new Vector3(0, 0, -1) }); c.events.emit('enemy:fire', { enemy }); g.step(30); c.events.emit('enemy:death', { enemy, type, pos: root.position.clone(), platform: P }); g.step(30); } expect(fx.debris.items.some((i) => i.on && i.kind === 'link')).toBe(true);
      const v = fx.view.puffs.n; c.events.emit('player:damage', { amount: 22, info: { type: 'shock' }, health: 50 }); expect(fx.view.puffs.n).toBeGreaterThan(v); for (let i = 0; i < 90; i++) { c.events.emit('player:damage', { amount: 0.5, info: { type: 'shock' }, health: 50 }); g.step(1); } expect(fx.view.puffs.n).toBeLessThan(75);
    }); expect(errs).toEqual([]);
  });

  it('nothing is swept away: smoke, dust, brass and wreckage stay where they fell', async () => {
    const { g, c, P, at, fx } = await yard(); expect(fx.still).toBe(true); expect(fx.wind.length()).toBeLessThanOrEqual(3.001); const pos = at(0, YD + 0.1, 8); fx.spawn('dust_land', { pos, scale: 1.5 }); fx.spawn('explosion_medium', { pos }); fx.spawn('casing_kestrel', { pos: at(0, 2, 8), dir: new Vector3(1, 0, 0) }); g.step(60); const S = 44, d = fx.puffs.d; let far = 0; for (let i = 0; i < fx.puffs.n; i++) far = Math.max(far, Math.abs(d[i * S + 2] - pos.z)); expect(far).toBeLessThan(14); expect(fx.puffs.n).toBeGreaterThan(10);
    g.step(90); for (const i of fx.debris.items) if (i.on) expect(Math.abs(i.p.z - pos.z)).toBeLessThan(30); const lie = fx.casings.items.brass[0]; expect(lie.plat).toBe(P); expect(Math.abs(lie.p.z - pos.z)).toBeLessThan(3); expect(fx.casings.total).toBe(1);
    // dust comes down again: after a while its cloud is lower than the gust that made it would have taken it on the train
    fx.reset(); fx.E.reset(); fx.E.floor = YD; const o = fx.puffs.emit(fx.T.dust, pos.x, 4, pos.z, 0, 0, 0, fx.E, 1); expect(fx.puffs.d[o + 27]).toBeLessThan(0); g.step(60); expect(fx.puffs.d[1]).toBeLessThan(4.05); expect(fx.puffs.n).toBe(1);
  });

  it('ballast under the boots: grey, with stones; and the salt comes back', async () => {
    const { g, c, P, at, fx } = await yard(), T = fx.T, tint = T.dust.tint[0]; expect(tint).toBeGreaterThan(0.15); expect(tint).toBeLessThan(0.55); const grit = count(fx, [T.grit], 'puffs'), hot = count(fx, [fx.K.metal, fx.K.fine], 'sparks'), stones = () => fx.debris.items.filter((i) => i.on && i.kind === 'stone').length, pos = at(0, YD, 8); fx.debris.clear();
    for (let i = 0; i < 12; i++) c.events.emit('player:step', { pos: pos.clone(), speed: 8, surface: 'gravel', platform: P }); expect(grit()).toBeGreaterThan(5); c.events.emit('player:land', { pos: pos.clone(), speed: 12, surface: 'gravel' }); expect(grit()).toBeGreaterThan(0); const b = c.player.body; c.player.teleport(pos.clone()); g.step(20); expect(b.grounded).toBe(true); hot(); grit(); c.player.update = () => {}; b.vel.set(0, 0, -8); c.events.emit('player:slide', { on: true, surface: 'gravel', pos: pos.clone(), dir: new Vector3(0, 0, -1) }); g.step(40); expect(grit()).toBeGreaterThan(4); expect(stones()).toBeGreaterThan(1); expect(hot()).toBe(0); c.events.emit('player:slide', { on: false });
    c.combat.hitscan({ origin: at(0, 3, 8), dir: new Vector3(0, -1, 0.1).normalize(), damage: 1, team: 'player', weapon: 'kestrel' }); expect(grit()).toBeGreaterThan(1);
    c.environment.setBiome('salt', 0); c.convoy.setTrain(1); c.convoy.speed = 26; g.step(5); expect(T.dust.tint[0]).toBeCloseTo(0.86, 5); expect(fx.still).toBe(false); expect(fx.yard).toBe(0); c.environment.setBiome('char', 0); g.step(3); expect(T.dust.tint[0]).toBeLessThan(0.12); c.environment.setBiome('salt', 0); g.step(3); fx.reset();
  });

  it('keeps its lights, pools and meshes: a busy yard adds none', async () => {
    const { g, c, P, at, fx } = await yard(); let meshes = 0; c.scene.traverse(() => meshes++); const w = [0, 1, 2].map((i) => wagon(P, -10, 3 + i)); meshes += 3; for (const x of w) c.events.emit('wagon:roll', { wagon: x });
    for (let i = 0; i < 240; i++) { for (const x of w) x.node.position.x += 0.1; if (i % 60 === 0) { fx.spawn('explosion_tanker', { pos: at(4, 1, 0), platform: P }); fx.spawn('wagon_crash', { pos: at(9, 1, -14), platform: P }); fx.spawn('arc_strike', { pos: at(0, YD, 8), radius: 2.5, platform: P }); } g.step(1); g.draw(); } expect(fx.puffs.n).toBeLessThanOrEqual(1600); expect(fx.lines.n).toBeLessThan(560); expect(fx.debris.live).toBeLessThanOrEqual(260); let after = 0; c.scene.traverse(() => after++); expect(after).toBe(meshes); expect(fx.lights.slots.length).toBe(5);
  });
});
