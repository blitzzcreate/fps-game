// The Vesper, first car: troughs of molten slag, ladles that pour, then her own machines one kind at a time: a stoker, a mortar, both.
// Local z runs from 25 (rear, where the player boards) to -25 (blast door).
import { D, GUNS, onVesper, quietLadles } from './common.js';

export const slagcar = {
  id: 'slagcar', chapter: 8, name: 'Slag Car', line: 'Vesper, car 1', biome: 'char', weapons: GUNS,
  setup(m) { onVesper(m); m.put('slagcar', 'cp_slagcar'); },
  *play(m, how) {
    quietLadles(m); m.music('char_explore', 2.5); if (!how.respawn) m.say('pa_vesper', { delay: 0.8 }); m.aim('Move up the slag car', ['slagcar', [1.9, D, 0.6]], { show: false }); m.hints.offer('slag', { seconds: 7, when: () => m.local('slagcar').z < 17 });
    yield* m.until(m.past('slagcar', 17.6), 12);
    // One ladle by itself, where the player can watch it land.
    m.ladles('slagcar', true); m.pour('slagcar', 'pour_s2'); m.say('lark_slag'); yield* m.until(m.past('slagcar', 11), 5);
    m.music('char_combat', 1.5); m.wave('sa', 'slagcar', [['drudge', 'slag_e2'], ['drudge', 'slag_e3', { delay: 0.8 }], ['drudge', 'slag_e1', { delay: 4, min: 1, intro: 'climb' }], ['skitter', 'slag_skit_1', { delay: 6, min: 2 }]]);
    yield () => m.cleared('sa', 0)() || m.past('slagcar', 1.4)();
    // A stoker with nobody else around: walk backwards, get at the tank.
    yield 0.6; m.say('lark_stokers'); m.aim('Shoot the tank on its back'); m.hints.offer('tank', { seconds: 9 }); m.wave('sb', 'slagcar', [['stoker', m.local('slagcar').z > 4 ? 'slag_e3' : 'slag_e5']]); yield m.cleared('sb');
    yield* m.until(m.cleared('sa'), 40); yield 1;
    // The same again with company: rifles to keep you behind something, and one that burns you out of there.
    m.aim('Clear the way'); const far = m.local('slagcar').z > 4; m.wave('sb', 'slagcar', [['drudge', far ? 'slag_e3' : 'slag_e4', { intro: 'climb' }], ['stoker', 'slag_e5', { delay: 1.5 }], ['drudge', 'slag_e4', { delay: 3, min: 1, intro: 'climb' }], ['wasp', 'slag_air_1', { delay: 6 }], ['wasp', 'slag_air_2', { delay: 8, min: 1 }], ['skitter', 'slag_skit_2', { delay: 9, min: 2 }]]); yield m.cleared('sb');
    yield 0.6; m.aim('Move up the slag car', ['slagcar', 'cp_slagcar_mid']); m.music('char_explore', 3); yield m.past('slagcar', 1.6);
  },
};

export const slagcarMid = {
  id: 'slagcar_mid', chapter: 8, name: 'Mortars', biome: 'char', weapons: GUNS,
  setup(m) { onVesper(m); m.ladles('slagcar', true); m.put('slagcar', 'cp_slagcar_mid'); },
  *play(m, how) {
    if (how.fresh) yield 0.8; else m.say('auditor_slag', { priority: 'banter' }); m.music('char_combat', 1.2);
    // A mortar at the back with rifles in front of it: cover stops one of the two.
    m.say('lark_thumpers', { delay: 0.4 }); m.aim('Get to the mortar'); m.hints.offer('mortar', { seconds: 7, when: () => m.cleared('sc')() === false }); m.wave('sc', 'slagcar', [['thumper', 'slag_e7'], ['drudge', 'slag_e5', { delay: 1 }], ['drudge', 'slag_e4', { delay: 1.6, min: 1 }], ['drudge', 'slag_e8', { delay: 7, min: 2, intro: 'climb' }]]);
    yield* m.until(m.cleared('sc', 1), 80);
    // Then everything this car has.
    m.music('char_combat_high', 1.5); m.aim('Clear the slag car'); m.wave('sd', 'slagcar', [['stoker', 'slag_e6', { delay: 1 }], ['mender', 'slag_air_2', { delay: 2.5 }], ['skitter', 'slag_skit_3', { delay: 5 }], ['skitter', 'slag_skit_4', { delay: 6.2, min: 1 }], ['drudge', 'slag_e8', { delay: 8, intro: 'climb', min: 1 }], ['thumper', 'slag_e7', { delay: 13, min: 2 }]]);
    yield () => m.cleared('sd')() && m.cleared('sc')(); yield 0.8;
    // The door takes its time.
    m.say('lark_door2'); m.aim('Hold out until the door opens', ['slagcar', [0, D, -20.4]], { show: false }); m.wave('se', 'slagcar', [['skitter', 'slag_skit_4', { delay: 1 }], ['skitter', 'slag_skit_1', { delay: 1.8 }], ['wasp', 'slag_air_1', { delay: 3 }], ['drudge', 'slag_e4', { delay: 4.5, intro: 'climb' }], ['skitter', 'slag_skit_2', { delay: 7, min: 1 }], ['wasp', 'slag_air_2', { delay: 8, min: 1 }], ['stoker', 'slag_e2', { delay: 9.5, min: 1 }], ['skitter', 'slag_skit_3', { delay: 12, min: 2 }]]);
    yield 9; yield m.cleared('se'); m.ladles('slagcar', false); m.music('char_explore', 4);
    m.door('slagcar', 'blast_door', true, 3.2); m.aim('Go through the blast door', ['slagcar', [0, D, -24.4]]); yield m.past('slagcar', -23.4); m.aim('Cross to the foundry', ['foundry', [0, D, 25.6]], { kind: 'leap' }); yield m.on('foundry');
  },
};
