// From the trains to the yard, and the first section of it: one road, one set of points, and all the time in the world to learn them.
// Local z runs from 24 (rear wall) to -24 (gate). The road crosses at z = 3; its spur runs forward on the right, into a buffer at z = -17.
import { aimPoints, GUNS, lies, onVesper, onYard, quietYard, rolled, spurCrew, YD } from './common.js';

export const call = {
  // Not a place to start from: whoever leaves here has pulled the brake and goes on in the yard.
  id: 'call', save: false, saveAs: 'throat', biome: 'char', weapons: GUNS,
  setup(m) { onVesper(m); m.weather('dawn', 0); m.put('vesper', 'cp_vesper'); },
  *play(m) { m.aim('', null); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); m.music('dawn', 4); yield* m.cine.theCall(); yield* m.cine.intoTheYard(); },
};

export const throat = {
  id: 'throat', chapter: 11, name: 'The Yard', line: 'Basin Nine, on foot', biome: 'yard', weapons: GUNS,
  setup(m) { onYard(m); m.put('throat', 'cp_throat'); spurCrew(m); },
  *play(m, how) {
    quietYard(m); m.points('throat', 'pa', 0); m.ctx.player.heal?.(100, 'story'); m.music('yard_explore', 3); if (!how.respawn) m.say('dispatch_throat', { delay: 0.9 });
    // A crew far off with its back to us, and one wagon with a long warning.
    spurCrew(m); m.aim('Walk into the yard', ['throat', [0, YD, 13.4]]); yield () => m.past('throat', 16.2)() || m.cleared('ta')(); m.say('lark_wagons'); m.hints.offer('wagon_lamps', { seconds: 9 }); m.aim('Let the wagon pass', ['throat', [0, YD, 9]], { show: false });
    const first = yield* m.send('throat', 'a', { kind: 'box', speed: 9, warn: 2.6 }); yield* m.until(rolled(first), 9); yield 0.4;
    // They are standing on the spur. All they need is a wagon.
    m.say('lark_points'); aimPoints(m, 'Throw the points', 'throat', 'pa'); m.hints.offer('points', { seconds: 20 });
    const hits = { n: 0 }, off = m.ctx.events.on('wagon:hit', (p) => { if (p.enemy) hits.n++; });
    try {
      // Whoever would rather shoot them may, and whoever only stands there is helped along in the end.
      const how2 = yield* m.race({ thrown: lies(m, 'throat', 'pa'), shot: m.cleared('ta'), late: 45 }); if (how2 === 'late') m.points('throat', 'pa', 1); m.hints.drop('points');
      if (how2 !== 'shot') { m.aim('Watch the road', ['throat', [-6.4, YD, 8.6]], { show: false }); yield* m.until(lies(m, 'throat', 'pa'), 3); const gift = yield* m.send('throat', 'a', { kind: 'hopper', speed: 11, warn: 1.2 }); yield* m.until(() => hits.n > 0 || rolled(gift)(), 8); if (hits.n) { yield 0.7; m.say('lark_points_hit', { priority: 'urgent' }); } }
    } finally { off(); }
    m.music('yard_combat', 1.5); m._try(() => m.ctx.enemies.alert?.(), 'alert'); m.aim('Clear the road', ['throat', 'cp_throat_mid'], { show: false }); yield* m.until(m.cleared('ta'), 60); yield 0.8;
    m.aim('Cross the road', ['throat', 'cp_throat_mid']); yield m.past('throat', 0.6);
  },
};

export const throatMid = {
  id: 'throat_mid', chapter: 11, name: 'Pointsmen', biome: 'yard', weapons: GUNS,
  setup(m) { onYard(m); m.put('throat', 'cp_throat_mid'); },
  *play(m, how) {
    if (how.fresh) yield 0.8; m.music('yard_combat', 1.2); m.wagons('throat', true);
    // The ones who take the points back. They do not shoot, the others do.
    m.say('lark_pointsmen', { delay: 0.3 }); m.aim('Shoot the pointsmen'); m.wave('tb', 'throat', [['pointsman', 'thr_7', { intro: 'stand' }], ['drudge', 'thr_6', { delay: 2.5 }], ['pointsman', 'thr_wall_3', { delay: 5 }], ['drudge', 'thr_8', { delay: 6, min: 1 }], ['pointsman', 'thr_wall_1', { delay: 11, min: 2 }]]);
    yield m.cleared('tb'); yield 1.2;
    // Then the one with the chain, and enough room to learn about it.
    m.say('lark_couplers'); m.aim('Shoot the drum on its back'); m.wave('tc', 'throat', [['coupler', 'thr_8'], ['drudge', 'thr_wall_2', { delay: 9, intro: 'climb' }], ['skitter', 'thr_wall_1', { delay: 12, min: 1 }], ['skitter', 'thr_wall_3', { delay: 13, min: 1 }], ['wasp', 'thr_air_2', { delay: 15, min: 2 }]]);
    yield m.cleared('tc'); m.wagons('throat', false); m.music('yard_explore', 4); yield 0.8;
    m.door('throat', 'gate', true, 2.6); m.aim('Go through to the sidings', ['throat', 'gate_throat']); yield m.past('throat', -21.4); m.aim('Go through to the sidings', ['sorting', 'cp_sorting']); yield m.on('sorting');
  },
};
