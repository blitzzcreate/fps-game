// The sidings: three roads, three sets of points and a footbridge to see it all from. Each third of it has a road and the crew that works there,
// and the last fight has everything. Local z runs from 36 (rear) to -36 (gate). Roads cross at z = 27, 4 and -18; the bridge is at z = 14, 3.9 m up.
import { aimPoints, DOWN, GUNS, lies, onYard, shutBehind, YD } from './common.js';

export const sorting = {
  id: 'sorting', chapter: 12, name: 'Sorting Sidings', line: 'Three roads, all of them busy', biome: 'yard', weapons: GUNS,
  setup(m) { onYard(m); m.put('sorting', 'cp_sorting'); },
  *play(m, how) {
    shutBehind(m, 'throat', 'gate', 'sorting', 32.6); m.music('yard_explore', 2.5); if (!how.respawn) m.say('dispatch_sorting', { delay: 0.8 }); m.wagons('sorting', true); m.hints.offer('wagon_lamps', { seconds: 6 });
    // Two at work on the first spur again. Nobody says anything this time.
    m.wave('sa', 'sorting', [['drudge', 'sort_3', { ry: DOWN.ahead, doze: true }], ['drudge', 'sort_4', { ry: DOWN.ahead, doze: true }]]); m.aim('Cross the sidings', ['sorting', [0, YD, 22]]);
    yield () => m.past('sorting', 29.4)() || m.cleared('sa', 1)(); yield* m.until(() => m.cleared('sa', 1)() || m.past('sorting', 24)(), 9);
    m.music('yard_combat', 1.4); m._try(() => m.ctx.enemies.alert?.(), 'alert'); m.aim('Clear the first road'); m.wave('sb', 'sorting', [['drudge', 'sort_5'], ['pointsman', 'sort_wall_1', { delay: 3 }], ['drudge', 'sort_8', { delay: 4, min: 1 }], ['skitter', 'sort_wall_2', { delay: 7 }], ['skitter', 'sort_wall_1', { delay: 8, min: 1 }]]);
    yield* m.until(m.cleared('sb', 1), 60);
    // Rifles on the bridge: the high ground belongs to somebody.
    m.aim('Take the footbridge', ['sorting', [0, YD + 3.9, 14]], { show: false }); m.wave('sb', 'sorting', [['lancer', 'sort_7', { delay: 0.5 }], ['drudge', 'sort_6', { delay: 1.5, min: 1 }], ['pointsman', 'sort_wall_2', { delay: 7, min: 1 }], ['lancer', 'sort_6', { delay: 12, min: 2 }]]);
    yield () => m.cleared('sa')() && m.cleared('sb')(); m.music('yard_explore', 3); yield 1; m.aim('Go on to the second road', ['sorting', 'cp_sorting_mid']); yield m.past('sorting', 11.8);
  },
};

export const sortingMid = {
  id: 'sorting_mid', chapter: 12, name: 'Second road', biome: 'yard', weapons: GUNS,
  setup(m) { onYard(m); m.wagons('sorting', true); m.put('sorting', 'cp_sorting_mid'); },
  *play(m, how) {
    if (how.fresh) yield 0.8; m.music('yard_combat', 1.2); m.aim('Clear the second road');
    // A stoker on the spur with somebody mending it: rifles for hours, or one wagon.
    m.wave('sc', 'sorting', [['stoker', 'sort_11'], ['drudge', 'sort_9', { delay: 1.2 }], ['mender', 'sort_air_2', { delay: 3 }], ['pointsman', 'sort_wall_3', { delay: 6 }], ['drudge', 'sort_12', { delay: 8, min: 1 }], ['mender', 'sort_air_1', { delay: 14, min: 2 }]]);
    yield* m.until(m.cleared('sc', 1), 80); m.music('yard_combat_high', 2);
    m.wave('sd', 'sorting', [['coupler', 'sort_heavy_2', { delay: 1 }], ['skitter', 'sort_wall_2', { delay: 3 }], ['skitter', 'sort_wall_3', { delay: 4 }], ['wasp', 'sort_air_1', { delay: 8 }], ['drudge', 'sort_13', { delay: 9, min: 1 }], ['wasp', 'sort_air_2', { delay: 11, min: 1 }], ['pointsman', 'sort_wall_2', { delay: 13, min: 1 }], ['lancer', 'sort_7', { delay: 16, min: 2 }]]);
    yield () => m.cleared('sc')() && m.cleared('sd')(); m.music('yard_explore', 3); yield 1; m.aim('Go on to the third road', ['sorting', BIG]); yield m.past('sorting', -9);
  },
};

