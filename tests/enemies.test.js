// Robots: spawning, navigation, fairness, damage and book-keeping, all in Node with the real models.
import { describe, it, expect, beforeAll } from 'vitest'; import { Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js'; import { CLASSES, Nav } from '../src/enemies/nav.js'; import { TOKENS } from '../src/enemies/types.js';

const kindOf = (m) => (m.type === 'climb' ? 'skitter' : m.type === 'air' ? 'wasp' : /heavy/.test(m.name) ? 'bulwark' : /sniper/.test(m.name) ? 'lancer' : 'drudge');
const VESPER = ['slagcar', 'foundry', 'casthouse'], YARD = ['throat', 'sorting', 'depot', 'tower'];
/** Where the player waits on each vehicle. */
const STAND = { tail: 'cp_tail_mid', refinery: 'cp_refinery_mid', crane: 'cp_crane_mid', gundeck: 'cp_boss', outrider_a: 'land', outrider_b: 'land', outrider_c: 'land', slagcar: 'cp_slagcar_mid', foundry: 'cp_foundry_mid', casthouse: 'cp_auditor', vesper: 'cp_vesper', throat: 'cp_throat_mid', sorting: 'cp_sorting_mid', depot: 'cp_depot_mid', tower: 'cp_dispatch' };
let g, E, S;
const fresh = (platform, at = STAND[platform], seed = 7) => { g.start(); if (VESPER.includes(platform) || platform === 'vesper') g.ctx.convoy.setTrain(2); if (YARD.includes(platform)) g.ctx.convoy.setTrain(3); E.clear(); g.ctx.rng.s = seed; for (const [p, n] of [['refinery', 'shutter_1'], ['crane', 'blast_door'], ['slagcar', 'blast_door'], ['throat', 'gate'], ['sorting', 'gate'], ['depot', 'shed_door']]) { const c = g.ctx.convoy.get(p).collider(n); if (c) c.enabled = false; } g.teleport(platform, at); g.step(5); return g.ctx.convoy.get(platform); };
const immortal = () => { const p = g.ctx.player; p.health = 1e9; p.alive = p.target.alive = true; };
const shoot = (r, o = {}) => g.ctx.combat.damage(r.target, { amount: 20, point: r.centre(new Vector3()), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: 'body', weapon: 'kestrel', team: 'player', type: 'bullet', impulse: 1, ...o });
const finite = (r) => { for (const n of r.rig.list) for (const v of n.matrixWorld.elements) if (!Number.isFinite(v)) return false; return true; };

beforeAll(async () => { g = await bootHeadless('enemies'); E = g.ctx.enemies; S = E.system; }, 60000);

describe('models', () => {
  it('every robot has its model, inside its triangle budget and with one robot material', () => {
    const budget = { drudge: 14500, skitter: 9000, bulwark: 15000, wasp: 5000, lancer: 9500, stoker: 18000, thumper: 14000, mender: 6000, pointsman: 9500, coupler: 20000 }; for (const t in budget) { const b = S.rigs._base(t); expect(b.isModel, t).toBe(true); const tris = b.skinned.reduce((n, m) => n + m.geometry.index.count / 3, 0); expect(tris, t).toBeLessThan(budget[t]); expect(b.skinned.length, `${t} draw calls`).toBeLessThanOrEqual(2); }
  });
});

describe('spawning', () => {
  for (const id of Object.keys(STAND).filter((k) => k !== 'vesper')) it(`${id}: every marker can be used and leads to the player`, () => {
    const P = fresh(id); immortal(); const marks = [...P.markers.values()].filter((m) => ['enemy', 'climb', 'air'].includes(m.type)); expect(marks.length).toBeGreaterThan(0);
    for (const m of marks) {
      E.clear(); const type = kindOf(m), r = E.spawn(type, { platform: id, marker: m.name, tag: 't' }); expect(E.count('t')).toBe(1); let n = 0; while (r.mode !== 'live' && n++ < 400) g.step(1); expect(r.mode, `${m.name} arrives`).toBe('live'); expect(finite(r), m.name).toBe(true); if (type === 'wasp') continue;
      const nav = S.nav(P), key = r.cls, at = nav.nearest(key, r.pos.x, r.pos.y, r.pos.z, 0.8); expect(at, `${m.name} stands on the grid`).toBeGreaterThanOrEqual(0);
      // Tower tops, container roofs and cab roofs are look-outs without a way down; everything else must connect to the player.
      const f = r.T.feet, ok = nav.path(key, r.pos.x, r.pos.y, r.pos.z, f.x, f.y, f.z, r.path); let area = 0; const c = nav.comp[key][at]; for (let i = 0; i < nav.N; i++) if (nav.comp[key][i] === c) area++; if (!ok) expect(area, `${m.name} has no way to the player`).toBeLessThan(key === 'heavy' ? 1e9 : 40);
    }
  });
  it('drops, climbs and stands for every type', () => {
    const P = fresh('gundeck'); immortal(); for (const type of ['drudge', 'skitter', 'bulwark', 'lancer', 'stoker', 'thumper', 'pointsman', 'coupler']) for (const intro of ['stand', 'drop', 'climb']) { E.clear(); const r = E.spawn(type, { platform: P, marker: intro === 'climb' ? 'gun_skit_1' : 'gun_1', intro }); let n = 0; while (r.mode !== 'live' && n++ < 500) { g.step(1); expect(finite(r), `${type} ${intro}`).toBe(true); } expect(r.mode, `${type} ${intro}`).toBe('live'); expect(Math.abs(r.pos.y - 7), `${type} ${intro}`).toBeLessThan(0.05); expect(Math.abs(r.pos.x)).toBeLessThan(8); }
  });
  it('counts by tag from the moment of the call, honours delays, and accepts plain positions', () => {
    fresh('gundeck'); const seen = []; const off = g.ctx.events.on('enemy:spawn', (e) => seen.push(e.enemy)); const a = E.spawn('drudge', { platform: 'gundeck', marker: 'gun_1', tag: 'a', delay: 0.5 }), b = E.spawn('skitter', { platform: 'gundeck', pos: new Vector3(-3, 7, -8), ry: 1, tag: 'b' }); expect(E.count()).toBe(2); expect(E.count('a')).toBe(1); g.step(5); expect(seen).toEqual([b]); expect(a.root.parent).toBe(null); g.step(40); expect(seen).toEqual([b, a]);
    E.killAll('a'); expect(E.count('a')).toBe(0); expect(E.count('b')).toBe(1); E.clear(); expect(E.alive.length).toBe(0); expect(E.list.length).toBe(0); off(); expect(E.spawn('teapot', { platform: 'tail', marker: 'tail_b_1' })).toBe(null);
  });
});

const FLY = ['wasp', 'mender'];
describe('a minute of fighting', () => {
  const CAST = ['drudge', 'drudge', 'drudge', 'skitter', 'skitter', 'lancer', 'drudge', 'skitter', 'bulwark', 'drudge', 'wasp', 'lancer', 'skitter', 'wasp'], DAY = ['drudge', 'pointsman', 'coupler', 'skitter', 'pointsman', 'stoker', 'bulwark', 'thumper', 'wasp', 'mender', 'lancer', 'coupler', 'drudge', 'pointsman'], NIGHT = ['drudge', 'stoker', 'drudge', 'skitter', 'thumper', 'mender', 'drudge', 'stoker', 'bulwark', 'skitter', 'wasp', 'lancer', 'thumper', 'mender'];
  for (const id of ['tail', 'refinery', 'crane', 'gundeck', ...VESPER, ...YARD]) it(`${id}: 14 robots stay on the deck, out of walls and within their tokens`, async () => {
    const errs = await errorsDuring(() => {
      const P = fresh(id), nav = S.nav(P), marks = [...P.markers.values()].filter((m) => m.type === 'enemy' && (P.size[1] === m.p[1] || m.p[1] > P.size[1])), D = S.director; (YARD.includes(id) ? DAY : VESPER.includes(id) ? NIGHT : CAST).forEach((t, i) => E.spawn(t, FLY.includes(t) ? { platform: id, pos: new Vector3(i % 2 ? 11 : -11, 12, i - 6), intro: 'fly' } : { platform: id, marker: marks[i % marks.length].name, intro: i % 3 ? 'stand' : 'drop', delay: i * 0.05 })); const spots = [...P.markers.values()].filter((m) => ['checkpoint', 'enemy', 'ammo'].includes(m.type)); let moved = 0; const last = new Map(), q = new Vector3();
      for (let i = 0; i < 3600; i++) {
        immortal(); if (i % 420 === 400) g.teleport(id, spots[(i / 7) % spots.length | 0].name); g.step(1); expect(D.used()).toBeLessThanOrEqual(D.budget + 1e-6 + (D.held.size === 1 ? 9 : 0)); for (const k in TOKENS) expect(D.count(k), `${k} tokens`).toBeLessThanOrEqual(D.limit(k));
        if (i % 6) continue; for (const r of E.alive) { if (r.mode !== 'live') continue; if (!finite(r)) throw new Error(`${r.type} ${r.st}: not finite`); if (FLY.includes(r.type)) { if (r.pos.length() > 90) throw new Error(`${r.type} left`); continue; } const p = r.pos; if (nav.slagAt(p.x, p.y, p.z) && !r.airborne) throw new Error(`${r.type} walked into the slag in ${r.st}`); if (r.knock.lengthSq() > 4) continue; /* thrown */ if (Math.abs(p.x) > P.size[0] / 2 || Math.abs(p.z) > P.size[2] / 2 || p.y < P.size[1] - 1.2) throw new Error(`${r.type} left the deck in ${r.st} at ${p.toArray().map((v) => v.toFixed(2))}`); if (!r.airborne) { q.copy(p); nav.resolve(r.cls, q); const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 0.35) throw new Error(`${r.type} is ${d.toFixed(2)} m inside something in ${r.st} at ${p.toArray().map((v) => v.toFixed(2))}`); } if (last.has(r)) moved += Math.min(1, last.get(r).distanceTo(p)); last.set(r, (last.get(r) ?? new Vector3()).copy(p)); }
      } expect(moved).toBeGreaterThan(60);
    }); expect(errs.slice(0, 3)).toEqual([]);
  }, 120000);
  it('nobody who wants to walk stays stuck', () => { const P = fresh('refinery'); immortal(); for (const m of ['ref_1', 'ref_2', 'ref_4', 'ref_5', 'ref_6']) E.spawn('skitter', { platform: P, marker: m }); let worst = 0; const w = new Map(); for (let i = 0; i < 1500; i++) { immortal(); if (i % 300 === 299) g.teleport('refinery', ['cp_refinery', 'ref_heavy', 'ref_4', 'health_r1', 'cp_refinery_mid'][(i / 300) | 0]); g.step(1); for (const r of E.alive) { const t = r.going && r.speed > 1 && r.path.n && Math.hypot(r.real.x, r.real.z) < 0.15 && !r.hop && !r.leap ? (w.get(r) ?? 0) + 1 : 0; w.set(r, t); worst = Math.max(worst, t); } } expect(worst / 60).toBeLessThan(2.5); });
  it('updates 14 robots in well under 2 ms', () => {
    const P = fresh('gundeck'); for (let i = 0; i < 14; i++) E.spawn(CAST[i], { platform: P, pos: new Vector3(-5 + (i % 5) * 1.4, 7, -26 + i * 3.4) }); const t = [], real = S.update; S.update = (dt) => { const a = performance.now(); real.call(S, dt); t.push(performance.now() - a); }; for (let i = 0; i < 900; i++) { immortal(); g.step(1); } S.update = real; t.splice(0, 300); t.sort((a, b) => a - b); const med = t[t.length >> 1]; console.log(`[enemies] 14 robots: median ${med.toFixed(2)} ms, 90% ${t[(t.length * 0.9) | 0].toFixed(2)} ms per tick`); expect(med).toBeLessThan(2);
  }, 60000);
});

