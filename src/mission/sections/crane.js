// Car three, the gantry car: a load that sweeps the lane, the coil rifle, lancers on the towers, a bulwark at the bulkhead.
import { D, rearLost } from './common.js'; import { gunOffer } from './refinery.js';

const gantry = (m, on) => m._try(() => m.ctx.convoyArt.gantry?.setActive?.(on), 'gantry');
export const crane = {
  id: 'crane', chapter: 4, name: 'Gantry Car', line: 'Car 3', weapons: ['kestrel', 'anvil'],
  setup(m) { rearLost(m); m.put('crane', 'cp_crane'); m.stage.hide('outrider_a', 'outrider_b'); m.weather('clear', 0); },
  *play(m, how) {
    gantry(m, true); m.music('explore', 2.5); m.say('lark_crane', { delay: 0.8 }); const gun = gunOffer(m, 'longbow', 'LONGBOW coil rifle', 'crane', [-3.3, D, 18.6], [3, 19]); if (gun) m.aim('Take the coil rifle', ['crane', [-3.3, D, 18.6]], { kind: 'take', use: () => gun.use() }); else m.aim('Move up the car', ['crane', [0, D, 1]], { show: false });
    m.wave('k1', 'crane', [['drudge', 'crane_1', { delay: 1.5 }], ['drudge', 'crane_2', { delay: 2 }], ['drudge', 'crane_3', { delay: 3, min: 1 }]]);
    yield* m.until(() => !gun || gun.done || m.past('crane', 14)(), 16); m.music('combat', 1.2); m.aim('Watch the load. Move up.', ['crane', [0, D, 1]], { show: false }); m.go(function* () { yield 1; m.hints.offer('charge', { seconds: 6, when: () => m.ctx.weapons.current?.id === 'longbow' }); });
    yield* m.until(m.cleared('k1', 1), 30); m.wave('k1', 'crane', [['skitter', 'crane_skit_1'], ['skitter', 'crane_skit_2', { delay: 0.8 }], ['skitter', 'crane_skit_1', { delay: 5, min: 2 }]]);
    yield () => (m.cleared('k1')() && m.past('crane', 4)()) || m.past('crane', -1)();
  },
};

export const craneMid = {
  id: 'crane_mid', chapter: 4, name: 'Towers', weapons: ['kestrel', 'anvil', 'longbow'],
  setup(m) { rearLost(m); m.put('crane', 'cp_crane_mid'); m.stage.hide('outrider_a', 'outrider_b'); m.weather('clear', 0); gantry(m, true); },
  *play(m, how) {
    if (!m.owned.has('longbow')) gunOffer(m, 'longbow', 'LONGBOW coil rifle', 'crane', [0, D, 3.95], [0, -3]);
    m.music('combat', 1); m.aim('Take out the lancers on the towers'); m.wave('lance', 'crane', [['lancer', 'crane_sniper_l', { delay: 0.5 }], ['lancer', 'crane_sniper_r', { delay: 9, min: 1 }]]); m.say('lark_lancers', { delay: 0.8 });
    m.wave('k2', 'crane', [['drudge', 'crane_5', { delay: 5, intro: 'climb' }], ['drudge', 'crane_4', { delay: 13, intro: 'climb', min: 1 }], ['drudge', 'crane_6', { delay: 8, min: 2 }]]); if (!how.respawn) m.say('foreman_crane', { priority: 'banter', delay: 9 });
    yield* m.until(() => m.cleared('lance')() && m.cleared('k2')(), 90); m.aim('Hold the car'); m.wave('k2', 'crane', [['wasp', 'crane_air_1'], ['wasp', 'crane_air_2', { delay: 1.5, min: 1 }], ['skitter', 'crane_skit_3', { delay: 6 }], ['skitter', 'crane_skit_4', { delay: 6.8, min: 1 }], ['wasp', 'crane_air_1', { delay: 7, min: 2 }]]);
    yield () => m.cleared('lance')() && m.cleared('k2')(); yield 0.8;
  },
};

export const craneBig = {
  id: 'crane_big', chapter: 4, name: 'Bulkhead', weapons: ['kestrel', 'anvil', 'longbow'],
  setup(m) { rearLost(m); m.put('crane', [1.6, D, -5.6]); m.stage.hide('outrider_a', 'outrider_b'); m.weather('clear', 0); gantry(m, true); },
  *play(m, how) {
    if (how.fresh) yield 0.9; m.music('combat_high', 1.5); m.aim('Break the guard on the bulkhead'); m.wave('k3', 'crane', [['bulwark', 'crane_heavy'], ['drudge', 'crane_7', { delay: 9, intro: 'climb' }], ['drudge', 'crane_6', { delay: 14, intro: 'climb', min: 2 }], ['skitter', 'crane_skit_4', { delay: 16, min: 2 }]]);
    yield m.cleared('k3'); m.music('explore', 4); yield 1; gantry(m, false); m.door('crane', 'blast_door', true, 3.2); m.say('lark_door'); m.aim('Go through the bulkhead', ['crane', [0, D, -24.4]]);
    yield m.past('crane', -23.4); m.aim('Cross to the gun deck', ['gundeck', [0, D, 29]], { kind: 'leap' }); yield m.on('gundeck');
  },
};
