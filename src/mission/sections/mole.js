// Breakfast, and why it does not pour; then the fish quay. Local z runs from 36 (sea gate) to -36 (gate, x 4). The fish dock `m1` (x -3..7, z 12..22) is ice with a hopper over it and a crew on it: the lesson of the salt. The channel `m2`
// (z -6..5) is open water with a cold plate: the lesson of the cold. Behind it the breakwater, and from the loft (x 8..13, y 9) a run of ice with a lip that throws one over nine metres of frozen sea to the head of the mole.
import { GUNS } from './common.js';
import { at, crewIn, cross, fight, gift, goThrough, here, onWorks, spread, supplies, WD } from './icework.js';

/** The street in the morning, the pot, and the order. */
export const frost = {
  id: 'frost', save: false, saveAs: 'mole', biome: 'town', weapons: GUNS,
  *play(m) { m.aim('', null); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); m.music('frost', 2); yield* m.cine.frost(); },
};

/** How fast one comes in through the sea gate, m/s: it carries to the end of the glaze and not onto the dock. */ export const GLIDE = 7;
let crewDown = false;
export const mole = {
  id: 'mole', chapter: 35, name: 'The Mole', line: 'Nothing is to be moved until the hearing', biome: 'mole', weapons: GUNS,
  setup(m, how) { onWorks(m, 'mole'); m.put('mole', how.respawn ? 'cp_mole' : 'mole_start'); },
  *play(m, how) {
    if (!how.respawn) { crewDown = false; m.ctx.player.body.vel.set(0, 0, -GLIDE); } m.ctx.player.heal?.(100, 'story'); m.music('mole_explore', 3); m.chill(0.5, 20);
    if (!how.respawn) { m.ctx.ui?.caption?.('THE MOLE', 'The company\'s ice works. The boats are in', 3.4, true); m.say('lark_mole', { delay: 0.5 }); m.hints.offer('ice', { seconds: 7, when: () => m.ctx.player.onIce }); }
    const over = at(m, 'mole', (l) => l.z < 7);
    if (!crewDown) {
      if (!m.spawns.left('ma')) crewIn(m, 'ma', 'mole', 'mole_sheet'); m.aim('Look at the fish dock', ['mole', [4.4, WD, 24.6]]); const gone = m.cleared('ma'), seen = m.now + 2.4; yield* m.until(() => gone() || (m.now > seen && here(m, 'mole') && m.local('mole').z < 26.4), 40);
      if (!how.respawn || !m.dialogue.heard.has('lark_mole_plate')) m.say('lark_mole_plate', { priority: 'urgent' }); yield* gift(m, 'mole', 'salt', 's_m1', 'ma', 'Shoot the square plate', { over, wait: 75, from: [4.4, WD, 24.8] }); m.music('mole_combat', 1.4);
      // More of them, round the dock on both sides. The conveyor fills the hopper again.
      m.wave('mb', 'mole', spread(m, 1.4, [['drudge', 'mole_5', { delay: 1 }], ['drudge', 'mole_6', { delay: 4 }], ['skitter', 'mole_hatch_1', { delay: 8 }], ['drudge', 'mole_sheet_2', { delay: 13 }], ['drudge', 'mole_9', { delay: 17, min: 1 }], ['wasp', 'mole_air_1', { delay: 20, min: 1 }], ['skitter', 'mole_drop_2', { delay: 22, intro: 'drop', min: 2 }]]));
      yield* fight(m, 'mole', 'Clear the fish quay', ['ma', 'mb'], () => m.cleared('ma')() && m.cleared('mb')(), { salt: 'Drop the salt', skip: ['c_m1'] /* one thing at a time */ }); crewDown = true; m.music('mole_explore', 3); supplies(m, 'mole', [['ammo', 9, WD, 13], ['health', 10.2, WD, 11.6]]); yield 0.8;
    }
    if (!how.respawn) m.say('office_mole', { delay: 1, priority: 'banter', wait: 30 }); m.aim('Go on to the channel', ['mole', 'cp_mole_mid']); yield () => over() || m.near('mole', 'cp_mole_mid', 2.4)();
  },
};

