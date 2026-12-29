// The back of the ship, outside. Local z runs from 36 to -36 (gate). The spine walk with canvas falling away on both sides and the wind across it in four lanes, the cell `b1` right across the walk, the wings, a stretch of 16 m where the walk is gone
// and the skiff is the way, and the forward deck. The gusts run from the first step out here, and stand still while she crosses.
import { few, GUNS } from './common.js';
import { board, boat, fight, goThrough, inShip, keep, lost, lv, onBoat, pass, ply, supplies } from './ship.js';

/** The gusts hold their breath while the player is on the skiff. Belongs to the script that starts it. */
const wind = (m) => m.go(function* () { const calm = () => boat(m).aboard; for (;;) { m.gusts('back', true); yield calm; m.gusts('back', false); yield () => !calm(); } }, 'wind');

const B1 = (m, over = m.past('back', 1.6)) => pass(m, 'back', 'b1', { vent: 'Let the gas out of the cell', go: 'Walk over it', to: 'cp_back_mid', over });
let crewDown = false;
export const back = {
  id: 'back', chapter: 29, name: 'The Back of the Ship', line: 'We accept no liability for weather', biome: 'air', weapons: GUNS,
  setup(m) { inShip(m, 'back', { weather: 'nightfall' }); m.put('back', 'cp_back'); boat(m).serve('keel_out', 'back_in'); },
  *play(m, how) {
    if (!how.respawn) crewDown = false; m.door('keel', 'side_door', false, 1); wind(m); m.music('air_explore', 2); m.townLights(0.7, 30); if (!how.respawn) { m.ctx.ui?.caption?.('THE BACK OF THE SHIP', 'Four hundred and forty metres', 3.4, true); m.say('writer_back', { delay: 0.3 }); } m.say('lark_back', { delay: 0.8, wait: 30, once: how.respawn }); m.hints.offer('gust', { seconds: 20 });
    // Whoever has gone back to the keel by the skiff finds the door shut and her waiting.
    const away = { is: () => !lost(m) && (m.on('keel')() || onBoat(m)), back: () => board(m, 'keel_out', 'back_in', { ride: 'Hold on' }) }, thru = () => !lost(m) && m.past('back', 1.6)(), done = (...t) => () => thru() || t.every((x) => m.cleared(x)());
    m.go(function* () { // She goes round to the other landing once nobody can see either of them: the cell stands between, and the player looks at it.
      yield () => !lost(m) && !boat(m).aboard && m.on('back')() && (m.local('back').z < 1.4 || (m.local('back').z < 14.5 && Math.abs(m.local('back').x) < 4.6 && m.ctx.player.forward.z < -0.5 && m.cell('back', 'b1')?.state === 'full')); yield* ply(m, 'gap_a', 'gap_b');
    }, 'the skiff goes round');
    if (!crewDown) {
      m.aim('Go out along the spine', ['back', [0, lv(0), 27]]); yield* m.until(() => m.on('back')() && m.local('back').x < 7, 30); m.music('air_combat', 1.4); m.wave('ga', 'back', [['drudge', 'back_gust_1', { delay: 0.2 }], ['drudge', 'back_gust_3', { delay: 1.4 }], ['skitter', 'back_hatch_2', { delay: 5 }], ['drudge', 'back_gust_4', { delay: 8, min: 1 }], ['wasp', 'back_air_1', { delay: 11 }], ['lancer', 'back_3', { delay: 14, min: 2 }]]);
      yield* fight(m, 'back', 'Clear the spine', ['ga'], done('ga'), { away }); if (!thru()) { supplies(m, 'back', 0, [['ammo', -1, 16.8], ['health', 1, 16.8]]); yield 0.9; }
      if (!thru()) { m.wave('gb', 'back', [['rigger', 'back_4', { delay: 0.4 }], ['drudge', 'back_lane_1', { delay: 2 }], ['drudge', 'back_lane_3', { delay: 4 }], ['wasp', 'back_air_2', { delay: 8, min: 1 }], ['drudge', 'back_lane_4', { delay: 10, min: 1 }]]); yield* fight(m, 'back', 'Clear the spine', ['ga', 'gb'], done('ga', 'gb'), { away }); }
      crewDown = true; for (const t of ['ga', 'gb']) m.spawns.dismiss(t); m.music('air_explore', 3); yield 0.6;
    }
    yield* keep(m, away, thru, () => B1(m, thru));
  },
};

