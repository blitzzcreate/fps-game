// The old rooms, in the dark. Local z runs from 36 (gate) to -36 (`face_door`, on the left at x -14). A ledge (level 2), a chamber, the neck `m0`, then three by four pillars. `m5` leaves the heap that leads up to the far bench
// (`bench_f`, level 1), where the box of the main is. Belt `c` runs along the right side, its breaker in front.
import { few, GUNS } from './common.js';
import { beyond, climb, crewUnder, fight, goDown, inPit, lv, shutUp, supplies } from './pit.js';

export const rooms = {
  id: 'rooms', chapter: 25, name: 'The Old Rooms', line: 'Do not enter. It says it twice', biome: 'pit', weapons: GUNS,
  setup(m) { inPit(m, 'rooms'); m.put('rooms', 'cp_rooms'); },
  *play(m, how) {
    shutUp(m, 'beltroad', 'rooms'); m.music('pit_explore', 2); if (!m.spawns.left('ra')) crewUnder(m, 'ra', 'rooms', 'rooms_under'); if (!how.respawn) { yield* m.cine.district('rooms', 'THE OLD ROOMS', 'Level four. Not in use'); m.say('office_pit_rooms', { delay: 0.3 }); }
    m.aim('Go down into the old rooms', ['rooms', [0, lv(0), 28.4]]); yield* m.until(m.past('rooms', 30.4), 60); m.aim('Go through the neck', ['rooms', [0, lv(0), 20.6]]); yield* m.until(m.past('rooms', 23), 60);
    // They have not seen the lamp yet, and need not.
    if (!how.respawn) m.say('lark_pit_dark'); m.hints.offer('lamp', { seconds: 14 }); const gone = m.cleared('ra'), drop = 'Bring the roof down on them'; yield* m.race({ gone, down: fight(m, 'rooms', 'Clear the first rooms', ['ra'], () => m.bay('rooms', 'm1')?.state === 'down' || gone(), drop), wait: 50 }); m.music('pit_combat', 1.4); if (!gone()) { m.spawns.rouse('ra'); m._try(() => m.ctx.enemies.alert?.(), 'alert'); }
    m.wave('rb', 'rooms', [['drudge', 'rooms_1', { delay: 1 }], ['drudge', 'rooms_2', { delay: 3 }], ['skitter', 'rooms_hatch_1', { delay: 7 }], ['drudge', 'rooms_7', { delay: 9 }], ['shotfirer', 'rooms_4', { delay: 12, min: 1 }], ['skitter', 'rooms_drop_3', { delay: 15, intro: 'drop' }], ['drudge', 'rooms_5', { delay: 18, min: 1 }]]);
    yield* fight(m, 'rooms', 'Clear the first rooms', ['ra', 'rb'], () => gone() && m.cleared('rb')()); m.music('pit_explore', 3); supplies(m, 'rooms', 0, [['ammo', -14.6, 3], ['health', -13.2, 3]]); yield 0.9; m.aim('Go deeper, along the left side', ['rooms', 'cp_rooms_mid']); yield m.past('rooms', -1.6);
  },
};

