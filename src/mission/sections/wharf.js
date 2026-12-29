// Supper, and what comes up the hill to it; then Basin Nine's own wharf. Local z runs from 24 to -24 (gate). The overflow `w1` crosses the right quay at z -5..-1 under a swing bridge, and the plate for it is on this side: the lesson.
// Then lock 9, `w2`, x -5..5: the way out is through its bottom gates (z -17.6), and it is full.
import { GUNS } from './common.js';
import { at, bed, crewIn, drain, fight, gift, goThrough, here, onCut, quay, SHAFT, spread, supplies } from './cut.js';

/** The lit street, midnight, and the deed. */
export const midnight = {
  id: 'midnight', save: false, saveAs: 'wharf', biome: 'town', weapons: GUNS,
  *play(m) { m.aim('', null); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); m.music('midnight', 2); yield* m.cine.midnight(); },
};

const Q = quay(0), B = bed(0);
let crewDown = false;
export const wharf = {
  id: 'wharf', chapter: 31, name: 'The Wharf', line: 'Goods are left at the owner\'s risk', biome: 'cut', weapons: GUNS,
  setup(m) { onCut(m, 'wharf'); m.put('wharf', 'cp_wharf'); },
  *play(m, how) {
    if (!how.respawn) crewDown = false; m.ctx.player.heal?.(100, 'story'); m.music('cut_explore', 3); m.shaft(SHAFT.wharf, 20); if (!how.respawn) { m.ctx.ui?.caption?.('THE WHARF', 'Basin Nine. All lots to be viewed in the dark', 3.4, true); m.say('office_wharf', { delay: 0.8 }); }
    const over = at(m, 'wharf', (l) => l.z < -5.6 && l.y > 1);
    if (!crewDown) {
      if (!m.spawns.left('wa')) crewIn(m, 'wa', 'wharf', 'wharf_lane'); m.aim('Go along the quay', ['wharf', [9.4, Q, 10.4]]); const gone = m.cleared('wa'); yield* m.until(() => gone() || (here(m, 'wharf') && m.local('wharf').z < 13.6), 40);
      if (!how.respawn || !m.dialogue.heard.has('lark_wharf_plate')) m.say('lark_wharf_plate', { priority: 'urgent' }); yield* gift(m, 'wharf', 'w1', 'wa', 'Shoot the amber plate', { over, wait: 75 }); m.music('cut_combat', 1.4);
      // More of them, and they come over the same bridge. The paddle has its eight seconds and can be shot again.
      m.wave('wb', 'wharf', [['drudge', 'wharf_4', { delay: 0.8 }], ['drudge', 'wharf_5', { delay: 2.4 }], ['skitter', 'wharf_hatch_2', { delay: 6 }], ['drudge', 'wharf_9', { delay: 8, min: 1 }], ['wasp', 'wharf_air_2', { delay: 11, min: 1 }], ['skitter', 'wharf_drop_1', { delay: 13, intro: 'drop', min: 2 }]]);
      const clear = () => m.cleared('wa')() && m.cleared('wb')(); yield* fight(m, 'wharf', 'Clear the quay', ['wa', 'wb'], clear, { drop: 'Wash them off the bridge' }); crewDown = true; m.music('cut_explore', 3); supplies(m, 'wharf', [['ammo', 10.6, Q, 2], ['health', 12.2, Q, 2]]); yield 0.8;
    }
    m.aim('Cross the bridge', ['wharf', 'cp_wharf_mid']); yield over;
  },
};

let sideDown = false;
export const wharfMid = {
  id: 'wharf_mid', chapter: 31, name: 'Lock nine', biome: 'cut', weapons: GUNS,
  setup(m) { onCut(m, 'wharf'); m.put('wharf', 'cp_wharf_mid'); },
  *play(m, how) {
    if (!how.respawn) sideDown = false; if (how.fresh) yield 0.7; const down = () => here(m, 'wharf') && m.local('wharf').y < 2.4 && Math.abs(m.local('wharf').x) < 5 && m.local('wharf').z > -17 && m.pound('wharf', 'w2')?.state !== 'high';
    if (!sideDown) {
      m.music('cut_combat', 1.4); m.wave('wc', 'wharf', spread(m, 2.4, [['drudge', 'wharf_9', { delay: 0.4 }], ['drudge', 'wharf_8', { delay: 1.8 }], ['skitter', 'wharf_hatch_4', { delay: 5 }], ['drudge', 'wharf_heavy', { delay: 7 }], ['drudge', 'wharf_heavy_2', { delay: 9, min: 1 }], ['lancer', 'wharf_6', { delay: 10, min: 2 }], ['stoker', 'wharf_5', { delay: 12, min: 2 }], ['skitter', 'wharf_drop_2', { delay: 14, intro: 'drop', min: 1 }]]));
      yield* fight(m, 'wharf', 'Clear the lock side', ['wc'], () => m.cleared('wc')() || down()); m.spawns.dismiss('wc'); sideDown = true; m.music('cut_explore', 3); supplies(m, 'wharf', [['ammo', 9.6, Q, -9.6], ['health', 8, Q, -9.8]]); yield 0.6;
    } else m.music('cut_explore', 2);
    // The water out of the way, and through where it stood.
    m.say('lark_wharf_lock', { once: how.respawn }); m.go(function* () { yield () => m.pound('wharf', 'w2')?.state === 'low' && down(); m.wave('wd', 'wharf', [['skitter', 'wharf_hatch_5', { delay: 0.4 }], ['drudge', 'wharf_8', { delay: 0.8, min: 1 }]]); }, 'from above');
    // One can drop into the tail bay from the quay as well. The door there is worked by the lock: it stays shut until the water has been let out once.
    let dry = false; const before = () => (dry ||= (m.pound('wharf', 'w2')?.state ?? 'low') === 'low') && here(m, 'wharf') && m.local('wharf').z < -18.4 && m.local('wharf').y < 3, through = () => drain(m, 'wharf', { gate: 'w2', pound: 'w2', vent: 'Let the water out of the lock', go: 'Go through the bottom gates', to: [0, B + 1.2, -21], over: before }); yield* through();
    // Held low as long as they are in there: the leaf would shut on nobody, but it would shut in front of them.
    m.holdPound('wharf', 'w2', true); yield* goThrough(m, 'wharf', 'flight', 'Go down to the flight', { away: { is: () => m.on('wharf')() && m.local('wharf').z > -16.5, back: through } }); m.spawns.dismiss('wd');
  },
};
