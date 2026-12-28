// The rows: two streets with a terrace of workers' houses between them, and the main fight of the chapter on all three heights. Local z runs from 36 (rear) to
// -36 (gate). Line `b` runs up the left street (x = -5.8), line `c` crosses both at z = -7.4. Bailiffs wait behind the panels: a1, a2, c1 and c2 are doors of the two
// houses one can walk through, l1 (left) and r2 (right) are rooms with no other way out.
import { breachFor, dropGuide, GUNS, onTown, passOn, shutBehind } from './common.js';

export const rows = {
  id: 'rows', chapter: 16, name: 'The Rows', line: 'Everything here is numbered', biome: 'town', weapons: GUNS,
  setup(m) { onTown(m, 'rows', { pressure: 0.25 }); m.put('rows', 'cp_rows'); },
  *play(m, how) {
    shutBehind(m, 'halt', 'gate', 'rows', 32.4); m.pressure(0.32, 30); m.music('town_combat', 1.6); m.aim('Clear the first street'); if (!how.respawn) m.say('office_rows', { delay: 1.2 });
    m.wave('ra', 'rows', [['drudge', 'rows_1', { delay: 0.4 }], ['drudge', 'rows_2', { delay: 4 }], ['drudge', 'rows_4', { delay: 9, min: 1 }]]); yield* m.until(m.cleared('ra', m.spawns.level >= 2 ? 0 : 1), 50); yield 1;
    // Somebody new, and by himself: under the cable, over their heads.
    m.say('lark_linemen', { delay: 0.6 }); m.aim('Shoot the linemen off the cable'); m.wave('rb', 'rows', [['lineman', null, { line: 'b', or: 'rows_3' }], ['lineman', null, { line: 'b', or: 'rows_2', delay: 13, min: 1 }]]); m.hints.offer('trolley', { seconds: 9 });
    yield () => m.cleared('ra')() && m.cleared('rb')(); m.music('town_explore', 3); yield 1.4;
    // And the ones who do not use the door handle: out of the house, on whichever side the player is.
    m.music('town_combat', 1); m.say('lark_bailiffs', { delay: 0.3 }); m.aim('Stop the bailiff'); m.hints.offer('bailiff', { seconds: 9 });
    m.wave('rc', 'rows', [['bailiff', breachFor(m, 'rows', ['breach_a1', 'breach_a2']), { or: 'rows_5' }], ['drudge', 'rows_8', { delay: 7, min: 1 }], ['skitter', 'rows_wall_2', { delay: 10 }]]);
    yield m.cleared('rc'); m.music('town_explore', 3); yield 0.9; m.aim('Go on through the rows', ['rows', 'cp_rows_mid']); yield m.past('rows', 13.2);
  },
};

export const rowsMid = {
  id: 'rows_mid', chapter: 16, name: 'Terrace', biome: 'town', weapons: GUNS,
  setup(m) { onTown(m, 'rows', { pressure: 0.32 }); m.put('rows', 'cp_rows_mid'); },
  *play(m, how) {
    // Street, roofs and cable at once. The rifle on the high roof is what makes one go up there.
    if (how.fresh) yield 0.8; m.music('town_combat', 1.2); m.aim('Clear the terrace');
    m.wave('rd', 'rows', [['drudge', 'rows_12', { delay: 0.5 }], ['drudge', 'rows_10', { delay: 1.4 }], ['lancer', 'rows_sniper_2', { delay: 4 }], ['lineman', null, { line: 'c', or: 'rows_13', delay: 7 }], ['skitter', 'rows_wall_2', { delay: 10, min: 1 }], ['drudge', 'rows_16', { delay: 12, min: 1 }]]);
    yield* m.until(m.cleared('rd', m.spawns.level >= 2 ? 0 : 1), 75); m.music('town_combat_high', 2);
    const l = m.local('rows').x < 0, first = l ? 'breach_l1' : 'breach_r2', second = l ? 'breach_r2' : 'breach_l1';
    m.wave('re', 'rows', [['bailiff', first, { delay: 0.8, or: l ? 'rows_10' : 'rows_17' }], ['lineman', null, { line: 'b', or: 'rows_18', delay: 5 }], ['mender', 'rows_air_2', { delay: 7, min: 1 }], ['skitter', 'rows_wall_4', { delay: 9 }], ['drudge', 'rows_13', { delay: 11 }]]);
    // The other closed room, once the first ram is out of the way.
    yield* m.until(m.cleared('re', 1), 80); m.wave('re', 'rows', [['bailiff', second, { delay: 1, or: l ? 'rows_17' : 'rows_10', min: 1 }]]);
    yield () => m.cleared('rd')() && m.cleared('re')(); m.music('town_explore', 3); yield 1; m.aim('Go on to the pump square', ['rows', 'cp_rows_big']); yield m.past('rows', -20.6);
  },
};

