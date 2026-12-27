// The transfer shed: a roof, docks along both walls, live rail across the floor and one road that comes in behind you. No mortars in here.
// Local z runs from 26 (rear) to -26 (door). The road enters at z = 21 on the left and runs up x = -6; live rail at z = 10.7 and -1.8 and on the docks.
import { aimPoints, GUNS, lies, onYard, shutBehind, YD } from './common.js';

export const depot = {
  id: 'depot', chapter: 13, name: 'Transfer Shed', line: 'Indoors, and it hums', biome: 'yard', weapons: GUNS,
  setup(m) { onYard(m); m.put('depot', 'cp_depot'); },
  *play(m, how) {
    // Nobody shoots here: the first strip is the whole lesson. It can be walked round, or counted.
    shutBehind(m, 'sorting', 'gate', 'depot', 22.4); m.live('depot', true); m.music('yard_explore', 2.5); m.say('lark_live', { delay: 0.6 }); m.hints.offer('live_rail', { seconds: 25, when: () => { const z = m.local('depot').z; return z < 21 && z > 9; } });
    m.aim('Cross the live rail', ['depot', [1, YD, 7.2]]); yield m.past('depot', 9.2); m.hints.drop('live_rail');
    m.music('yard_combat', 1.2); m.aim('Clear the docks'); if (!how.respawn) m.say('dispatch_depot', { priority: 'banter', delay: 1.5 });
    m.wave('da', 'depot', [['drudge', 'dep_5'], ['drudge', 'dep_6', { delay: 0.8 }], ['drudge', 'dep_8', { delay: 2 }], ['wasp', 'dep_air_2', { delay: 8, min: 1 }], ['drudge', 'dep_7', { delay: 9, intro: 'drop', min: 2 }]]);
    // And then the road behind us, which has been quiet so far.
    yield 5; yield* m.send('depot', 'e', { kind: 'box', speed: 9, warn: 2.2 }); yield 7; m.wagons('depot', true);
    m.wave('da', 'depot', [['skitter', 'dep_3', { intro: 'drop' }], ['skitter', 'dep_4', { intro: 'drop', delay: 1 }], ['pointsman', 'dep_8', { intro: 'drop', delay: 3 }], ['lancer', 'dep_5', { delay: 5, min: 1 }]]);
    yield m.cleared('da'); m.music('yard_explore', 3); yield 0.9; m.aim('Move up through the shed', ['depot', 'cp_depot_mid']); yield m.past('depot', 3.6);
  },
};

export const depotMid = {
  id: 'depot_mid', chapter: 13, name: 'Loading docks', biome: 'yard', weapons: GUNS,
  setup(m) { onYard(m); m.live('depot', true); m.wagons('depot', true); m.put('depot', 'cp_depot_mid'); },
  *play(m, how) {
    if (how.fresh) yield 0.8; m.music('yard_combat', 1.2); m.aim('Clear the way to the big doors');
    m.wave('db', 'depot', [['stoker', 'dep_9'], ['drudge', 'dep_5', { delay: 1.5 }], ['mender', 'dep_air_2', { delay: 3 }], ['skitter', 'dep_7', { delay: 6, intro: 'drop' }], ['skitter', 'dep_8', { delay: 7, intro: 'drop', min: 1 }], ['drudge', 'dep_6', { delay: 9, min: 1 }], ['pointsman', 'dep_11', { delay: 10, intro: 'stand' }]]);
    yield* m.until(m.cleared('db', 1), 80); m.music('yard_combat_high', 1.8);
    // The last guard stands at the end of the spur, which is a poor place to stand.
    m.wave('dc', 'depot', [['bulwark', 'dep_heavy', { delay: 0.8 }], ['mender', 'dep_air_2', { delay: 4, min: 1 }], ['pointsman', 'dep_11', { delay: 7, intro: 'stand' }], ['coupler', 'dep_12', { delay: 16, intro: 'drop' }], ['skitter', 'dep_3', { delay: 20, intro: 'drop', min: 1 }], ['skitter', 'dep_4', { delay: 21, intro: 'drop', min: 2 }]]);
    if (!lies(m, 'depot', 'pe')()) { aimPoints(m, 'Put a wagon into the guard', 'depot', 'pe'); yield* m.race({ thrown: lies(m, 'depot', 'pe'), done: m.cleared('dc'), late: 25 }); } m.aim('Break the last guard');
    yield () => m.cleared('db')() && m.cleared('dc')(); m.wagons('depot', false); m.live('depot', false); m.music('yard_explore', 4); yield 0.9;
    m.say('lark_depot_clear'); m.door('depot', 'shed_door', true, 3.2); m.aim('Go out to the tower', ['depot', 'gate_depot']); yield m.past('depot', -23.4); m.aim('Go out to the tower', ['tower', 'cp_tower']); yield m.on('tower');
  },
};
