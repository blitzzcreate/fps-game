// The Counting House: four galleries round an open well, and the biggest fight of the chapter on all of them. Local z runs from 32 to -32 (board_door, on the fourth gallery).
// The paternoster `d` in the middle calls at a bridge on the first three. Steps go up to the third. The fourth is reached by hoist `e` (right, in front), by `f` (left, at the back), or by the weight of either.
import { ascend, clearUp, few, goOn, GUNS, HD, inOffice, lv, shutIn, storey, supplies, upAt } from './common.js';

/** The way up to the door. */ const TOP = { hoist: 'e', at: [0, 1, 2, 3], to: 4 };
const UP = 'Take the hoist to the fourth gallery';

/** On hard both big fights come in halves, and a half that has been beaten is not repeated after a death: all of it at once was more than anybody got through. Which halves are down: the crew on the floor, the first two of the reception. */ let floorDown = false, frontDown = false;
export const counting = {
  id: 'counting', chapter: 21, name: 'The Counting House', line: 'Two hundred desks', biome: 'office', weapons: GUNS,
  setup(m) { inOffice(m, 'counting'); m.put('counting', 'cp_counting'); },
  *play(m, how) {
    shutIn(m, 'records', 'hall_door', 3, 'counting'); m.music('office_explore', 2); m.aim('Go in between the desks', ['counting', [0.2, HD, 23]]); if (!how.respawn) { const line = m.say('office_hq_counting', { delay: 0.7 }); yield* m.until(m.past('counting', 24.6), 30); yield* m.until(() => line.done, 5); } else yield* m.until(m.past('counting', 24.6), 12);
    const hard = m.spawns.level >= 2; if (!how.respawn) floorDown = false;
    m.music('office_combat', 1.6); m.aim('Clear the floor'); if (!floorDown) m.wave('ca', 'counting', [['drudge', 'counting_1'], ['drudge', 'counting_3', { delay: 2 }], ['drudge', 'counting_4', { delay: 6, min: 1 }], ['skitter', 'counting_drop_2', { delay: 9, intro: 'drop' }], ['drudge', 'counting_up_2', { delay: 12 }]]); yield* m.until(m.cleared('ca', few(m)), hard ? 200 : 60); floorDown = hard;
    m.wave('cb', 'counting', [['usher', null, { hoist: 'f', or: 'counting_7', delay: 0.6 }], ['drudge', 'counting_6', { delay: 4 }], ['stoker', 'counting_8', { delay: 9 }], ['skitter', 'counting_hatch_4', { delay: 12 }], ['lancer', 'counting_up_6', { delay: 15, min: 2 }]]);
    yield () => m.cleared('ca')() && m.cleared('cb')(); m.music('office_explore', 3); supplies(m, 'counting', 0, [['ammo', 1.8, 4.6], ['health', 3.2, 4.6]]); yield 1;
    // Up the well on something that never stops.
    m.say('lark_hq_paternoster'); yield* ascend(m, 'counting', { hoist: 'd', at: [0, 1], to: 2 }, { up: 'Step onto the paternoster', ride: 'Step off on the second gallery' }); m.aim('Go round to the front', ['counting', 'cp_counting_mid']); yield () => upAt(m, 'counting', 2)() && m.local('counting').z < -17;
  },
};

export const countingMid = {
  id: 'counting_mid', chapter: 21, name: 'Second gallery', biome: 'office', weapons: GUNS,
  setup(m) { inOffice(m, 'counting'); m.put('counting', 'cp_counting_mid', 180); },
  *play(m, how) {
    // Somebody new, and nearly by himself, on the far side of the well.
    if (how.fresh) yield 0.8; m.music('office_combat', 1.2); m.aim('Stop the registrar'); m.wave('cc', 'counting', [['registrar', 'counting_heavy_2', { delay: 0.8 }], ['drudge', 'counting_up_9', { delay: 5 }], ['skitter', 'counting_hatch_5', { delay: 10, min: 1 }]]);
    yield* m.until(m.cleared('cc', few(m)), 80); m.aim('Clear the galleries');
    m.wave('cd', 'counting', [['usher', null, { hoist: 'e', or: 'counting_up_10', delay: 0.8 }], ['drudge', 'counting_up_7', { delay: 4 }], ['drudge', 'counting_up_11', { delay: 8 }], ['mender', 'counting_air_1', { delay: 11, min: 1 }], ['usher', null, { hoist: 'f', or: 'counting_up_8', delay: 14, min: 1 }], ['skitter', 'counting_hatch_6', { delay: 17 }]]);
    yield () => m.cleared('cc')() && m.cleared('cd')(); m.music('office_explore', 3); supplies(m, 'counting', 2, [['ammo', -12.4, -21.4], ['health', -14.4, -21.4]]); yield 1; m.aim('Go up to the third gallery', ['counting', 'cp_counting_big']); yield () => storey(m, 'counting') >= 3 && upAt(m, 'counting', 3)();
  },
};

