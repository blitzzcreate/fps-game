// What a mender leaves behind when the player shoots it down: one repair charge, lying where it can be fetched.
import { describe, it, expect, beforeAll } from 'vitest'; import { Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js'; import { CHARGE } from '../src/enemies/charge.js';

const rig = (g) => {
  const E = g.ctx.enemies, C = g.ctx.convoy, p = g.ctx.player; const immortal = () => { p.health = 1e9; p.alive = p.target.alive = true; };
  const step = (n = 1, until = null) => { for (let i = 0; i < n; i++) { immortal(); g.step(1); if (until?.()) return i + 1; } return until ? -1 : n; };
  const fresh = (id, at, seed = 7) => { g.start(); C.setTrain(2); E.clear(); g.ctx.settings.difficulty = 'normal'; g.ctx.rng.s = seed; g.teleport(id, at); step(5); return C.get(id); };
  /** A mender that is live and hanging still at a point of a vehicle. */
  const mender = (P, x, y, z) => { const m = E.spawn('mender', { platform: P, pos: new Vector3(x, y, z) }); m.think = () => {}; step(300, () => m.mode === 'live'); expect(m.mode).toBe('live'); m.pos.set(x, y, z); m.goal.copy(m.pos); m.v3.set(0, 0, 0); return m; };
  const shoot = (r, o = {}) => g.ctx.combat.damage(r.target, { amount: 60, point: r.centre(new Vector3()), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: 'body', weapon: 'kestrel', team: 'player', type: 'bullet', impulse: 1, ...o });
  return { g, E, C, step, fresh, mender, shoot, nav: (P) => E.system.nav(P) };
};

describe('with a recording weapons module', () => {
  let R, drops;
  beforeAll(async () => { R = rig(await bootHeadless('enemies')); R.g.ctx.weapons.pickups.spawn = (o) => { drops.push(o); }; }, 60000);
  const kill = (id, at, x, y, z, o) => { drops = []; const P = R.fresh(id, at), m = R.mender(P, x, y, z); drops = []; R.shoot(m, o); expect(m.alive).toBe(false); R.step(300); return { P, m, d: drops }; };
  it('one health pickup worth 25, however it dies', () => { for (const o of [{}, { type: 'explosive', origin: new Vector3() }, { amount: 500 }]) { const { d, P } = kill('foundry', [0, 7, 22], 0, 10, 14, o); expect(d.length).toBe(1); expect(d[0].kind).toBe('health'); expect(d[0].amount).toBe(CHARGE); expect(d[0].platform).toBe(P); } });
  it('nothing from a scripted end, a cleared stage or a vehicle taken off stage', () => {
    let P = R.fresh('foundry', [0, 7, 22]), m = R.mender(P, 0, 10, 14); drops = []; R.E.killAll(); expect(m.alive).toBe(false); R.step(300); expect(drops.length).toBe(0);
    m = R.mender(P, 0, 10, 14); drops = []; R.E.kill(m, { type: 'despawn' }); R.step(300); expect(drops.length).toBe(0); m = R.mender(P, 0, 10, 14); R.E.clear(); R.step(200); expect(drops.length).toBe(0);
    m = R.mender(P, 0, 12, 14); R.shoot(m); R.E.clear(); R.step(200); expect(drops.length).toBe(0); // cleared while it was falling
    m = R.mender(P, 0, 10, 14); drops = []; R.C.setTrain(1); R.g.teleport('gundeck', 'cp_boss'); R.step(200); expect(m.alive).toBe(false); expect(drops.length).toBe(0);
  });
  it('nothing when the Auditor or a hammer gets it', () => { for (const o of [{ team: 'neutral', type: 'melee', weapon: 'auditor_flame' }, { team: 'neutral', type: 'melee', weapon: 'press' }]) { const { m, d } = kill('casthouse', [0, 7, 22], 0, 10, 14, o); expect(m.alive).toBe(false); expect(d.length).toBe(0); } });
  it('other robots leave no charge', () => { const P = R.fresh('foundry', [0, 7, 22]); drops = []; const w = R.E.spawn('wasp', { platform: P, pos: new Vector3(0, 11, 14) }); R.step(200); R.shoot(w, { amount: 500 }); R.step(200); expect(w.alive).toBe(false); expect(drops.length).toBe(0); });
});

it('the plain stub weapons module, or none at all, is no reason to crash', async () => {
  const R = rig(await bootHeadless('enemies')); const errs = await errorsDuring(() => { const P = R.fresh('foundry', [0, 7, 22]); let m = R.mender(P, 0, 10, 14); R.shoot(m); R.step(300); const had = R.g.ctx.weapons.pickups; delete R.g.ctx.weapons.pickups; m = R.mender(P, 0, 10, 14); R.shoot(m); R.step(300); R.g.ctx.weapons.pickups = had; }); expect(errs).toEqual([]);
}, 60000);

describe('with the real pickups', () => {
  let R, W;
  beforeAll(async () => { R = rig(await bootHeadless('enemies,weapons')); W = R.g.ctx.weapons.pickups; }, 60000);
  const charges = () => R.E.system.charges.list;
  /** Kill it and wait until the charge has come to rest; check the place. */
  const land = (P, m, on = P) => {
    R.shoot(m); expect(R.step(400, () => charges().length === 1)).toBeGreaterThan(0); expect(R.step(400, () => charges()[0].there)).toBeGreaterThan(0); const { p } = charges()[0], nav = R.nav(on), l = p.pos; expect(p.platform).toBe(on); expect(p.kind).toBe('health'); expect(p.amount).toBe(CHARGE);
    expect(nav.slagAt(l.x, l.y, l.z)).toBe(null); expect(nav.fits('human', l.x, nav.floor(l.x, l.z, l.y, 0.3, 0.3), l.z), `free at ${l.x.toFixed(1)} ${l.y.toFixed(1)} ${l.z.toFixed(1)}`).toBe(true); const n = nav.nearest('human', l.x, l.y, l.z, 1); expect(nav.comp.human[n]).toBe(R.E.system.charges._main(nav)); R.step(120); expect(charges()[0]?.p).toBe(p); expect(p.pos.distanceTo(l)).toBeLessThan(0.05); return p;
  };
  const far = { slagcar: [4, 7, 21], foundry: [0, 7, 24], casthouse: [0, 7, 29] };
  it('comes to rest on free deck below where it fell', () => { const P = R.fresh('foundry', far.foundry), m = R.mender(P, 2, 10, 12), p = land(P, m); expect(Math.hypot(p.pos.x - 2, p.pos.z - 12)).toBeLessThan(6); });
  it('shot over any trough it still lies beside it', () => { for (const [id, names] of [['slagcar', ['slag_1', 'slag_2', 'slag_3']], ['foundry', ['slag_f1', 'slag_f2']], ['casthouse', ['slag_c1', 'slag_c2']]]) for (const n of names) { const P = R.fresh(id, far[id]), c = P.collider(n).center; land(P, R.mender(P, c.x, 9.6, c.z)); } }, 60000);
  it('shot beyond either rail, or off the end, it comes back on deck', () => { for (const id of ['slagcar', 'foundry', 'casthouse']) for (const [sx, z] of [[-1, 4], [1, -6], [1, 14]]) { const P = R.fresh(id, far[id]); land(P, R.mender(P, sx * (P.size[0] / 2 + 3), 10, z)); } }, 60000);
  it('falls where cover, kilns and moulds stand, and is still free', () => { for (const id of ['slagcar', 'foundry', 'casthouse']) { const P = R.fresh(id, far[id]); for (const c of P.colliders.filter((c) => c.solid && ['cover', 'kiln', 'bulwark', 'machinery', 'ingot'].includes(c.kind)).slice(0, 6)) { R.g.start(); R.fresh(id, far[id]); land(P, R.mender(P, c.center.x, c.aabb.max.y + 2, c.center.z)); } } }, 90000);
  it('rides with the car', () => { const P = R.fresh('outrider_b', [0, R.C.get('outrider_b').size[1], 0]); const m = R.mender(P, 0, P.size[1] + 3, 1.5), p = land(P, m), l = p.pos.clone(), w = P.toWorld(l, new Vector3()); R.C.drive('outrider_b', { x: P.position.x + 12, z: P.position.z - 10 }); R.step(240); expect(p.pos.distanceTo(l)).toBeLessThan(0.05); expect(P.toWorld(p.pos, new Vector3()).distanceTo(w)).toBeGreaterThan(3); });
  it('from her truck it jumps across to the one the player rides', () => { R.fresh('foundry', far.foundry); R.C.place('outrider_a', 20, 118); R.C.place('outrider_b', 28.6, 117); R.g.teleport('outrider_a', 'land'); R.step(5); const A = R.C.get('outrider_a'), B = R.C.get('outrider_b'); land(B, R.mender(B, 0, B.size[1] + 3, 0), A); });
  it('gives 25 health once, and tells with the pickup event', () => {
    const P = R.fresh('foundry', far.foundry), p = land(P, R.mender(P, 2, 10, 12)), me = R.g.ctx.player, log = [], off = R.g.ctx.events.on('pickup', (e) => log.push(e)); me.maxHealth = 100; R.g.teleport('foundry', [p.pos.x, 7, p.pos.z + 1.5]); me.health = 40; for (let i = 0; i < 90 && !log.length; i++) { me.health = 40; R.g.step(1); } off(); expect(log.length).toBe(1); expect(log[0].kind).toBe('health'); expect(log[0].amount).toBe(25); R.step(2); expect(charges().length).toBe(0);
  });
  it('no loot on top of it', () => { let n = 0; for (let i = 0; i < 12; i++) { const P = R.fresh('foundry', far.foundry, 100 + i), m = R.mender(P, 2, 10, 12); W.list.length = 0; R.g.ctx.player.health = 1; R.shoot(m); R.step(240); n += W.list.length; } expect(n).toBe(12); }, 60000);
  it('a boss mender on a truck of the crane leaves one too', () => { const P = R.fresh('casthouse', far.casthouse), m = R.mender(P, -9, 11, 6); m.tag = 'auditor'; m.attach({ pos: (o) => P.toWorld(new Vector3(-7.6, 8, 4), o), heal() {}, alive: () => true }); land(P, m); });
});
