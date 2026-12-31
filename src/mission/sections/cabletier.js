// The cable tank and the gantry deck on top of it: a well, a cable coiled up in it, and the way out is the lid. One coil at a time, and a landing after each. Whoever falls is at the bottom again and has lost nothing but the way.
// Local z runs from 22 (door, x 0, on the floor of the tank) to -22 (gate, x 0, on the gantry deck, 22 m higher). Landing n (1 to 3) lies 5.5 m over the one before, a quarter turn further round; the plating c_pN leads up to it on coil c_N, and rungs beside it. The fourth leads out on the left. The binnacle is at 0,-16.
import { few, GUNS } from './common.js';
import { aid, astray, at, fight, further, goThrough, here, HOLD, hush, onFoot, onShip, shutUp, SHIP12, spread, supplies, TOP, walk } from './lodestar.js';

const floor = (n) => HOLD + 5.5 * n, TANK = SHIP12[2];
/** Every storey is the one below turned a quarter: a place of the first one, n storeys up. */ const around = (n, x, z) => { for (let i = 0; i < n; i++) [x, z] = [-z, x]; return [x, floor(n), z]; };
/** Where one sees the plate of each coil from, clear of its lanes: beside its stanchion, on the landing it leads up from. */ export const FROM = Object.fromEntries([0, 1, 2, 3].map((n) => [`c_${n + 1}`, around(n, -0.6, -6.8)]));
/** Which storey somebody stands on: 0 the floor of the tank, 1 to 3 the landings, 4 the deck. */ const storey = (m) => { const y = m.local(TANK).y; let k = 0; while (k < 4 && y > floor(k + 1) - 0.4) k++; return k; };
/** Up to landing n (4: the deck) from wherever one is, by the plating or by the rungs. Whoever comes down on the way begins again from there. */
export function* climb(m, n) {
  const stands = (test) => at(m, TANK, () => !m.ctx.player.plate && test(storey(m))), up = stands((k) => k >= n);
  while (!up()) { if (!stands(() => true)()) { yield 0.1; continue; } const k = storey(m) + 1; yield* walk(m, TANK, `c_${k}`, { shoot: 'Shoot the round plate', go: 'Up the wall', foot: `way_wall_${k}`, to: k < 4 ? `way_landing_${k}` : 'way_top', from: FROM[`c_${k}`], over: stands((s) => s !== k - 1) }); }
}
/** For keep(): whoever has gone over the edge of landing n in the middle of a fight is shown the way back up. */ const fallen = (m, n) => ({ is: () => here(m, TANK) && m.ctx.player.body.grounded && !m.ctx.player.plate && storey(m) < n, back: () => climb(m, n) });

let floorDown = false;
export const cabletier = {
  id: 'cabletier', chapter: 49, name: 'The Cable Tier', line: 'Up is wherever it is on', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'cabletier'); m.grade('tween', 0); m.put(TANK, 'cp_cabletier'); },
  *play(m, how) {
    if (!how.respawn) floorDown = false; further(m, 'cabletier'); aid(m, how, TANK, 2, HOLD, 19); m.music('lodestar_explore', 2);
    if (!floorDown) {
      if (!how.respawn) { m.say('lift_tier', { delay: 0.4 }); yield* m.cine.look(TANK, 'cam_cabletier', 'THE CABLE TIER', 'Twenty-two metres, and no lift'); } else yield 0.7;
      m.music('lodestar_combat', 1.4); m.wave('ca', TANK, spread(m, 1.5, [['drudge', 'cabletier_3', { delay: 0.4 }], ['drudge', 'cabletier_4', { delay: 1.6 }], ['skitter', 'cabletier_hatch_1', { delay: 6 }], ['drudge', 'cabletier_5', { delay: 9, min: 1 }], ['brasshand', 'cabletier_l1_1', { delay: 12 }], ['skitter', 'cabletier_hatch_2', { delay: 15, min: 1 }]]));
      yield* fight(m, TANK, 'Clear the floor of the tank', ['ca'], () => m.cleared('ca')() || at(m, TANK, (l) => l.y > floor(1) - 0.4 && !m.ctx.player.plate)()); floorDown = true; m.music('lodestar_explore', 3); supplies(m, TANK, [['ammo', 2, HOLD, 8.4], ['health', -2, HOLD, 8.4]]); yield 0.6;
    }
    const word = m.say('lark_tier', { priority: 'urgent', once: how.respawn }); yield* climb(m, 1); hush(word);
  },
};

