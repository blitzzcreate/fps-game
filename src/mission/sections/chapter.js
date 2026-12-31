// The chapter house: granite throughout, so nobody falls here. Local z runs from 32 (door, x 0) to -32 (gate, x 0). The round room, middle 0,15.5, with twelve tall ribs of salt and three bells on corbels of salt over it (`h_bell_1` 0,21.5, `_2` -5.4,12.2, `_3` 5.4,12.2): bring them down. A wall of salt at z 1.3 with `g_mid` over it, then the ringing chamber with the tenor (5,-8.6) and a loft on the left, the wall of the tower at 12.2,-16.9 with `g_tower`, and the stair hall with the rain dial (6.4,-31.3).
import { few, GUNS } from './common.js';
import { aid, at, astray, fight, further, gift, goThrough, here, KD, onMinster, open, shutUp, spread, supplies, walk } from './minster.js';

/** Where one sees each plate from, clear of the ring. */ export const FROM = { g_h1: [0, KD, 30], g_mid: [1.7, KD, 5.4], g_tower: [12.2, KD, -11] };
/** They are at prayers, or whatever that is, under the bells. */
const ringCrew = (m) => m.wave('ha', 'chapter', [['chapter_ring_1', 0], ['chapter_ring_2', 0], ['chapter_ring_3', 0], ['chapter_ring_5', 0], ['chapter_ring_4', 1], ['chapter_ring_6', 2]].map(([n, min]) => ['drudge', n, { ry: 0, doze: 'deep', min }]));
let bellsDown = false, roundDown = false;
export const chapter = {
  id: 'chapter', chapter: 45, name: 'The Chapter House', line: 'Bells do not melt. They only arrive', biome: 'minster', weapons: GUNS,
  setup(m, how) { onMinster(m, 'chapter'); if (!how.respawn || !bellsDown) ringCrew(m); m.put('chapter', 'cp_chapter'); },
  *play(m, how) {
    if (!how.respawn) bellsDown = roundDown = false; shutUp(m, 'nave', 'chapter'); further(m, 'chapter'); aid(m, how, 'chapter', 1.8, KD, 29.8); m.music('minster_explore', 2); const over = at(m, 'chapter', (l) => l.z < 0.6);
    if (!bellsDown) {
      if (!m.spawns.left('ha')) ringCrew(m); if (!how.respawn) { m.say('crown_chapter', { delay: 0.4 }); yield* m.cine.look('chapter', 'cam_chapter', 'THE CHAPTER HOUSE', 'Silence is requested'); } else yield 0.7;
      m.say('lark_chapter_bells', { once: how.respawn, wait: 40 }); yield* gift(m, 'chapter', 'g_h1', 'ha', 'Wet the stone it hangs on', { over, from: FROM.g_h1, wait: 75, settle: 4.6 }); bellsDown = true;
    }
    if (!roundDown) { // From the far side and the right: whoever has come in by the door keeps their back free.
      aid(m, how, 'chapter', 0, KD, 17.2); if (m.spawns.level > 0) yield* fight(m, 'chapter', 'Clear the chapter house', ['ha'], m.cleared('ha', 1));
      m.music('minster_combat', 1.4); m.wave('hb', 'chapter', spread(m, 1.5, [['drudge', 'chapter_rib_3', { delay: 1 }], ['drudge', 'chapter_rib_4', { delay: 2 }], ['verger', 'chapter_9', { delay: m.spawns.level ? 15 : 6 }], ['skitter', 'chapter_hatch_4', { delay: 10 }], ['drudge', 'chapter_10', { delay: 13, min: 1 }], ['drudge', 'chapter_ring_6', { delay: 16 }], ['skitter', 'chapter_hatch_4', { delay: 19, min: 1 }], ['stoker', 'chapter_heavy', { delay: 23, min: 1 }]]));
      yield* fight(m, 'chapter', 'Clear the chapter house', ['ha', 'hb'], () => m.cleared('ha')() && m.cleared('hb')()); roundDown = true; m.music('minster_explore', 3); supplies(m, 'chapter', [['ammo', -3.8, KD, 9.6], ['health', 3.8, KD, 9.6]]); if (!how.respawn) m.say('office_chapter', { delay: 0.8, priority: 'banter', wait: 30 }); yield 0.6;
    }
    yield* walk(m, 'chapter', 'Go on across the round room', 'cp_chapter_mid', () => over() || m.near('chapter', 'cp_chapter_mid', 2.4)());
  },
};

