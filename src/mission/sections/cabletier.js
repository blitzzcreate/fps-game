// The cable tank and the gantry deck on top of it. SKELETON of the ground job (see lodestar.js).
// Local z runs from 22 (door, x 0, on the floor of the tank) to -22 (gate, x 0, on the gantry deck, 22 m higher). Landing n (1 to 3) lies 5.5 m over the one before, a quarter turn further round; the plating c_pN leads up to it on coil c_N, and rungs beside it. The fourth leads out on the left. The binnacle is at 0,-16.
import { GUNS } from './common.js';
import { aid, at, further, goThrough, HOLD, onShip, shutUp, SHIP12, TOP, walk } from './lodestar.js';

const floor = (n) => HOLD + 5.5 * n, TANK = SHIP12[2];
/** Up to landing n (4: the deck), by the plating or by the rungs. */
const climb = (m, n) => walk(m, TANK, `c_${n}`, { shoot: 'Shoot the round plate', go: 'Up the wall', foot: `way_wall_${n}`, to: n < 4 ? `way_landing_${n}` : 'way_top', over: at(m, TANK, (l) => l.y > floor(n) - 0.2 && !m.ctx.player.plate) });

export const cabletier = {
  id: 'cabletier', chapter: 49, name: 'The Cable Tier', line: 'Up is wherever it is on', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'cabletier'); m.grade('tween', 0); m.put(TANK, 'cp_cabletier'); },
  *play(m, how) { further(m, 'cabletier'); aid(m, how, TANK, 2, HOLD, 19); m.music('lodestar_combat', 2); m.aim('Clear the floor of the tank'); m.wave('ca', TANK, [['drudge', 'cabletier_3'], ['drudge', 'cabletier_4'], ['brasshand', 'cabletier_l1_1', { delay: 1 }]]); yield m.cleared('ca'); m.music('lodestar_explore', 3); yield* climb(m, 1); },
};
export const cabletierMid = {
  id: 'cabletier_mid', chapter: 49, name: 'The first landing', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'cabletier_mid'); m.grade('tween', 0); m.put(TANK, 'cp_cabletier_mid', -90); },
  *play(m, how) { further(m, 'cabletier_mid'); aid(m, how, TANK, 8.6, floor(1), -2); yield* climb(m, 2); m.wave('cb', TANK, [['brasshand', 'cabletier_l3_1']]); yield* climb(m, 3); },
};
export const cabletierBig = {
  id: 'cabletier_big', chapter: 49, name: 'The third landing', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'cabletier_big'); m.grade('tween', 0); m.put(TANK, 'cp_cabletier_big', 90); },
  *play(m, how) { further(m, 'cabletier_big'); aid(m, how, TANK, -8.6, floor(3), 2); yield* climb(m, 4); m.grade('lodestar', 2); m.music('lodestar_combat', 1.4); m.aim('Clear the gantry deck'); m.wave('cc', TANK, [['drudge', 'cabletier_top_1'], ['brasshand', 'cabletier_top_3', { delay: 1 }], ['keeper', 'cabletier_keeper_4', { delay: 2, min: 1 }]]); yield m.cleared('cc'); },
};
export const gantry = {
  id: 'gantry', chapter: 49, name: 'The binnacle', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'gantry'); m.put(TANK, 'cp_gantry'); },
  *play(m) {
    further(m, 'gantry'); m.music('lodestar_explore', 3); const look = m.offer({ platform: TANK, at: 'binnacle_step', label: 'Read the compass', hold: 0.4, radius: 2.8 }); m.aim('Look at the compass', [TANK, 'binnacle_step'], { kind: 'use', label: 'Binnacle', use: () => look.use() }); yield look;
    yield* goThrough(m, TANK, 'magnethouse', 'Go out under the gantry'); shutUp(m, TANK, 'magnethouse'); m._try(() => m.ctx.lift?.enter?.({ seconds: 4 }), 'lift enter'); m.aim('Get down to the deck', ['magnethouse', 'way_deck']); yield at(m, 'magnethouse', (l) => l.y < TOP - 13);
  },
};
