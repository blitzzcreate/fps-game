// The Trustee's attacks: each one hurts a player who stands still and misses one who makes the intended move, 0.3 s after there was something to see. Real player movement on real ice, real hit volumes.
import { describe, it, expect, beforeAll } from 'vitest'; import { bootHeadless } from './helpers.js'; import { F, T } from './trustee.player.js';

let g, ctx, B, taken = 0, kinds = [], holds = [];
beforeAll(async () => { g = await bootHeadless('trustee,player', { models: false }); ctx = g.ctx; B = ctx.trustee; ctx.events.on('player:damage', ({ amount, info }) => { taken += amount; kinds.push(info.weapon); }); ctx.events.on('player:held', (e) => holds.push(e)); }, 60000);
const POS = { x: 0, y: 0 }, local = () => B.arena.player().clone(), LEVELS = ['story', 'normal', 'hard'];
/** Run attack `name` against a player at x, z. bot(t, s, local) returns the input for each tick; s knows the last event. boss: where it stands, [x, z, yaw]. */
function duel(phase, name, opts, [x, z, y = F], bot, { seconds = 16, tail = 1.2, before = null, wait = 20, level = 'normal', yaw = 0, boss = null } = {}) {
  ctx.settings.difficulty = level; g.start(); ctx.convoy.setTrain(9); g.teleport('pond', [x, y, z]); ctx.player.yaw = yaw; g.step(2); B.sandbox(phase); if (boss) B.drive.put(...boss); before?.(); g.step(wait); taken = 0; kinds = []; holds = []; ctx.player.health = 100; const s = { started: -1, told: -1, stage: '', n: 0 }; let t = 0, done = -1;
  const off = ctx.events.on('trustee:attack', (p) => { if (p.name !== name) return; s.stage = p.stage; for (const k of ['from', 'to', 'gap', 'pos', 'hub']) if (p[k]) s[k] = B.arena.G.toLocal(p[k].clone()); for (const k of ['run', 'low', 'dir', 'speed', 'still', 'cells', 'rect']) s[k] = p[k] ?? s[k]; if (p.stage === 'telegraph') { s.first ??= t; s.told = t; s.time = p.time; s.n++; } if (p.stage === 'start') s.started = t; }), job = B.attack(name, opts);
  for (; t < seconds; t += 1 / 60) { ctx.input.bot = bot ? { move: POS, look: POS, down: {}, ...bot(t, s, local()) } : null; g.step(1); if (job.done) { if (done < 0) done = t; if (t > done + tail) break; } }
  ctx.input.bot = null; off(); g.step(5); return { dmg: taken, kinds: [...kinds], holds: [...holds], local: local(), done: job.done, s };
}
const steer = (dx, dz, sprint = false, down = {}) => { const d = Math.hypot(dx, dz), y = ctx.player.yaw; if (d < 0.2) return { down }; const x = dx / d, z = dz / d; return { move: { x: x * Math.cos(y) - z * Math.sin(y), y: -(x * Math.sin(y) + z * Math.cos(y)) }, down: { sprint, ...down } }; };
const goTo = (x, z, sprint = false) => (t, s, l) => { const v = ctx.player.body.vel; return steer(x - l.x - v.x * 0.4, z - l.z - v.z * 0.4, sprint); };
/** Once there is something to see, 0.3 s later. */ const told = (bot, after = 0.3) => (t, s, l) => (s.first !== undefined && t > s.first + after ? bot(t, s, l) : {});
const frozen = (t, s) => s.told >= 0 && t > s.told + s.time - (s.still ?? 0.8) + 0.3;
/** Seconds until the share on its beams comes round to the player. */ const eta = (s, l) => { const [u, f] = B.drive.from(l.x, l.z), a = Math.atan2(u, f) * -s.dir, w = (a + 4 * Math.PI) % (2 * Math.PI); return w > 5 ? (w - 2 * Math.PI) / s.speed : w / s.speed; };