let keeperDown = false, handsDown = false;
export const cabletierMid = {
  id: 'cabletier_mid', chapter: 49, name: 'The first landing', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'cabletier_mid'); m.grade('tween', 0); m.put(TANK, 'cp_cabletier_mid', 45); },
  *play(m, how) {
    if (!how.respawn) keeperDown = handsDown = false; m.spawns.dismiss('ca'); further(m, 'cabletier_mid'); aid(m, how, TANK, 8.8, floor(1), -3); if (how.fresh) yield 0.7;
    if (!keeperDown) { // Somebody new, and by itself. It wants the length of the landing between it and the player, so one goes round the corner first.
      yield* onFoot(m, TANK, 'Go on round the landing', 'cp_cabletier_mid', () => m.near(TANK, 'cp_cabletier_mid', 1.8)() || (at(m, TANK, () => true)() && storey(m) > 1), fallen(m, 1));
      supplies(m, TANK, [['grenade', 8.6, floor(1), -2.2], ['grenade', 7.8, floor(1), -2.6]]); /* that is the answer */ m.music('lodestar_combat_high', 1.4); m.wave('cb', TANK, [['keeper', 'cabletier_keeper', { delay: 0.4 }]]); m.wave('cc', TANK, [['brasshand', 'cabletier_l2_3', { delay: 12, min: 1 }]]); const O = { away: fallen(m, 1), say: { turn: 'Turn it round' } };
      yield* fight(m, TANK, 'Get behind its magnet', ['cb', 'cc'], () => m.cleared('cb')() || (at(m, TANK, () => true)() && storey(m) > 1), O); yield* fight(m, TANK, 'Clear the landing', ['cb', 'cc'], () => m.cleared('cb')() && m.cleared('cc')(), O); keeperDown = true; m.hints.drop('keeper'); m.music('lodestar_explore', 3); supplies(m, TANK, [['ammo', 8.8, floor(1), -5.4]]); yield 0.6;
    }
    m.spawns.dismiss('cb'); m.spawns.dismiss('cc'); yield* climb(m, 2);
    if (!handsDown) { // On the landing over this one: they have to be hit straight, and they throw things at whoever is on the wall. So first these, then up.
      if (!how.respawn) m.say('office_tier', { delay: 0.4, wait: 30 }); supplies(m, TANK, [['health', 8.8, floor(2), 5]]); m.music('lodestar_combat', 1.4); m.wave('cd', TANK, spread(m, 1.5, [['brasshand', 'cabletier_l3_1', { delay: 1 }], ['drudge', 'cabletier_l3_2', { delay: 4 }], ['brasshand', 'cabletier_l3_3', { delay: 9, min: 1 }]]));
      yield* fight(m, TANK, 'Clear the landing above', ['cd'], () => m.cleared('cd')() || (at(m, TANK, () => !m.ctx.player.plate)() && storey(m) > 2), { away: fallen(m, 2) }); handsDown = true; m.music('lodestar_explore', 3); yield 0.6;
    }
    yield* climb(m, 3);
  },
};

