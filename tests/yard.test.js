// The yard's hazards (train 3): points, rolling wagons, live rail.
import { describe, it, expect } from 'vitest'; import { Vector3 } from 'three'; import { bootHeadless, errorsDuring } from './helpers.js'; import { YD, CARS3, TRACK_HALF } from '../src/world/layout.js'; import { Road } from '../src/convoy/yard/path.js';
const boot = async (real = 'convoy', models = false) => { const g = await bootHeadless(real, { models }); start(g); return g; };
const start = (g) => { g.start(); g.ctx.convoy.setTrain(3); };
const put = (g, id, x, z, y = YD + 0.02) => g.ctx.player.teleport(g.ctx.convoy.get(id).toWorld(new Vector3(x, y, z)));
const feet = (g, id) => g.ctx.convoy.get(id).toLocal(g.ctx.player.body.pos);
const until = (g, fn, max = 1200) => { let i = 0; while (!fn() && i++ < max) g.step(1); expect(i, 'never happened').toBeLessThan(max); return i; };
const log = (g, ...names) => { const out = []; for (const n of names) g.ctx.events.on(n, (e) => out.push({ n, ...e })); return out; };
const onRoad = (id, x, z) => { const def = CARS3.find((c) => c.id === id); let m = Infinity; for (const t of def.tracks) m = Math.min(m, new Road(t.pts).nearest(x, z).d); return m; };

