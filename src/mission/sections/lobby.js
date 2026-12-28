// Head Office. The notice, the walk out to the tower, and the front hall: nobody at the desk, a hoist that goes up by itself, a crew that stands exactly where its car comes down.
// Local z runs from 24 (revolving door) to -24 (hall_door, on the third gallery). Hoist `a` stands in the middle (z -8) and calls at a bridge in front of it on every gallery; steps go up to the second.
import { aboard, ascend, atSteps, brakeOf, clearUp, DOWN, few, goOn, GUNS, HD, inOffice, lv, onLift, onTown, poised, storey, supplies, upAt } from './common.js';

export const meeting = {
  // Not a place to start from: the town is safe for as long as it takes to say so, and whoever leaves here goes on in the front hall.
  id: 'meeting', save: false, saveAs: 'lobby', biome: 'town', weapons: GUNS,
  setup(m) { onTown(m, null, { pressure: 0 }); m._try(() => m.ctx.paymaster?.wreck?.(), 'wreck'); m.put('square', atSteps(m)); },
  *play(m) { m.aim('', null); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); m.music('meeting', 3); yield* m.cine.meeting(); },
};

/** The way up to the door. */ const TOP = { hoist: 'a', at: [0, 1, 2], to: 3 };
const UP = 'Take the hoist to the top gallery';
/** The crew that waits for the hoist at the edge of its pit. */
const crew = (m) => m.wave('lu', 'lobby', [1, 2, 3, 4].map((i) => ['drudge', `lobby_under_${i}`, { ry: DOWN.ahead, doze: 'deep', unseen: 8, min: i === 4 ? 1 : 0 }]));

export const lobby = {
  id: 'lobby', chapter: 19, name: 'Head Office', line: 'Please report to the desk', biome: 'office', weapons: GUNS,
  setup(m) { inOffice(m, 'lobby'); m.put('lobby', 'cp_lobby'); },
  *play(m, how) {
    const { ctx } = m, P = ctx.convoy.get('lobby'); ctx.player.heal?.(100, 'story'); m.music('office_explore', 3);
    // An empty hall and a voice. Nothing happens until one has been to the desk.
    m.aim('Report to the enquiries desk', ['lobby', [0, HD, 11.4]]); if (!how.respawn) { const line = m.say('office_hq_lobby', { delay: 0.8 }); yield* m.until(m.past('lobby', 13.4), 40); yield* m.until(() => line.done, 9); } else yield* m.until(m.past('lobby', 13.4), 20);
    // Up. The car waits at the bottom for whoever comes near it.
    m.say('lark_hq_ride', { delay: 0.3 }); m.go(function* () { yield () => m.local('lobby').y > lv(1) + 2.6 || (storey(m, 'lobby') >= 1 && !onLift(m)); crew(m); }, 'crew');
    yield* ascend(m, 'lobby', { hoist: 'a', at: [0, 1], to: 2 }, { up: 'Take the hoist up', ride: 'Ride it up and step off', over: upAt(m, 'lobby', 1) });
    // The first drop. The car stands still above them for as long as it takes; whoever would rather shoot them may.
    const all = m.cleared('lu'), sent = m.now + 1, gone = () => m.now > sent && all(), here = () => (ctx.enemies.count('lu') || 0) > 0, above = () => { const h = m.hoist('lobby', 'a'); return poised(h) && h.car.state === 'dwell' && h.car.y > Math.min(m.local('lobby').y + 2.5, lv(3) - 0.1) && !aboard(m, 'lobby', 'a') ? h : null; }; yield* m.until(() => here() || gone(), 12); m.aim('Look down the hoistway'); m.say('lark_hq_drop', { priority: 'urgent' });
    const plate = m.go(function* () { for (;;) { const h = m.hoist('lobby', 'a'); if (poised(h) && !aboard(m, 'lobby', 'a')) { m.aim('Drop the car on them', ['lobby', [0, 0, 0]], { kind: 'mark', label: 'Brake plate', track: brakeOf(h.car, P) }); m.hints.offer('brake', { seconds: 25 }); yield () => !poised(h) || aboard(m, 'lobby', 'a'); } m.aim('Drop the car on them'); yield 0.1; } }, 'plate');
    for (let i = 0; i < 3 && !gone(); i++) { const h = yield* m.until(() => (gone() ? { none: true } : above()), 24); if (!h || h.none) continue; const end = m.now + 26; while (poised(h) && !gone() && m.now < end) { m.holdHoist('lobby', 'a', 0.7); yield 0.3; } yield* m.until(gone, 3); }
    plate.cancel(); m.hints.drop('brake'); if (!gone()) { m.music('office_combat', 1.4); m.spawns.rouse('lu'); m._try(() => ctx.enemies.alert?.(), 'alert'); m.aim('Clear the front hall'); yield gone; } m.aim(''); yield 1.4;
    m.aim('Go up to the second gallery', ['lobby', 'cp_lobby_mid']); yield () => upAt(m, 'lobby', 2)() && m.local('lobby').z < -18.6;
  },
};

/** The galleries have been cleared once: whoever falls to the reception on the top one goes straight back to the hoist. */ let galleriesDown = false;
export const lobbyMid = {
  id: 'lobby_mid', chapter: 19, name: 'The galleries', biome: 'office', weapons: GUNS,
  setup(m) { inOffice(m, 'lobby'); m.put('lobby', 'cp_lobby_mid', 180); },
  *play(m, how) {
    // Two galleries, one hoist, and then somebody who works it.
    if (!how.respawn) galleriesDown = false; if (how.fresh) yield 0.8;
    if (!galleriesDown) {
      m.music('office_combat', 1.2); m.aim('Clear the galleries'); m.wave('la', 'lobby', [['drudge', 'lobby_up_5', { delay: 0.4 }], ['drudge', 'lobby_up_6', { delay: 4 }], ['drudge', 'lobby_up_3', { delay: 8, min: 1 }], ['skitter', 'lobby_hatch_5', { delay: 11 }]]); yield* m.until(m.cleared('la', few(m)), 60);
      m.aim('Shoot the usher off the hoist'); m.wave('lb', 'lobby', [['usher', null, { hoist: 'a', or: 'lobby_up_2', delay: 0.6 }], ['drudge', 'lobby_up_4', { delay: 9 }], ['skitter', 'lobby_hatch_6', { delay: 13, min: 1 }]]);
      yield () => m.cleared('la')() && m.cleared('lb')(); galleriesDown = true; m.music('office_explore', 3); supplies(m, 'lobby', 2, [['ammo', -1, -21.6], ['health', 1, -21.6]]); yield 1.2;
    } else m.music('office_explore', 2);
    // The top one can only be reached by the car or its weight. Whoever waits up there hears it coming.
    m.go(function* () { yield () => m.local('lobby').y > lv(2) + 2.2; m.wave('lc', 'lobby', [['drudge', 'lobby_top_4'], ['drudge', 'lobby_top_1', { delay: 5 }], ['skitter', 'lobby_drop_4', { delay: 9, intro: 'drop' }], ['drudge', 'lobby_top_5', { delay: 11 }], ['stoker', 'lobby_heavy_2', { delay: 16, min: 1 }]]); }, 'reception');
    yield* ascend(m, 'lobby', TOP, { up: UP }); m.music('office_combat_high', 1.4); yield* clearUp(m, 'lobby', TOP, m.cleared('lc'), 'Clear the top gallery', UP);
    m.music('office_explore', 3); yield 0.9; m.say('lark_hq_lobby_clear'); yield* goOn(m, 'lobby', 'hall_door', TOP, 'records', 'Go through to Records', UP);
  },
};
