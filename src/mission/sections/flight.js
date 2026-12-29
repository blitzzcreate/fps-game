// The staircase: three chambers one below the other, and what leaves one arrives in the next. Local z runs from 36 to -36, the gate is at x 14. Top floor (13.6) round `f1`, z 15..36; second floor (9.6), z 3..15, shut in by the cabins, `f2` in front of it
// with the one barge that is a bridge when it is full; terrace (10.3) on the far side; bottom floor (5.6) round `f3`, with the side pond `f4` on the left, which is where the leggers stand.
import { few, GUNS } from './common.js';
import { aimPlate, at, crewIn, fight, gift, goThrough, here, inSight, keep, lost, onCut, quay, ripe, SHAFT, shutUp, spread, supplies } from './cut.js';

const Q2 = quay(2), Q1 = quay(1), Q0 = quay(0), OVER = Q1 + 0.7;
const state = (m, id) => m.pound('flight', id)?.state ?? 'high';
/** The crew in the lane of the second lock, once its floor is dry. Nobody up here can see them come. */
const laneCrew = (m) => m.go(function* () { yield () => state(m, 'f2') === 'low'; if (!m.spawns.left('fc') && here(m, 'flight') && m.local('flight').z > 9) crewIn(m, 'fc', 'flight', 'flight_lane'); }, 'lane crew');

let firstDown = false, topDown = false;
export const flight = {
  id: 'flight', chapter: 32, name: 'The Flight', line: 'Dressed stone, with fittings', biome: 'cut', weapons: GUNS,
  setup(m) { onCut(m, 'flight'); m.put('flight', 'cp_flight'); },
  *play(m, how) {
    if (!how.respawn) firstDown = topDown = false; shutUp(m, 'wharf', 'flight'); m.music('cut_explore', 2); m.shaft(SHAFT.flight, 25); if (!how.respawn) { m.ctx.ui?.caption?.('THE FLIGHT', 'Three locks. Keep off the edge', 3.4, true); m.say('receiver_flight', { delay: 0.4 }); m.say('lark_flight', { delay: 1, wait: 40 }); }
    const text = 'Clear the top of the flight', drop = 'Take the water from under them', gone = () => here(m, 'flight') && m.local('flight').y < Q1 + 1.4 && m.local('flight').z < 14.8;
    if (!firstDown) { // Somebody new, and nearly by itself: on the water, where nobody can follow.
      m.aim('Look down the flight', ['flight', [0, Q2, 31]]); if (how.fresh) yield 0.8; m.music('cut_combat', 1.4); m.wave('fa', 'flight', [['legger', 'flight_surface_2', { delay: 0.4 }], ['drudge', 'flight_3', { delay: 5 }], ['drudge', 'flight_1', { delay: 8, min: 1 }]]); yield* fight(m, 'flight', text, ['fa'], () => m.cleared('fa')() || gone(), { drop }); firstDown = true;
    }
    if (!topDown) {
      m.music('cut_combat', 1.4); m.wave('fb', 'flight', [['drudge', 'flight_4', { delay: 0.6 }], ['drudge', 'flight_5', { delay: 2.2 }], ['legger', 'flight_surface_2', { delay: 4 }], ['skitter', 'flight_hatch_1', { delay: 7 }], ['legger', 'flight_surface_1', { delay: 9, min: 1 }], ['lancer', 'flight_up_4', { delay: 11, min: 2 }], ['wasp', 'flight_air_1', { delay: 12, min: 1 }]]);
      yield* fight(m, 'flight', text, ['fa', 'fb'], () => m.cleared('fb')() || gone(), { drop }); topDown = true; m.music('cut_explore', 3); supplies(m, 'flight', [['ammo', 9, Q2, 24], ['health', 10.4, Q2, 24]]); yield 0.8;
    }
    // Down by the steps, or through the emptied chamber, or down in it on the lighter. All of it is right.
    m.spawns.dismiss('fa'); m.spawns.dismiss('fb'); laneCrew(m); m.aim('Go down to the second lock', ['flight', 'cp_flight_mid']); yield () => m.ctx.player.body.grounded && gone();
  },
};