/** On hard: the crew of the guard has been dealt with once, so whoever falls to the guard after that goes straight back to it. */ let crewDown = false;
/** A grenade, rounds and a patch where the big fight starts. */
const supplies = (m) => { for (const [kind, x] of [['grenade', 1.2], ['ammo', 2.2], ['health', 3.2]]) m._try(() => m.ctx.weapons.pickups?.spawn?.({ kind, platform: 'rows', pos: m.ctx.convoy.get('rows').markerWorld('cp_rows_big').add(m._at([x - 2.4, 0.5, 1])) }), 'pickup'); };
export const rowsBig = {
  id: 'rows_big', chapter: 16, name: 'Pump square', biome: 'town', weapons: GUNS,
  setup(m) { onTown(m, 'rows', { pressure: 0.4 }); m.put('rows', 'cp_rows_big'); },
  *play(m, how) {
    if (how.fresh) yield 0.9; supplies(m); m.pressure(0.42, 20); m.music('town_combat_high', 1.4); const hard = m.spawns.level >= 2, heavy = () => m.ctx.enemies.alive.find((e) => e.tag === 'rf' && e.type === 'bulwark' && e.target?.alive);
    // The guard stands under line b. Two tonnes of salt go over its shield, not through it. On hard its crew comes first, as in the sidings.
    if (!how.respawn) crewDown = false; if (hard && !crewDown) { m.aim('Clear the square'); m.wave('rf', 'rows', [['drudge', 'rows_big_3', { delay: 0.5 }], ['drudge', 'rows_big_5', { delay: 5 }], ['skitter', 'rows_wall_5', { delay: 10 }]]); yield m.cleared('rf', 1); m.wave('rf', 'rows', [['lineman', null, { line: 'b', or: 'rows_big_2', delay: 1 }], ['drudge', 'rows_big_8', { delay: 6 }], ['skitter', 'rows_wall_6', { delay: 11 }]]); yield m.cleared('rf'); crewDown = true; supplies(m); yield 1.5; }
    m.wave('rf', 'rows', hard ? [['bulwark', 'rows_heavy', { delay: 1 }]] : [['bulwark', 'rows_heavy', { delay: 0.6 }], ['drudge', 'rows_big_3', { delay: 2 }], ['drudge', 'rows_big_5', { delay: 4, min: 1 }], ['lineman', null, { line: 'b', or: 'rows_big_2', delay: 12, min: 1 }], ['skitter', 'rows_wall_5', { delay: 15 }]]);
    const guide = m.go(dropGuide(m, 'rows', 'Put a bucket on the guard', (o) => { const e = heavy(); return e ? o.setFromMatrixPosition(e.root.matrixWorld) : null; }), 'drop guide'); yield* m.until(() => !heavy() && m.cleared('rf', hard ? 0 : 1)(), 150); guide.cancel();
    supplies(m); yield 1.5; m.aim('Clear the square'); const b = breachFor(m, 'rows', ['breach_c1', 'breach_c2']);
    m.wave('rg', 'rows', [['bailiff', b, { delay: 1, or: 'rows_18' }], ['lineman', null, { line: 'b', or: 'rows_big_1', delay: 7 }], ['skitter', 'rows_wall_6', { delay: 11 }], ['drudge', 'rows_big_8', { delay: 16 }], ['stoker', 'rows_heavy_2', { delay: 21, min: 1 }], ['wasp', 'rows_air_3', { delay: 27, min: 2 }]]);
    yield () => m.cleared('rf')() && m.cleared('rg')(); m.music('town_explore', 4); yield 0.9; m.say('lark_rows_clear'); yield* passOn(m, 'rows', 'gate', 'works', -33.1, 'Go on to the brine works');
  },
};