/** The parts of the big fight in the dark. A part that has been beaten is not repeated after a death. */ let firstDown = false, secondDown = false, darkDown = false;
export const roomsMid = {
  id: 'rooms_mid', chapter: 25, name: 'Robbed pillars', biome: 'pit', weapons: GUNS,
  setup(m) { inPit(m, 'rooms'); m.put('rooms', 'cp_rooms_mid'); },
  *play(m, how) {
    if (!how.respawn) firstDown = secondDown = darkDown = false; if (how.fresh) yield 0.8;
    if (!firstDown) {
      // Something with a lamp of its own. It comes nearly alone.
      m.music('pit_combat', 1.2); m.wave('rd', 'rooms', [['hewer', 'rooms_heavy', { delay: 0.6 }], ['drudge', 'rooms_12', { delay: 6 }], ['skitter', 'rooms_hatch_4', { delay: 11, min: 1 }]]); yield* fight(m, 'rooms', 'Stop the hewer', ['rd'], m.cleared('rd', few(m)), 'Bring the roof down on it'); firstDown = true; supplies(m, 'rooms', 0, [['ammo', -14.6, -8.6], ['health', -13.4, -8.6]]);
    }
    if (!darkDown) {
      m.music('pit_combat_high', 1.8); m.beltTo('rooms', 'c', -1); if (!secondDown) {
        m.wave('re', 'rooms', [['drudge', 'rooms_6', { delay: 0.8 }], ['drudge', null, { belt: 'c', delay: 2, or: 'rooms_big_9' }], ['shotfirer', 'rooms_big_4', { delay: 5 }], ['drudge', null, { belt: 'c', delay: 7, or: 'rooms_big_7' }], ['skitter', 'rooms_hatch_3', { delay: 11 }]]); yield* fight(m, 'rooms', 'Clear the rooms', ['rd', 're'], () => m.cleared('rd')() && m.cleared('re', few(m))()); secondDown = true; supplies(m, 'rooms', 0, [['health', -14.6, -9.4]]); }
      m.wave('rh', 'rooms', [['stoker', 'rooms_9', { delay: 1 }], ['drudge', null, { belt: 'c', delay: 3, min: 1, or: 'rooms_big_6' }], ['mender', 'rooms_air_1', { delay: 7, min: 1 }], ['hewer', 'rooms_heavy_2', { delay: 14, min: 2 }]]);
      yield* fight(m, 'rooms', 'Clear the rooms', ['re', 'rh'], () => m.cleared('re')() && m.cleared('rh')()); m.beltTo('rooms', 'c', 1); darkDown = true; m.music('pit_explore', 3); supplies(m, 'rooms', 0, [['ammo', -1.4, -21.4], ['health', 1.4, -21.4]]); yield 1;
    } else m.music('pit_explore', 2);
    yield* climb(m, 'rooms', 'm5', OVER);
  },
};

/** The way up to the far bench. */ const OVER = { id: 'm5', drop: 'Bring the roof down by the far bench', up: 'Climb the fall to the far bench' };
/** The money has been spent: after a death the lights are on. */ let boxOn = false, halfDown = false; // and the first half of the last fight is not repeated
export const roomsBig = {
  id: 'rooms_big', chapter: 25, name: 'The far bench', biome: 'pit', weapons: GUNS,
  setup(m, how) { inPit(m, 'rooms', { main: how.respawn && boxOn ? true : null }); m.put('rooms', 'cp_rooms_big', 180); },
  *play(m, how) {
    if (!how.respawn) boxOn = halfDown = false; if (how.fresh) yield 0.6;
    if (!m.lit('rooms')) { yield* beyond(m, 'rooms', OVER, () => m.lit('rooms') || !m.ctx.convoyArt.lights?.set, function* () { m.aim('Switch the lights on', ['rooms', 'main_rooms'], { kind: 'use', label: 'Lighting main', use: () => m.main('rooms', true, 0.6, 'player') }); }); m.hints.drop('roof'); m.aim('', null); boxOn = true; m.say('office_pit_main', { delay: 0.9 }); yield 1.6; } boxOn = true;
    // Now everybody can see everybody.
    m.music('pit_combat_high', 1.4); if (!halfDown) { m.beltTo('rooms', 'c', -1); m.wave('rf', 'rooms', [['drudge', 'rooms_big_5', { delay: 0.4 }], ['drudge', 'rooms_big_10', { delay: 2 }], ['drudge', null, { belt: 'c', delay: 3, or: 'rooms_big_9' }], ['shotfirer', 'rooms_big_7', { delay: 6 }], ['skitter', 'rooms_drop_4', { delay: 9, intro: 'drop' }], ['drudge', null, { belt: 'c', delay: 10, min: 1, or: 'rooms_big_6' }], ['lancer', 'rooms_up_3', { delay: 13, min: 1 }]]);
    yield* fight(m, 'rooms', 'Clear the old rooms', ['rf'], m.cleared('rf', few(m))); halfDown = true; }
    m.wave('rg', 'rooms', [['hewer', 'rooms_heavy_2', { delay: 1 }], ['drudge', 'rooms_big_2', { delay: 4 }], ['drudge', 'rooms_12', { delay: 8, min: 1 }], ['stoker', 'rooms_big_4', { delay: 12, min: 1 }]]); yield* fight(m, 'rooms', 'Clear the old rooms', ['rf', 'rg'], () => m.cleared('rf')() && m.cleared('rg')()); m.beltTo('rooms', 'c', 1);
    m.music('pit_explore', 3); supplies(m, 'rooms', 0, [['ammo', -13, -31.4], ['health', -15, -31.4]]); yield 0.9; m.say('lark_pit_rooms_clear'); yield* goDown(m, 'rooms', 'face', 'Go through to the face');
  },
};
