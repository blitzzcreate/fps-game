import { describe, it, expect, beforeEach } from 'vitest';
import { Vector3 } from 'three';
import { bootHeadless, errorsDuring } from './helpers.js';
import { D } from '../src/world/layout.js';

const DT = 1 / 60;
const boot = async () => { const g = await bootHeadless('player', { models: false }); g.start(); g.ctx.enemies.clear(); const log = []; const names = ['player:jump', 'player:land', 'player:slide', 'player:dash', 'player:mantle', 'player:salt', 'player:leap', 'player:step', 'player:damage', 'player:death', 'player:heal', 'player:mount', 'player:dismount']; for (const n of names) g.ctx.events.on(n, (e) => log.push([n, e])); g.log = log; g.saw = (n) => log.filter((l) => l[0] === n); return g; };
const drive = (g, seconds, bot, each) => { let i = 0; const n = Math.round(seconds / DT); g.step(n, DT, () => { g.ctx.input.bot = typeof bot === 'function' ? bot(i * DT, i) : bot; each?.(i * DT, i); i++; }); };
const at = (g, platform, x, z, yawDeg = 0, y = D) => { g.teleport(platform, [x, y + 0.02, z], yawDeg); drive(g, 0.2, {}); };
const open = (g) => { for (const [p, n] of [['refinery', 'shutter_1'], ['crane', 'blast_door']]) g.ctx.convoy.get(p).collider(n).enabled = false; };

describe('running', () => {
  let g; beforeEach(async () => { g = await boot(); });
  it('walks, sprints, crouches and stops at about the right speeds', () => {
    const b = g.ctx.player.body, v = () => Math.hypot(b.vel.x, b.vel.z); at(g, 'gundeck', -4, 26);
    drive(g, 0.5, { move: { x: 0, y: 1 } }); expect(v()).toBeCloseTo(5.4, 1); drive(g, 0.5, { move: { x: 0, y: 1 }, down: { sprint: true } }); expect(v()).toBeCloseTo(8.2, 1);
    drive(g, 0.2, {}); expect(v()).toBeLessThan(0.2); drive(g, 0.5, { move: { x: 0, y: 1 }, down: { slide: true } }); expect(v()).toBeCloseTo(2.8, 1); expect(g.ctx.player.crouched).toBe(true); expect(g.saw('player:step').length).toBeGreaterThan(3);
  });
  it('reaches walking speed within 0.12 s', () => { const b = g.ctx.player.body; at(g, 'gundeck', -4, 26); drive(g, 0.12, { move: { x: 1, y: 0 } }); expect(Math.hypot(b.vel.x, b.vel.z)).toBeGreaterThan(5); });
  it('jumps about 1.3 m, with coyote time and buffering', () => {
    const b = g.ctx.player.body; at(g, 'gundeck', -4, 26); let top = 0; drive(g, 0.9, (t) => ({ down: { jump: t < 0.5 } }), () => { top = Math.max(top, b.pos.y - D); }); expect(top).toBeGreaterThan(1.2); expect(top).toBeLessThan(1.4);
    // Buffered: press just before landing.
    g.log.length = 0; drive(g, 1.2, (t) => ({ down: { jump: t < 0.1 || (t > 0.6 && t < 0.9) } })); expect(g.saw('player:jump').length).toBe(2);
    // Coyote: run off the rear of the gun deck and jump 80 ms later.
    at(g, 'gundeck', 0, 30, 180); g.log.length = 0; let off = null; drive(g, 1, (t) => { if (off === null && !b.grounded) off = t; return { move: { x: 0, y: 1 }, down: { jump: off !== null && t > off + 0.06 && t < off + 0.2 } }; }); expect(g.saw('player:jump').length).toBe(1);
  });
});

