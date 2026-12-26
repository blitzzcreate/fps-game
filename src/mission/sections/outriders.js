// Two leaps between moving trucks: A carries the player forward, B comes up between A and the train, then the crane car.
import { beside, rearLost } from './common.js';

const LANE = beside(2.7), OUTER = LANE + 5.2 + 2.6; // B's lane next to the train, A's lane outside of it
export const outriders = {
  id: 'outriders', chapter: 3, name: 'Outriders', line: 'Off the train', weapons: ['kestrel', 'anvil'],
  setup(m) { rearLost(m); m.stage.place('outrider_a', OUTER, 16); m.put('outrider_a', 'land'); m.weather('clear', 0); m.grade('day', 0); },
  *play(m, how) {
    const { stage, ctx } = m; if (m.on('crane')()) { stage.brake(['tail', 'refinery'], 3.4); stage.drive('outrider_a', 60, 40, { maxSpeed: 14 }); m.spawns.dismiss('oa'); return; } m.music('combat', 1.5); stage.brake(['tail', 'refinery'], 3.4); m.go(function* () { yield 14; stage.hide('tail', 'refinery'); });
    stage.drive('outrider_a', OUTER, 15, { maxSpeed: 11, smooth: 2, weave: 0.5 }); m.say('lark_onboard', { delay: 0.6 }); m.aim('Clear the truck'); m.wave('oa', 'outrider_a', [['wasp', 'e3', { delay: 5, intro: 'fly' }], ['wasp', 'e1', { delay: 6.5, intro: 'fly', min: 1 }]]); if (!how.respawn) m.say('foreman_trucks', { priority: 'banter', delay: 7 });
    yield* m.until(m.cleared('oa'), 60); yield 1;
    // Truck B comes up from behind on the inside, crew firing.
    m.say('lark_second'); m.music('combat_high', 2); stage.place('outrider_b', LANE, 95); m.wave('ob', 'outrider_b', [['drudge', 'e1'], ['drudge', 'e3', { min: 1 }], ['drudge', 'e2', { min: 2 }]]); stage.drive('outrider_b', LANE, 14.5, { maxSpeed: 13, smooth: 2, weave: 0.4 });
    yield* m.until(stage.settled('outrider_b', 3), 15); m.aim('Jump onto the green truck beside you', ['outrider_b', 'land'], { kind: 'leap', gap: ['outrider_a', 'outrider_b'] }); m.music('leap', 1);
    yield m.on('outrider_b');
    // Truck A has done its job.
    m.aim('Clear the truck'); m.music('combat', 1); m.go(function* () { yield 2.2; stage.drive('outrider_a', OUTER + 6, 18, { maxSpeed: 8 }); yield 1.2; yield* stage.wreck('outrider_a'); });
    m.wave('ob', 'outrider_b', [['wasp', 'e3', { delay: 3.5, intro: 'fly' }], ['wasp', 'e2', { delay: 5, intro: 'fly', min: 1 }]]); yield 1.5; stage.drive('outrider_b', LANE, -7.4, { maxSpeed: 7, smooth: 2.4, weave: 0.4 });
    yield* m.until(m.cleared('ob', 1), 45); yield* m.until(stage.settled('outrider_b', 1.2), 12); m.say('lark_crane_ahead'); m.music('leap', 1.5); stage.drive('outrider_b', beside(2.4), -7.4, { maxSpeed: 4, weave: 0.35 });
    m.aim('Jump onto the crane car beside you', ['crane', 'board_crane'], { kind: 'leap', gap: ['outrider_b', 'crane'] });
    yield m.on('crane'); m.detach(function* () { yield 3; stage.drive('outrider_b', 46, 40, { maxSpeed: 12 }); yield 6; yield* stage.wreck('outrider_b'); }, 'truck b leaves');
  },
};