/** The way over: the chamber filled, the barge up, and across on her. */
const cross = (m) => {
  const l = () => m.local('flight'), barge = () => m.ctx.player.body.platform?.id === 'barge_4', deep = () => here(m, 'flight') && l().z < 9 && l().z > -10 && l().y < Q1 - 1.4 && !barge(), up = () => state(m, 'f2') === 'high' || state(m, 'f2') === 'rising', ride = { barge: 'barge_4', on: [2.8, Q1, 7.4], off: [2.4, OVER, -10.9] };
  const what = () => (up() ? (barge() ? 'over' : state(m, 'f2') === 'high' ? 'on' : 'rise') : state(m, 'f1') !== 'high' ? 'wait' : ripe(m, 'flight', 'f1') && inSight(m, 'flight', 'f1') ? 'fill' : deep() ? 'out' : 'look');
  return (function* () {
    let kicked = 0; for (;;) {
      const w = what(); if (w !== 'fill') m.hints.drop('paddle');
      if (w === 'fill') aimPlate(m, 'flight', 'f1', 'Fill the lock'); else if (w === 'on' || w === 'rise') { m.aim(w === 'on' ? 'Step onto the barge' : 'Wait for the barge', ['flight', ride.on], { ride }); m.hints.offer('barge', { seconds: 9 }); } else if (w === 'over') m.aim('Cross on the barge', ['flight', ride.off], { ride }); else if (w === 'out') m.aim('Climb out', ['flight', [6.9, Q1, 6.4]]); else if (w === 'look') m.aim('Fill the lock', ['flight', [2.4, Q1, 10]]);
      else { m.aim('Wait for the top lock to fill'); if (m.now > kicked) { kicked = m.now + 9; m.go(function* () { yield 1.2; m.poundTo('flight', 'f1', 'high'); }, 'by-wash'); } } /* it would take its eighteen seconds */
      // She does not go down again while somebody is on their way over.
      yield () => { if (up() && here(m, 'flight') && l().z < 12.6) m.holdPound('flight', 'f2', true); return what() !== w; }; yield 0.15;
    }
  })();
};
let laneDown = false, secondDown = false;
export const flightMid = {
  id: 'flight_mid', chapter: 32, name: 'The barge', biome: 'cut', weapons: GUNS,
  setup(m) { onCut(m, 'flight'); m.put('flight', 'cp_flight_mid', 72); },
  *play(m, how) {
    if (!how.respawn) laneDown = secondDown = false; const over = at(m, 'flight', (l) => l.z < -9.8 && l.y > Q0 - 0.4);
    if (!laneDown) {
      // One shot: it sweeps the floor of the lock, fills it, and brings up the barge.
      if (how.fresh) laneCrew(m); m.music('cut_explore', 2); m.aim('Look into the lock', ['flight', [1.6, Q1, 10]]); yield* m.until(() => over() || (here(m, 'flight') && m.local('flight').z < 11.4 && Math.abs(m.local('flight').x) < 6), 25); m.say('lark_flight_barge', { priority: 'urgent', once: how.respawn });
      if (m.spawns.left('fc') && !over()) yield* gift(m, 'flight', 'f1', 'fc', 'Shoot the plate under the gates', { over, from: [2.4, Q1, 10] }); laneDown = true;
    } else m.say('lark_flight_barge', { once: true });
    m.go(function* () { yield () => m.ctx.player.body.platform?.id === 'barge_4' && state(m, 'f2') !== 'low'; m.say('lark_flight_ride', { once: true, delay: 0.4, wait: 30 }); }, 'on the barge');
    if (!secondDown && !over()) {
      m.music('cut_combat', 1.4); m.wave('fd', 'flight', [['drudge', 'flight_8', { delay: 0.8 }], ['drudge', 'flight_9', { delay: 2.4 }], ['skitter', 'flight_hatch_3', { delay: 5 }], ['drudge', 'flight_up_1', { delay: 7 }], ['legger', 'flight_surface_5', { delay: 9, min: 1 }], ['drudge', 'flight_drop_1', { delay: 12, intro: 'drop', min: 1 }], ['stoker', 'flight_7', { delay: 15, min: 2 }]]);
      yield* fight(m, 'flight', 'Clear the second lock', ['fc', 'fd'], () => (m.cleared('fc')() && m.cleared('fd')()) || over(), { drop: 'Take the water from under it', skip: ['f1'] }); secondDown = true; supplies(m, 'flight', [['ammo', 5, Q1, 12.8], ['health', 6.4, Q1, 12.8]]);
    }
    m.music('cut_explore', 3); try { const g = m.go(cross(m), 'barge guide'); yield over; g.cancel(); } finally { m.holdPound('flight', 'f2', false); }
    m.spawns.dismiss('fc'); m.spawns.dismiss('fd');
  },
};

