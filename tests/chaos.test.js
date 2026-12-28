// Awkward players: dying in a gun seat, quitting in a cutscene, pausing in mid-air, changing settings in a fight, jumping between chapters.
// Whatever happens, the game has to come back to a playable state without errors.
import { describe, it, expect } from 'vitest'; import { bootHeadless, errorsDuring } from './helpers.js'; import { Pilot } from './mission.pilot.js'; import { RNG } from '../src/core/math.js';
const ROUNDS = +(process.env.HP_CHAOS ?? 34);
describe('chaos', () => {
  it('waits on the title for minutes and then starts', async () => {
    let state; const errs = await errorsDuring(async () => { const g = await bootHeadless('all'); expect(g.state).toBe('menu'); for (let i = 0; i < 300; i++) { g.step(60); if (g.state !== 'menu') break; } state = g.state; g.start(); g.step(60); expect(g.state).toBe('playing'); expect(g.ctx.player.alive).toBe(true); }); expect(state).toBe('menu'); expect(errs).toEqual([]);
  });
  it('always recovers', async () => {
    const trail = [], wrong = []; const errs = await errorsDuring(async () => {
      const g = await bootHeadless('all'); const c = g.ctx, r = new RNG(+(process.env.HP_SEED ?? 4)), cps = c.mission.checkpoints.map((x) => x.id ?? x); let pilot = new Pilot(g, { skill: 1 });
      const play = (s) => { for (let i = 0; i < s * 60; i++) { pilot.tick(1 / 60); g.step(1, r.chance(0.02) ? 0.09 : 1 / 60); if (g.state === 'victory') return; } };
      const kill = () => { for (let i = 0; i < 80 && c.player.alive; i++) { c.player.invuln = 0; c.player.damage(9999, { type: 'bullet', lethal: true }); g.step(1); } };
      const sane = (what) => { // after a couple of seconds of ordinary play nothing from before may linger
        const P = c.player, bad = []; if (g.state === 'playing' && !g.cinematic) { if (!P.alive) bad.push('dead but playing'); if (c.cameraRig.overridden && !P.mounted) bad.push('camera still taken'); if (Math.abs(c.time.scale - 1) > 0.02) bad.push(`time scale ${c.time.scale.toFixed(2)}`); if (![P.body.pos.x, P.body.pos.y, P.body.pos.z].every(Number.isFinite)) bad.push('lost player'); if (P.mounted && !['battery', 'lance', 'harpoon'].includes(P.mounted.id)) bad.push('odd mount'); if (!c.mission.beat) bad.push('no beat'); }
        if (bad.length) wrong.push(`${what}: ${bad.join(', ')} [${trail.slice(-5).join(' > ')}]`); };
      g.start(r.pick(cps));
      for (let k = 0; k < ROUNDS; k++) {
        const op = r.pick(['play', 'play', 'die', 'pause', 'chapter', 'quit', 'settings', 'skip', 'dieMounted', 'fall', 'new', 'boom']); trail.push(`${op}@${c.mission.beat ?? '-'}`); if (g.state === 'victory') { g.toMenu(); g.step(30); g.start(r.pick(cps)); }
        if (op === 'play') play(r.range(2, 14)); if (op === 'die') { play(1); kill(); g.step(r.int(1, 200)); if (g.state === 'dead') g.respawn(); } if (op === 'pause') { g.pause(); const at = c.time.now; g.step(40); if (g.state === 'paused' && c.time.now !== at) wrong.push('time ran while paused'); g.resume(); }
        if (op === 'chapter') { g.start(r.pick(cps)); g.step(r.int(1, 90)); } if (op === 'quit') { g.toMenu(); g.step(r.int(1, 120)); g.start(r.pick([null, ...cps])); } if (op === 'settings') { c.settings.set('difficulty', r.pick(['story', 'normal', 'hard'])); c.settings.set('fov', r.int(55, 85)); c.settings.set('subtitles', r.chance(0.5)); c.settings.set('invertY', r.chance(0.5)); }
        if (op === 'skip') { c.mission.skip?.(); g.step(30); } if (op === 'dieMounted') { g.start(r.pick(['battery', 'boss', 'boss_3'])); for (let i = 0; i < 60 * 25 && !c.player.mounted; i++) { pilot.tick(1 / 60); g.step(1); } kill(); g.step(120); if (g.state === 'dead') g.respawn(); }
        if (op === 'fall') { c.player.teleport(c.player.body.pos.clone().setX(30)); g.step(260); if (g.state === 'dead') g.respawn(); } if (op === 'new') g.start(null); if (op === 'boom') { c.combat.explode({ pos: c.player.body.pos.clone(), radius: 8, damage: 400, kind: 'large', team: 'neutral' }); g.step(200); if (g.state === 'dead') g.respawn(); }
        if (g.state === 'paused') g.resume(); if (g.cinematic) { c.mission.skip?.(); g.step(90); for (let i = 0; i < 60 * 75 && g.cinematic; i++) g.step(1); /* behind the whistle a second one follows, close to a minute long */ if (g.cinematic) wrong.push(`cutscene never ended [${trail.slice(-4).join(' > ')}]`); } pilot = new Pilot(g, { skill: 1 }); c.player.health = 100; play(3.2); if (g.state === 'dead') { g.step(130); g.respawn(); g.step(150); } /* a hit that earns slow motion in the last moment of play is not a fault: give it 3 s to run out, a stuck one stays */ for (let i = 0; i < 180 && Math.abs(c.time.scale - 1) > 0.02 && g.state === 'playing'; i++) g.step(1); sane(op);
      }
    }); expect(wrong).toEqual([]); expect(errs).toEqual([]);
  });
});
