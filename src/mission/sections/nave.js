// The nave. Local z runs from 38 (west door, x 0) to -38 (gate, x 0). The floor between the piers is salt in slabs of 6.6 m, `n_a*` in the left aisle, `n_b*` and `n_c*` in the middle, rows at z 20, 12, 4, -4, -12, -20, with ribs of granite between them and the crypt under all of it. The right aisle is granite, over it the gallery (floor 4.8). The spouts g_n1..5 take two slabs of a row each.
// The stone screen at z -30.2 shuts the quire off, and its plate can be seen from the gallery only.
import { few, GUNS } from './common.js';
import { aid, at, astray, fight, further, gift, goThrough, KD, melted, onMinster, open, shutUp, spread, supplies, walk } from './minster.js';

const UP = KD + 4.2;
/** Where one sees each plate from. */ export const FROM = { g_n1: [0, KD, 29], g_screen: [18.4, UP, -9.4] };
/** Two or three of them on the first row of slabs, with their backs to the door. */
const rowCrew = (m) => m.wave('na', 'nave', [['nave_bay_1', 0], ['nave_bay_2', 0], ['nave_bay_3', 0], ['nave_bay_4', 1]].map(([n, min]) => ['drudge', n, { ry: 0, doze: 'deep', min }]));
let rowDown = false, frontDown = false;
export const nave = {
  id: 'nave', chapter: 44, name: 'The Nave', line: 'We should not stand on it, if we were you', biome: 'minster', weapons: GUNS,
  setup(m, how) { onMinster(m, 'nave'); if (!how.respawn || !rowDown) rowCrew(m); m.put('nave', 'cp_nave'); },
  *play(m, how) {
    if (!how.respawn) rowDown = frontDown = false; shutUp(m, 'close', 'nave'); further(m, 'nave'); aid(m, how, 'nave', 1.8, KD, 34.4); m.music('minster_explore', 2); const on = at(m, 'nave', (l) => l.z < 9 && l.x > 9);
    if (!rowDown) {
      if (!m.spawns.left('na')) rowCrew(m); if (!how.respawn) { m.say('crown_nave', { delay: 0.4 }); yield* m.cine.look('nave', 'cam_nave', 'THE NAVE', 'Kindly do not stand on the floor'); } else yield 0.7;
      m.say('lark_nave', { once: how.respawn, wait: 40 }); yield* gift(m, 'nave', 'g_n1', 'na', 'Shoot the round plate', { over: on, from: FROM.g_n1, wait: 75 }); rowDown = true;
    }
    if (!frontDown) {
      m.music('minster_combat', 1.4); m.wave('nb', 'nave', spread(m, 1.5, [['drudge', 'nave_bay_6', { delay: 1 }], ['drudge', 'nave_bay_3', { delay: 3 }], ['drudge', 'nave_6', { delay: 7 }], ['skitter', 'nave_hatch_2', { delay: 10 }], ['drudge', 'nave_aisle_2', { delay: 13 }], ['drudge', 'nave_bay_5', { delay: 17, min: 1 }], ['skitter', 'nave_hatch_1', { delay: 20, min: 1 }], ['lancer', 'nave_10', { delay: 24, min: 2 }]]));
      yield* fight(m, 'nave', 'Clear the nave', ['na', 'nb'], () => m.cleared('na')() && m.cleared('nb')()); frontDown = true; m.music('minster_explore', 3); supplies(m, 'nave', [['ammo', 12, KD, 11], ['health', 14, KD, 10.4]]); yield 0.6;
    }
    yield* walk(m, 'nave', 'Go on by the right aisle', 'cp_nave_mid', m.near('nave', 'cp_nave_mid', 2.6));
  },
};

let vergersDown = false;
export const naveMid = {
  id: 'nave_mid', chapter: 44, name: 'Vergers', biome: 'minster', weapons: GUNS,
  setup(m) { onMinster(m, 'nave_mid'); m.put('nave', 'cp_nave_mid', 15); },
  *play(m, how) {
    if (!how.respawn) vergersDown = false; m.spawns.dismiss('nb'); further(m, 'nave_mid'); aid(m, how, 'nave', 14.6, KD, 9.4); if (how.fresh) yield 0.7; const up = () => m.near('nave', 'cp_nave_big', 2.8)();
    if (!vergersDown) { // Somebody new, and nearly by itself.
      m.music('minster_combat', 1.4); m.wave('nc', 'nave', spread(m, 1.5, [['verger', 'nave_10', { delay: 0.8 }], ['drudge', 'nave_bay_8', { delay: 8 }], ['drudge', 'nave_bay_7', { delay: 10 }], ['verger', 'nave_bay_9', { delay: 15 }], ['drudge', 'nave_aisle_4', { delay: 19, min: 1 }], ['skitter', 'nave_hatch_3', { delay: 23 }], ['stoker', 'nave_heavy_2', { delay: 27, min: 1 }]]));
      yield* fight(m, 'nave', 'Clear the nave', ['nc'], m.cleared('nc')); vergersDown = true; m.music('minster_explore', 3); supplies(m, 'nave', [['ammo', 12, KD, 4.4], ['health', 14.4, KD, 6]]); if (!how.respawn) m.say('office_nave', { delay: 0.4, priority: 'banter', wait: 30 }); yield 0.6;
    } else m.music('minster_explore', 2);
    m.say('lark_nave_gallery', { once: how.respawn, wait: 40 }); yield* walk(m, 'nave', 'Go up to the gallery', 'cp_nave_big', up);
  },
};