let masonDown = false;
export const chapterMid = {
  id: 'chapter_mid', chapter: 45, name: 'The mason', biome: 'minster', weapons: GUNS,
  setup(m) { onMinster(m, 'chapter_mid'); m.put('chapter', 'cp_chapter_mid', 180); },
  *play(m, how) {
    if (!how.respawn) masonDown = false; m.spawns.dismiss('hb'); further(m, 'chapter_mid'); aid(m, how, 'chapter', -1.8, KD, 3.4); if (how.fresh) yield 0.7; const over = at(m, 'chapter', (l) => l.z < 0.2), foe = () => (m.ctx.enemies.alive ?? []).find((e) => e.type === 'mason');
    if (!masonDown) { // Somebody new, and nearly by itself: behind them, where they have come from.
      m.music('minster_combat_high', 1.4); m.wave('hc', 'chapter', [['mason', 'chapter_mason', { delay: 0.6 }]]); m.wave('hd', 'chapter', [['drudge', 'chapter_rib_2', { delay: 12, min: 1 }], ['verger', 'chapter_3', { delay: 18, min: 1 }], ['skitter', 'chapter_hatch_3', { delay: 24, min: 2 }]]);
      m.go(function* () { yield foe; yield 10; if (foe()) m.say('lark_chapter_coat', { priority: 'urgent', once: true, wait: 24 }); }, 'the coat'); const O = { say: { wet: 'Get its coat wet' } };
      yield* fight(m, 'chapter', 'Get the mason under a spout', ['hc', 'hd'], () => m.cleared('hc')() || over(), O); yield* fight(m, 'chapter', 'Clear the chapter house', ['hd'], () => m.cleared('hd')() || over()); masonDown = true; m.hints.drop('mason'); m.music('minster_explore', 3); supplies(m, 'chapter', [['ammo', -4.4, KD, 6], ['health', 4.6, KD, 6]]); yield 0.6;
    }
    m.spawns.dismiss('hc'); m.spawns.dismiss('hd'); yield* open(m, 'chapter', { spout: 'g_mid', stone: 'h_mid', from: FROM.g_mid, to: [0, KD, -1.4], texts: { shoot: 'Open the wall', go: 'Go through the wall' }, over }); yield* walk(m, 'chapter', 'Go in to the ringing chamber', 'cp_chapter_big', () => m.near('chapter', 'cp_chapter_big', 3)() || (over() && m.local('chapter').z < -3));
  },
};