describe('damage', () => {
  it('tells the world about hurt and death, and recycles the body', () => {
    fresh('gundeck'); const log = []; const off = ['enemy:hurt', 'enemy:death', 'hit'].map((n) => g.ctx.events.on(n, (e) => log.push([n, e]))); const r = E.spawn('drudge', { platform: 'gundeck', marker: 'gun_1', tag: 'x' }); g.step(3); shoot(r, { amount: 30 }); expect(log[0][0]).toBe('enemy:hurt'); const res = shoot(r, { amount: 500 }); expect(res.killed).toBe(true); const d = log.find((l) => l[0] === 'enemy:death')[1]; expect(d.type).toBe('drudge'); expect(d.platform.id).toBe('gundeck'); expect(d.pos).toBeInstanceOf(Vector3); expect(d.info.weapon).toBe('kestrel'); expect(E.count('x')).toBe(0); expect(shoot(r).dealt).toBe(0);
    g.step(90); expect(S.wrecks.list.length).toBe(1); for (let i = 0; i < 40; i++) g.step(60); expect(S.wrecks.list.length).toBe(0); expect(E.list.length).toBe(0); expect(S.rigs.pool.get('drudge')).toContain(r.rig); expect(r.root.parent).toBe(null); off.forEach((f) => f());
  });
  it('a bullet in the head hurts more than one in the chest', () => { fresh('gundeck'); const r = E.spawn('drudge', { platform: 'gundeck', pos: new Vector3(-3, 7, 4), ry: Math.PI }); g.step(3); const at = (n, dy = 0) => new Vector3().setFromMatrixPosition(r.rig.node(n).matrixWorld).add(new Vector3(0, dy, 0)); const fire = (to) => { const o = to.clone().add(new Vector3(0, 0, 6)); return g.ctx.combat.hitscan({ origin: o, dir: to.clone().sub(o).normalize(), damage: 10, team: 'player', weapon: 'kestrel' })[0]; }; const h = fire(at('head', 0.05)), c = fire(at('chest', 0.25)); expect(h.zone).toBe('head'); expect(c.zone).toBe('body'); expect(h.dealt).toBeGreaterThan(c.dealt * 1.8); });
  it('can lose the gun arm and fight on without it', () => { fresh('gundeck'); immortal(); const r = E.spawn('drudge', { platform: 'gundeck', pos: new Vector3(-3, 7, 0), ry: Math.PI }); g.step(60); const hb = r.target.hitboxes.find((h) => h.side === 'r'); shoot(r, { amount: 45, zone: 'limb', hitbox: hb }); expect(r.lost.r).toBe(true); expect(r.alive).toBe(true); let fired = 0; const off = g.ctx.events.on('enemy:fire', () => fired++); for (let i = 0; i < 300; i++) { immortal(); g.step(1); expect(finite(r)).toBe(true); } off(); expect(fired).toBe(0); expect(r.dist).toBeLessThan(4); });
  it('the bulwark: shield in front, power cell behind', () => {
    const P = fresh('gundeck', [-3, 7, 8]); immortal(); const r = E.spawn('bulwark', { platform: P, pos: new Vector3(-3, 7, 0), ry: Math.PI }); let blocked = 0; const off = g.ctx.events.on('enemy:shield', () => blocked++); for (let i = 0; i < 60; i++) { immortal(); g.step(1); } r.think = () => {}; r.wantGuard = 1; g.step(40); const from = (z, y) => { const o = P.toWorld(new Vector3(-3, y, z)), to = P.toWorld(new Vector3(-3, 8.5, 0)); return g.ctx.combat.hitscan({ origin: o, dir: to.sub(o).normalize(), damage: 10, team: 'player', weapon: 'kestrel' })[0]; };
    const front = from(9, 8.6); expect(front.zone).toBe('shield'); expect(front.blocked).toBe(true); expect(blocked).toBe(1); const back = from(-9, 9.2); expect(back.zone).toBe('core'); expect(back.dealt).toBeCloseTo(30, 3); shoot(r, { weapon: 'longbow', amount: 20, zone: 'shield' }); expect(r.stun).toBeGreaterThan(1); off();
  });
});

