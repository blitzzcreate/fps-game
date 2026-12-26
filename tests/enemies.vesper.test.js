// The Vesper's crew: stoker, thumper and mender, and what the new cars do to everybody (slag, hammers, pours).
import { describe, it, expect, beforeAll } from 'vitest'; import { Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js'; import { PRESS } from '../src/enemies/hazards.js';

let g, E, S;
const immortal = () => { const p = g.ctx.player; p.health = 1e9; p.alive = p.target.alive = true; };
const step = (n = 1, until = null) => { for (let i = 0; i < n; i++) { immortal(); g.step(1); if (until?.()) return i + 1; } return until ? -1 : n; };
const fresh = (platform, at, seed = 7) => { g.start(); if (platform !== 'gundeck') g.ctx.convoy.setTrain(2); E.clear(); g.ctx.settings.difficulty = 'normal'; g.ctx.rng.s = seed; g.teleport(platform, at); step(5); return g.ctx.convoy.get(platform); };
const shoot = (r, o = {}) => g.ctx.combat.damage(r.target, { amount: 20, point: r.centre(new Vector3()), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: 'body', weapon: 'kestrel', team: 'player', type: 'bullet', impulse: 1, ...o });
const box = (r, zone) => r.target.hitboxes.find((h) => h.zone === zone);
const listen = (...names) => { const log = [], off = names.map((n) => g.ctx.events.on(n, (e) => log.push({ n, t: g.ctx.time.now, e }))); log.off = () => off.forEach((f) => f()); return log; };
const add = (type, platform, x, y, z, o = {}) => E.spawn(type, { platform, pos: new Vector3(x, y, z), ry: Math.PI, intro: 'stand', ...o });
beforeAll(async () => { g = await bootHeadless('enemies'); E = g.ctx.enemies; S = E.system; }, 60000);

describe('stoker', () => {
  it('comes closer, warns for half a second, then burns whoever stays in the cone', () => {
    const P = fresh('gundeck', [-3, 7, 10]), log = listen('enemy:telegraph', 'enemy:fire', 'player:damage'); const r = add('stoker', P, -3, 7, -10); r.wake(); const d0 = 20; expect(step(1500, () => log.some((l) => l.n === 'enemy:fire'))).toBeGreaterThan(0); expect(r.dist).toBeLessThan(d0 - 11);
    const t = log.findLast((l) => l.n === 'enemy:telegraph'), f = log.find((l) => l.n === 'enemy:fire'); expect(t.e.kind).toBe('flame'); expect(f.e.weapon).toBe('stoker'); expect(f.t - t.t).toBeGreaterThan(0.45); expect(f.t - t.t).toBeLessThan(0.6); expect(log.some((l) => l.n === 'player:damage')).toBe(false);
    const from = g.ctx.time.now; step(90); const burns = log.filter((l) => l.n === 'player:damage'), sum = burns.reduce((n, l) => n + l.e.amount, 0), secs = g.ctx.time.now - from; expect(burns[0].e.info.type).toBe('fire'); expect(burns[0].e.info.weapon).toBe('flame'); expect(sum / secs).toBeGreaterThan(18); expect(sum / secs).toBeLessThan(42); log.off();
  });
  it('cover stops the flame, and so does stepping out of its way', () => {
    const P = fresh('gundeck', [-3, 7, 6]), r = add('stoker', P, -3, 7, 0); r.wake(); r.react = 0; r.cool = 0; expect(step(600, () => r.st === 'burn')).toBeGreaterThan(0); g.teleport('gundeck', [4, 7, 1]); const log = listen('player:damage'); step(24); expect(log.length).toBe(0); log.off(); r.douse(); expect(r.stream).toBe(null);
  });
  it('the drum on its back counts three times, goes up, and hurts the robots around it', () => {
    const P = fresh('gundeck', [-3, 7, 20]), r = add('stoker', P, -3, 7, 0), near = add('drudge', P, -4.6, 7, 0.8), far = add('drudge', P, -3, 7, -14); step(5); const log = listen('explosion', 'enemy:death'); const back = P.toWorld(new Vector3(-3, 8.7, -6)), to = new Vector3().setFromMatrixPosition(r.rig.node('tank').matrixWorld); const h = g.ctx.combat.hitscan({ origin: back, dir: to.sub(back).normalize(), damage: 10, team: 'player', weapon: 'kestrel' })[0]; expect(h.zone).toBe('core'); expect(h.dealt).toBeCloseTo(30, 3);
    const front = P.toWorld(new Vector3(-3, 8.3, 6)), c = P.toWorld(new Vector3(-3, 8.3, 0)); const f = g.ctx.combat.hitscan({ origin: front, dir: c.sub(front).normalize(), damage: 10, team: 'player', weapon: 'kestrel' })[0]; expect(f.zone).toBe('body'); expect(f.dealt).toBeCloseTo(8, 3); // the chest covers it from the front
    expect(r.health).toBeGreaterThan(100); const res = shoot(r, { amount: 75, zone: 'core', hitbox: box(r, 'core') }); expect(res.killed).toBe(true); expect(log.some((l) => l.n === 'explosion')).toBe(false); step(60, () => log.some((l) => l.n === 'explosion')); const x = log.find((l) => l.n === 'explosion'); expect(x.e.kind).toBe('medium'); expect(near.health).toBeLessThan(40); expect(far.health).toBe(far.maxHealth); expect(S.hazards.fires.length).toBeGreaterThan(0); log.off(); step(400); expect(S.hazards.fires.length).toBe(0);
  });
  it('without its lance it runs at you and blows itself up, with a warning', () => {
    const P = fresh('gundeck', [-3, 7, 10]), r = add('stoker', P, -3, 7, -4); r.wake(); step(30); shoot(r, { amount: 70, zone: 'limb', hitbox: r.target.hitboxes.find((h) => h.side === 'r') }); expect(r.lost.r).toBe(true); const log = listen('enemy:telegraph', 'explosion', 'enemy:fire'); expect(step(700, () => log.some((l) => l.n === 'explosion'))).toBeGreaterThan(0); const t = log.findLast((l) => l.n === 'enemy:telegraph'), x = log.find((l) => l.n === 'explosion'); expect(x.t - t.t).toBeGreaterThan(0.6); expect(log.some((l) => l.n === 'enemy:fire')).toBe(false); expect(r.alive).toBe(false); log.off();
  });
});

describe('thumper', () => {
  const salvo = (P, r, move = null) => { const log = listen('enemy:telegraph', 'enemy:fire', 'explosion', 'projectile:hit'); let k = 0; expect(step(1600, () => { move?.(k++); return log.filter((l) => l.n === 'explosion').length >= 3; })).toBeGreaterThan(0); log.off(); return log; };
  it('three shells, each announced for a second and a half to two, each landing where its circle was', () => {
    const P = fresh('casthouse', [0, 7, 16]), r = add('thumper', P, 1, 7, -12); r.wake(); const log = salvo(P, r, (k) => g.teleport('casthouse', [Math.sin(k * 0.03) * 3, 7, 16])); const T = log.filter((l) => l.n === 'enemy:telegraph'), X = log.filter((l) => l.n === 'projectile:hit'), F = log.filter((l) => l.n === 'enemy:fire'); expect(F.length).toBe(3); expect(F[0].e.weapon).toBe('thumper');
    for (let i = 0; i < 3; i++) { expect(T[i].e.kind).toBe('mortar'); expect(T[i].e.time).toBeGreaterThanOrEqual(1.5); expect(T[i].e.time).toBeLessThanOrEqual(2); expect(X[i].e.p.kind).toBe('mortar'); expect(Math.abs(X[i].t - T[i].t - T[i].e.time)).toBeLessThan(0.06); expect(X[i].e.point.distanceTo(T[i].e.pos)).toBeLessThan(0.35); }
  });
  it('hits a circle on a truck that is driving away', () => {
    fresh('casthouse', [0, 7, 16]); g.ctx.convoy.place('outrider_a', 16, -30); g.teleport('outrider_a', 'land'); const P = g.ctx.convoy.get('casthouse'), r = add('thumper', P, 1, 7, -14); r.wake(); const log = listen('enemy:telegraph', 'projectile:hit'); expect(step(1500, () => log.some((l) => l.n === 'enemy:telegraph'))).toBeGreaterThan(0); const A = g.ctx.convoy.get('outrider_a'), at = A.toLocal(log[0].e.pos); g.ctx.convoy.drive('outrider_a', { x: 26, z: -42 }); step(150, () => log.some((l) => l.n === 'projectile:hit')); const h = log.find((l) => l.n === 'projectile:hit'); expect(A.toLocal(h.e.point).distanceTo(at)).toBeLessThan(0.7); log.off();
  });
  it('hurts someone who stays in the circle, not someone who leaves it', () => {
    const run = (leave) => { const P = fresh('casthouse', [0, 7, 16]), r = add('thumper', P, 1, 7, -12); r.wake(); let hurt = 0; const log = listen('enemy:telegraph'), off = g.ctx.events.on('player:damage', (e) => { hurt = Math.max(hurt, e.amount); }), off2 = g.ctx.events.on('enemy:telegraph', () => { r.salvo = 1; }); step(1200, () => log.length > 0); if (leave) g.teleport('casthouse', [4, 7, 16]); step(140); off(); off2(); log.off(); return hurt; }; const stay = run(false); expect(stay).toBeGreaterThan(25); expect(stay).toBeLessThanOrEqual(34); expect(run(true)).toBe(0);
  });
  it('can not hit anyone within seven metres: it folds up and walks away', () => {
    const P = fresh('casthouse', [0, 7, -8]), r = add('thumper', P, 0, 7, -13); r.wake(); const log = listen('enemy:telegraph', 'enemy:fire'); step(3); const d0 = r.dist; expect(d0).toBeLessThan(5.5); step(240, () => r.dist > 7); expect(log.length).toBe(0); step(90); expect(r.dist).toBeGreaterThan(d0); expect(r.dist).toBeGreaterThan(7); log.off();
  });
  it('its magazine is open only while it reloads', () => {
    const P = fresh('casthouse', [0, 7, 16]), r = add('thumper', P, 1, 7, -12); r.wake(); expect(step(900, () => r.st === 'salvo')).toBeGreaterThan(0); expect(r.weak.enabled).toBe(false); expect(step(400, () => r.st === 'reload')).toBeGreaterThan(0); expect(step(60, () => r.weak.enabled)).toBeGreaterThan(0); const from = P.toWorld(new Vector3(r.pos.x, 10, r.pos.z + 6)), to = new Vector3().setFromMatrixPosition(r.rig.node('core').matrixWorld).add(new Vector3(0, 0.2, 0)); const h = g.ctx.combat.hitscan({ origin: from, dir: to.sub(from).normalize(), damage: 10, team: 'player', weapon: 'kestrel' })[0]; expect(h.zone).toBe('core'); expect(h.dealt).toBeCloseTo(25, 3); expect(step(400, () => r.st === 'ready')).toBeGreaterThan(0); expect(r.weak.enabled).toBe(false);
  });
});

describe('mender', () => {
  const crew = () => { const P = fresh('casthouse', [0, 7, 18]); const a = add('drudge', P, -2, 7, -10), b = add('bulwark', P, 2, 7, -12), m = E.spawn('mender', { platform: P, pos: new Vector3(0, 10, -15) }); a.think = b.think = () => {}; step(300, () => m.mode === 'live'); step(60); return { P, a, b, m }; };
  it('flies in, does not attack, costs no token, and mends the worst off at 22 a second', () => {
    const { a, b, m } = crew(); expect(m.mode).toBe('live'); const log = listen('enemy:fire', 'enemy:telegraph'); step(120); expect(m.mending).toBe(null); a.health = a.maxHealth * 0.7; b.health = b.maxHealth * 0.3; expect(step(400, () => m.mending)).toBeGreaterThan(0); expect(m.mending).toBe(b); const h0 = b.health, t0 = g.ctx.time.now; step(60); expect((b.health - h0) / (g.ctx.time.now - t0)).toBeCloseTo(22, 0); expect(a.health).toBeCloseTo(a.maxHealth * 0.7, 3); expect(S.director.held.has(m)).toBe(false); expect(log.length).toBe(0); log.off();
    b.health = b.maxHealth; expect(step(300, () => m.mending === a)).toBeGreaterThan(0); expect(step(600, () => a.health >= a.maxHealth)).toBeGreaterThan(0); step(20); expect(m.mending).toBe(null); expect(m.pos.y).toBeGreaterThan(8.4);
  });
  it('never mends another mender', () => { const { P, m } = crew(), n = E.spawn('mender', { platform: P, pos: new Vector3(3, 10, -14) }); step(200); n.health = 5; step(120); expect(m.patient).not.toBe(n); });
  it('popping it staggers the one it was mending', () => { const { b, m } = crew(); b.health = 100; expect(step(400, () => m.mending === b)).toBeGreaterThan(0); expect(b.stun).toBe(0); shoot(m, { amount: 100 }); expect(m.alive).toBe(false); expect(b.stun).toBeGreaterThan(0.8); });
  it('attach() points it at something else, for as long as that lives', () => {
    const { P, a, m } = crew(); a.health = 10; let hp = 0, alive = true; const at = new Vector3(0, 12, 2), off = m.attach({ pos: (o) => P.toWorld(at, o), heal: (n) => { hp += n; }, alive: () => alive }); expect(step(500, () => hp > 5)).toBeGreaterThan(0); expect(a.health).toBe(10); expect(m.pos.distanceTo(at)).toBeLessThan(14); alive = false; step(3); const was = hp; step(60); expect(hp).toBe(was); expect(step(600, () => a.health > 12)).toBeGreaterThan(0); off();
  });
  it('slips aside when someone holds their aim on it', () => { const { m } = crew(); let n = 0; const real = m.dodge; m.dodge = function () { n++; real.call(this); }; const p = g.ctx.player, w = new Vector3(); for (let i = 0; i < 400 && !n; i++) { m.centre(w).sub(p.eyePos).normalize(); p.yaw = Math.atan2(-w.x, -w.z); p.pitch = Math.asin(w.y); step(1); } expect(n).toBeGreaterThan(0); });
});

describe('the Vesper', () => {
  it('nobody lives on a car that is not on stage, and nothing is left over after a switch', async () => { const P = fresh('casthouse', [0, 7, 16]); const r = add('stoker', P, 0, 7, 0); add('mender', P, 0, 10, -4); step(200); const errs = await errorsDuring(() => { g.ctx.convoy.setTrain(1); g.teleport('gundeck', 'cp_boss'); step(200); }); expect(errs).toEqual([]); expect(r.alive).toBe(false); expect(E.alive.length).toBe(0); });
  it('walkers go round the slag, skitters may jump it', () => {
    const P = fresh('slagcar', [-3, 7, 2]), nav = S.nav(P), at = (k, x, z) => nav.node(x, 7, z) >= 0 && nav.pass[k][nav.node(x, 7, z)]; for (const k of ['small', 'human', 'heavy']) expect(at(k, 0, 7) || 0).toBe(0); expect(nav.hops.small.size).toBeGreaterThan(0);
    for (const type of ['drudge', 'stoker', 'bulwark', 'skitter']) { E.clear(); g.teleport('slagcar', [-4, 7, 1]); const r = add(type, P, -4, 7, -6.2); r.wake(); if (type === 'drudge') r.lost.r = true; let near = 99, jumped = false; step(1600, () => { near = Math.min(near, r.dist); jumped ||= !!nav.slagAt(r.pos.x, r.pos.y, r.pos.z); if (!r.airborne) expect(nav.slagAt(r.pos.x, r.pos.y, r.pos.z), type).toBe(null); return near < 3; }); expect(near, `${type} gets there`).toBeLessThan(type === 'stoker' || type === 'bulwark' ? 8 : 5); void jumped; }
  }, 30000);
  it('someone thrown into the slag climbs out again', () => { const P = fresh('slagcar', [4, 7, 20]), r = add('drudge', P, 0, 7, 7), nav = S.nav(P); step(2); r.pos.set(0, 7, 7); expect(nav.slagAt(r.pos.x, r.pos.y, r.pos.z)).toBeTruthy(); expect(step(90, () => !nav.slagAt(r.pos.x, r.pos.y, r.pos.z))).toBeGreaterThan(0); });
  it('nobody is under a hammer when it lands, and they still get through', () => {
    const real = g.ctx.convoyArt.presses; let t = 0; const seq = ['up', 'warn', 'drop', 'down', 'rise'], cycle = seq.reduce((n, k) => n + PRESS[k], 0); const phase = () => { let u = t % cycle; for (const k of seq) { if (u < PRESS[k]) return { phase: k, t: u }; u -= PRESS[k]; } return { phase: 'up', t: 0 }; };
    g.ctx.convoyArt.presses = { setActive() {}, state: () => { const s = phase(); return { ...s, y: s.phase === 'down' ? 1 : s.phase === 'drop' ? s.t / PRESS.drop : s.phase === 'rise' ? 1 - s.t / PRESS.rise : 0 }; } };
    try { const P = fresh('foundry', [0, 7, 24]), c = P.collider('press_1'); let through = 0; const list = [['drudge', 0, 10], ['stoker', 1, 9], ['bulwark', -1, 8.6], ['skitter', 1.5, 11], ['stoker', -1, 16.5], ['thumper', 0.6, 16]].map(([ty, x, z]) => add(ty, P, x, 7, z)); for (const r of list) { r.wake(); if (r.type === 'drudge') r.lost.r = true; } let was = 'up';
      step(1500, () => { t += 1 / 60; const ph = phase().phase; if (ph === 'down' && was === 'drop') for (const r of list) if (r.alive && Math.abs(r.pos.x - c.center.x) < c.half.x + 0.1 && Math.abs(r.pos.z - c.center.z) < c.half.z + 0.1 && t > 3) throw new Error(`${r.type} is under the hammer in ${r.st} at ${r.pos.z.toFixed(2)}`); was = ph; return false; }); for (const r of list) if (r.pos.z > c.center.z + 1.9) through++; expect(through).toBeGreaterThanOrEqual(3);
    } finally { g.ctx.convoyArt.presses = real; }
  }, 30000);
  it('robots leave the spot a ladle is about to pour on', () => { const P = fresh('slagcar', [4, 7, 20]), m = P.markers.get('pour_s2'), r = add('drudge', P, m.pos.x, 7, m.pos.z); r.think = () => {}; step(3); g.ctx.events.emit('ladle:pour', { platform: 'slagcar', marker: 'pour_s2', pos: P.toWorld(m.pos, new Vector3()), stage: 'telegraph', time: 1.4 }); step(80); expect(Math.hypot(r.pos.x - m.pos.x, r.pos.z - m.pos.z)).toBeGreaterThan(1.6); });
  it('with the real hammers, ladles and slag running, half a minute of fighting costs nobody their life', async () => {
    const h = await bootHeadless('enemies,convoy'), X = h.ctx.enemies; for (const id of ['slagcar', 'foundry']) {
      h.start(); h.ctx.convoy.setTrain(2); X.clear(); h.ctx.rng.s = 5; h.ctx.convoyArt.presses?.setActive(id, true); h.ctx.convoyArt.ladles?.setActive(id, true); const P = h.ctx.convoy.get(id), marks = P.markersOf('enemy'), lost = [], off = h.ctx.events.on('enemy:death', (e) => lost.push(`${e.type} by ${e.info.weapon}`)); h.teleport(id, marks[0].name); ['drudge', 'stoker', 'skitter', 'thumper', 'mender', 'stoker', 'skitter', 'bulwark', 'drudge', 'mender'].forEach((t, i) => X.spawn(t, { platform: id, marker: marks[(i * 3 + 1) % marks.length].name, intro: 'drop' }));
      for (let i = 0; i < 1800; i++) { const p = h.ctx.player; p.health = 1e9; p.alive = p.target.alive = true; if (i % 400 === 399) h.teleport(id, marks[(i >> 5) % marks.length].name); h.step(1); } off(); expect(lost, id).toEqual([]);
    }
  }, 60000);
});
