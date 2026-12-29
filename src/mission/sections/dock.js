// The graving dock and the pump house, under one roof. Local z runs from 36 to -36 (gate). An entrance hall with the forebay `d1` on the left and a drain on the right; out of the forebay a culvert (x -7, z 14..23) that is a tunnel only when it is empty; the dock, `d2`, whose floor
// is the biggest fight: `d3` fills it, `d2` pulls the plug; then up on its quay, through the opening at x 19 and down into the pump hall with the dial.
import { few, GUNS } from './common.js';
import { at, bed, crewIn, drain, fight, gift, goThrough, here, onCut, quay, SHAFT, shutUp, spread, supplies } from './cut.js';

const Q = quay(0), B = bed(0), S = B + 1.2, state = (m, id) => m.pound('dock', id)?.state ?? 'low';
let drainDown = false, hallDown = false;
export const dock = {
  id: 'dock', chapter: 33, name: 'The Graving Dock', line: 'Sundries', biome: 'cut', weapons: GUNS,
  setup(m) { onCut(m, 'dock', { weather: 'smallhours' }); m.put('dock', 'cp_dock'); },
  *play(m, how) {
    if (!how.respawn) drainDown = hallDown = false; shutUp(m, 'flight', 'dock'); m.weather('smallhours', how.fresh ? 0 : 20); /* under the roof nobody sees the moon go */ m.music('cut_explore', 2); m.shaft(SHAFT.dock, 25); if (!how.respawn) { m.ctx.ui?.caption?.('THE GRAVING DOCK', 'Hard hats beyond this point', 3.4, true); m.say('receiver_dock', { delay: 0.4 }); }
    if (!drainDown) {
      if (!m.spawns.left('da')) crewIn(m, 'da', 'dock', 'dock_lane'); m.aim('Look into the drain', ['dock', [18.4, Q, 29]]); yield* m.until(() => m.cleared('da')() || (here(m, 'dock') && m.local('dock').z < 31.4 && m.local('dock').x > 16), 25); yield* gift(m, 'dock', 'd1', 'da', 'Empty the forebay', { from: [16.4, Q, 24.8] }); m.music('cut_combat', 1.4);
      m.wave('db', 'dock', [['drudge', 'dock_3', { delay: 0.8 }], ['drudge', 'dock_4', { delay: 2.4 }], ['skitter', 'dock_drop_1', { delay: 5, intro: 'drop' }], ['drudge', 'dock_2', { delay: 7 }], ['legger', 'dock_surface_1', { delay: 9, min: 1 }], ['drudge', 'dock_6', { delay: 12, min: 2 }]]); yield* fight(m, 'dock', 'Clear the hall', ['da', 'db'], () => m.cleared('da')() && m.cleared('db')()); drainDown = true; supplies(m, 'dock', [['ammo', 11.4, Q, 25.4], ['health', 10, Q, 25.4]]);
    }
    if (!hallDown) { // Somebody new, and nearly by itself. It walks along the bottom.
      yield 1.2; m.music('cut_combat', 1.4); m.go(function* () { yield () => m.spawns.left('dc') && (m.ctx.enemies.alive ?? []).some((e) => e.type === 'diver'); m.hints.offer('float', { seconds: 9 }); }, 'float hint'); m.wave('dc', 'dock', [['diver', 'dock_dive_1', { delay: 0.4 }], ['drudge', 'dock_7', { delay: 10, min: 1 }], ['drudge', 'dock_6', { delay: 14, min: 2 }]]);
      yield* fight(m, 'dock', 'Get the diver out of the water', ['dc'], m.cleared('dc'), { drop: 'Take the water off it' }); hallDown = true; m.music('cut_explore', 3); yield 0.8;
    }
  },
};

