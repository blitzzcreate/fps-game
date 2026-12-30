// The cell house, roofed and humming. Local z runs from 32 (door, x 2) to -32 (gate, x 0). Two wet floors, `c1` (x -12..-1) and `c2` (x 6..17), z 9..25, on one bar whose breaker stands at -1,27.2. On the left the stairs to the gallery (y +3.6): its switchboard drives the walkway and the hatch in the wall at z -2.1, and touches no pan.
// Behind the wall the three aisles, z -26..-6: `c3` and `c5` wet, `c4` in the middle dry with a pipe over it; `b_c3` joins 3 and 4, `b_c4` 4 and 5.
import { few, GUNS } from './common.js';
import { at, carry, fight, further, goThrough, here, onStation, SD, shutUp, spread, supplies, through } from './station.js';

const G = SD + 3.6;
/** Where one sees each plate from, on dry ground. */ export const FROM = { b_c2: [-18.6, G + 0.02, 6] };
let wetDown = false;
export const cellhouse = {
  id: 'cellhouse', chapter: 40, name: 'The Cell House', line: 'An assistant will be with you shortly', biome: 'pans', weapons: GUNS,
  setup(m) { onStation(m, 'cellhouse'); m.put('cellhouse', 'cp_cellhouse'); },
  *play(m, how) {
    if (!how.respawn) wetDown = false; shutUp(m, 'panfield', 'cellhouse'); further(m, 'cellhouse'); m.music('pans_explore', 2); if (!how.respawn) { m.say('charge_cellhouse', { delay: 0.4 }); yield* m.cine.look('cellhouse', 'cam_cellhouse', 'THE CELL HOUSE', 'Please stand clear of the floor'); }
    const text = 'Clear the cell house', done = (...t) => () => t.every((x) => m.cleared(x)());
    if (!wetDown) {
      m.aim(text); if (how.fresh) yield 0.8; m.music('pans_combat', 1.4); m.wave('ca', 'cellhouse', spread(m, 1.6, [['drudge', 'cellhouse_wet_2', { delay: 0.6 }], ['drudge', 'cellhouse_wet_4', { delay: 2 }], ['drudge', 'cellhouse_wet_6', { delay: 4 }], ['drudge', 'cellhouse_wet_1', { delay: 9, min: 1 }], ['skitter', 'cellhouse_hatch_2', { delay: 12 }], ['drudge', 'cellhouse_3', { delay: 15 }]]));
      yield* fight(m, 'cellhouse', text, ['ca'], m.cleared('ca')); m.wave('cb', 'cellhouse', spread(m, 1.6, [['lancer', 'cellhouse_gallery_2', { delay: 0.6, min: 1 }], ['drudge', 'cellhouse_wet_5', { delay: 1 }], ['drudge', 'cellhouse_2', { delay: 4 }], ['skitter', 'cellhouse_hatch_1', { delay: 8 }], ['drudge', 'cellhouse_wet_3', { delay: 11, min: 1 }], ['stoker', 'cellhouse_heavy', { delay: 15, min: 2 }]]));
      yield* fight(m, 'cellhouse', text, ['ca', 'cb'], done('ca', 'cb')); wetDown = true; m.music('pans_explore', 3); supplies(m, 'cellhouse', [['ammo', -13.8, SD, 27.6], ['health', -15.4, SD, 27.6]]); if (!how.respawn) m.say('office_cellhouse', { delay: 0.6, wait: 40, beat: null }); yield 0.6;
    }
    m.aim('Go on to the stairs', ['cellhouse', 'cp_cellhouse_mid']); yield m.near('cellhouse', 'cp_cellhouse_mid', 2.4);
  },
};

/** Past the wall across the house, at whatever height. */ const beyond = (m) => at(m, 'cellhouse', (l) => l.z < -3), upstairs = (m) => m.local('cellhouse').y > G - 0.4, HATCH = ['m_walkway', 'm_hatch'], FAR = [-18.4, G + 0.02, -7.4];
let jumpersDown = false;
export const cellhouseMid = {
  id: 'cellhouse_mid', chapter: 40, name: 'The walkway', biome: 'pans', weapons: GUNS,
  setup(m) { onStation(m, 'cellhouse_mid'); m.put('cellhouse', 'cp_cellhouse_mid', -30); },
  *play(m, how) {
    if (!how.respawn) jumpersDown = false; further(m, 'cellhouse_mid'); if (how.fresh) yield 0.7; const over = beyond(m), text = 'Clear the cell house';
    if (!jumpersDown) { // Somebody new, and nearly by itself.
      m.music('pans_combat', 1.4); m.wave('cc', 'cellhouse', spread(m, 1.6, [['jumper', 'cellhouse_spark_3', { delay: 0.8 }], ['drudge', 'cellhouse_10', { delay: 7 }], ['jumper', 'cellhouse_spark_2', { delay: 13 }], ['drudge', 'cellhouse_wet_2', { delay: 17 }], ['jumper', 'cellhouse_spark_3', { delay: 22, min: 1 }], ['skitter', 'cellhouse_hatch_3', { delay: 25, min: 2 }]]));
      yield* fight(m, 'cellhouse', text, ['cc'], () => m.cleared('cc')() || over()); jumpersDown = true; m.music('pans_explore', 3); supplies(m, 'cellhouse', [['ammo', -14, SD, 18], ['health', -13.6, SD, 16.4]]); yield 0.6;
    } else m.music('pans_explore', 2);
    m.spawns.dismiss('cc'); if (over()) return; m.say('lark_cell_walkway', { once: how.respawn });
    yield* carry(m, 'cellhouse', { motor: 'm_walkway', bar: 'b_c2', texts: { shock: 'Shoot the breaker', go: 'Over the walkway', idle: 'Wait for the breaker', from: FROM }, ready: () => upstairs(m), near: 'way_gallery', up: 'Go up to the switchboard', to: FAR, over });
  },
};