let firstDown = false, ringersDown = false;
export const chapterBig = {
  id: 'chapter_big', chapter: 45, name: 'The ringing chamber', biome: 'minster', weapons: GUNS,
  setup(m) { onMinster(m, 'chapter_big'); m.put('chapter', 'cp_chapter_big', -45); },
  *play(m, how) {
    if (!how.respawn) firstDown = ringersDown = false; further(m, 'chapter_big'); aid(m, how, 'chapter', -14.6, KD, -2.6); if (how.fresh) yield 0.7; const text = 'Clear the ringing chamber', over = at(m, 'chapter', (l) => l.z < -18.4);
    if (!firstDown) { // All of them from the middle and the right of the room, but not from behind the tomb in the far corner: no spout reaches that one, so whoever sits there stays. The loft on the left looks down the back of whoever comes in, so nobody stands there but on hard.
      m.music('minster_combat_high', 1.4); m.wave('he', 'chapter', spread(m, 2, [['drudge', 'chapter_big_3', { delay: 0.6 }], ['drudge', 'chapter_big_6', { delay: 1.4 }], ['verger', 'chapter_big_8', { delay: 3 }], ['drudge', 'chapter_big_5', { delay: 7 }], ['lancer', 'chapter_gallery_2', { delay: 10, min: 2 }], ['skitter', 'chapter_hatch_6', { delay: 13 }], ['drudge', 'chapter_big_2', { delay: 16, min: 1 }]]));
      yield* fight(m, 'chapter', text, ['he'], () => m.cleared('he', few(m))() || over()); firstDown = true; supplies(m, 'chapter', [['ammo', -9.4, KD, -2.4], ['health', -11.4, KD, -2.4]]);
    }
    if (!ringersDown && !over()) {
      m.music('minster_combat_high', 1.6); m.wave('hf', 'chapter', spread(m, 2, [['mason', 'chapter_mason_2', { delay: 0.6 }], ['drudge', 'chapter_big_3', { delay: m.spawns.level ? 9 : 5 }], ['verger', 'chapter_big_5', { delay: m.spawns.level ? 14 : 9 }], ['drudge', 'chapter_big_8', { delay: m.spawns.level ? 18 : 13 }], ['skitter', 'chapter_hatch_5', { delay: m.spawns.level ? 22 : 17 }], ['stoker', 'chapter_heavy_2', { delay: 27, min: 1 }], ['mason', 'chapter_heavy_2', { delay: 30, min: 2 }]]));
      yield* fight(m, 'chapter', text, ['he', 'hf'], () => (m.cleared('he')() && m.cleared('hf')()) || over()); ringersDown = true; m.music('minster_explore', 3); supplies(m, 'chapter', [['ammo', 14, KD, -11.8], ['health', 7.4, KD, -11.8]]); yield 0.8;
    }
    m.spawns.dismiss('he'); m.spawns.dismiss('hf'); yield* open(m, 'chapter', { spout: 'g_tower', stone: 'h_tower', from: FROM.g_tower, to: 'cp_stairfoot', texts: { shoot: 'Open the foot of the tower', go: 'Go in to the stair hall' }, over });
  },
};

let guardDown = false;
export const stairfoot = {
  id: 'stairfoot', chapter: 45, name: 'The rain dial', line: 'It is not a countdown', biome: 'minster', weapons: GUNS,
  setup(m) { onMinster(m, 'stairfoot'); m.put('chapter', 'cp_stairfoot', 35); },
  *play(m, how) {
    if (!how.respawn) guardDown = false; further(m, 'stairfoot', 14); m.music('minster_explore', 2); if (!how.respawn) m.say('office_stair', { delay: 0.8 });
    if (!guardDown) { // Nobody in here but the watch.
      m.music('minster_combat', 1.4); m.wave('hg', 'chapter', [['drudge', 'chapter_hall_2', { delay: 0.6 }], ['verger', 'chapter_hall_3', { delay: 3 }], ['drudge', 'chapter_hall_1', { delay: 7, min: 1 }]]); yield* fight(m, 'chapter', 'Clear the stair hall', ['hg'], m.cleared('hg')); guardDown = true; m.music('minster_explore', 3); supplies(m, 'chapter', [['ammo', 2.2, KD, -27.6], ['health', -2.2, KD, -27.6]]); yield 0.6;
    }
    const DIAL = [6.4, KD, -29.4], near = m.near('chapter', DIAL, 2.6), end = m.now + 20; yield* walk(m, 'chapter', 'Read the dial', DIAL, () => near() || m.now > end); const word = m.say('lark_stair', { once: how.respawn }); yield* m.until(() => word.done, 12);
    // Behind that gate is the crossing, and the open tower.
    yield* goThrough(m, 'chapter', 'crossing', 'Open the gate to the crossing', { away: astray(m, 'chapter') }); shutUp(m, 'chapter', 'crossing'); m.aim('Go in under the tower', ['crossing', [0, KD, 30.6]]); yield () => here(m, 'crossing') && m.on('crossing')() && m.local('crossing').z < 32; m.aim('', null); yield* m.cine.crownArrives();
  },
};