describe('slide', () => {
  it('bursts, passes under the fallen girder and never stands up inside it', async () => {
    const g = await boot(), p = g.ctx.player, b = p.body; at(g, 'tail', -2.0, 12.2, 0); let max = 0, bad = 0; const P = g.ctx.convoy.get('tail');
    drive(g, 1.75, (t) => ({ move: { x: 0, y: 1 }, down: { sprint: true, slide: t > 0.45 && t < 0.6 } }), () => { max = Math.max(max, Math.hypot(b.vel.x, b.vel.z)); if (g.ctx.physics.overlapsCapsule(b.pos, b.radius, b.height, 0.05)) bad++; });
    expect(max).toBeGreaterThan(11); expect(P.toLocal(b.pos).z).toBeLessThan(6.3); expect(bad).toBe(0); expect(b.height).toBe(1.8); const s = g.saw('player:slide'); expect(s[0][1].on).toBe(true); expect(s.at(-1)[1].on).toBe(false);
  });
  it('stays low when it stops under the beam, then stands up in the open', async () => {
    const g = await boot(), p = g.ctx.player, b = p.body, P = g.ctx.convoy.get('tail'); at(g, 'tail', -2.45, 8.6, 0); drive(g, 0.8, { move: { x: 0, y: 1 }, down: { slide: true } }); const l = P.toLocal(b.pos); expect(l.z).toBeLessThan(7.6); expect(l.z).toBeGreaterThan(5.5);
    b.pos.copy(P.toWorld(new Vector3(-2.45, D + 0.01, 7.2))); drive(g, 0.3, {}); expect(p.crouched).toBe(true); expect(b.height).toBe(0.95); drive(g, 1.2, { move: { x: 0, y: 1 } }); expect(P.toLocal(b.pos).z).toBeLessThan(6.3); expect(p.crouched).toBe(false); expect(b.height).toBe(1.8);
  });
  it('chains into a jump that keeps its momentum', async () => {
    const g = await boot(), b = g.ctx.player.body; at(g, 'gundeck', 0.3, 28); drive(g, 0.5, { move: { x: 0, y: 1 }, down: { sprint: true } }); drive(g, 0.2, { move: { x: 0, y: 1 }, down: { sprint: true, slide: true } }); expect(g.ctx.player.sliding).toBe(true); drive(g, 0.25, { move: { x: 0, y: 1 }, down: { jump: true } }); expect(b.grounded).toBe(false); expect(Math.hypot(b.vel.x, b.vel.z)).toBeGreaterThan(9.5);
  });
  it('lasts about 0.9 s on the flat', async () => { const g = await boot(), p = g.ctx.player; at(g, 'gundeck', 0.3, 29); drive(g, 0.5, { move: { x: 0, y: 1 }, down: { sprint: true } }); let t = 0; drive(g, 2, (s) => ({ move: { x: 0, y: 1 }, down: { slide: s < 0.1 } }), () => { if (p.sliding) t += DT; }); expect(t).toBeGreaterThan(0.75); expect(t).toBeLessThan(1.1); });
});

describe('dash', () => {
  it('moves about 3 m, is invulnerable for 0.2 s and has two charges', async () => {
    const g = await boot(), p = g.ctx.player, b = p.body; at(g, 'gundeck', -5, 14); const from = b.pos.clone(); drive(g, 0.05, { move: { x: 1, y: 0 }, down: { dash: true } }); expect(p.dashing).toBe(true); expect(p.dashCharges).toBe(1); p.damage(40, { type: 'bullet' }); expect(p.health).toBe(100);
    drive(g, 0.2, {}); expect(b.pos.distanceTo(from)).toBeGreaterThan(2.2); expect(b.pos.distanceTo(from)).toBeLessThan(4); p.damage(40, { type: 'bullet' }); expect(p.health).toBeLessThan(100);
    drive(g, 0.1, { move: { x: -1, y: 0 }, down: { dash: true } }); drive(g, 0.3, {}); expect(p.dashCharges).toBe(0); drive(g, 0.1, { move: { x: -1, y: 0 }, down: { dash: true } }); expect(g.saw('player:dash').length).toBe(2); drive(g, 4.6, {}); expect(p.dashCharges).toBe(2);
  });
  it('does not throw you off the edge of a truck', async () => {
    const g = await boot(), b = g.ctx.player.body; at(g, 'outrider_a', 1.4, 2.5, 0, 6); expect(b.platform.id).toBe('outrider_a'); drive(g, 0.6, (t) => ({ move: { x: t < 0.05 ? 1 : 0, y: 0 }, down: { dash: t < 0.05 } })); expect(b.platform?.id).toBe('outrider_a');
  });
});