/** Where the big fight starts: behind cover this side of the third road, with the guard across it and all of the sidings to back into. */
const BIG = [0.6, YD, -10.8];
/** A grenade, rounds and a patch where the big fight starts. */
const supplies = (m) => { for (const [kind, x] of [['grenade', -3.2], ['ammo', -2.2], ['health', -1.2]]) m._try(() => m.ctx.weapons.pickups?.spawn?.({ kind, platform: 'sorting', pos: m.ctx.convoy.get('sorting').toWorld(m._at([x, YD + 0.5, -9.4])) }), 'pickup'); };
/**
 * The guard on hard. Its shells and a crew with rifles at the same time were more than anybody could answer, so here the crew comes first and the
 * guard by itself, with nobody to mend it, over a road that is kept busy: whoever throws the points at the right moment has the yard do the work.
 */
function* hardGuard(m) {
  m.aim('Clear the third road'); m.wave('se', 'sorting', [['pointsman', 'sort_wall_4', { delay: 1 }], ['drudge', 'sort_12', { delay: 1 }], ['skitter', 'sort_wall_3', { delay: 5 }], ['skitter', 'sort_wall_4', { delay: 6 }]]);
  yield m.cleared('se', 1); m.wave('se', 'sorting', [['drudge', 'sort_10', { delay: 1.5 }], ['pointsman', 'sort_wall_3', { delay: 3 }], ['drudge', 'sort_12', { delay: 7 }]]); yield m.cleared('se'); supplies(m); yield 2.5; m.aim('Break the yard guard'); m.wave('se', 'sorting', [['bulwark', 'sort_heavy']]);
  const busy = m.go(function* () { for (;;) { yield* m.send('sorting', 'd', { kind: 'hopper', speed: 10, warn: 2.4 }, 6); yield 5; } }, 'third road'); yield 1.5;
  if (!lies(m, 'sorting', 'pd')()) { aimPoints(m, 'Put a wagon into the guard', 'sorting', 'pd'); yield* m.race({ thrown: lies(m, 'sorting', 'pd'), done: m.cleared('se'), late: 20 }); m.aim('Break the yard guard'); }
  yield m.cleared('se'); busy.cancel(); yield 2;
}
export const sortingBig = {
  id: 'sorting_big', chapter: 12, name: 'All roads', biome: 'yard', weapons: GUNS,
  setup(m) { onYard(m); m.wagons('sorting', true); m.put('sorting', BIG); },
  *play(m, how) {
    if (how.fresh) yield 0.9; supplies(m); m.music('yard_combat_high', 1.5); m.aim('Break the yard guard');
    if (m.spawns.level >= 2) yield* hardGuard(m); else {
      // The guard comes up the third spur. Everybody else comes from behind, so the whole of the sidings is in use, bridge and all.
      m.wave('se', 'sorting', [['bulwark', 'sort_heavy'], ['pointsman', 'sort_wall_4', { delay: 3 }], ['mender', 'sort_air_3', { delay: 5 }], ['drudge', 'sort_12', { delay: 8 }], ['skitter', 'sort_wall_3', { delay: 15 }], ['skitter', 'sort_wall_4', { delay: 16, min: 1 }], ['pointsman', 'sort_wall_3', { delay: 20, min: 1 }], ['drudge', 'sort_10', { delay: 22, min: 2 }]]);
      if (!lies(m, 'sorting', 'pd')()) { aimPoints(m, 'Put a wagon into the guard', 'sorting', 'pd'); yield* m.race({ thrown: lies(m, 'sorting', 'pd'), done: m.cleared('se'), late: 25 }); m.aim('Break the yard guard'); }
      yield* m.until(m.cleared('se', 1), 120);
    }
    m.aim('Clear the sidings'); m.wave('sf', 'sorting', [['thumper', 'sort_6', { delay: 1 }], ['coupler', 'sort_8', { delay: 2.5 }], ['drudge', 'sort_wall_2', { delay: 4, intro: 'climb' }], ['wasp', 'sort_air_2', { delay: 7, min: 1 }], ['stoker', 'sort_10', { delay: 11, min: 1 }], ['pointsman', 'sort_wall_4', { delay: 12 }], ['lancer', 'sort_7', { delay: 15, min: 2 }]]);
    yield () => m.cleared('se')() && m.cleared('sf')(); m.wagons('sorting', false); m.music('yard_explore', 4); yield 0.9;
    m.say('lark_sorting_clear'); m.door('sorting', 'gate', true, 2.6); m.aim('Go on to the transfer shed', ['sorting', 'gate_sorting']); yield m.past('sorting', -33.4); m.aim('Go on to the transfer shed', ['depot', 'cp_depot']); yield m.on('depot');
  },
};
