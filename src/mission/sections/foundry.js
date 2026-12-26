// The Vesper, second car: a hammer to learn, the casting floor with everyone on it, a second hammer with a way round, and the last guard.
// Local z runs from 28 (rear) to -28. The catwalks are 3.4 m above the floor.
import { D, GUNS, onVesper } from './common.js';

const base = (m) => { onVesper(m); m.door('slagcar', 'blast_door', true, 0); m.presses('foundry', true); };
export const foundry = {
  id: 'foundry', chapter: 9, name: 'Foundry', line: 'Vesper, car 2', biome: 'char', weapons: GUNS,
  setup(m) { base(m); m.put('foundry', 'cp_foundry'); },
  *play(m) {
    // Nobody shoots here: the hammer is the whole lesson.
    m.presses('foundry', true); m.music('char_explore', 2.5); m.say('lark_press', { delay: 0.7 }); m.aim('Go under the hammer while it lifts', ['foundry', [0, D, 13.6]]); m.hints.offer('press', { seconds: 30, when: () => { const z = m.local('foundry').z; return z < 24 && z > 14.5; } }); yield m.past('foundry', 14.2); m.hints.drop('press');
  },
};

export const foundryMid = {
  id: 'foundry_mid', chapter: 9, name: 'Casting floor', biome: 'char', weapons: GUNS,
  setup(m) { base(m); m.put('foundry', 'cp_foundry_mid'); },
  *play(m, how) {
    if (how.fresh) yield 0.8; m.music('char_combat', 1.2); m.aim('Clear the casting floor'); m.ladles('foundry', true);
    // A stoker that somebody keeps mending. It starts at the far end: there is a hammer behind the player.
    m.wave('fa', 'foundry', [['stoker', 'fnd_6', { delay: 0.6 }], ['drudge', 'fnd_5', { delay: 1.2 }], ['mender', 'fnd_air_1', { delay: 2.5 }], ['drudge', 'fnd_4', { delay: 9, min: 1, intro: 'climb' }], ['mender', 'fnd_air_2', { delay: 14, min: 2 }]]);
    yield* m.until(m.cleared('fa', 1), 80); m.music('char_combat_high', 2); if (!how.respawn) m.say('auditor_foundry', { priority: 'banter' });
    // The mortar stands on the cross catwalk. Up the stairs, or wait for it to open.
    m.wave('fb', 'foundry', [['thumper', 'fnd_10'], ['skitter', 'fnd_skit_1', { delay: 2 }], ['skitter', 'fnd_skit_2', { delay: 3, min: 1 }], ['stoker', 'fnd_6', { delay: 7, min: 1 }], ['mender', 'fnd_air_2', { delay: 9, min: 1 }], ['drudge', 'fnd_8', { delay: 8 }], ['skitter', 'fnd_skit_3', { delay: 12, min: 2 }]]);
    yield () => m.cleared('fa')() && m.cleared('fb')(); m.music('char_combat', 3); yield 1.2;
  },
};

export const foundryRush = {
  id: 'foundry_rush', chapter: 9, name: 'Second shift', biome: 'char', weapons: GUNS,
  setup(m) { base(m); m.put('foundry', 'cp_foundry_mid'); },
  *play(m, how) {
    // Two stokers with a mender between them, and rifles from the catwalk.
    if (how.fresh) yield 0.8; m.ladles('foundry', true); m.music('char_combat_high', 1.5); m.aim('Clear the casting floor');
    m.wave('fd', 'foundry', [['stoker', 'fnd_5', { delay: 0.5 }], ['drudge', 'fnd_7', { delay: 2.5 }], ['mender', 'fnd_air_1', { delay: 4 }], ['stoker', 'fnd_3', { delay: 10, min: 1 }], ['wasp', 'fnd_air_2', { delay: 14 }], ['thumper', 'fnd_10', { delay: 16, min: 2 }], ['drudge', 'fnd_9', { delay: 18, min: 2 }]]);
    yield m.cleared('fd'); m.ladles('foundry', false); m.music('char_combat', 3); yield 1.4;
  },
};

/** Weapons and patches for the big fight, on the ingots where it starts. */
const supplies = (m) => { for (const [kind, x] of [['grenade', -0.6], ['ammo', 0.2], ['health', 1]]) m._try(() => m.ctx.weapons.pickups?.spawn?.({ kind, platform: 'foundry', pos: m.ctx.convoy.get('foundry').toWorld(m._at([x, D + 1.5, 11.6])) }), 'pickup'); };
export const foundryBig = {
  id: 'foundry_big', chapter: 9, name: 'The last guard', biome: 'char', weapons: GUNS,
  setup(m) { base(m); m.put('foundry', 'cp_foundry_mid'); },
  *play(m, how) {
    // The guard comes onto the casting floor, not in front of the cast house: it needs room to be walked around, and so does the player.
    if (how.fresh) yield 0.9; supplies(m); m.music('char_combat_high', 1.5); m.aim('Break the last guard'); m.hints.offer('mender', { seconds: 5 }); const rear = m.local('foundry').z > 1.5;
    m.wave('fc', 'foundry', [['bulwark', rear ? 'fnd_6' : 'fnd_3'], ['mender', 'fnd_air_2', { delay: 2.5 }], ['skitter', 'fnd_skit_1', { delay: 13 }], ['skitter', 'fnd_skit_3', { delay: 14.5, min: 1 }], ['mender', 'fnd_air_1', { delay: 24, min: 1 }], ['skitter', 'fnd_skit_2', { delay: 27, min: 2 }]]);
    yield m.cleared('fc'); m.music('char_explore', 3); yield 0.8;
    // The second hammer, with a way round it, and what is left of the crew behind it.
    m.say('lark_press_2'); m.aim('Get past the second hammer', ['foundry', 'cp_foundry_big']); yield m.past('foundry', -9.5); m.wave('fe', 'foundry', [['drudge', 'fnd_12'], ['drudge', 'fnd_heavy', { delay: 0.8, min: 1 }], ['skitter', 'fnd_skit_4', { delay: 5 }], ['skitter', 'fnd_skit_5', { delay: 6, min: 1 }]]); m.music('char_combat', 1.5);
    yield m.past('foundry', -14.8); m.aim('Clear the way to the cast house'); yield m.cleared('fe'); m.presses('foundry', false); m.music('char_explore', 4); yield 0.8;
    m.say('lark_foundry_clear'); m.aim('Go on to the cast house', ['casthouse', [0, D, 29.6]], { kind: 'leap' }); yield m.on('casthouse');
  },
};