describe('mantle', () => {
  it('climbs a cover block when pushed into it and stands on top', async () => { const g = await boot(), b = g.ctx.player.body, P = g.ctx.convoy.get('gundeck'); at(g, 'gundeck', -2.6, 9, 0); drive(g, 1.6, () => ({ move: { x: 0, y: P.toLocal(b.pos).z > 7.1 ? 1 : 0 } })); expect(g.saw('player:mantle').length).toBe(1); expect(b.pos.y).toBeGreaterThan(D + 1.1); });
  it('does not climb the guard rail', async () => { const g = await boot(), b = g.ctx.player.body; at(g, 'gundeck', 6, 0, -90); drive(g, 1.5, { move: { x: 0, y: 1 }, down: { sprint: true } }); expect(g.saw('player:mantle').length).toBe(0); expect(b.platform.id).toBe('gundeck'); });
  it('gets out of the broken-deck pit', async () => { const g = await boot(), b = g.ctx.player.body, P = g.ctx.convoy.get('tail'); at(g, 'tail', 0, -4.8, 0, 4.65); expect(b.pos.y).toBeLessThan(5); drive(g, 2.2, (t) => ({ move: { x: 0, y: P.toLocal(b.pos).z > -8.5 ? 1 : 0 }, down: { jump: t > 0.35 && t < 0.6 } })); expect(b.pos.y).toBeGreaterThan(D - 0.1); expect(P.toLocal(b.pos).z).toBeLessThan(-6.8); });
});

describe('leaping between vehicles', () => {
  it('crosses the broken deck and the gap to the refinery at a run', async () => {
    const g = await boot(), b = g.ctx.player.body, T = g.ctx.convoy.get('tail'); open(g); at(g, 'tail', -0.5, 0.6, 0); drive(g, 2, () => ({ move: { x: 0, y: T.toLocal(b.pos).z > -7.6 ? 1 : 0 }, down: { sprint: true, jump: T.toLocal(b.pos).z < -2.4 && T.toLocal(b.pos).z > -3.4 } })); expect(b.pos.y).toBeCloseTo(D, 0); expect(T.toLocal(b.pos).z).toBeLessThan(-7);
    at(g, 'tail', 0, -18, 0); g.log.length = 0; drive(g, 1.6, () => ({ move: { x: 0, y: 1 }, down: { sprint: true, jump: T.toLocal(b.pos).z < -22.4 } })); expect(b.platform.id).toBe('refinery'); expect(g.saw('player:leap')[0][1]).toMatchObject({ from: 'tail', to: 'refinery' });
  });
  it('lands on a moving outrider from the severed refinery car', async () => {
    const g = await boot(), b = g.ctx.player.body, C = g.ctx.convoy; C.place('outrider_a', 12.2, 6.5); at(g, 'refinery', 1.5, -22.2, -90); C.sever(['tail', 'refinery']); drive(g, 1.2, {}); C.drive('outrider_a', { x: 12.2, z: 4 });
    const P = C.get('refinery'); let jumped = false; drive(g, 2.6, () => { const l = P.toLocal(b.pos); if (l.x > 6.5) jumped = true; return { move: { x: 0, y: b.platform?.id === 'outrider_a' ? 0 : 1 }, down: { sprint: true, jump: jumped } }; }); expect(b.platform?.id).toBe('outrider_a');
  });
  it('a leap that comes up a little short is still caught', async () => {
    let caught = 0; for (const x of [12.6, 13.2, 13.8]) { const g = await boot(), b = g.ctx.player.body, C = g.ctx.convoy, P = C.get('refinery'); C.place('outrider_a', x, 6.5); at(g, 'refinery', 1.5, -22.2, -90); drive(g, 2.2, () => ({ move: { x: 0, y: b.platform?.id === 'outrider_a' ? 0 : 1 }, down: { sprint: true, jump: P.toLocal(b.pos).x > 6.5 } })); if (b.platform?.id === 'outrider_a') caught++; } expect(caught).toBe(3);
  });
});

