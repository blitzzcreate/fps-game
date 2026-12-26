// The whole fight, played with the real player and guns: every phase can be won, and nothing the player does leaves it stuck.
import { describe, it, expect } from 'vitest'; import { Vector3 } from 'three'; import { bootHeadless, errorsDuring } from './helpers.js';

const boot = () => bootHeadless('boss,turrets,player', { models: false }); const _d = new Vector3(), cam = { pos: new Vector3(), quat: null, fov: 60 };
/** Scripted player. Aims with the mouse, slides the battery, ducks and jumps, uses the guns. Walks by teleport. */
class Bot {
  constructor(g) { this.g = g; this.c = g.ctx; this.i = 0; this.stage = {}; cam.quat = g.ctx.camera.quaternion.clone(); g.ctx.events.on('boss:attack', (p) => { this.name = p.stage === 'end' ? null : p.name; this.st = p.stage; }); this.log = []; for (const e of ['boss:phase', 'boss:part', 'boss:dying', 'boss:dead']) g.ctx.events.on(e, (p) => this.log.push([e, p.phase ?? p.name ?? ''])); }
  look(T, at) { T._camera(cam); _d.subVectors(at, cam.pos); const y = Math.atan2(-_d.x, -_d.z), p = Math.atan2(_d.y, Math.hypot(_d.x, _d.z)), cl = (v) => Math.max(-0.08, Math.min(0.08, v * 0.3)); this.off = Math.hypot(y - T.yaw, p - T.pitch); return { x: cl(Math.atan2(Math.sin(y - T.yaw), Math.cos(y - T.yaw))), y: cl(p - T.pitch) }; }
  tick() {
    const { c, g } = this, B = c.boss, T = c.turrets, p = c.player, A = B.arena, bot = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, down: {} }; this.i++; if (!p.alive) { c.input.bot = null; g.step(1); return; } const where = A.where(), l = A.player();
    if (B.phase === 1) { const G = T.get('battery'); if (!G.mounted) { if (this.i % 40 === 0) { g.teleport('gundeck', [G.local.x + 2, 7.05, G.local.z]); g.step(3); G.use(); } } else { let k = B.pods.l.alive ? 'l' : 'r'; const o = k === 'l' ? 'r' : 'l'; if (B.guarding === k && B.pods[o].alive) k = o; bot.look = this.look(G, B.rig.at(`cells_${k}`)); bot.down.fire = this.off < 0.06 && G.heat < 0.9; bot.move.x = Math.sin(this.i * 0.02) > 0 ? 1 : -1; } }
    else if (B.phase === 2) { const G = T.get('harpoon'); if (B.tenderIn && c.convoy.vehicle('outrider_c').arrived) { if (where !== 'tender') { if (this.i % 40 === 0) g.teleport('outrider_c', [1.4, 6.05, 3], Math.PI / 2); } else if (!G.mounted) { if (this.i % 20 === 0) G.use(); } else { bot.look = G.latched ? bot.look : this.look(G, B.rig.at('joint_r')); bot.down.fire = G.latched || (this.off < 0.03 && this.i % 40 < 20); } } else if (where === 'gundeck') { if (l.x < 2.2) bot.move = { x: 0.6, y: 0 }; bot.down.slide = this.name === 'sweep_high'; bot.down.jump = this.name === 'sweep_low' && this.st === 'start' && this.i % 6 < 3; } }
    else if (B.phase === 3 && !B.dying) { const G = T.get('lance'), open = B.rig.doors.x > 0.6 && B.targets.furnace.alive; if (where !== 'gundeck' && !p.mounted) { if (this.i % 40 === 0) g.teleport('gundeck', [2, 7.05, 0]); } else if (open && G.active) { if (!G.mounted) { g.teleport('gundeck', [0.6, 7.45, -20.2]); g.step(2); G.use(); } else { bot.look = this.look(G, B.rig.at('furnace')); bot.down.fire = !(G.charge >= 1 && this.off < 0.015); } } else if (G.mounted) G.leave(); else bot.down.slide = true; }
    c.input.bot = bot; g.step(1);
  }
  run(seconds, until) { for (let i = 0; i < seconds * 60; i++) { if (until()) return i / 60; this.tick(); } return -1; }
}
const untouched = (B) => { const bad = []; for (const [n, r] of B.rig.rest) { if (n === 'foreman') continue; const o = B.rig.get(n); if (o.parent !== r.parent) bad.push(`${n} parent`); if (Math.abs(o.scale.x - 1) > 1e-6) bad.push(`${n} scale`); } return bad; };

