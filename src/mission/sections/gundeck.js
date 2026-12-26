// Car two, the gun deck: a short fight, then the rail battery against waves of raiders while the storm builds.
import { D, rearLost } from './common.js';

const base = (m) => { rearLost(m); m.stage.hide('outrider_a', 'outrider_b'); m.door('crane', 'blast_door', true, 0); };
export const gundeck = {
  id: 'gundeck', chapter: 5, name: 'Gun Deck', line: 'Car 2', weapons: ['kestrel', 'anvil', 'longbow'],
  setup(m) { base(m); m.put('gundeck', 'cp_gundeck'); m.weather('clear', 0); m.grade('day', 0); },
  *play(m, how) {
    m.weather('haze', 25); m.grade('haze', 25); m.music('combat', 2); if (!how.respawn) m.say('foreman_gundeck', { delay: 0.6 }); m.aim('Clear the gun deck');
    m.wave('g1', 'gundeck', [['drudge', 'gun_1'], ['drudge', 'gun_3', { delay: 0.8 }], ['drudge', 'gun_2', { delay: 1.5, min: 1 }]]);
    yield () => m.cleared('g1', 1)() || m.past('gundeck', 4)(); m.wave('g1', 'gundeck', [['skitter', 'gun_skit_1'], ['skitter', 'gun_skit_2', { delay: 0.7, min: 1 }], ['drudge', 'gun_4', { delay: 1, intro: 'climb' }], ['drudge', 'gun_5', { delay: 2, intro: 'climb', min: 1 }], ['wasp', 'gun_air_2', { delay: 4, min: 2 }]]);
    yield* m.until(m.cleared('g1'), 90); m.music('explore', 3); yield 1;
  },
};

export const battery = {
  id: 'battery', chapter: 5, name: 'Rail battery', weapons: ['kestrel', 'anvil', 'longbow'],
  setup(m) { base(m); m.put('gundeck', [-2.2, D, 12]); m.weather('haze', 0); m.grade('haze', 0); },
  *play(m, how) {
    const { ctx } = m, T = ctx.turrets, gun = T.get?.('battery'); T.setActive?.('battery', true); m.say('lark_battery'); m.music('combat', 2);
    const raid = (count, kind) => m._try(() => T.raiders.spawnWave({ count, side: -1, kind }), 'raiders'), gone = () => !(T.raiders?.alive > 0), extra = m.spawns.level - 1, manned = () => !gun || gun.mounted;
    // The objective follows the player on and off the gun.
    const guide = m.go(function* () { for (;;) { m.aimGun('Man the rail battery', 'battery'); yield manned; m.aim('Shoot down the interceptors'); yield () => !manned(); } }, 'battery guide');
    yield* m.until(manned, 9); raid(3, 'light'); m.hints.offer('carriage', { seconds: 9, when: () => !!gun?.mounted }); m.say('lark_battery_move', { delay: 3 }); yield 2; yield* m.until(gone, 70);
    yield 2.5; m.music('combat_high', 2); raid(4, 'mixed'); yield 7;
    // Company from behind: the gun is no place to be alone.
    m.wave('gs', 'gundeck', [['skitter', 'gun_skit_2', { min: 1 }], ['skitter', 'gun_skit_3', { min: 2, delay: 1 }]]); yield* m.until(gone, 70);
    yield 2; raid(5 + extra, 'mixed'); m.weather('storm', 60); yield 2; yield* m.until(gone, 90); m._try(() => T.raiders?.clear?.()); yield* m.until(m.cleared('gs'), 20); guide.cancel();
    // The front comes down on the train. The cut to Foreman waits until it has hit.
    m.aim('Look left'); m.music('storm', 3); m.say('lark_raiders_done'); yield 1.5; m._try(() => ctx.environment.dustWall?.({ from: 'left', seconds: 12.5 }), 'dust wall'); yield 2.6; m.say('lark_storm'); yield 7; yield* m.until(() => (ctx.environment.storm ?? 1) > 0.75, 8);
  },
};