/** Somewhere past the channel, whichever way; past the gap. */ const beyond = (m) => at(m, 'mole', (l) => l.z < -6 && l.y > WD - 0.3), onHead = (m) => at(m, 'mole', (l) => l.z < -29 && l.y > WD - 0.3);
const RUN = { run: 'run_lip', on: 'run_lip', off: 'mole_head_1' };
/** Up to the loft, down sitting, over the gap. Whoever has come up short is down on the frozen sea, and climbs out ahead. */
function* overTheLip(m) {
  const l = () => m.local('mole'), what = () => (l().z < -20 && l().z > -29 && l().y < WD - 0.3 ? 'sea' : l().y > WD + 1.6 && l().x > 7.8 && l().x < 13.4 ? 'run' : 'up'), g = m.go(function* () {
    for (;;) { const w = what(); if (w === 'run') { m.aim('Sit down, and do not let go', ['mole', [10.5, WD, -30.6]], { ride: RUN }); m.hints.offer('slide_ice', { seconds: 12 }); } else if (w === 'sea') m.aim('Climb out on the far side', ['mole', [10.5, WD, -29.8]]); else m.aim('Go up to the loft', ['mole', 'run_lip'], { ride: RUN }); yield () => what() !== w; yield 0.3; }
  }, 'lip guide'); yield onHead(m); g.cancel(); m.hints.drop('slide_ice');
}
let farDown = false, headDown = false;
export const moleMid = {
  id: 'mole_mid', chapter: 35, name: 'The channel', biome: 'mole', weapons: GUNS,
  setup(m, how) { onWorks(m, 'mole'); m.put('mole', how.respawn && farDown ? 'cp_mole_lip' : 'cp_mole_mid'); },
  *play(m, how) {
    if (!how.respawn) farDown = headDown = false; if (how.fresh) yield 0.7; const over = beyond(m);
    /** Whoever has gone back over the channel (or stands in it) is shown the way over again. */ const back = () => cross(m, 'mole', 'c_m2', { set: 'Shoot the round plate', go: 'Cross on the ice', near: [6.2, WD, 8.4], to: [5.1, WD, -8.4], out: () => [5.1, WD, m.local('mole').z > 0 ? 6.4 : -8.4], over }), away = { is: () => here(m, 'mole') && m.local('mole').z > -5.6 && (m.ctx.player.body.grounded || m.ctx.player.swimming), back };
    if (!farDown) {
      m.music('mole_explore', 2); if (!over()) { m.say('lark_mole_cold', { priority: 'urgent', once: how.respawn }); yield* back(); }
      m.music('mole_combat', 1.4); m.wave('mc', 'mole', spread(m, 1.5, [['drudge', 'mole_far_2', { delay: 0.4 }], ['drudge', 'mole_far_5', { delay: 3 }], ['skitter', 'mole_hatch_4', { delay: 7 }], ['drudge', 'mole_far_7', { delay: 10 }], ['drudge', 'mole_loft_1', { delay: 15 }], ['lancer', 'mole_far_8', { delay: 21, min: 1 }], ['drudge', 'mole_far_4', { delay: 24, min: 2 }], ['stoker', 'mole_heavy_2', { delay: 28, min: 2 }]]));
      yield* fight(m, 'mole', 'Clear the breakwater', ['mc'], () => m.cleared('mc')() || onHead(m)(), { away, salt: 'Drop the salt', cold: 'Freeze the channel' }); m.spawns.dismiss('mc'); farDown = true; m.music('mole_explore', 3); supplies(m, 'mole', [['ammo', 9.4, WD, -8], ['health', 5.4, WD, -9]]); yield 0.6;
    } else m.music('mole_explore', 2);
    if (!headDown) {
      if (!onHead(m)()) { m.say('lark_mole_lip', { once: how.respawn }); yield* keepOver(m, away, () => overTheLip(m), onHead(m)); }
      m.music('mole_combat', 1.4); m.wave('md', 'mole', [['drudge', 'mole_head_2', { delay: 0.3 }], ['skitter', 'mole_hatch_5', { delay: 1.4 }], ['drudge', 'mole_head_4', { delay: 2.6, min: 1 }], ['skitter', 'mole_hatch_6', { delay: 4, min: 2 }]]);
      const short = { is: () => here(m, 'mole') && m.local('mole').z > -28.6 && m.ctx.player.body.grounded, back: () => keepOver(m, away, () => overTheLip(m), onHead(m)) }; yield* fight(m, 'mole', 'Clear the head of the mole', ['md'], m.cleared('md'), { away: short }); headDown = true; m.music('mole_explore', 3); supplies(m, 'mole', [['ammo', 7.6, WD, -31]]); yield 0.6;
    }
    m.say('lark_mole_clear', { once: how.respawn }); yield* goThrough(m, 'mole', 'tankroom', 'Go in to the tank room', { away: { is: () => here(m, 'mole') && m.local('mole').z > -28.6 && m.ctx.player.body.grounded, back: () => keepOver(m, away, () => overTheLip(m), onHead(m)) } });
  },
};
/** A script with a way back to where it starts from, until `over()`. */
function* keepOver(m, away, script, over) { while (!over()) { const g = m.go(script(), 'way over'); yield () => over() || away.is(); g.cancel(); if (!over()) yield* away.back(); } }