describe('while it runs', () => {
  const LANES = [[[0, 14], [0, -14, Math.PI]], [[14, 1], [-14, 0, 0]], [[-17, 8], [8, -3, 0]], [[3, -20], [-3, 6, 0]], [[24.8, 7.6, T], [-6, 0, 0]], [[2, 28.4, T], [0, -10, 0]]];
  it('a charge hits whoever stands in its lane, on the ice and at the edge of a bank, ends in a bank, and two runners hang clear on the side one sees', () => {
    for (const [p, boss] of LANES) { const ev = [], off = ctx.events.on('trustee:open', (e) => ev.push(e)), r = duel(1, 'charge', {}, p, null, { boss, tail: 4 }); off(); expect(r.kinds, `${p}`).toEqual(['trustee_plough']); const on = ev.filter((e) => e.on); expect(on.length, `${p}`).toBe(2); expect(on[0]).toMatchObject({ cause: 'bank', time: 3 }); expect(ev.filter((e) => !e.on).length).toBe(2); }
  });
  for (const level of LEVELS) it(`the lane stands still for 0.9 s: one gets out of it on foot, and with one dash later than that (${level})`, () => {
    for (const [p, boss] of LANES) for (const q of [1, -1]) {
      const side = (s) => { const dx = s.to.x - s.from.x, dz = s.to.z - s.from.z, d = Math.hypot(dx, dz); return [(-dz / d) * q, (dx / d) * q]; }; const o = { boss, level }, n = `${p} ${q}`; expect(duel(1, 'charge', {}, p, (t, s) => (frozen(t, s) ? steer(...side(s).map((v) => v * 5), true) : {}), o).dmg, `foot ${n}`).toBe(0);
      const late = (t, s) => (s.told >= 0 && t > s.told + s.time - 0.25 ? steer(...side(s).map((v) => v * 5), true, { dash: true }) : {}); expect(duel(1, 'charge', {}, p, late, o).dmg, `dash ${n}`).toBe(0);
    }
  });
  it('whoever is deep on a bank or behind a kiosk is not run over', () => { for (const [p, boss] of [[[0, 34, T], [0, 0, 0]], [[-12, 18.4], [-12, 0, 0]]]) expect(duel(1, 'charge', { wait: 0.5 }, p, null, { boss }).kinds, `${p}`).not.toContain('trustee_plough'); });
  it('on its round it does not come as a surprise, and shoves aside whoever stands there', () => { let marks = 0; const old = ctx.fx.spawn; ctx.fx.spawn = (n, o) => { if (n === 'telegraph_strip') marks++; return old.call(ctx.fx, n, o); }; g.start(); ctx.convoy.setTrain(9); g.teleport('pond', [0, F, 14]); B.start(1); kinds = []; let seen = 0; for (let i = 0; i < 60 * 5; i++) { if (i > 40) B.script.jobs.forEach(() => {}); g.step(1); if (kinds.includes('trustee_plough')) break; seen = marks; } ctx.fx.spawn = old; expect(kinds).toContain('trustee_plough'); expect(seen).toBeGreaterThan(0); expect(ctx.physics.overlapsCapsule(ctx.player.body.pos, 0.35, 1.7, 0.06)).toBe(false); B.reset(); });
  it('a seal holds whoever stands for three seconds; whoever moves on is not there; a dash gets out of it', () => {
    for (const phase of [1, 2, 3]) for (const p of [[0, 16], [18, -3], [26, 10, T], [-9.8, -11.4, T]]) { const r = duel(phase, 'seal', { count: 1 }, p, null, { tail: 4 }); expect(r.kinds, `${phase} ${p}`).toEqual(['trustee_seal']); expect(r.holds.map((h) => h.on)).toEqual([true, false]); expect(r.holds[0]).toMatchObject({ by: 'seal', seconds: 3 }); expect(r.holds[1].reason).toBe('time'); }
    for (const level of LEVELS) { expect(duel(1, 'seal', { count: 1 }, [0, 16], (t, s) => (frozen(t, s) ? steer(1, 0, true) : {}), { level }).dmg, level).toBe(0); expect(duel(1, 'seal', { count: 3 }, [-8, 20], told(goTo(14, 20, true)), { level }).dmg, level).toBe(0); }
    const r = duel(1, 'seal', { count: 1 }, [0, 16], () => (holds.length ? steer(1, 0, false, { dash: true }) : {}), { tail: 2 }); expect(r.holds.at(-1).reason).toBe('dash'); expect(B.seals.filter((s) => s.on).length).toBe(1);
  });
  it('a wall of rime goes up behind it, is cover for both sides, can be climbed and shot away, and is gone after twenty seconds', () => {
    g.start(); ctx.convoy.setTrain(9); g.teleport('pond', [0, F, 24]); B.sandbox(1); B.drive.lap(); g.step(60); B.attack('wall'); g.step(60 * 4); const n = B.walls.up.length; expect(n).toBeGreaterThan(2); const w = B.walls.up[0], c = w.collider.center, a = B.arena.world(c.x + Math.sin(w.yaw) * 3, 6.4, c.z + Math.cos(w.yaw) * 3), b = B.arena.world(c.x - Math.sin(w.yaw) * 3, 6.4, c.z - Math.cos(w.yaw) * 3); expect(ctx.physics.clearLine(a, b)).toBe(false);
    B.drive.still(); const dir = b.clone().sub(a).normalize(); for (let i = 0; i < 4 && w.on; i++) ctx.combat.hitscan({ origin: a, dir, damage: 24, team: 'player', weapon: 'kestrel' }); expect(w.on).toBe(false); g.step(60 * 21); expect(B.walls.up.length).toBe(0);
  });
  it('glaze takes the footing off a bank for twelve seconds', () => { for (const p of [[26, 12, T], [-8, 29, T], [26, -31, T]]) { const r = duel(1, 'glaze', {}, p, null, { tail: 0.5 }); expect(r.s.rect.length).toBe(4); expect(ctx.player.footing, `${p}`).toBe('ice'); g.step(60 * 12); expect(ctx.player.footing, `${p}`).toBe(null); } });
});

