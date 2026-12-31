// Number two hold. SKELETON of the ground job (see lodestar.js).
// Local z runs from 36 (door on the tween deck, x 0) to -36 (gate, x 0, on the floor of the hold, seven metres lower). Stairs at x -9 from the rear, at x 16 from the end of the right tween deck. The bulkhead at z -16 has a gap high up on the left that the plating w_side leads through (coil w_c3); rungs go over it at x -4, and the plating w_bulk (w_c4).
import { GUNS } from './common.js';
import { aid, at, further, goThrough, HOLD, LD, onShip, shutUp, walk } from './lodestar.js';

export const wreckhold = {
  id: 'wreckhold', chapter: 48, name: 'The Wreck Hold', line: 'Sixty years of other people\'s property', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'wreckhold'); m.put('wreckhold', 'cp_wreckhold'); },
  *play(m, how) {
    further(m, 'wreckhold'); m.grade('tween', 2); aid(m, how, 'wreckhold', 2, LD, 33); m.music('lodestar_combat', 2); m.aim('Clear the tween deck'); m.wave('wa', 'wreckhold', [['drudge', 'wreckhold_1'], ['drudge', 'wreckhold_2'], ['drudge', 'wreckhold_5', { delay: 1 }]]); yield m.cleared('wa');
    m.aim('Go down into the hold', ['wreckhold', 'cp_wreckhold_mid']); yield at(m, 'wreckhold', (l) => l.y < HOLD + 1 && l.z < 28);
  },
};
export const wreckholdMid = {
  id: 'wreckhold_mid', chapter: 48, name: 'The floor of the hold', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'wreckhold_mid'); m.grade('tween', 0); m.put('wreckhold', 'cp_wreckhold_mid'); },
  *play(m, how) { further(m, 'wreckhold_mid'); aid(m, how, 'wreckhold', -9, HOLD, 13); m.music('lodestar_combat', 2); m.aim('Clear the floor of the hold'); m.wave('wb', 'wreckhold', [['drudge', 'wreckhold_floor_3'], ['drudge', 'wreckhold_floor_5'], ['brasshand', 'wreckhold_floor_7'], ['skitter', 'wreckhold_hatch_3', { delay: 1.4 }]]); yield m.cleared('wb'); },
};
export const wreckholdBig = {
  id: 'wreckhold_big', chapter: 48, name: 'Under the hatch', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'wreckhold_big'); m.grade('tween', 0); m.put('wreckhold', 'cp_wreckhold_big'); },
  *play(m, how) {
    further(m, 'wreckhold_big'); aid(m, how, 'wreckhold', 16, HOLD, 8); m.music('lodestar_combat_high', 2); m.aim('Hold the hold'); m.wave('wc', 'wreckhold', [['drudge', 'wreckhold_big_1'], ['drudge', 'wreckhold_big_3'], ['keeper', 'wreckhold_keeper_2', { delay: 2 }], ['brasshand', 'wreckhold_big_2', { delay: 3 }]]); yield m.cleared('wc'); m.music('lodestar_explore', 3);
    const over = at(m, 'wreckhold', (l) => l.z < -17); yield* walk(m, 'wreckhold', 'w_c3', { shoot: 'Shoot the round plate', go: 'Along the side of the ship', foot: 'way_side_low', to: 'way_fore', over });
    m.aim('Clear the way to the gate'); m.wave('wd', 'wreckhold', [['drudge', 'wreckhold_fore_1'], ['drudge', 'wreckhold_fore_2']]); yield m.cleared('wd'); yield* goThrough(m, 'wreckhold', 'cabletier', 'Go on into the cable tank'); shutUp(m, 'wreckhold', 'cabletier');
  },
};