describe('the salt', () => {
  it('hurts, tumbles, then puts you back on the deck', async () => {
    const g = await boot(), p = g.ctx.player, b = p.body; at(g, 'gundeck', -5, 6, 90); drive(g, 0.3, {}); drive(g, 3, (t) => ({ move: { x: 0, y: b.onSalt || g.saw('player:salt').length ? 0 : 1 } })); expect(g.saw('player:salt').length).toBe(1); expect(p.alive).toBe(true); expect(p.health).toBeCloseTo(70, 0); expect(b.platform?.id).toBe('gundeck'); expect(p.tumbling).toBe(false);
  });
  it('kills when health runs out or the car is gone', async () => {
    const g = await boot(), p = g.ctx.player; at(g, 'gundeck', -5, 6, 90); p.health = 20; drive(g, 2.5, { move: { x: 0, y: 1 } }); expect(p.alive).toBe(false); expect(g.state).toBe('dead'); g.respawn(); expect(p.alive).toBe(true); expect(p.health).toBe(100);
    const h = await boot(), q = h.ctx.player; at(h, 'gundeck', -5, 6, 90); q.lastSafe.platform = h.ctx.convoy.get('outrider_b'); h.ctx.convoy.hide('outrider_b'); q.move._markSafe = () => {}; drive(h, 3.2, { move: { x: 0, y: 1 } }); expect(q.alive).toBe(false);
  });
});

describe('health', () => {
  it('regenerates only to the top of the current segment after 5 s', async () => { const g = await boot(), p = g.ctx.player; at(g, 'gundeck', -4, 20); p.damage(38, { type: 'bullet' }); expect(p.health).toBeCloseTo(62, 5); drive(g, 4.8, {}); expect(p.health).toBeCloseTo(62, 5); drive(g, 2.5, {}); expect(p.health).toBeCloseTo(75, 5); p.heal(50); expect(p.health).toBe(100); });
  it('scales with difficulty', async () => { const g = await boot(), p = g.ctx.player; g.ctx.settings.difficulty = 'story'; p.damage(20, { type: 'bullet' }); expect(p.health).toBeCloseTo(91, 5); g.ctx.settings.difficulty = 'normal'; });
});

describe('mounting', () => {
  it('hands the camera over and gives it back with E', async () => {
    const g = await boot(), p = g.ctx.player; at(g, 'gundeck', -4, 0, 0); const m = { id: 'test', camera: (o) => { o.pos.set(-6, 9, -86); o.quat.set(0, 0, 0, 1); o.fov = 60; }, exitPos: (o) => o.set(-4, 7.05, -86) }; drive(g, 0.1, { down: { interact: true } }); p.mount(m); drive(g, 0.6, { down: { interact: true } }); expect(p.mounted).toBe(m); expect(g.ctx.camera.position.y).toBeCloseTo(9, 1); drive(g, 0.1, {}); drive(g, 0.1, { down: { interact: true } }); expect(p.mounted).toBe(null); expect(g.saw('player:dismount').length).toBe(1); drive(g, 0.6, {}); expect(p.body.platform.id).toBe('gundeck');
  });
});

it('runs a long random session without errors or getting stuck in geometry', async () => {
  let g; const errs = await errorsDuring(async () => { g = await boot(); open(g); const r = () => Math.random(); let bot = {}; at(g, 'tail', 0, 18, 0); drive(g, 60, (t, i) => { if (i % 20 === 0) bot = { move: { x: r() * 2 - 1, y: r() * 1.6 - 0.4 }, look: { x: (r() - 0.5) * 0.08, y: (r() - 0.5) * 0.01 }, down: { sprint: r() < 0.6, jump: r() < 0.3, slide: r() < 0.3, dash: r() < 0.15 } }; return bot; }, () => { const p = g.ctx.player; if (!p.alive) g.respawn(); expect(Number.isFinite(p.body.pos.x + p.body.pos.y + p.body.pos.z + p.yaw)).toBe(true); }); }); expect(errs).toEqual([]);
});