let floorDown = false, pondDown = false, guardDown = false;
export const flightBig = {
  id: 'flight_big', chapter: 32, name: 'The bottom lock', biome: 'cut', weapons: GUNS,
  setup(m) { onCut(m, 'flight'); m.put('flight', 'cp_flight_big'); m.poundTo('flight', 'f2', 'high', 0.05); },
  *play(m, how) {
    if (!how.respawn) floorDown = pondDown = guardDown = false; const text = 'Clear the bottom lock', drop = 'Let the water take them'; if (!how.respawn) m.say('office_flight', { delay: 1.4, priority: 'banter', wait: 30 });
    /** Somebody who has gone back over is shown the barge again. */ const away = { is: () => { const b = m.ctx.player.body, on = b.grounded && b.platform?.id; return !lost(m) && here(m, 'flight') && m.local('flight').z > -9.4 && (on === 'flight' || m.ctx.player.swimming || (on === 'barge_4' && state(m, 'f2') === 'low')); }, back: function* () { const g = m.go(cross(m), 'barge guide'); yield at(m, 'flight', (l) => l.z < -9.8); g.cancel(); m.holdPound('flight', 'f2', false); } };
    if (!floorDown) {
      // The lock they came over on is full, and there is a crew under its gates.
      m.music('cut_explore', 2); if (state(m, 'f3') === 'low') crewIn(m, 'fe', 'flight', 'flight_lane_f2'); m.holdPound('flight', 'f2', true); try { yield* gift(m, 'flight', 'f2', 'fe', 'Shoot the plate under the terrace', { from: [3.4, Q0, -14.6], wait: 50 }); } finally { m.holdPound('flight', 'f2', false); }
      m.music('cut_combat', 1.4); m.wave('ff', 'flight', spread(m, 2.4, [['drudge', 'flight_big_2', { delay: 0.6 }], ['drudge', 'flight_big_5', { delay: 2 }], ['skitter', 'flight_hatch_4', { delay: 5 }], ['drudge', 'flight_big_4', { delay: 7 }], ['wasp', 'flight_air_3', { delay: 10, min: 1 }]])); yield* fight(m, 'flight', text, ['fe', 'ff'], () => m.cleared('fe')() && m.cleared('ff', few(m))(), { drop, away }); floorDown = true;
    }
    if (!pondDown) {
      m.music('cut_combat', 1.4); m.wave('fg', 'flight', [['legger', 'flight_surface_3', { delay: 0.6 }], ['legger', 'flight_surface_4', { delay: 2.4 }], ['drudge', 'flight_big_1', { delay: 5 }], ['skitter', 'flight_hatch_5', { delay: 8, min: 1 }], ['drudge', 'flight_big_6', { delay: 10 }], ['legger', 'flight_surface_3', { delay: 14, min: 2 }]]); yield* fight(m, 'flight', text, ['ff', 'fg'], () => m.cleared('ff')() && m.cleared('fg', few(m))(), { drop, away }); pondDown = true; supplies(m, 'flight', [['ammo', 4, Q0, -14.4], ['health', 5.4, Q0, -14.4]]);
    }
    if (!guardDown) {
      m.music('cut_combat_high', 1.6); m.wave('fh', 'flight', spread(m, 2.4, [['stoker', 'flight_heavy_2', { delay: 1 }], ['drudge', 'flight_big_7', { delay: 3 }], ['lancer', 'flight_big_8', { delay: 6, min: 1 }], ['drudge', 'flight_drop_3', { delay: 9, intro: 'drop' }], ['legger', 'flight_surface_4', { delay: 11 }], ['skitter', 'flight_hatch_6', { delay: 13 }], ['drudge', 'flight_big_5', { delay: 16, min: 1 }], ['stoker', 'flight_heavy_3', { delay: 20, min: 2 }]]));
      yield* fight(m, 'flight', text, ['fg', 'fh'], () => m.cleared('fg')() && m.cleared('fh')(), { drop, away }); guardDown = true; supplies(m, 'flight', [['ammo', 13.2, Q0, -23.6], ['health', 15, Q0, -23.6]]); yield 0.8;
    }
    m.music('cut_explore', 3); m.say('lark_flight_clear', { once: how.respawn }); yield* goThrough(m, 'flight', 'dock', 'Go down the steps', { away, ahead: () => crewIn(m, 'da', 'dock', 'dock_lane') });
  },
};