describe('the fight', () => {
  for (const difficulty of ['story', 'normal', 'hard']) it(`can be won on ${difficulty}, phase by phase`, async () => {
    let g, bot, t = {}; const errs = await errorsDuring(async () => { g = await boot(); g.ctx.settings.difficulty = difficulty; g.start(); g.teleport('gundeck', [-4, 7, 3]); g.ctx.turrets.setActive('battery', true); g.step(10); bot = new Bot(g); const B = g.ctx.boss, p = g.ctx.player; p.damage = () => 0; B.start(1); expect(B.health).toBeCloseTo(1, 5); t.p1 = bot.run(260, () => B.phase === 2); expect(B.health).toBeCloseTo(2 / 3, 2); t.p2 = bot.run(160, () => B.phase === 3); expect(B.health).toBeCloseTo(1 / 3, 2); t.p3 = bot.run(240, () => B.dying); expect(B.health).toBe(0); t.end = bot.run(20, () => B.dead); });
    expect(errs).toEqual([]); for (const k in t) expect(t[k], k).toBeGreaterThan(0); expect(t.p1).toBeGreaterThan(25); expect(t.end).toBeGreaterThan(8); expect(t.end).toBeLessThan(14); const seen = bot.log.map((l) => l[1]).filter((n) => ['pod_l', 'pod_r', 'arm', 1, 2, 3].includes(n)); expect(new Set(seen.slice(1, 3))).toEqual(new Set(['pod_l', 'pod_r'])); expect(seen.filter((n) => !/^pod/.test(n))).toEqual([1, 2, 'arm', 3]); expect(g.ctx.boss.active).toBe(false);
  }, 60000);
  for (const phase of [1, 2, 3]) it(`phase ${phase} can be started on its own, and again after a reset`, async () => {
    const g = await boot(), B = g.ctx.boss; for (let n = 0; n < 2; n++) { g.start(); g.teleport('gundeck', [0, 7, 3]); g.ctx.player.damage = () => 0; B.start(phase); g.step(60 * 7); expect(B.active).toBe(true); expect(B.phase).toBe(phase); expect(B.health).toBeCloseTo([1, 2 / 3, 1 / 3][phase - 1], 2); g.reset(); expect(B.active).toBe(false); expect(B.rig.root.visible).toBe(false); expect(untouched(B)).toEqual([]); expect(B.script.jobs.size).toBe(0); expect(B.arena.handles.size).toBe(0); expect([...g.ctx.combat.targets].filter((t) => t.boss).length).toBe(0); }
  }, 60000);
  it('puts everything back after a win', async () => { const g = await boot(), B = g.ctx.boss; g.start(); g.teleport('gundeck', [0, 7, 3]); g.ctx.player.damage = () => 0; B.start(3); g.step(120); B.coreLeft = 0; B.script.stop(); B.script.run(B._die()); g.step(60 * 14); expect(B.dead).toBe(true); g.reset(); expect(untouched(B)).toEqual([]); expect(g.ctx.turrets.get('battery').col.enabled).toBe(true); expect(g.ctx.convoy.get('gundeck').collider('boss_grab')?.enabled ?? false).toBe(false); g.start(); B.start(1); g.step(60); expect(B.health).toBe(1); expect(B.phase).toBe(1); });
});

