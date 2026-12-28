// Number One Pit. What the secretary has noticed, the shaft, and the landing: a lamp, a prop, a road that can be shut, and a ledge nobody left any steps to.
// Local z runs from 24 (the shaft, 21.7) to -24 (gate). Level 1: the station (lamp room on the right), the hall with bay `n1`, the road with `n2`, a ledge (z 0.6 to -1.6). Level 0: the low room under a brow of salt; `n3` leaves the
// heap that leads up to `bench_up` (z -13.5 to -17, level 1); beyond it the lower road with `n4` and the gate.
import { GUNS, inOffice } from './common.js';
import { aimPlate, climb, crewUnder, fight, goDown, inPit, lv, onCage, rideCage, ripe, supplies } from './pit.js';

/** Under Head Office. Whoever stands about on the way out goes on at the shaft. */
export const subsidence = {
  id: 'subsidence', save: false, saveAs: 'landing', biome: 'office', weapons: GUNS,
  setup(m) { inOffice(m, 'boardroom'); m._try(() => m.ctx.chairman?.wreck?.(), 'wreck'); m.put('boardroom', 'cp_chairman'); },
  *play(m) { m.aim('', null); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); m.music('subsidence', 3); yield* m.cine.subsidence(); },
};

/** The player has been given the lamp: whoever dies after that has it at once and does not ride down again. The crew under the first bay has been dealt with. */ let lampHeld = false, crewDown = false;
export const landing = {
  id: 'landing', chapter: 23, name: 'Number One Pit', line: 'One bell to stop', biome: 'pit', weapons: GUNS,
  setup(m, how) { if (!how.respawn) lampHeld = false; inPit(m, 'landing', { lamp: lampHeld, main: !lampHeld }); if (how.respawn) m.put('landing', 'cp_landing'); else onCage(m, 'top'); },
  *play(m, how) {
    const { ctx } = m; ctx.player.heal?.(100, 'story'); m.music('pit_explore', 3); if (!how.respawn) crewDown = lampHeld = false; if (!crewDown) crewUnder(m, 'pa', 'landing', 'landing_under');
    if (!how.respawn) { m.aim('Ride the cage down'); const card = m.say('lark_pit_cage', { delay: 1 }); yield* rideCage(m, -1, 17); yield* m.until(() => card.done, 6); }
    // The lamp. Nothing happens until one has it.
    if (!lampHeld) {
      let told = null; const lamp = m.offer({ platform: 'landing', at: 'lamp_room', label: 'Take a lamp', radius: 2.6, onUse: () => { lampHeld = true; if (told && !told.started) told.done = true; /* no need to be told any more */ m.lamp(); m.hints.offer('lamp', { seconds: 9 }); } }); if (!how.respawn) m.say('office_pit_landing', { delay: 0.3 }); told = m.say('lark_pit_lamp', { delay: 0.5, wait: 30 }); m.aim('Take a lamp off the rack', ['landing', 'lamp_room'], { kind: 'use', label: 'Cap lamp', use: () => lamp.use() }); yield lamp;
      m.aim('', null); yield 1.1; yield* m.cine.lampsOut(); yield 0.2;
    }
    // The first roof. It hangs over them for as long as it takes; whoever would rather shoot them may.
    m.aim('Look into the hall', ['landing', [0, lv(1), 17.4]]); yield* m.until(() => Math.abs(m.local('landing').x) < 6 || m.local('landing').z < 14, 60);
    if (!crewDown) {
      const gone = m.cleared('pa'), drop = 'Bring the roof down on them'; if (!(how.respawn && m.dialogue.heard.has('lark_pit_roof'))) m.say('lark_pit_roof', { priority: 'urgent' }); yield* m.race({ gone, late: fight(m, 'landing', drop, ['pa'], () => m.bay('landing', 'n1')?.state === 'down' || gone(), drop), wait: 100 });
      if (!gone()) { m.spawns.rouse('pa'); m._try(() => ctx.enemies.alert?.(), 'alert'); m.music('pit_combat', 1.4); m.aim('Clear the hall'); yield gone; } crewDown = true; m.aim(''); yield 1.6;
    }
    // More of them, and one prop between them and the hall. A shut road is worth twelve seconds and whoever was standing in it.
    if (!(how.respawn && m.dialogue.heard.has('lark_pit_road'))) m.say('lark_pit_road', { priority: 'urgent' }); m.music('pit_combat', 1.4); const all = m.cleared('pb'), coming = () => (ctx.enemies.alive ?? []).some((e) => e.tag === 'pb' && e.root && e.root.position.z < 4.6);
    m.wave('pb', 'landing', [['drudge', 'landing_6', { delay: 0.6 }], ['drudge', 'landing_low_3', { delay: 1.4 }], ['skitter', 'landing_hatch_2', { delay: 6 }], ['drudge', 'landing_low_1', { delay: 9, min: 1 }], ['skitter', 'landing_hatch_1', { delay: 15 }], ['drudge', 'landing_low_2', { delay: 17, min: 2 }]]);
    const guide = m.go(function* () { for (;;) { const shut = () => ripe(m, 'landing', 'n2') && m.local('landing').z > 5.2 && coming(); if (shut()) { aimPlate(m, 'landing', 'n2', 'Shut the road'); m.hints.offer('roof', { seconds: 8 }); yield () => !shut(); } m.aim('Hold the hall'); yield 0.3; } }, 'road guide');
    yield all; guide.cancel(); m.hints.drop('roof'); m.music('pit_explore', 3); supplies(m, 'landing', 1, [['ammo', -1, 6.4], ['health', 1, 6.4]]); yield 0.9;
    m.aim('Go down the road', ['landing', 'cp_landing_mid']); yield m.past('landing', 0);
  },
};