let wingDown = false;
export const backMid = {
  id: 'back_mid', chapter: 29, name: 'The gap', biome: 'air', weapons: GUNS,
  setup(m) { inShip(m, 'back', { weather: 'nightfall' }); m.put('back', 'cp_back_mid'); },
  *play(m, how) {
    if (!how.respawn) wingDown = false; wind(m); if (how.fresh) yield 0.7; const far = () => !lost(m) && m.on('back')() && m.ctx.player.body.grounded && m.local('back').z < -23.8;
    /** Put back on the wrong side of the cell after a fall. */ const away = { is: () => !lost(m) && m.on('back')() && m.ctx.player.body.grounded && m.local('back').z > 2, back: () => B1(m) };
    if (!wingDown && !far()) {
      // The heavy one, and nearly by itself. It keeps to the left wing, where its blocks are.
      m.music('air_combat', 1.4); m.wave('gc', 'back', [['adjuster', 'back_7', { delay: 0.6 }], ['skitter', 'back_hatch_3', { delay: 9 }], ['drudge', 'back_6', { delay: 14, min: 1 }], ['wasp', 'back_air_2', { delay: 18, min: 2 }]]); yield* fight(m, 'back', 'Break the block it carries', ['gc'], () => m.cleared('gc')() || far(), { away });
      m.spawns.dismiss('gc'); wingDown = true; m.music('air_explore', 3); supplies(m, 'back', 0, [['ammo', 7, -4.6], ['health', 8, -3.4]]); yield 0.8;
    } else m.music('air_explore', 2);
    m.say('lark_back_gap', { delay: 0.2 }); yield* keep(m, away, far, () => board(m, 'gap_a', 'gap_b', { text: 'Wait at the rail', ride: 'Hold on', started: () => { m.mast(true, 3); m.say('office_back', { delay: 0.6, wait: 40, beat: null, once: true }); } }));
  },
};

/** The first half of the last fight up here. */ let halfDown = false;
export const backBig = {
  id: 'back_big', chapter: 29, name: 'The last bulkhead', biome: 'air', weapons: GUNS,
  setup(m) { inShip(m, 'back', { weather: 'nightfall', mast: true }); m.put('back', 'cp_back_big'); boat(m).serve('gap_a', 'gap_b'); },
  *play(m, how) {
    if (!how.respawn) halfDown = false; wind(m); m.mast(true, 2); if (how.fresh) yield 0.6; const away = { is: () => onBoat(m) || (m.on('back')() && m.ctx.player.body.grounded && m.local('back').z > -12), back: () => board(m, 'gap_a', 'gap_b', { text: 'Wait at the rail', ride: 'Hold on' }) };
    if (!halfDown) {
      m.music('air_combat', 1.4); m.wave('gd', 'back', [['drudge', 'back_big_1', { delay: 0.4 }], ['drudge', 'back_big_2', { delay: 1.6 }], ['skitter', 'back_hatch_4', { delay: 5 }], ['rigger', 'back_big_6', { delay: 7 }], ['drudge', 'back_big_7', { delay: 10 }], ['wasp', 'back_air_4', { delay: 13, min: 1 }], ['stoker', 'back_big_8', { delay: 16, min: 2 }]]);
      yield* fight(m, 'back', 'Clear the forward deck', ['gd'], m.cleared('gd', few(m)), { away }); halfDown = true; supplies(m, 'back', 0, [['ammo', 11.4, -29.4], ['health', 11.4, -31]]);
    }
    m.music('air_combat_high', 1.6); m.wave('ge', 'back', [['adjuster', 'back_heavy_2', { delay: 1 }], ['drudge', 'back_big_2', { delay: 4 }], ['skitter', 'back_hatch_5', { delay: 7 }], ['rigger', 'back_big_3', { delay: 9, min: 1 }], ['drudge', 'back_big_8', { delay: 12, min: 1 }], ['wasp', 'back_air_5', { delay: 15 }], ['adjuster', 'back_heavy', { delay: 22, min: 2 }]]);
    yield* fight(m, 'back', 'Clear the forward deck', ['gd', 'ge'], () => m.cleared('gd')() && m.cleared('ge')(), { away }); m.music('air_explore', 3); supplies(m, 'back', 0, [['ammo', 1.4, -33], ['health', -1.4, -33]]); yield 0.9;
    m.say('lark_back_clear'); yield* goThrough(m, 'back', 'bow', 'Go through the last bulkhead', { away });
  },
};