/** In front of the wall again, up there or down here. */ const back = (m) => through(m, 'cellhouse', HATCH, -1.4, () => (upstairs(m) ? FAR : 'way_gallery'));
let firstDown = false, aislesDown = false, lastDown = false;
export const cellhouseBig = {
  id: 'cellhouse_big', chapter: 40, name: 'The three aisles', biome: 'pans', weapons: GUNS,
  setup(m) { onStation(m, 'cellhouse_big'); m.put('cellhouse', 'cp_cellhouse_big', -70); },
  *play(m, how) {
    if (!how.respawn) firstDown = aislesDown = lastDown = false; further(m, 'cellhouse_big'); if (how.fresh) yield 0.7; const text = 'Clear the three aisles', o = { shock: 'Put it through the aisles', wet: 'Open the pipe first', away: back(m) }; m.say('lark_cell_aisles', { priority: 'urgent', once: how.respawn });
    if (!firstDown) {
      m.music('pans_combat', 1.4); m.wave('cd', 'cellhouse', spread(m, 1.6, [['drudge', 'cellhouse_aisle_1', { delay: 0.6 }], ['drudge', 'cellhouse_aisle_4', { delay: 1.4 }], ['drudge', 'cellhouse_aisle_7', { delay: 2.2 }], ['drudge', 'cellhouse_aisle_5', { delay: 6 }], ['drudge', 'cellhouse_aisle_2', { delay: 9, min: 1 }], ['skitter', 'cellhouse_hatch_4', { delay: 12 }], ['drudge', 'cellhouse_aisle_10', { delay: 15, min: 2 }]]));
      yield* fight(m, 'cellhouse', text, ['cd'], m.cleared('cd', few(m)), o); firstDown = true; supplies(m, 'cellhouse', [['ammo', -16.6, SD, -28.8], ['health', -18, SD, -28.8]]);
    }
    if (!aislesDown) {
      m.music('pans_combat_high', 1.6); m.wave('ce', 'cellhouse', spread(m, 1.7, [['jumper', 'cellhouse_spark_5', { delay: 0.6 }], ['drudge', 'cellhouse_aisle_8', { delay: 4 }], ['drudge', 'cellhouse_aisle_6', { delay: 7 }], ['stoker', 'cellhouse_heavy_4', { delay: 12, min: 1 }], ['jumper', 'cellhouse_spark_7', { delay: 17 }], ['drudge', 'cellhouse_aisle_3', { delay: 21, min: 1 }]]));
      yield* fight(m, 'cellhouse', text, ['cd', 'ce'], () => m.cleared('cd')() && m.cleared('ce', few(m))(), o); aislesDown = true; supplies(m, 'cellhouse', [['ammo', -16.6, SD, -28.8], ['health', 6.4, SD, -30.2]]);
    }
    if (!lastDown) {
      m.wave('cf', 'cellhouse', spread(m, 1.7, [['drudge', 'cellhouse_aisle_9', { delay: 0.6 }], ['drudge', 'cellhouse_aisle_4', { delay: 3 }], ['jumper', 'cellhouse_spark_6', { delay: 8 }], ['bulwark', 'cellhouse_heavy_3', { delay: 14, min: 1 }], ['drudge', 'cellhouse_aisle_2', { delay: 18 }], ['jumper', 'cellhouse_spark_4', { delay: 23, min: 2 }]]));
      yield* fight(m, 'cellhouse', text, ['ce', 'cf'], () => m.cleared('ce')() && m.cleared('cf')(), o); lastDown = true; m.music('pans_explore', 3); supplies(m, 'cellhouse', [['ammo', -3, SD, -28.4], ['health', 3, SD, -28.6]]); yield 0.8;
    }
    m.say('lark_cell_clear', { once: how.respawn }); yield* goThrough(m, 'cellhouse', 'switchyard', 'Go out to the switchyard', { away: o.away });
  },
};