let landingDown = false, deckDown = false, topDown = false;
export const cabletierBig = {
  id: 'cabletier_big', chapter: 49, name: 'The third landing', biome: 'sea', weapons: GUNS,
  setup(m, how) { onShip(m, 'cabletier_big'); if (how.respawn && deckDown) m.put(TANK, 'way_top', 0); else { m.grade('tween', 0); m.put(TANK, 'cp_cabletier_big', -135); } },
  *play(m, how) {
    if (!how.respawn) landingDown = deckDown = topDown = false; m.spawns.dismiss('cd'); further(m, 'cabletier_big'); aid(m, how, TANK, ...(deckDown ? [-15.4, TOP, -4] : [-8.8, floor(3), 3])); if (how.fresh) yield 0.7;
    if (!landingDown && !deckDown) {
      yield* onFoot(m, TANK, 'Go on round the landing', 'cp_cabletier_big', () => m.near(TANK, 'cp_cabletier_big', 1.8)() || (at(m, TANK, () => true)() && storey(m) > 3), fallen(m, 3));
      supplies(m, TANK, [['grenade', -8.6, floor(3), 2.2]]); m.music('lodestar_combat_high', 1.4); m.say('lark_tier_big', { priority: 'urgent', once: how.respawn }); m.wave('ce', TANK, spread(m, 1.6, [['brasshand', 'cabletier_l3_1', { delay: 0.4 }], ['keeper', 'cabletier_keeper_3', { delay: 5 }], ['brasshand', 'cabletier_l3_2', { delay: 14, min: 1 }], ['skitter', 'cabletier_l3_3', { delay: 18, min: 2 }]]));
      yield* fight(m, TANK, 'Clear the landing', ['ce'], () => m.cleared('ce')() || (at(m, TANK, () => !m.ctx.player.plate)() && storey(m) > 3), { away: fallen(m, 3) }); landingDown = true; m.music('lodestar_explore', 3); supplies(m, TANK, [['ammo', -8.8, floor(3), 5.4], ['health', -8.8, floor(3), 4]]); yield 0.6;
    }
    yield* climb(m, 4); deckDown = true; m.spawns.dismiss('ce'); m.grade('lodestar', 2);
    if (!topDown) {
      m.music('lodestar_combat_high', 1.4); aid(m, how, TANK, -15.4, TOP, -4); m.wave('cf', TANK, spread(m, 1.6, [['drudge', 'cabletier_top_8', { delay: 0.6 }], ['drudge', 'cabletier_top_3', { delay: 2 }], ['drudge', 'cabletier_top_2', { delay: 5, min: 2 }], ['brasshand', 'cabletier_top_4', { delay: 9 }], ['skitter', 'cabletier_hatch_4', { delay: 12 }]])); const O = { away: fallen(m, 4) };
      yield* fight(m, TANK, 'Clear the gantry deck', ['cf'], m.cleared('cf', few(m)), O); supplies(m, TANK, [['ammo', -13.6, TOP, -6.8]]);
      m.wave('cg', TANK, spread(m, 1.6, [['keeper', 'cabletier_keeper_4', { delay: 1, min: 1 }], ['drudge', 'cabletier_top_3', { delay: 5 }], ['wasp', 'cabletier_air_3', { delay: 9 }], ['brasshand', 'cabletier_top_8', { delay: 13, min: 1 }]]));
      yield* fight(m, TANK, 'Clear the gantry deck', ['cf', 'cg'], () => m.cleared('cf')() && m.cleared('cg')(), O); topDown = true; m.music('lodestar_explore', 3); supplies(m, TANK, [['ammo', -4, TOP, -12.6], ['health', 4, TOP, -12.4]]); yield 0.6;
    }
    m.say('lark_tier_clear', { once: how.respawn });
  },
};

export const gantry = {
  id: 'gantry', chapter: 49, name: 'The binnacle', line: 'It is not a countdown', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'gantry'); m.put(TANK, 'cp_gantry', -20); },
  *play(m, how) {
    m.spawns.dismiss('cf'); m.spawns.dismiss('cg'); further(m, 'gantry', 8); m.music('lodestar_explore', 3); const look = m.offer({ platform: TANK, at: 'binnacle_step', label: 'Read the compass', hold: 0.4, radius: 2.8 });
    yield* onFoot(m, TANK, 'Look at the compass', 'binnacle_step', () => look.done || m.near(TANK, 'binnacle_step', 2.4)(), fallen(m, 4)); if (!look.done) { m.aim('Look at the compass', [TANK, 'binnacle_step'], { kind: 'use', label: 'Binnacle', use: () => look.use() }); yield* m.until(() => look.done, 20); }
    look.remove(); const word = m.say('lark_gantry', { once: how.respawn }); yield* m.until(() => word.done, 14); m.say('office_gantry', { once: how.respawn, delay: 0.3, wait: 30 });
    yield* goThrough(m, TANK, 'magnethouse', 'Go out under the gantry', { away: astray(m, TANK, fallen(m, 4)) }); shutUp(m, TANK, 'magnethouse'); m.aim('Go out on the stage', ['magnethouse', 'way_stage']); yield* m.until(() => here(m, 'magnethouse') && m.on('magnethouse')() && m.local('magnethouse').z < 31.6, 20); m.aim('', null); yield* m.cine.liftArrives();
    yield* onFoot(m, 'magnethouse', 'Get down to the deck', 'way_deck', at(m, 'magnethouse', (l) => l.y < TOP - 13));
  },
};
