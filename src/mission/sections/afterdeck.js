// The after deck, and the bridge that leads there: the empty mooring, the skiff, the ship. SKELETON of the ground job (see lodestar.js).
// Local z runs from 32 (the stern, one is put down at 29.6) to -32 (gate, x 0). The coaming with a crew behind it at z 12 (coil a_bend), the crew in the lane of the crate at z -5 (a_fly), the deckhouse from z -18 to -24, 4.4 m high (a_walk, plating a_wall; rungs at x 13).
import { GUNS } from './common.js';
import { aid, at, further, goThrough, LD, onShip, shutUp, walk } from './lodestar.js';

const ROOF = LD + 4.4;
/** The bridge from nowhere: the second campaign begins with it. No place to come back to: whoever leaves here starts on the stern. */
export const buoy = {
  id: 'buoy', chapter: 47, save: false, saveAs: 'afterdeck', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'afterdeck'); m.put('afterdeck', 'afterdeck_start'); },
  *play(m) { m.aim('', null); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); onShip(m, 'afterdeck'); m.put('afterdeck', 'afterdeck_start'); m.music('adrift', 2); if (m.cine.buoy) yield* m.cine.buoy(); yield 1; },
};

export const afterdeck = {
  id: 'afterdeck', chapter: 47, name: 'The After Deck', line: 'Whatever is not held is lost', biome: 'sea', weapons: GUNS,
  setup(m, how) { onShip(m, 'afterdeck'); m.put('afterdeck', how.respawn ? 'cp_afterdeck' : 'afterdeck_start'); },
  *play(m, how) {
    m.ctx.player.heal?.(100, 'story'); m.music('lodestar_explore', 3); further(m, 'afterdeck'); aid(m, how, 'afterdeck', 2, LD, 26); m.aim('Go forward', ['afterdeck', 'way_bend']);
    m.wave('ab', 'afterdeck', [['drudge', 'afterdeck_bend_1', { doze: true }], ['drudge', 'afterdeck_bend_2', { doze: true }], ['drudge', 'afterdeck_bend_3', { doze: true }]]); yield at(m, 'afterdeck', (l) => l.z < 13);
    m.aim('Clear the after deck'); m.wave('af', 'afterdeck', [['drudge', 'afterdeck_fly_1'], ['drudge', 'afterdeck_fly_2'], ['skitter', 'afterdeck_hatch_4', { min: 1 }]]); yield m.cleared('ab'); yield m.cleared('af'); m.aim('Go on to the deckhouse', ['afterdeck', 'cp_afterdeck_mid']); yield at(m, 'afterdeck', (l) => l.z < -9);
  },
};

export const afterdeckMid = {
  id: 'afterdeck_mid', chapter: 47, name: 'The deckhouse', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'afterdeck_mid'); m.put('afterdeck', 'cp_afterdeck_mid'); },
  *play(m, how) {
    further(m, 'afterdeck_mid'); aid(m, how, 'afterdeck', 2, LD, -12.6); const over = at(m, 'afterdeck', (l) => l.z < -18.2);
    yield* walk(m, 'afterdeck', 'a_walk', { shoot: 'Shoot the round plate', go: 'Walk up the wall', foot: 'way_wall', to: [0, ROOF, -18.4], over });
    m.music('lodestar_combat', 1.4); m.aim('Clear the way to the gate'); m.wave('ag', 'afterdeck', [['brasshand', 'afterdeck_gate_1'], ['drudge', 'afterdeck_gate_2'], ['drudge', 'afterdeck_gate_3', { delay: 1 }]]); yield m.cleared('ag'); m.music('lodestar_explore', 3);
    yield* goThrough(m, 'afterdeck', 'wreckhold', 'Go into the hold'); shutUp(m, 'afterdeck', 'wreckhold');
  },
};
