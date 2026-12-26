// Car five, the cargo tail: moving, sliding, the first crew units, the broken deck, wasps. Local z runs from 23 (stern) to -23.
import { DOWN, D } from './common.js';

const FIRST = [['drudge', 'tail_b_3', { ry: DOWN.left }], ['drudge', 'tail_b_2', { ry: DOWN.ahead }]];

export const tail = {
  id: 'tail', chapter: 1, name: 'Cargo Tail', line: 'Car 5', weapons: ['kestrel'],
  setup(m) { m.put('tail', 'player_start'); m.weather('clear', 0); m.grade('day', 0); },
  *play(m, how) {
    m.ctx.enemies.ease = 1; // the first car teaches; it should not punish
    if (how.intro) yield* m.cine.intro();
    m.music('explore', 3); m.aim('Move up the train', ['tail', [0, D, 9.4]], { show: false }); m.hints.offer('move', { seconds: 9 });
    if (!how.respawn) { m.say('pa_welcome', { delay: 0.7 }); m.say('lark_move', { delay: 1 }); }
    m.go(function* () { yield* m.until(() => m.hints.learned.has('move'), 9); yield 0.6; m.hints.offer('sprint', { seconds: 6 }); });
    yield m.past('tail', 15.5);
    // Two units at work behind the girder. They face away: the first fight belongs to the player.
    m.wave('tail_b', 'tail', FIRST); m.say('lark_slide'); m.aim('Slide under the girder', ['tail', [-2.4, D, 5.6]]);
    m.hints.offer('slide', { seconds: 25, when: () => m.local('tail').z < 12.5 });
    yield m.past('tail', 6.2);
  },
};

export const tailMid = {
  id: 'tail_mid', chapter: 1, name: 'Broken deck', weapons: ['kestrel'],
  setup(m) { m.put('tail', 'cp_tail_mid'); m.weather('clear', 0); m.grade('day', 0); m.wave('tail_b', 'tail', FIRST); },
  *play(m, how) {
    m.ctx.enemies.ease = 1; m.say('lark_contact', { delay: 0.2 }); m.music('combat', 1.2); m.aim('Take out the crew units'); m.go(function* () { yield 5; m.hints.offer('ads', { seconds: 6 }); });
    yield () => m.cleared('tail_b', 1)() || m.past('tail', -6.8)(); yield 0.8;
    m.wave('tail_b', 'tail', [['drudge', 'tail_b_4', { intro: 'climb' }], ['drudge', 'tail_b_1', { intro: 'climb', delay: 4, min: 1 }]]);
    m.go(function* () { yield m.past('tail', 0.4); m.say('lark_gap', { once: true }); }); m.hints.offer('jump', { seconds: 30, when: () => { const p = m.local('tail'); return p.z < 0.2 && p.z > -3.2; } });
    yield () => m.cleared('tail_b')() || m.past('tail', -6.8)();
    if (!how.respawn) m.say('foreman_hello', { delay: 0.4 });
    m.aim('Jump the broken deck', ['tail', [-0.5, D, -8]], { kind: 'leap' }); m.wave('tail_c', 'tail', [['drudge', 'tail_c_1'], ['drudge', 'tail_c_4', { min: 1 }]]);
    yield m.past('tail', -6.7); m.aim('Clear the front of the car'); m.music('combat', 1);
    m.wave('tail_c', 'tail', [['drudge', 'tail_c_2', { delay: 1 }], ['drudge', 'tail_c_3', { delay: 2.2, intro: 'drop' }], ['drudge', 'tail_c_5', { delay: 9, intro: 'climb', min: 1 }]]);
    m.go(function* () { yield 7; m.hints.offer('reload', { seconds: 6, when: () => { const w = m.ctx.weapons.current; return !w?.mag || w.mag < w.magSize * 0.5; } }); });
    yield* m.until(m.cleared('tail_c', 2), 30);
    m.say('lark_wasps'); m.wave('tail_air', 'tail', [['wasp', 'tail_air_1'], ['wasp', 'tail_air_2', { delay: 1.8 }], ['wasp', 'tail_air_1', { delay: 5, min: 2 }]]); m.go(function* () { yield 2.5; m.hints.offer('dash', { seconds: 7 }); });
    yield () => (m.cleared('tail_c')() && m.cleared('tail_air')()) || m.past('tail', -23.4)();
    m.ctx.enemies.ease = 0; m.music('explore', 4); yield 0.8; m.say('lark_tail_clear'); m.aim('Jump across to the refinery car', ['refinery', [0, D, 24.4]], { kind: 'leap' });
    yield m.past('tail', -20.8);
  },
};