describe('fair warnings', () => {
  it('the lancer paints its target for over a second, and hiding cancels the shot', () => {
    const P = fresh('gundeck', [-3, 7, 14]); immortal(); const log = []; const off = ['enemy:telegraph', 'enemy:fire'].map((n) => g.ctx.events.on(n, (e) => log.push([n, g.ctx.time.now, e]))); const r = E.spawn('lancer', { platform: P, pos: new Vector3(-3, 7, -8), ry: Math.PI }); for (let i = 0; i < 600 && !log.some((l) => l[0] === 'enemy:fire'); i++) { immortal(); g.step(1); } const t = log.findLast((l) => l[0] === 'enemy:telegraph'), f = log.find((l) => l[0] === 'enemy:fire'); expect(t[2].kind).toBe('laser'); expect(f[1] - t[1]).toBeGreaterThan(1.1);
    log.length = 0; for (let i = 0; i < 900 && r.st !== 'aim'; i++) { immortal(); g.step(1); } expect(r.st).toBe('aim'); g.teleport('gundeck', [5.7, 7, 31]); for (let i = 0; i < 50; i++) { immortal(); g.step(1); } expect(r.st).not.toBe('aim'); expect(log.some((l) => l[0] === 'enemy:fire')).toBe(false); off.forEach((x) => x());
  });
  it('a skitter leap hits someone who stands still and misses someone who steps aside', () => {
    const run = (dodge) => { const P = fresh('gundeck', [-4, 7, -22]); immortal(); const r = E.spawn('skitter', { platform: P, pos: new Vector3(-4, 7, -27), ry: Math.PI }); r.wake(); r.react = 0; r.cool = 0; let hit = 0; const off = g.ctx.events.on('player:damage', () => hit++); for (let i = 0; i < 400 && !r.leap; i++) { immortal(); g.step(1); } expect(r.leap).toBeTruthy(); if (dodge) g.teleport('gundeck', [-1.6, 7, -22]); while (r.leap) { immortal(); g.step(1); } off(); return hit; }; expect(run(false)).toBeGreaterThan(0); expect(run(true)).toBe(0);
  });
  it('grids are made ahead of time, and redone in the background when scenery appears', async () => {
    const h = await bootHeadless('enemies'); h.start(); const N = h.ctx.enemies.system.navs, P = h.ctx.convoy.get('gundeck'), nav = N.get(P); h.step(630); /* ten and a half seconds on the title screen, with every part there from the start */ for (const n of N.values()) expect(n.grid && !n.job, `${n.P.id} is ready before any robot is there`).toBe(true);
    const X = h.ctx.enemies, at = new Vector3(-3, 7, -8), r = X.spawn('drudge', { platform: P, pos: new Vector3(-6, 7, -20), ry: Math.PI }); h.step(5); expect(nav.fits('human', at.x, at.y, at.z)).toBe(true); const { built } = nav, spot = nav.node(at.x, at.y, at.z); expect(nav.pass.human[spot]).toBe(1);
    P.addCollider({ name: 'late_crate', kind: 'crate', c: [at.x, 7.6, at.z], s: [1.2, 1.2, 1.2] }); h.step(12); expect(nav.fits('human', at.x, at.y, at.z), 'solid for bodies at once').toBe(false); expect(nav.built, 'but no tick pays for a whole grid').toBe(built); expect(nav.job).toBeTruthy(); h.step(60); expect(nav.built).toBe(built + 1); expect(nav.job).toBe(null); expect(nav.pass.human[nav.node(at.x, at.y, at.z, 0.3)] ?? 0).toBe(0);
    const f = new Nav(P).build(); for (const k in CLASSES) { expect(nav.pass[k], k).toEqual(f.pass[k]); expect(nav.comp[k], k).toEqual(f.comp[k]); expect([...nav.hops[k]], k).toEqual([...f.hops[k]]); } expect(r.alive).toBe(true);
  }, 60000);
  it('the crane load passes over robots that duck and flattens one that is staggered', async () => {
    const h = await bootHeadless('enemies,convoy'); h.start(); const X = h.ctx.enemies, P = h.ctx.convoy.get('crane'), load = P.collider('gantry_load'); X.clear(); h.ctx.rng.s = 7; h.teleport('crane', [4.6, 7, 14.5]); h.ctx.convoyArt.gantry.setActive(true);
    const hits = {}; h.ctx.events.on('hit', (e) => { if (e.weapon === 'gantry' && e.target.enemy) hits[e.target.enemy.tag] = (hits[e.target.enemy.tag] ?? 0) + 1; });
    const put = (type, tag, x, z) => { const r = X.spawn(type, { platform: P, pos: new Vector3(x, 7, z), ry: Math.PI, tag }); return { r, tag, x, z, over: 0 }; }, crew = [put('drudge', 'ducks_a', 0.4, 6), put('drudge', 'ducks_b', -0.4, -2), put('lancer', 'folds', 0, 2), put('skitter', 'small', 0.2, 9), put('drudge', 'staggered', 0, -6)]; h.step(60);
    for (let i = 0; i < 60 * 16; i++) { h.ctx.player.health = 1e9; for (const c of crew) { c.r.halt(); c.r.hop = c.r.leap = null; c.r.pos.x = c.x; c.r.pos.z = c.z; if (c.r.alive && Math.abs(c.x - load.center.x) < load.half.x && Math.abs(c.z - load.center.z) < load.half.z) c.over++; if (c.tag === 'staggered' && c.r.alive) { c.r.stun = 1; c.r.crouch = 0; } } h.step(1); }
    for (const c of crew) { if (c.tag === 'staggered') { expect(hits[c.tag], c.tag).toBeGreaterThan(0); expect(c.r.alive).toBe(false); continue; } expect(c.over, `${c.tag}: the load came by`).toBeGreaterThan(0); expect(hits[c.tag] ?? 0, c.tag).toBe(0); }
  }, 60000);
  it('works without any model files', async () => { const h = await bootHeadless('enemies', { models: false }); h.start(); const X = h.ctx.enemies; X.clear(); h.teleport('gundeck', 'cp_boss'); for (const [i, t] of ['drudge', 'skitter', 'bulwark', 'lancer', 'wasp', 'stoker', 'thumper', 'mender', 'pointsman', 'coupler'].entries()) X.spawn(t, { platform: 'gundeck', pos: new Vector3(-5 + i * 1.1, FLY.includes(t) ? 10 : 7, 2) }); const errs = await errorsDuring(() => h.step(200)); expect(errs).toEqual([]); expect(X.count()).toBe(10); X.killAll(); h.step(120); });
});