describe('fire', () => {
  it('burns steadily, tells the others in portions, does not kick the view, and can kill', async () => {
    const g = await boot(), c = g.ctx, p = c.player; at(g, 'gundeck', -4, 26); g.log.length = 0; const kick = c.cameraRig.kick; let kicks = 0; c.cameraRig.kick = (...a) => { kicks++; return kick.apply(c.cameraRig, a); };
    const burn = (s) => drive(g, s, {}, () => p.damage(18 / 60, { type: 'fire', weapon: 'slag' })); burn(2); const hits = g.saw('player:damage'); expect(p.health).toBeGreaterThan(61); expect(p.health).toBeLessThan(66); expect(hits.length).toBeGreaterThan(3); expect(hits.length).toBeLessThan(9); expect(kicks).toBe(0);
    drive(g, 0.6, {}); const told = g.saw('player:damage').reduce((s, [, e]) => s + e.amount, 0); expect(told).toBeCloseTo(36, 0); p.damage(10, { type: 'bullet' }); expect(kicks).toBeGreaterThan(0); g.log.length = 0; burn(6); expect(p.alive).toBe(false); expect(g.saw('player:death').length).toBe(1); expect(g.saw('player:death')[0][1].info.weapon).toBe('slag');
  });
  it('nobody is brought back into slag or under a hammer', async () => {
    const g = await boot(), c = g.ctx, p = c.player; c.convoy.setTrain(2); at(g, 'slagcar', 3.6, 9.6); drive(g, 0.6, {}); const safe = p.lastSafe.local.clone(); expect(p.lastSafe.platform.id).toBe('slagcar'); at(g, 'slagcar', 0, 7); drive(g, 1, {}); expect(p.lastSafe.local.distanceTo(safe)).toBeLessThan(0.3); at(g, 'foundry', 0, 16.5); drive(g, 1, {}); expect(p.lastSafe.platform.id).toBe('slagcar');
    at(g, 'slagcar', 5.4, 19.8, -90); drive(g, 0.6, {}); const from = p.lastSafe.local.clone(); g.teleport('slagcar', [14, 7, 19.8]); let salt = 0; drive(g, 3.5, {}, () => { salt = g.saw('player:salt').length; }); expect(salt).toBe(1); expect(p.alive).toBe(true); expect(p.body.platform.id).toBe('slagcar'); expect(p.lastSafe.local.distanceTo(from)).toBeLessThan(1.5);
  });
});

describe('shock', () => {
  it('live rail and batons hurt without the kick of a bullet, and are told in portions', async () => {
    const g = await boot(), c = g.ctx, p = c.player; at(g, 'gundeck', -4, 26); g.log.length = 0; const kick = c.cameraRig.kick; let kicks = 0; c.cameraRig.kick = (...a) => { kicks++; return kick.apply(c.cameraRig, a); };
    p.damage(22, { type: 'shock', weapon: 'live' }); expect(g.saw('player:damage').length).toBe(1); expect(g.saw('player:damage')[0][1].info.type).toBe('shock'); drive(g, 1, {}, () => p.damage(0.5, { type: 'shock', weapon: 'live' })); expect(p.health).toBeCloseTo(48, 0); expect(g.saw('player:damage').length).toBeLessThan(6); expect(kicks).toBe(0);
    g.log.length = 0; p.damage(1, { type: 'fire', weapon: 'slag' }); p.damage(14, { type: 'shock', weapon: 'baton' }); const l = g.saw('player:damage').map(([, e]) => e.info.type); expect(l.at(-1)).toBe('shock'); expect(kicks).toBe(0);
  });
});

describe('tether', () => {
  const hook = async (o = {}) => { const g = await boot(), c = g.ctx, p = c.player, P = c.convoy.get('gundeck'); at(g, 'gundeck', -3, 26); const seen = []; c.events.on('player:tether', (e) => seen.push(e)); const why = [], h = p.tether({ from: (v) => P.toWorld(new Vector3(-3, D + 0.8, 4), v), speed: 7, seconds: 2.5, by: 'x', onBreak: (r) => why.push(r), ...o }); return { g, p, P, h, seen, why, z: () => P.toLocal(p.body.pos).z, x: () => P.toLocal(p.body.pos).x }; };
  it('drags at its speed for its time, then lets go', async () => {
    const t = await hook(); expect(t.p.tethered).toBe(true); drive(t.g, 0.7, {}); expect(26 - t.z()).toBeGreaterThan(4.2); expect(26 - t.z()).toBeLessThan(5); expect(t.why).toEqual([]); drive(t.g, 1.9, {}); /* a cover stops it on the way */ expect(t.why).toEqual(['time']); expect(t.p.tethered).toBe(false); expect(t.seen.map((e) => e.on)).toEqual([true, false]); expect(t.seen[0].by).toBe('x'); drive(t.g, 0.3, {}); expect(Math.hypot(t.p.body.vel.x, t.p.body.vel.z)).toBeLessThan(0.3);
  });
  it('leaves some of the walking: pulling back slows it, stepping sideways works', async () => {
    const a = await hook(); drive(a.g, 0.7, { move: { x: 0, y: -1 } }); const back = 26 - a.z(); expect(back).toBeGreaterThan(1.8); expect(back).toBeLessThan(3.6); const b = await hook(); drive(b.g, 0.8, { move: { x: 1, y: 0 } }); expect(b.x()).toBeGreaterThan(-1.6);
  });
  it('a dash breaks it, release() ends it quietly, and nothing is left after a teleport or a new run', async () => {
    const a = await hook(); drive(a.g, 0.4, {}); drive(a.g, 0.1, { move: { x: 1, y: 0 }, down: { dash: true } }); expect(a.why).toEqual(['dash']); expect(a.p.tethered).toBe(false); const b = await hook(); b.h.release(); b.h.release(); expect(b.why).toEqual([]); expect(b.seen.length).toBe(2);
    const c = await hook(); c.g.teleport('gundeck', [-3, D, 20]); expect(c.why).toEqual(['gone']); const d = await hook(); d.g.start(); expect(d.p.tethered).toBe(false); expect(d.seen.at(-1).on).toBe(false);
  });
});