describe('the harpoon', () => {
  it('tears out half way with a sixth of the health gone, and has to bite again', async () => {
    const g = await boot(), { ctx } = g, B = ctx.boss, log = []; g.start(); g.teleport('gundeck', [0, 7, 3]); ctx.player.damage = () => 0; B.tenderAfter = 1; B.start(2); const bot = new Bot(g);
    ctx.events.on('turret:latch', (e) => log.push([e.on ? 'bite' : 'torn', B.health])); ctx.events.on('boss:part', (e) => e.name === 'arm' && log.push(['arm', B.health])); const t = bot.run(160, () => B.phase === 3);
    expect(t).toBeGreaterThan(0); expect(log.map((l) => l[0])).toEqual(['bite', 'torn', 'bite', 'arm']); expect(log[1][1]).toBeGreaterThan(0.48); expect(log[1][1]).toBeLessThan(0.54); expect(log[2][1]).toBeCloseTo(log[1][1], 2);
  }, 60000);
});

describe('the furnace', () => {
  it('takes one hit per opening however often it is shot, and three openings to kill', async () => {
    const g = await boot(), { ctx } = g, B = ctx.boss, F = B.targets.furnace; g.start(); g.teleport('gundeck', [3, 7, -2]); ctx.player.damage = () => 0; B.start(3);
    const shoot = () => ctx.combat.damage(F, { amount: 1000, weapon: 'lance', type: 'bullet', team: 'player', point: F.aimPoint(new Vector3()), normal: new Vector3(1, 0, 0), dir: new Vector3(-1, 0, 0), zone: F.hitboxes[0].zone, hitbox: F.hitboxes[0] });
    shoot(); expect(B.coreLeft).toBe(3); // doors shut: nothing
    const counts = []; ctx.events.on('boss:attack', (p) => { if (p.name === 'doors' && p.stage === 'start') counts.push(B.coreLeft); });
    for (let i = 0; i < 60 * 120 && !B.dying; i++) { g.step(1, 1 / 60); shoot(); } expect(B.dying).toBe(true); expect(counts).toEqual([3, 2, 1]); expect(B.health).toBe(0);
  }, 60000);
});

describe('the rail lance', () => {
  it('trips when the rage starts, throws its gunner onto the deck, and is back when the doors open', async () => {
    const g = await boot(), { ctx } = g, B = ctx.boss, L = ctx.turrets.get('lance'); g.start(); g.teleport('gundeck', [0.6, 7.45, -20.2]); ctx.player.damage = () => 0; B.start(3); const wait = (f, s = 40) => { for (let i = 0; i < s * 60; i++) { if (f()) return true; g.step(1, 1 / 60); } return false; };
    expect(wait(() => B.rig.doors.x > 0.8)).toBe(true); expect(L.active).toBe(true); L.use(); g.step(50); expect(L.mounted).toBe(true); B.lanced = { left: 2 }; B.coreLeft = 2;
    expect(wait(() => !L.active)).toBe(true); expect(ctx.player.mounted).toBeFalsy(); g.step(90); expect(ctx.player.body.platform?.id).toBe('gundeck'); expect(ctx.player.alive).toBe(true); expect(L.use()).toBeFalsy(); expect(wait(() => L.active, 60)).toBe(true); expect(B.targets.furnace.alive).toBe(true);
  }, 60000);
});