describe('in custody', () => {
  it('the cold snap has whoever it can see, wherever they are; a wall, a kiosk or a stack is cover', () => {
    for (const p of [[0, 16], [20, 3], [-27, 15.4, T], [2, 34, T]]) { const r = duel(2, 'snap', {}, p, null, { tail: 4 }); expect(r.kinds, `${p}`).toEqual(['trustee_snap']); expect(Math.round(r.dmg)).toBe(25); expect(r.holds[0]).toMatchObject({ on: true, by: 'snap', seconds: 3 }); }
    for (const [p, w] of [[[13.6, 15.6, T], null], [[0, 14], [0, 12]], [[27, 1.5, T], [12, 0.7]], [[-14.8, 18.2], null]]) expect(duel(2, 'snap', {}, p, null, { before: () => w && B.walls.raise(w[0], w[1], Math.atan2(w[0], w[1]), 0) }).dmg, `${p}`).toBe(0);
  });
  it('from anywhere on the pond and its banks there is cover near enough to get to in time', () => {
    g.start(); ctx.convoy.setTrain(9); g.teleport('pond', [0, T, 30]); B.start(2); g.step(60 * 6); expect(B.walls.up.length).toBe(28); let worst = 0; for (let turn = 0; turn < 4; turn++) { for (let x = -30; x <= 30; x += 3) for (let z = -38; z <= 38; z += 3) { if (!B.arena.clearAt(x, z, 0.4) || (Math.abs(x) < 7 && Math.abs(z) < 3)) continue; let best = 99; for (let k = 0; k < 16 && best > 0; k++) for (const r of [0, 1, 2, 3, 4, 5, 6, 8, 10]) { const X = x + Math.cos(k * 0.3927) * r, Z = z + Math.sin(k * 0.3927) * r; if (r >= best || !B.arena.clearAt(X, Z, 0.4)) continue; const y = B.arena.onPond(X, Z) ? 5.6 : 6; if (!B.sees({ x: X, y, z: Z })) best = r; } worst = Math.max(worst, best); } g.step(60 * 3); } expect(worst).toBeLessThanOrEqual(8); B.reset();
  });
});