describe('the yard', () => {
  it('boots with and without models, and does nothing off stage', async () => {
    for (const models of [false, true]) { const errs = await errorsDuring(async () => { const g = await boot('convoy,enemies,player', models), a = g.ctx.convoyArt; for (const id of ['sorting', 'tower']) a.wagons.setActive(id, true); a.live.setActive('depot', true); g.step(900); expect(a.wagons.list.length).toBeGreaterThan(0); g.ctx.convoy.setTrain(1); expect(a.wagons.list.length).toBe(0); expect(a.wagons.send('sorting', 'b')).toBe(null); g.step(120); expect(a.live.state('depot', 'live_1').phase).toBe('off'); g.respawn(); g.step(60); }); expect(errs).toEqual([]); }
  }, 120000);
  it('the points decide the road', async () => {
    const g = await boot(), a = g.ctx.convoyArt, ev = log(g, 'wagon:gone', 'wagon:crash', 'points:throw'); expect(a.points.list.map((p) => p.id)).toEqual(['pa', 'pb', 'pc', 'pd', 'pe', 'pg', 'ph', 'pj']);
    let w = a.wagons.send('sorting', 'b', { warn: 0.5 }); expect(w.route).toBe('b_main'); until(g, () => w.state === 'gone'); expect(ev.some((e) => e.n === 'wagon:crash')).toBe(false); expect(w.pos.x).toBeGreaterThan(17);
    expect(a.points.set('sorting', 'pb', 1)).toBe(true); expect(ev.at(-1)).toMatchObject({ platform: 'sorting', id: 'pb', state: 1, by: 'script' }); w = a.wagons.send('sorting', 'b', { warn: 0.5 }); expect(w.route).toBe('b_spur'); until(g, () => w.state === 'crashed'); expect(ev.at(-1).kind).toBe('medium');
    expect(w.pos.z).toBeCloseTo(7.9 + 3.4, 0); expect(w.collider.enabled).toBe(true); until(g, () => w.state === 'gone', 260); expect(w.collider.enabled).toBe(false);
  });
  it('a throw during the warning changes the route, a throw at the blades is refused', async () => {
    const g = await boot(), a = g.ctx.convoyArt, w = a.wagons.send('throat', 'a', { warn: 1 }); g.step(20); expect(a.points.toggle('throat', 'pa', 'player')).toBe(true); expect(w.route).toBe('a_spur'); expect(a.points.toggle('throat', 'pa', 'player')).toBe(false); // still moving
    until(g, () => w.state === 'rolling' && w.pos.x > -10); expect(a.points.toggle('throat', 'pa', 'player')).toBe(false); expect(a.points.set('throat', 'pa', 0)).toBe(false); expect(a.points.state('throat', 'pa')).toBe(1); until(g, () => w.state === 'crashed'); expect(a.points.toggle('throat', 'pa', 'enemy')).toBe(true);
    a.points.lock('throat', 'pa', true); g.step(30); expect(a.points.toggle('throat', 'pa', 'player')).toBe(false); expect(a.points.set('throat', 'pa', 1, 'script')).toBe(true);
  });
  it('a shot at the plate throws the points once per burst, from any side', async () => {
    const g = await boot(), a = g.ctx.convoyArt, P = g.ctx.convoy.get('sorting'), m = P.marker('lever_c').pos, aim = P.toWorld(new Vector3(m.x, m.y + 1.85, m.z)); g.step(2);
    for (const [x, z] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const s = a.points.state('sorting', 'pc'), o = aim.clone().add(new Vector3(x * 3, 0.3, z * 3)), dir = aim.clone().sub(o).normalize(); for (let i = 0; i < 8; i++) { g.ctx.combat.hitscan({ origin: o, dir, damage: 20, team: 'player' }); g.step(5); } expect(a.points.state('sorting', 'pc')).toBe(1 - s); g.step(40); }
    const s = a.points.state('sorting', 'pc'); g.ctx.combat.hitscan({ origin: aim.clone().add(new Vector3(0, 0, 3)), dir: new Vector3(0, 0, -1), damage: 20, team: 'enemy' }); g.step(40); expect(a.points.state('sorting', 'pc')).toBe(s);
  });
  it('E at the lever throws them', async () => {
    const g = await boot(), a = g.ctx.convoyArt; put(g, 'throat', -6.4, 8.2); g.step(10); g.ctx.player.pitch = -0.2; until(g, () => g.ctx.interact.current, 30); g.ctx.interact.current.onUse(); expect(a.points.state('throat', 'pa')).toBe(1); g.step(1); expect(g.ctx.interact.current).toBe(null);
  });
  it('the player is hit once and lands somewhere walkable, everywhere on every road', async () => {
    const g = await boot('convoy,player'), a = g.ctx.convoyArt, hits = log(g, 'wagon:hit'); let n = 0; const bad = [];
    for (const def of CARS3) for (const t of def.tracks) for (const route of t.enter ? [0] : [def.points.find((p) => p.routes.includes(t.id)).routes.indexOf(t.id)]) {
      const road = new Road(t.pts), enter = t.enter ? t.id : def.points.find((p) => p.routes.includes(t.id)).from, pt = def.points.find((p) => p.from === enter);
      for (let s = 3; s < road.length - (t.end === 'buffer' ? 0.6 : 3); s += 4.3) for (const off of [-1, 0, 1]) {
        const at = road.at(s), d = road.dir(s), x = at.x - d.z * off, z = at.z + d.x * off; if (Math.abs(x) > def.size[0] / 2 - 0.8) continue; start(g); a.points.set(def.id, pt.id, route); put(g, def.id, x, z); g.step(2); hits.length = 0; const w = a.wagons.send(def.id, enter, { kind: 'box', warn: 0 }); until(g, () => hits.length || w.state === 'crashed' || w.state === 'gone', 800); if (!hits.length) { /* brushed aside by the flank on a bend */ if (!off || g.ctx.player.health < 100 || g.ctx.physics.overlapsCapsule(g.ctx.player.body.pos, 0.34, 1.7, 0.04)) bad.push([t.id, s, off, 'missed']); continue; }
        const hp = g.ctx.player.health; expect(hp).toBeLessThan(60); g.step(70); n++; const p = g.ctx.player, f = feet(g, def.id); if (hits.length !== 1 || p.health < hp - 1 && w.state !== 'crashed' || !p.alive || !p.body.grounded || Math.abs(f.x) > def.size[0] / 2 || g.ctx.physics.overlapsCapsule(p.body.pos, 0.34, 1.7, 0.04) || onRoad(def.id, f.x, f.z) < 1.5) bad.push([t.id, +s.toFixed(1), off, hits.length, hp, p.health, f.x.toFixed(2), f.y.toFixed(2), f.z.toFixed(2), onRoad(def.id, f.x, f.z).toFixed(2)]);
      }
    } expect(n).toBeGreaterThan(150); expect(bad).toEqual([]);
  }, 240000);
  it('robots die, a bulwark loses 300 and staggers, and is pushed off the road', async () => {
    const g = await boot('convoy,enemies'), a = g.ctx.convoyArt, at = (x) => new Vector3(x, YD, 4); put(g, 'sorting', 0, 34); const d = g.ctx.enemies.spawn('drudge', { platform: 'sorting', pos: at(0), intro: 'stand' }), b = g.ctx.enemies.spawn('bulwark', { platform: 'sorting', pos: at(-8), intro: 'stand' }); g.step(5); d.stun = b.stun = 9; const hp = b.health, stag = []; const was = b.stagger.bind(b); b.stagger = (t) => { stag.push(t); was(t); };
    const hits = log(g, 'wagon:hit'), w = a.wagons.send('sorting', 'c', { warn: 0.2 }); until(g, () => w.state === 'gone'); expect(d.alive).toBe(false); expect(b.alive).toBe(true); expect(hp - b.health).toBeCloseTo(300, 0); expect(stag.length).toBeGreaterThan(0); expect(hits.length).toBe(2); expect(hits.map((h) => h.enemy)).toContain(b); expect(Math.abs(b.pos.z - 4)).toBeGreaterThan(1.5);
  });
  it('a tank wagon goes up after 120 damage from the player, and hurts everybody near it', async () => {
    const g = await boot('convoy,enemies'), a = g.ctx.convoyArt, booms = log(g, 'explosion', 'wagon:crash'); put(g, 'sorting', 0, 30); const e = g.ctx.enemies.spawn('drudge', { platform: 'sorting', pos: new Vector3(2, YD, 23.2), intro: 'stand' }); const w = a.wagons.send('sorting', 'b', { kind: 'tank', warn: 0 }); until(g, () => w.pos.x > 0); const hit = (n, team) => g.ctx.combat.hitscan({ origin: g.ctx.player.eyePos.clone(), dir: w.P.toWorld(w.pos.clone().setY(2.2)).sub(g.ctx.player.eyePos).normalize(), damage: n, team });
    hit(200, 'enemy'); expect(w.state).toBe('rolling'); hit(60, 'player'); expect(w.state).toBe('rolling'); hit(60, 'player'); expect(w.state).toBe('crashed'); expect(booms.find((b) => b.n === 'explosion')).toMatchObject({ kind: 'large', radius: 7 }); expect(booms.at(-1)).toMatchObject({ n: 'wagon:crash', kind: 'large' }); expect(g.ctx.player.health).toBeLessThan(100); expect(e.health).toBeLessThan(e.maxHealth); until(g, () => w.state === 'gone', 260);
  });
  it('a wagon has room everywhere on its road, corners included', async () => {
    const g = await boot(), a = g.ctx.convoyArt, bad = new Set(), n = new Vector3(), q = new Vector3();
    for (const def of CARS3) for (const t of def.tracks.filter((x) => x.enter)) for (const state of [0, 1]) { start(g); const pt = def.points.find((p) => p.from === t.id); a.points.set(def.id, pt.id, state); const P = g.ctx.convoy.get(def.id), w = a.wagons.send(def.id, t.id, { warn: 0 }), solids = P.colliders.filter((c) => c.solid && c.enabled && c !== w.collider && !['deck', 'yardwall', 'buffer', 'barrel', 'wagon'].includes(c.kind)); while (w.state !== 'crashed' && w.state !== 'gone') { g.step(3); for (const [x, z] of [[1, 1], [1, 0.5], [1, 0], [1, -0.5], [1, -1], [0, 1], [0, -1]]) for (const s of [1, -1]) { q.set(x * s * 1.5, 0, z * 3.2).applyQuaternion(w.collider.quat).add(w.pos); for (const y of [0.4, 1.5, 3]) { q.y = YD + y; for (const c of solids) if (c.distance(q, n) < 0) bad.add(`${t.id}${state} ${c.name}`); } } } }
    expect([...bad]).toEqual([]);
  }, 60000);
  it('a barrel on the road goes off', async () => { const g = await boot(), a = g.ctx.convoyArt, b = a.barrels.find((x) => x.platform.id === 'sorting'); const p = b.root.position.clone(); b.root.position.set(0, YD, 4); b.root.updateMatrixWorld(true); const w = a.wagons.send('sorting', 'c', { warn: 0 }); until(g, () => w.state === 'gone'); expect(b.state).toBe('gone'); b.root.position.copy(p); });
  it('a relay behind the buffer hears of it', async () => {
    const g = await boot(), a = g.ctx.convoyArt, got = [], ev = log(g, 'wagon:crash'); g.ctx.dispatch.onWagon = (o) => got.push(o); for (const [t, p, r] of [['g', 'pg', 'relay_1'], ['h', 'ph', 'relay_2'], ['j', 'pj', 'relay_3']]) { a.points.set('tower', p, 1); const w = a.wagons.send('tower', t, { warn: 0 }); until(g, () => w.state === 'crashed'); expect(got.at(-1).relay).toBe(r); expect(got.at(-1).wagon).toBe(w); expect(ev.at(-1).relay).toBe(r); }
  });
  it('a cargo wagon stops, opens, and rolls on', async () => {
    const g = await boot(), a = g.ctx.convoyArt, halt = log(g, 'wagon:halt'), w = a.wagons.send('tower', 'h', { warn: 0, cargo: { at: 20, hold: 3 } }); until(g, () => halt.length); expect(w.speed).toBe(0); expect(22 - w.pos.x).toBeCloseTo(20, 1); expect(halt[0].doors.length).toBe(2); for (const d of halt[0].doors) expect(g.ctx.physics.overlapsCapsule(d, 0.35, 1.8)).toBe(false); const x = w.pos.x; g.step(150); expect(w.pos.x).toBeCloseTo(x, 3); expect(a.wagons.eta('tower', 'h_main')).toBe(0); until(g, () => w.state === 'gone'); expect(halt.length).toBe(1);
  });
  it('lanes and eta are what the robots need', async () => {
    const g = await boot(), a = g.ctx.convoyArt; expect(a.wagons.eta('sorting', 'c')).toBe(Infinity); expect(a.wagons.lanes('sorting')).toEqual([]); const w = a.wagons.send('sorting', 'c', { warn: 3 }); expect(a.wagons.lanes('sorting')).toEqual([]); g.step(1); const eta = a.wagons.eta('sorting', 'c_main'); expect(a.wagons.eta('sorting', 'c_spur')).toBe(Infinity); expect(eta).toBeGreaterThan(3); until(g, () => a.wagons.eta('sorting', 'c') === 0); const lanes = a.wagons.lanes('sorting'); expect(lanes.length).toBeGreaterThan(0); for (const l of lanes) { expect(l.a.z).toBeCloseTo(4, 3); expect(['c', 'c_main']).toContain(l.track); } a.points.set('sorting', 'pc', 1); g.step(1); if (w.route === 'c_spur') expect(a.wagons.eta('sorting', 'c_spur')).toBeLessThan(eta);
  });
  it('gives the same result at any step size', async () => {
    const run = async (dt) => { const g = await boot(), a = g.ctx.convoyArt, ev = log(g, 'wagon:warn', 'wagon:gone'); a.points.set('sorting', 'pc', 1); g.ctx.rng.s = 77; a.wagons.setActive('sorting', true); g.step(Math.round(40 / dt), dt); return ev.filter((e) => e.n === 'wagon:warn').map((e) => `${e.track}${e.wagon.kind}`).join() + '|' + a.wagons.list.map((w) => w.pos.toArray().map((v) => v.toFixed(2))).join(); }; const one = await run(1 / 60); expect(one.length).toBeGreaterThan(10); expect(await run(1 / 30)).toBe(one); expect(await run(1 / 120)).toBe(one);
  }, 60000);
  it('live rail: off, warning, on, and what it does to feet', async () => {
    const g = await boot(), a = g.ctx.convoyArt, ph = log(g, 'live:phase'), hurt = log(g, 'player:damage'), z = a.live.zones('depot')[1]; put(g, 'depot', 2, -1.8); g.step(120); expect(ph.length).toBe(0); a.live.setActive('depot', true); g.ctx.player.maxHealth = g.ctx.player.health = 500; until(g, () => z.phase === 'warn'); expect(hurt.length).toBe(0); expect(until(g, () => z.phase === 'on') / 60).toBeCloseTo(0.6, 1); g.step(1); expect(hurt[0].amount).toBe(22); expect(hurt[0].info).toMatchObject({ weapon: 'live', type: 'shock' });
    expect(until(g, () => z.phase === 'off') / 60).toBeCloseTo(1.4, 1); expect(500 - g.ctx.player.health).toBeCloseTo(22 + 37.5, 0); const h = g.ctx.player.health; g.step(100); expect(g.ctx.player.health).toBe(h); put(g, 'depot', 2, -6); g.step(400); expect(g.ctx.player.health).toBe(h); expect(new Set(ph.filter((e) => e.phase === 'on').map((e) => e.name)).size).toBe(4); a.live.setActive('depot', false); expect(a.live.zones('depot').every((q) => q.phase === 'off')).toBe(true);
  });
  it('live rail kills a robot that stays on it', async () => { const g = await boot('convoy,enemies'), a = g.ctx.convoyArt; put(g, 'depot', 0, 23); const e = g.ctx.enemies.spawn('drudge', { platform: 'depot', pos: new Vector3(4, YD, -1.8), intro: 'stand' }); a.live.setActive('depot', true); for (let i = 0; i < 400 && e.alive; i++) { e.stun = 1; e.pos.set(4, YD, -1.8); g.step(1); } expect(e.alive).toBe(false); });
  it('a reset puts everything back', async () => {
    const g = await boot(), a = g.ctx.convoyArt; a.points.set('sorting', 'pb', 1); a.points.lock('sorting', 'pb'); a.wagons.setActive('sorting', true); a.live.setActive('depot', true); g.step(300); a.wagons.send('sorting', 'd', { kind: 'tank', warn: 0 }); g.step(60); start(g); expect(a.points.get('sorting', 'pb')).toMatchObject({ state: 0, locked: false }); expect(a.wagons.list.length).toBe(0); g.step(900); expect(a.wagons.list.length).toBe(0); expect(a.live.state('depot', 'live_1')).toEqual({ phase: 'off', t: 0 }); for (const c of g.ctx.convoy.get('sorting').colliders) if (c.kind === 'wagon') expect(c.enabled).toBe(false);
  });
  it('takes 500 random orders without an error or a leak', async () => {
    const errs = await errorsDuring(async () => {
      const g = await boot('convoy,enemies', true), a = g.ctx.convoyArt, rng = g.ctx.rng, all = CARS3.flatMap((c) => c.tracks.filter((t) => t.enter).map((t) => [c.id, t.id])); g.step(5); const t0 = g.ctx.combat.targets.size, kids = () => { let n = 0; g.ctx.scene.traverse(() => n++); return n; }; let sent = 0; g.ctx.player.god = true; put(g, 'throat', 0, 21);
      for (let i = 0; i < 500; i++) { const [id, t] = rng.pick(all); if (a.wagons.send(id, t, { kind: rng.pick(['box', 'tank', 'hopper', 'flat']), speed: rng.range(5, 16), warn: rng.range(0, 1.6), cargo: rng.chance(0.2) ? rng.range(0, 40) : null })) sent++; const p = rng.pick(a.points.list); a.points.toggle(p.platform, p.id, rng.pick(['enemy', 'player', 'script'])); g.step(rng.int(1, 40)); expect(a.wagons.list.length).toBeLessThanOrEqual(14); }
      expect(sent).toBeGreaterThan(200); g.step(1500); expect(a.wagons.list.length).toBe(0); expect(g.ctx.combat.targets.size).toBe(t0); const n1 = kids(); for (let i = 0; i < 20; i++) { const [id, t] = all[i % all.length]; a.wagons.send(id, t, { warn: 0 }); g.step(60); } g.step(900); expect(kids()).toBeLessThanOrEqual(n1);
    }); expect(errs).toEqual([]);
  }, 120000);
});