describe('no way to get stuck', () => {
  it('phase 3 goes on for as long as someone hides in the trench, and still comes for them', async () => {
    const g = await boot(), { ctx } = g, B = ctx.boss; g.start(); g.teleport('gundeck', [2.7, 5.9, 0]); B.start(3); let doors = 0, off = 0, hits = 0; ctx.player.damage = () => (hits++, 0); ctx.events.on('boss:attack', (p) => p.name === 'doors' && p.stage === 'start' && doors++); ctx.events.on('turret:active', (p) => p.id === 'lance' && !p.on && off++);
    g.step(60 * 240); expect(doors).toBeGreaterThan(3); expect(off).toBeGreaterThan(2); expect(hits).toBeGreaterThan(3); expect(B.coreLeft).toBe(3); expect(ctx.player.body.platform?.id).toBe('gundeck'); expect(B.script.jobs.size).toBeLessThan(6);
  }, 60000);
  it('dying in any phase and starting over works', async () => { const g = await boot(), B = g.ctx.boss; for (const phase of [1, 2, 3]) { g.start(); g.teleport('gundeck', [0, 7, 3]); B.start(phase); g.step(200); g.ctx.player.die({ type: 'test' }); g.step(90); expect(g.state).toBe('dead'); g.respawn(); g.teleport('gundeck', [0, 7, 3]); B.start(phase); g.step(120); expect(B.phase).toBe(phase); expect(g.state).toBe('playing'); } });
  it('the tender waits for a player who dawdles, or gets off and on again', async () => {
    const g = await boot(), B = g.ctx.boss, T = g.ctx.turrets; g.start(); g.teleport('gundeck', [2.7, 5.9, 2]); g.ctx.player.damage = () => 0; B.tenderAfter = 3; B.start(2); g.step(60 * 40); expect(B.tenderIn).toBe(true); expect(B.phase).toBe(2); g.step(60 * 60); expect(B.phase).toBe(2); expect(g.ctx.convoy.get('outrider_c').enabled).toBe(true); expect(T.get('harpoon').active).toBe(true);
    g.teleport('outrider_c', [1.4, 6.05, 3]); g.step(5); T.get('harpoon').use(); g.step(30); T.get('harpoon').leave(); g.step(10); g.teleport('gundeck', [0, 7, 3]); g.step(60 * 12); expect(B.phase).toBe(2); const bot = new Bot(g); expect(bot.run(90, () => B.phase === 3)).toBeGreaterThan(0);
  }, 60000);
  it('letting go of the winch half way only costs time', async () => { const g = await boot(), B = g.ctx.boss, H = g.ctx.turrets.get('harpoon'); g.start(); g.teleport('gundeck', [0, 7, 3]); g.ctx.player.damage = () => 0; B.tenderAfter = 1; B.start(2); const bot = new Bot(g); bot.run(60, () => H.latched && H.progress > 0.4); expect(H.latched).toBe(true); g.ctx.input.bot = null; H.leave(); g.step(60 * 8); expect(B.phase).toBe(2); expect(H.latched).toBe(true); expect(bot.run(60, () => B.phase === 3)).toBeGreaterThan(0); }, 60000);
  it('staying on the doomed tender is fatal, leaving it is not', async () => {
    for (const stay of [true, false]) { const g = await boot(), B = g.ctx.boss; g.start(); g.teleport('gundeck', [0, 7, 3]); B.tenderAfter = 1; const god = g.ctx.player.damage; g.ctx.player.damage = () => 0; B.start(2); const bot = new Bot(g); bot.run(90, () => B.phase === 3); expect(B.falling).toBeTruthy(); g.ctx.player.damage = god; g.ctx.input.bot = null; expect(g.ctx.player.mounted).toBe(null); if (!stay) { g.step(60 * 4); expect(g.ctx.player.alive).toBe(true); g.teleport('gundeck', [2.7, 5.9, 4]); } let t = 0; while (B.falling && t++ < 60 * 14) g.step(1); expect(B.falling).toBe(null); g.step(5); expect(g.ctx.player.alive).toBe(!stay); expect(g.ctx.convoy.vehicle('outrider_c').severed).toBe(true); if (!stay) { g.ctx.player.damage = () => 0; g.step(60 * 9); expect(B.hanging).toBe(true); expect(g.ctx.turrets.get('lance').active).toBe(true); } }
  }, 60000);
});
