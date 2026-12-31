// Number two hold: sixty years of steel on the floor and a coil on each corner of the hatch. The first fight from above, one lane that is nobody's lesson but the ship's own, the first brass hand, and then the whole watch at once. The way on is along the side of the ship.
// Local z runs from 36 (door on the tween deck, x 0) to -36 (gate, x 0, on the floor of the hold, seven metres lower). Stairs at x -9 from the rear, at x 16 from the end of the right tween deck. The bulkhead at z -16 has a gap high up on the left that the plating w_side leads through (coil w_c3); rungs go over it at x -4, and the plating w_bulk (w_c4).
import { few, GUNS } from './common.js';
import { aid, at, astray, fight, further, goThrough, HOLD, hush, LD, onFoot, onShip, shutUp, spread, supplies, walk } from './lodestar.js';

const ROOM = 'wreckhold', FORE = -17;
/** Where one sees the plate from, clear of its lanes. */ export const FROM = { w_c3: [-8, HOLD, -3.2] };
let tweenDown = false;
export const wreckhold = {
  id: 'wreckhold', chapter: 48, name: 'The Wreck Hold', line: 'Sixty years of other people\'s property', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'wreckhold'); m.grade('tween', 0); m.put(ROOM, 'cp_wreckhold'); },
  *play(m, how) {
    if (!how.respawn) tweenDown = false; further(m, 'wreckhold'); m.grade('tween', 2); aid(m, how, ROOM, 2, LD, 33); m.music('lodestar_explore', 2);
    if (!tweenDown) {
      if (!how.respawn) { m.say('lift_hold', { delay: 0.4 }); yield* m.cine.look(ROOM, 'cam_wreckhold', 'NUMBER TWO HOLD', 'Mind the lid'); } else yield 0.7;
      m.say('lark_hold', { once: how.respawn, wait: 40 }); m.music('lodestar_combat', 1.4);
      m.wave('wa', ROOM, spread(m, 1.5, [['drudge', 'wreckhold_5', { delay: 0.4 }], ['drudge', 'wreckhold_6', { delay: 1.4 }], ['drudge', 'wreckhold_1', { delay: 5 }], ['skitter', 'wreckhold_hatch_2', { delay: 9 }], ['drudge', 'wreckhold_8', { delay: 12, min: 1 }], ['drudge', 'wreckhold_2', { delay: 15, min: 1 }], ['lancer', 'wreckhold_floor_7', { delay: 18, min: 2 }]]));
      yield* fight(m, ROOM, 'Clear the hold from up here', ['wa'], () => m.cleared('wa')() || at(m, ROOM, (l) => l.y < HOLD + 1 && l.z < 12)()); tweenDown = true; m.music('lodestar_explore', 3); supplies(m, ROOM, [['ammo', -7, LD, 29.8], ['health', 2, LD, 29.8]]); yield 0.6;
    }
    yield* onFoot(m, ROOM, 'Go down into the hold', 'cp_wreckhold_mid', at(m, ROOM, (l) => l.y < HOLD + 1 && l.z < 28));
  },
};

let laneDown = false, brassDown = false;
export const wreckholdMid = {
  id: 'wreckhold_mid', chapter: 48, name: 'The floor of the hold', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'wreckhold_mid'); m.grade('tween', 0); m.put(ROOM, 'cp_wreckhold_mid'); },
  *play(m, how) {
    if (!how.respawn) laneDown = brassDown = false; further(m, 'wreckhold_mid'); aid(m, how, ROOM, -10.8, HOLD, 13.2); if (how.fresh) yield 0.7; const text = 'Clear the floor of the hold';
    if (!laneDown) {
      m.music('lodestar_combat', 2); m.wave('wb', ROOM, spread(m, 1.5, [['drudge', 'wreckhold_floor_3', { delay: 0.6 }], ['drudge', 'wreckhold_floor_5', { delay: 1.6 }], ['drudge', 'wreckhold_floor_1', { delay: 3.4 }], ['skitter', 'wreckhold_hatch_3', { delay: 9 }], ['drudge', 'wreckhold_floor_6', { delay: 12, min: 1 }]]));
      // The ship helps herself: one coil goes on by itself, with a good deal of warning, and what lies about the hatch goes to it.
      if (!how.respawn) m.go(function* () { yield 5.5; const say = m.say('lark_hold_lane', { priority: 'urgent', once: true }); yield* m.until(() => say.started || say.done, 2); m.hints.offer('lane', { seconds: 5 }); m.fireCoil(ROOM, 'w_c1', 'lift', { warn: 3.2 }); }, 'a lane');
      yield* fight(m, ROOM, text, ['wa', 'wb'], () => m.cleared('wb')() && m.cleared('wa')()); laneDown = true; m.music('lodestar_explore', 3); supplies(m, ROOM, [['ammo', -5.4, HOLD, 12.8], ['health', -3, HOLD, 13]]); yield 0.8;
    }
    if (!brassDown) { // Somebody new, and nearly by himself.
      m.music('lodestar_combat', 1.4); m.wave('wc', ROOM, spread(m, 1.5, [['brasshand', 'wreckhold_floor_7', { delay: 0.6 }], ['drudge', 'wreckhold_big_4', { delay: 7 }], ['brasshand', 'wreckhold_big_7', { delay: 13, min: 1 }], ['skitter', 'wreckhold_hatch_5', { delay: 17 }]]));
      yield* fight(m, ROOM, text, ['wc'], m.cleared('wc')); brassDown = true; m.music('lodestar_explore', 3); supplies(m, ROOM, [['ammo', 13.8, HOLD, 8], ['health', 13.8, HOLD, 10]]); yield 0.6;
    }
    yield* onFoot(m, ROOM, 'Go over under the right side', 'cp_wreckhold_big', m.near(ROOM, 'cp_wreckhold_big', 3));
  },
};