/** Somewhere past the culvert, on the floor of the dock or its quays: also on the strip of quay right behind the wall, where whoever went through while the diver had no water comes up. */ const beyond = (m) => at(m, 'dock', (l) => l.z < 13.6 || (l.y > Q - 1 && l.z < 20.2));
/** Through the culvert: the forebay emptied, down into it and along. */
const culvert = (m, over) => drain(m, 'dock', { gate: 'd1', pound: 'd1', vent: 'Empty the forebay', go: 'Go through the culvert', near: [10.6, Q, 26.4], to: () => { const l = m.local('dock'); return l.z < 22.8 && l.y < Q - 1 ? [-7, B, 11.6] : l.y < Q - 1 ? [-7, B, 21.6] : l.x > 2 ? [0.6, Q, 26] : [-7, B, 24.4]; }, over });
let foreDown = false;
export const dockMid = {
  id: 'dock_mid', chapter: 33, name: 'The culvert', biome: 'cut', weapons: GUNS,
  setup(m) { onCut(m, 'dock', { weather: 'smallhours' }); m.put('dock', 'cp_dock_mid', 96); },
  *play(m, how) {
    if (!how.respawn) foreDown = false; if (how.fresh) yield 0.7; const over = beyond(m);
    if (!foreDown) { m.music('cut_combat', 1.4); m.wave('dd', 'dock', [['legger', 'dock_surface_3', { delay: 0.6 }], ['drudge', 'dock_7', { delay: 2.4 }], ['skitter', 'dock_hatch_2', { delay: 5 }], ['legger', 'dock_surface_2', { delay: 8, min: 1 }], ['drudge', 'dock_1', { delay: 11, min: 1 }], ['wasp', 'dock_air_2', { delay: 13, min: 2 }]]); yield* fight(m, 'dock', 'Clear the forebay', ['dd'], () => m.cleared('dd')() || over(), { drop: 'Empty the forebay' }); foreDown = true; m.spawns.dismiss('dd'); }
    m.music('cut_explore', 3); m.say('lark_dock_culvert', { once: how.respawn }); if (!how.respawn) m.say('office_dock', { delay: 7, wait: 40, priority: 'banter' }); yield* culvert(m, over);
  },
};

let floorDown = false, floodDown = false, lastDown = false;
export const dockBig = {
  id: 'dock_big', chapter: 33, name: 'The floor of the dock', biome: 'cut', weapons: GUNS,
  setup(m) { onCut(m, 'dock', { weather: 'smallhours' }); m.put('dock', 'cp_dock_big'); },
  *play(m, how) {
    if (!how.respawn) floorDown = floodDown = lastDown = false; if (how.fresh) yield 0.7; m.go(function* () { yield 4; m.holdPound('dock', 'd1', false); }, 'forebay'); const text = 'Clear the dock', low = () => here(m, 'dock') && m.local('dock').y < Q - 1.2 && m.local('dock').z < 14 && m.local('dock').z > -15.4;
    /** Back in the entrance hall, by whatever way. */ const over = beyond(m), away = { is: () => here(m, 'dock') && m.ctx.player.body.grounded && m.local('dock').z > 22.6, back: () => culvert(m, over) };
    if (!floorDown) {
      m.music('cut_combat', 1.2); m.wave('de', 'dock', spread(m, 1.8, [['drudge', 'dock_big_3', { delay: 0.4 }], ['drudge', 'dock_big_6', { delay: 1.6 }], ['drudge', 'dock_up_4', { delay: 4 }], ['skitter', 'dock_hatch_4', { delay: 7 }], ['drudge', 'dock_big_8', { delay: 9 }], ['stoker', 'dock_heavy', { delay: 11, min: 1 }], ['skitter', 'dock_drop_3', { delay: 13, intro: 'drop', min: 2 }]]));
      yield* fight(m, 'dock', text, ['de'], m.cleared('de', few(m)), { away, skip: ['d1'], drop: 'Let the water in on them' }); floorDown = true; supplies(m, 'dock', [['ammo', 15.4, Q, -8], ['health', 16.6, Q, -9.4]]);
    }
    if (!floodDown) {
      // Said first, and said long enough before: then somebody else opens the paddle. Who stays down there floats and is shot at, and that is all.
      const word = m.say('lark_dock_floor', { priority: 'urgent' }), stair = () => (m.local('dock').x < 0 ? [-14.6, Q, -14.2] : [14.6, Q, -14.2]);
      if (state(m, 'd2') === 'low') {
        const warned = m.now; m.aim('Get out of the dock', ['dock', stair()]); m.hints.offer('flood', { seconds: 12, when: low }); yield* m.until(() => ((word.started || word.done) && m.now - warned > 5 && !low()) || m.now - warned > 14, 20); m.sluice('dock', 'd3', 'enemy', { warn: 2 }) || m.poundTo('dock', 'd2', 'high', 5); yield* m.until(() => state(m, 'd2') === 'high', 9); m.hints.drop('flood');
      }
      m.holdPound('dock', 'd2', true); const off = m.ctx.events.on('gate:race', (p) => { if (p.on && p.platform === 'dock' && p.gate === 'd2') m.holdPound('dock', 'd2', false); }); m.music('cut_combat_high', 1.6);
      try { m.wave('df', 'dock', spread(m, 1.8, [['legger', 'dock_surface_4', { delay: 0.4 }], ['drudge', 'dock_up_2', { delay: 1.6 }], ['diver', 'dock_dive_3', { delay: 4 }], ['legger', 'dock_surface_4', { delay: 7, min: 1 }], ['drudge', 'dock_up_5', { delay: 10 }], ['skitter', 'dock_hatch_3', { delay: 13, min: 1 }], ['legger', 'dock_surface_4', { delay: 16, min: 2 }]])); yield* fight(m, 'dock', text, ['de', 'df'], () => m.cleared('de')() && m.cleared('df', few(m))(), { away, skip: ['d1', 'd3'], drop: 'Pull the plug' }); } finally { off(); m.holdPound('dock', 'd2', false); } floodDown = true; supplies(m, 'dock', [['ammo', 16, Q, 6.6], ['health', 17.4, Q, 6.6]]);
    }
    if (!lastDown) {
      m.music('cut_combat_high', 1.6); m.wave('dg', 'dock', spread(m, 1.8, [['stoker', 'dock_up_6', { delay: 1 }], ['drudge', 'dock_up_3', { delay: 3 }], ['skitter', 'dock_drop_4', { delay: 5, intro: 'drop' }], ['lancer', 'dock_up_1', { delay: 7, min: 1 }], ['drudge', 'dock_up_4', { delay: 9 }], ['diver', 'dock_dive_4', { delay: 13, min: 2 }]])); yield* fight(m, 'dock', text, ['df', 'dg'], () => m.cleared('df')() && m.cleared('dg')(), { away, skip: ['d1', 'd3'], drop: 'Pull the plug' }); lastDown = true; supplies(m, 'dock', [['ammo', 17.6, Q, -13], ['health', 20.4, Q, -13]]); yield 0.8;
    }
    m.music('cut_explore', 3); m.say('lark_dock_clear', { once: how.respawn }); const up = at(m, 'dock', (l) => l.y > Q - 0.4 && l.z < -15.4), stairs = () => (low() ? [14.8, Q, -14.2] : [19, Q, -17.6]);
    while (!up()) { const was = low(); m.aim('Go through to the pumps', ['dock', stairs()]); yield () => up() || low() !== was; yield 0.1; }
  },
};