/** The low room has been cleared once: whoever dies beyond the ledge goes straight back to it. */ let lowDown = false;
/** The way over the ledge. */ const OVER = { id: 'n3', drop: 'Bring the roof down under the ledge', up: 'Climb the fall' };
export const landingMid = {
  id: 'landing_mid', chapter: 23, name: 'The low room', biome: 'pit', weapons: GUNS,
  setup(m) { inPit(m, 'landing', { main: false }); m.put('landing', 'cp_landing_mid'); },
  *play(m, how) {
    if (!how.respawn) lowDown = false; if (how.fresh) yield 0.7;
    if (!lowDown) {
      m.music('pit_combat', 1.2); m.wave('pc', 'landing', [['drudge', 'landing_low_5', { delay: 0.3 }], ['drudge', 'landing_low_6', { delay: 1.2 }], ['skitter', 'landing_hatch_3', { delay: 5 }], ['drudge', 'landing_low_3', { delay: 7, min: 1 }], ['stoker', 'landing_low_4', { delay: 11, min: 2 }], ['skitter', 'landing_drop_3', { delay: 13, intro: 'drop' }]]);
      yield* fight(m, 'landing', 'Clear the low room', ['pc'], m.cleared('pc')); lowDown = true; m.music('pit_explore', 3); supplies(m, 'landing', 0, [['ammo', 5, -4.6], ['health', 6.6, -4.6]]); yield 0.8;
    } else m.music('pit_explore', 2);
    // Up. The crew on the other side stands under a bay of its own, and the ledge looks down on it.
    crewUnder(m, 'pd', 'landing', 'landing_under_n4'); if (!(how.respawn && m.dialogue.heard.has('lark_pit_fall'))) m.say('lark_pit_fall'); yield* climb(m, 'landing', 'n3', OVER);
    const gone = m.cleared('pd'), drop = 'Bring the roof down on them'; yield* m.race({ gone, down: fight(m, 'landing', 'Clear the lower road', ['pd'], () => m.bay('landing', 'n4')?.state === 'down' || m.local('landing').y < lv(0) + 1 || gone(), drop, OVER), wait: 60 });
    m.music('pit_combat', 1.4); if (!gone()) { m.spawns.rouse('pd'); m._try(() => m.ctx.enemies.alert?.(), 'alert'); }
    m.wave('pe', 'landing', [['drudge', 'landing_big_4', { delay: 1 }], ['drudge', 'landing_big_3', { delay: 3 }], ['skitter', 'landing_hatch_6', { delay: 7 }], ['stoker', 'landing_heavy', { delay: 10, min: 1 }], ['drudge', 'landing_big_2', { delay: 14, min: 2 }]]);
    yield* fight(m, 'landing', 'Clear the lower road', ['pd', 'pe'], () => gone() && m.cleared('pe')(), undefined, OVER); m.music('pit_explore', 3); supplies(m, 'landing', 0, [['ammo', 1.4, -20.4], ['health', -1.4, -20.4]]); yield 0.9; m.say('lark_pit_landing_clear');
    yield* goDown(m, 'landing', 'beltroad', 'Go on down', () => crewUnder(m, 'ba', 'beltroad', 'beltroad_under'), OVER);
  },
};