let firstDown = false, restDown = false, lastDown = false, screenOpen = false, quireDown = false;
/** Past the screen. */ const quire = (m) => at(m, 'nave', (l) => l.z < -31.4 && l.y < KD + 1);
export const naveBig = {
  id: 'nave_big', chapter: 44, name: 'The congregation', biome: 'minster', weapons: GUNS,
  setup(m, how) { onMinster(m, 'nave_big'); if (how.respawn && screenOpen) { m.stoneTo('nave', 'n_screen', 'gone'); m.put('nave', 'way_screen'); } else m.put('nave', 'cp_nave_big', 65); },
  *play(m, how) {
    if (!how.respawn) firstDown = restDown = lastDown = screenOpen = quireDown = false; m.spawns.dismiss('nc'); further(m, 'nave_big'); aid(m, how, 'nave', 19.6, UP, 1); if (how.fresh) yield 0.7; const text = 'Clear the nave';
    if (!firstDown) {
      m.music('minster_combat_high', 1.4); m.say('lark_nave_big', { priority: 'urgent', once: how.respawn }); m.wave('nd', 'nave', spread(m, 2.2, [['drudge', 'nave_bay_7', { delay: 0.6 }], ['drudge', 'nave_bay_8', { delay: 1.2 }], ['drudge', 'nave_bay_9', { delay: 2 }], ['verger', 'nave_bay_6', { delay: 4 }], ['drudge', 'nave_bay_5', { delay: 7 }], ['drudge', 'nave_bay_10', { delay: 10, min: 1 }], ['skitter', 'nave_hatch_3', { delay: 13 }]]));
      yield* fight(m, 'nave', text, ['nd'], m.cleared('nd', few(m))); firstDown = true; supplies(m, 'nave', [['ammo', 18.6, UP, 3], ['health', 18.6, UP, -5]]);
    }
    if (!restDown) { // In two halves, each with its own word in the book: whoever dies in the second does not begin with the first again.
      m.music('minster_combat_high', 1.6); m.wave('ne', 'nave', spread(m, 2, [['drudge', 'nave_bay_11', { delay: 0.6 }], ['drudge', 'nave_bay_12', { delay: 3 }], ['verger', 'nave_bay_8', { delay: 7 }], ['drudge', 'nave_aisle_5', { delay: 11 }]]));
      yield* fight(m, 'nave', text, ['nd', 'ne'], () => m.cleared('nd')() && m.cleared('ne', few(m))()); restDown = true; supplies(m, 'nave', [['ammo', 18.6, UP, -4], ['health', 18.6, UP, -14]]);
    }
    if (!lastDown) {
      m.music('minster_combat_high', 1.6); m.wave('ng', 'nave', spread(m, 2, [['stoker', 'nave_big_10', { delay: 1 }], ['skitter', 'nave_hatch_5', { delay: 5 }], ['drudge', 'nave_bay_7', { delay: 8, min: 1 }], ['verger', 'nave_bay_10', { delay: 13, min: 2 }]]));
      yield* fight(m, 'nave', text, ['ne', 'ng'], () => m.cleared('ne')() && m.cleared('ng')()); lastDown = true; m.music('minster_explore', 3); supplies(m, 'nave', [['ammo', 18.6, UP, 0], ['health', 18.6, UP, -6]]); yield 0.8;
    }
    const over = quire(m); if (!over() && !screenOpen) yield* open(m, 'nave', { spout: 'g_screen', stone: 'n_screen', from: FROM.g_screen, to: [0, KD, -33], texts: { shoot: 'Shoot the round plate', up: 'Go up to the gallery', go: 'Go through the screen' }, over: () => melted(m, 'nave', 'n_screen') || over() }); screenOpen = true;
    if (!quireDown) { m.music('minster_combat', 1.4); aid(m, how, 'nave', 4.2, KD, -24.4); m.wave('nf', 'nave', [['drudge', 'nave_quire_1', { delay: 0.3 }], ['drudge', 'nave_quire_2', { delay: m.spawns.level ? 6 : 1.2 }], ['drudge', 'nave_quire_4', { delay: 11, min: 1 }], ['drudge', 'nave_quire_3', { delay: 16, min: 2 }]]); yield* fight(m, 'nave', 'Clear the quire', ['nf'], m.cleared('nf'), { to: [4.2, KD, -24.9] /* behind a pew: whoever stands in the gap is seen by all of them at once */ }); quireDown = true; m.music('minster_explore', 3); supplies(m, 'nave', [['ammo', 3, KD, -33.6], ['health', -3, KD, -33.6]]); yield 0.6; }
    m.say('lark_nave_clear', { once: how.respawn }); yield* goThrough(m, 'nave', 'chapter', 'Go on to the chapter house', { away: astray(m, 'nave') });
  },
};