let firstDown = false, secondDown = false, lastDown = false, across = false, foreDown = false;
/** Past the bulkhead, on the floor. */ const fore = (m) => at(m, ROOM, (l) => l.z < FORE && l.y < HOLD + 1);
export const wreckholdBig = {
  id: 'wreckhold_big', chapter: 48, name: 'Under the hatch', biome: 'sea', weapons: GUNS,
  setup(m, how) { onShip(m, 'wreckhold_big'); m.grade('tween', 0); if (how.respawn && across) m.put(ROOM, 'way_fore', -40); else m.put(ROOM, 'cp_wreckhold_big', 60); },
  *play(m, how) {
    if (!how.respawn) firstDown = secondDown = lastDown = across = foreDown = false; further(m, 'wreckhold_big'); aid(m, how, ROOM, ...(across ? [-13.4, HOLD, -18.6] : [17.6, HOLD, 8])); if (how.fresh) yield 0.7; const text = 'Hold the hold', over = fore(m);
    // The big one comes last and nearly by itself: with others about it was three deaths out of five. In three parts, each with its own word in the book: whoever dies in the third does not begin with the first again.
    if (!firstDown) {
      m.music('lodestar_combat_high', 1.4); m.say('lark_hold_big', { priority: 'urgent', once: how.respawn });
      m.wave('wd', ROOM, spread(m, 2, [['drudge', 'wreckhold_big_2', { delay: 0.6 }], ['drudge', 'wreckhold_big_3', { delay: 1.4 }], ['drudge', 'wreckhold_big_1', { delay: 3 }], ['skitter', 'wreckhold_hatch_3', { delay: 8 }], ['drudge', 'wreckhold_big_10', { delay: 11 }], ['drudge', 'wreckhold_drop_1', { delay: 14, intro: 'drop', min: 1 }]]));
      yield* fight(m, ROOM, text, ['wd'], () => m.cleared('wd', few(m))() || over()); firstDown = true; supplies(m, ROOM, [['ammo', 13.8, HOLD, 4.4], ['health', 17.6, HOLD, 11]]);
    }
    if (!secondDown && !over()) {
      m.music('lodestar_combat_high', 1.6); m.wave('we', ROOM, spread(m, 2, [['brasshand', 'wreckhold_big_7', { delay: 0.6 }], ['drudge', 'wreckhold_big_5', { delay: 4 }], ['stoker', 'wreckhold_big_3', { delay: 8 }], ['brasshand', 'wreckhold_drop_5', { delay: 13, intro: 'drop' }], ['skitter', 'wreckhold_hatch_1', { delay: 17, min: 1 }], ['drudge', 'wreckhold_big_8', { delay: 20, min: 2 }]]));
      yield* fight(m, ROOM, text, ['wd', 'we'], () => (m.cleared('wd')() && m.cleared('we', few(m))()) || over()); secondDown = true; supplies(m, ROOM, [['ammo', 14.4, HOLD, 11.4], ['health', 13.8, HOLD, 6.4]]);
    }
    if (!lastDown && !over()) {
      m.music('lodestar_combat_high', 1.6); m.wave('wf', ROOM, spread(m, 2, [['drudge', 'wreckhold_big_2', { delay: 0.6 }], ['skitter', 'wreckhold_hatch_3', { delay: 4 }], ['bulwark', 'wreckhold_heavy_2', { delay: 9 }], ['skitter', 'wreckhold_hatch_5', { delay: 16 }], ['drudge', 'wreckhold_drop_4', { delay: 19, intro: 'drop', min: 2 }], ['brasshand', 'wreckhold_big_10', { delay: 18, min: 2 }]]));
      yield* fight(m, ROOM, text, ['we', 'wf'], () => (m.cleared('we')() && m.cleared('wf')()) || over()); lastDown = true; m.music('lodestar_explore', 3); supplies(m, ROOM, [['ammo', -6.4, HOLD, 3.4], ['health', -8.4, HOLD, 3.4]]); yield 0.8;
    }
    for (const t of ['wd', 'we', 'wf']) m.spawns.dismiss(t);
    if (!across) { const word = m.say('lark_hold_side', { priority: 'urgent', once: how.respawn }); yield* walk(m, ROOM, 'w_c3', { shoot: 'Shoot the round plate', go: 'Along the side of the ship', foot: 'way_side_low', to: () => (m.local(ROOM).z > -15.4 ? 'way_gap' : 'way_fore'), over, from: FROM.w_c3 }); hush(word); across = true; }
    if (!foreDown) {
      m.music('lodestar_combat', 1.4); aid(m, how, ROOM, -13.4, HOLD, -18.6); m.wave('wg', ROOM, spread(m, 1.5, [['drudge', 'wreckhold_fore_1', { delay: 0.4 }], ['drudge', 'wreckhold_fore_2', { delay: 1.6 }], ['brasshand', 'wreckhold_fore_4', { delay: 7 }], ['drudge', 'wreckhold_fore_6', { delay: 11, min: 2 }], ['skitter', 'wreckhold_hatch_7', { delay: 14, min: 1 }]]));
      yield* fight(m, ROOM, 'Clear the way to the gate', ['wg'], m.cleared('wg')); foreDown = true; m.music('lodestar_explore', 3); supplies(m, ROOM, [['ammo', 2, HOLD, -31], ['health', -2, HOLD, -31]]); yield 0.6;
    }
    m.say('lark_hold_clear', { once: how.respawn }); yield* goThrough(m, ROOM, 'cabletier', 'Go on into the cable tank', { away: astray(m, ROOM) }); shutUp(m, ROOM, 'cabletier');
  },
};
