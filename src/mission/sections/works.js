// The brine works. Outside: pans of hot brine either side of a causeway, pipe bridges over them, line `d` from the left wall across to the right and into the
// boiler house, which closes the front (z -10 to -30, roofed, so no mortars in there). Vents in the causeway and between the boilers. Local z runs from 30 to -30.
import { GUNS, onTown, passOn, shutBehind } from './common.js';

/** A word about the pans the first time somebody walks along the edge of one. */
const mindThePans = (m) => m.go(function* () { const l = () => m.local('works'); yield () => { const p = l(); return p.z < 22.4 && p.z > -8 && Math.abs(p.x) > 3 && p.y < 1.4; }; m.hints.offer('brine', { seconds: 6 }); }, 'pans');

/** Something to go on with between two waves. */
const patch = (m, z) => { for (const [kind, x] of [['ammo', -1], ['health', 1]]) m._try(() => m.ctx.weapons.pickups?.spawn?.({ kind, platform: 'works', pos: m.ctx.convoy.get('works').toWorld(m._at([x, 0.9, z])) }), 'pickup'); };

export const works = {
  id: 'works', chapter: 17, name: 'Brine Works', line: 'Mind the pans', biome: 'town', weapons: GUNS,
  setup(m) { onTown(m, 'works', { pressure: 0.42 }); m.put('works', 'cp_works'); },
  *play(m, how) {
    shutBehind(m, 'rows', 'gate', 'works', 25.8); m.pressure(0.56, 14); m.music('town_combat', 1.8); m.aim('Cross the pans'); if (!how.respawn) m.say('office_works', { delay: 0.8 }); mindThePans(m);
    m.wave('wa', 'works', [['drudge', 'works_1', { delay: 0.6 }], ['drudge', 'works_3', { delay: 4 }], ['skitter', 'works_wall_1', { delay: 8 }], ['drudge', 'works_9', { delay: 12, min: 1 }]]); yield* m.until(m.cleared('wa', 1), 50);
    m.vents('works', true); m.say('lark_works'); m.wave('wb', 'works', [['stoker', 'works_heavy_2', { delay: 1 }], ['lineman', null, { line: 'd', or: 'works_9', delay: 6 }], ['mender', 'works_air_1', { delay: 9, min: 1 }], ['drudge', 'works_11', { delay: 14 }]]);
    yield* m.until(() => m.cleared('wa')() && m.cleared('wb', m.spawns.level >= 2 ? 0 : 1)(), 80); patch(m, 21.6); yield 1.2;
    // Out of the store by the gate, behind whoever thought that the gate was the safe end. The mortar is on the strip between the pans, under nobody's cable.
    m.music('town_combat_high', 2); m.wave('wc', 'works', [['bailiff', 'breach_w1', { delay: 0.6, or: 'works_8' }], ['thumper', 'works_7', { delay: 5 }], ['lineman', null, { line: 'd', or: 'works_12', delay: 12, min: 1 }], ['skitter', 'works_wall_4', { delay: 16 }], ['skitter', 'works_wall_3', { delay: 18, min: 1 }], ['lancer', 'works_12', { delay: 24, min: 2 }]]);
    yield () => m.cleared('wa')() && m.cleared('wb')() && m.cleared('wc')(); m.music('town_explore', 3); yield 1; m.aim('Go into the boiler house', ['works', 'cp_works_mid']); yield m.past('works', -6);
  },
};

export const worksMid = {
  id: 'works_mid', chapter: 17, name: 'Boiler house', biome: 'town', weapons: GUNS,
  setup(m) { onTown(m, 'works', { pressure: 0.56 }); m.vents('works', true); m.put('works', 'cp_works_mid'); },
  *play(m, how) {
    // Between the boilers, with somebody on the gallery and the floor going off every few seconds.
    if (how.fresh) yield 0.8; m.pressure(0.7, 16); m.music('town_combat', 1.2); m.aim('Clear the boiler house');
    m.wave('wd', 'works', [['drudge', 'works_in_1', { delay: 0.4 }], ['drudge', 'works_in_4', { delay: 4 }], ['drudge', 'works_in_10', { delay: 8 }], ['stoker', 'works_heavy', { delay: 13 }], ['mender', 'works_air_3', { delay: 15, min: 1 }], ['skitter', 'works_in_3', { delay: 18, intro: 'drop' }], ['skitter', 'works_in_4', { delay: 19, intro: 'drop', min: 1 }]]);
    yield* m.until(m.cleared('wd', m.spawns.level >= 2 ? 0 : 1), 80); m.music('town_combat_high', 1.8); patch(m, -11.6); yield 1;
    m.wave('we', 'works', [['bailiff', 'breach_w2', { delay: 0.6, or: 'works_in_7' }], ['stoker', 'works_in_8', { delay: 10 }], ['drudge', 'works_in_9', { delay: 14 }], ['mender', 'works_air_3', { delay: 17, min: 1 }], ['drudge', 'works_in_11', { delay: 22, min: 2 }]]);
    yield () => m.cleared('wd')() && m.cleared('we')(); m.vents('works', false); m.music('town_explore', 4); yield 0.9; m.say('lark_works_clear'); yield* passOn(m, 'works', 'works_door', 'square', -26.9, 'Go out to the square');
  },
};