/** Both waves round the well have been fought once: whoever falls to the reception above goes back to the hoist. */ let wellDown = false;
export const countingBig = {
  id: 'counting_big', chapter: 21, name: 'Round the well', biome: 'office', weapons: GUNS,
  setup(m) { inOffice(m, 'counting'); m.put('counting', 'cp_counting_big', 180); },
  *play(m, how) {
    const hard = m.spawns.level >= 2; if (!how.respawn) wellDown = frontDown = false; if (how.fresh) yield 0.9;
    if (!wellDown) {
      supplies(m, 'counting', 3, [['grenade', -12, -22.4], ['ammo', -13.4, -22.6]]); m.music('office_combat', 1); m.aim('Clear the well');
      m.wave('ce', 'counting', [['drudge', 'counting_big_2', { delay: 0.4 }], ['drudge', 'counting_big_1', { delay: 3 }], ['usher', null, { hoist: 'f', or: 'counting_big_3', delay: 6 }], ['lancer', 'counting_big_4', { delay: 10, min: 1 }], ['skitter', 'counting_hatch_7', { delay: 13 }]]); yield* m.until(m.cleared('ce', few(m)), 75);
      m.music('office_combat_high', 1.8); m.wave('cf', 'counting', [['registrar', 'counting_big_3', { delay: 0.8 }], ['drudge', 'counting_big_4', { delay: 3 }], ['usher', null, { hoist: 'e', or: 'counting_big_6', delay: 7 }], ['mender', 'counting_air_2', { delay: 10, min: 1 }], ['skitter', 'counting_hatch_8', { delay: 13 }], ['stoker', 'counting_big_5', { delay: 17 }], ['usher', null, { hoist: 'f', or: 'counting_big_1', delay: 21, min: 1 }]]);
      yield () => m.cleared('ce')() && m.cleared('cf')(); wellDown = true; m.music('office_explore', 3); supplies(m, 'counting', 3, [['health', -13.4, -22.6], ['ammo', 13.4, -20.6], ['health', 13.4, -22]]); yield 1.4;
    } else m.music('office_explore', 2);
    const front = [['drudge', 'counting_big_12', { delay: 0.2 }], ['drudge', 'counting_big_11', { delay: 1.4 }]], back = [['registrar', 'counting_heavy_3', { delay: 5 }], ['skitter', 'counting_drop_6', { delay: 9, intro: 'drop' }], ['drudge', 'counting_big_8', { delay: 12, min: 1 }]]; let met = false;
    m.go(function* () { yield () => m.local('counting').y > lv(3) + 2.2; if (!hard) m.wave('cg', 'counting', [...front, ...back]); else { if (!frontDown) { m.wave('cg', 'counting', front); yield m.cleared('cg'); frontDown = true; yield 2; } m.wave('cg', 'counting', back.map(([t, k, o]) => [t, k, { ...o, delay: o.delay - 4 }])); } met = true; }, 'reception');
    yield* ascend(m, 'counting', TOP, { up: UP }); m.music('office_combat_high', 1); yield* clearUp(m, 'counting', TOP, () => met && m.cleared('cg')(), 'Clear the way to the door', UP);
    m.music('office_explore', 4); supplies(m, 'counting', 4, [['ammo', 1, -26.4], ['health', -1, -26.4]]); yield 1; m.say('lark_hq_counting_clear'); yield* goOn(m, 'counting', 'board_door', TOP, 'boardroom', 'Go into the boardroom', UP);
  },
};