describe('without upgrades', () => {
  it('there is no shield, no second jump, and healing stops at 100', async () => {
    const g = await boot(), p = g.ctx.player; at(g, 'gundeck', -4, 26); expect([p.maxHealth, p.shield, p.shieldMax]).toEqual([100, 0, 0]); p.health = 90; expect(p.heal(50)).toBe(10); expect(p.heal(50)).toBe(0); expect(p.addShield(20)).toBe(0); expect(p.shield).toBe(0); expect(p.vitals.cap).toBe(100); p.health = 30; expect(p.vitals.cap).toBe(50);
    g.log.length = 0; drive(g, 0.5, (t) => ({ down: { jump: t < 0.25 || t > 0.32 } })); expect(g.saw('player:jump').length).toBe(1);
  });
});

describe('feel', () => {
  it('a shot pushes the head and opens the view, and leaves the aim alone', async () => {
    const h = await bootHeadless('player'); h.start(); h.step(60); const c = h.ctx, p = c.player, B = c.cameraRig.base, f0 = B.fov, z0 = B.pos.distanceTo(p.eyePos); p.addRecoil(0.054, 0); let far = 0, wide = 0; for (let i = 0; i < 12; i++) { h.step(1); far = Math.max(far, B.pos.distanceTo(p.eyePos)); wide = Math.max(wide, B.fov - f0); } expect(far - z0).toBeGreaterThan(0.015); expect(far - z0).toBeLessThan(0.09); expect(wide).toBeGreaterThan(0.6); expect(wide).toBeLessThan(3.5); const look = new Vector3(0, 0, -1).applyQuaternion(B.quat); expect(look.angleTo(p.forward)).toBeLessThan(0.02); expect(Math.abs(c.cameraRig.kickRot.x.x)).toBeLessThan(1e-6); h.step(120); expect(Math.abs(B.fov - f0)).toBeLessThan(0.05);
    const push = (up) => { h.step(120); p.addRecoil(up, 0); let m = 0; for (let i = 0; i < 12; i++) { h.step(1); m = Math.max(m, p.feel.push.x); } return m; }; expect(push(0.054)).toBeGreaterThan(push(0.027) * 1.3); c.settings.shake = 0; expect(push(0.054)).toBe(0); c.settings.shake = 1;
  });
  it('a round that just misses is heard once and does no harm', async () => {
    const h = await bootHeadless('player'); h.start(); h.step(60); const c = h.ctx, p = c.player, heard = []; c.audio.play = (n) => { heard.push(n); return { stop() {}, set() {} }; }; const shoot = (off) => { c.combat.spawnProjectile({ kind: 'bolt', pos: p.eyePos.clone().add(new Vector3(off, 0.1, -8)), vel: new Vector3(0, 0, 45), team: 'enemy', damage: 8, life: 1 }); h.step(40); }; const hp = p.health; shoot(0.75); expect(heard.filter((n) => n === 'near_miss').length).toBe(1); shoot(3); expect(heard.filter((n) => n === 'near_miss').length).toBe(1); expect(p.health).toBe(hp); expect(Math.abs(c.cameraRig.kickRot.x.x)).toBeLessThan(1e-6);
  });
});