describe('discharge', () => {
  for (const level of LEVELS) it(`the floe under one's feet goes dark first, the nearest beside it stays, and nobody is hurt by the water (${level})`, () => {
    for (const p of [[-17, 10], [17, -21], [6, 21], [-3, -10]]) { const r = duel(3, 'floe', {}, p, null, { level }), c = r.s.cells[0]; expect(r.dmg).toBe(0); expect(p[0] > c[0] && p[0] < c[2] && p[1] > c[1] && p[1] < c[3]).toBe(true); expect(ctx.player.swimming, `${p}`).toBe(true); expect(r.s.cells.some(([x0, z0]) => (x0 === -11.5 || x0 === 0) && Math.abs(z0 + 5.4) < 0.01), 'never what it stands on').toBe(false);
      const [x0, z0, x1, z1] = c, out = [[x0 - 1.6, p[1]], [x1 + 1.6, p[1]], [p[0], z0 - 1.6], [p[0], z1 + 1.6]].filter(([x, z]) => Math.abs(x) < 25 && Math.abs(z) < 29 && !r.s.cells.some((q) => x > q[0] && x < q[2] && z > q[1] && z < q[3])); expect(out.length, `${p}`).toBeGreaterThan(0); }
  });
  for (const level of LEVELS) it(`the ring of seals has one gap, and it can be reached (${level})`, () => { for (const p of [[0, 16], [12, 5], [-19, -4], [27, -14, T], [-6, 30, T]]) for (const seed of [0.1, 0.6]) { const r = duel(3, 'ring', { seed }, p, null, { level }), q = r.s.gap; expect(r.kinds, `${p} ${seed}`).toContain('trustee_seal'); expect(duel(3, 'ring', { seed }, p, told(goTo(q.x, q.z), 0.4), { level }).dmg, `gap ${p} ${seed}`).toBe(0); } });
  const SPOTS = [[0, 10], [9.5, 3], [-8, -7], [2, -12.6]];
  for (const level of LEVELS) it(`the share swung round: jump the low one, get under the high one, or be out of its reach (${level})`, () => {
    for (const p of SPOTS) for (const dir of [1, -1]) for (const first of ['low', 'high']) { const o = { dir, first }, n = `${p} ${dir} ${first}`; expect(duel(3, 'swing', o, p, null, { level }).kinds, n).toContain('trustee_swing'); expect(duel(3, 'swing', o, p, (t, s, l) => { if (s.stage !== 'start') return {}; const e = eta(s, l); return s.low ? { down: { jump: e < 0.24 && e > -0.1 } } : { down: { slide: e < 0.6 && e > -0.3 } }; }, { level }).dmg, `right ${n}`).toBe(0); }
    expect(duel(3, 'swing', {}, [0, 10], told(goTo(0, 16.4, true)), { level }).dmg, 'out of reach').toBe(0);
  });
  it('whoever stands against it is told to go, and has the time to', () => { for (const level of LEVELS) { expect(duel(3, 'swing', { first: 'high' }, [0, 4], null, { level }).kinds.length).toBeGreaterThan(0); expect(duel(3, 'swing', { first: 'low' }, [0, 4], told((t, s, l) => (l.z < 15.8 ? steer(0, 16.4 - l.z, true) : {})), { level }).dmg, level).toBe(0); } });
});
it('nobody who is dashing, or has only just been put back, is hurt', () => { const r = duel(1, 'charge', {}, [0, 14], (t, s) => { ctx.player.invuln = 1; return {}; }, { boss: [0, -14, Math.PI] }); expect(r.dmg).toBe(0); expect(ctx.physics.overlapsCapsule(ctx.player.body.pos, 0.35, 1.7, 0.06)).toBe(false); });