let pumpsDown = false;
export const basin = {
  id: 'basin', chapter: 33, name: 'The pump hall', line: 'Three pumps, in work', biome: 'cut', weapons: GUNS,
  setup(m) { onCut(m, 'basin', { weather: 'smallhours' }); m.put('dock', 'cp_basin', 60); },
  *play(m, how) {
    if (!how.respawn) pumpsDown = false; m.backPumps(true); m.shaft(SHAFT.basin, 14); if (!how.respawn) m.say('office_basin', { delay: 0.8 });
    if (!pumpsDown) {
      m.music('cut_combat', 1.4); m.wave('dh', 'dock', [['drudge', 'dock_hall_1', { delay: 0.8 }], ['drudge', 'dock_hall_2', { delay: 2.4 }], ['skitter', 'dock_drop_6', { delay: 6, intro: 'drop' }], ['drudge', 'dock_hall_4', { delay: 8 }], ['stoker', 'dock_hall_3', { delay: 11, min: 1 }], ['lancer', 'dock_hall_5', { delay: 14, min: 2 }]]);
      yield* fight(m, 'dock', 'Clear the pump hall', ['dh'], m.cleared('dh'), { skip: ['d1', 'd2', 'd3'] }); pumpsDown = true; m.music('cut_explore', 3); supplies(m, 'dock', [['ammo', 3.4, S, -32], ['health', 4.8, S, -32], ['ammo', 6.2, S, -32]]); yield 0.8;
    } else m.music('cut_explore', 2);
    const word = m.say('lark_basin', { once: how.respawn }); m.aim('Read the dial', ['dock', [3.6, S, -33.4]]); yield* m.until(() => word.done || (here(m, 'dock') && m.local('dock').z < -31 && Math.abs(m.local('dock').x) < 5), 12);
    // What lies behind that door is not where the canal was: it is the sea.
    yield* goThrough(m, 'dock', 'harbour', 'Open the door to the harbour', { ahead: () => { m.biome('harbour', 0); m.tide(0, 0); } }); shutUp(m, 'dock', 'harbour'); m.aim('Go out onto the quay', ['harbour', [0, Q, 32]]); yield () => here(m, 'harbour') && m.on('harbour')() && m.local('harbour').z < 35.6; m.aim('', null); yield* m.cine.receiverArrives();
  },
};
