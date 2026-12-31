// The letter; then the churchyard on the hill, open to the rain. Local z runs from 36 (the way up) to -36 (gate, x 0). Across the path at z 20 a wall of salt with a spout over it: open it. Behind that a crew round a table tomb at 6,10 with a spout over them: bare it. Then the drain, z -10..-4, all across, with granite stairs down and up again, and over it a causeway of two slabs of salt (x 3..7) that the rain is eating: keep it. The far yard, and the west door.
import { GUNS } from './common.js';
import { aid, aimPlate, astray, at, crewIn, fight, further, gift, goThrough, here, inSight, KD, keep, melted, noPlate, onMinster, open, spare, spread, supplies } from './minster.js';

/** The rain does not stop. A letter by hand, with a seal on it. */
export const letter = {
  id: 'letter', save: false, saveAs: 'close', biome: 'town', weapons: GUNS,
  *play(m) { m.aim('', null); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); yield* m.cine.letter(); },
};

/** Where one sees each plate from, on granite and clear of the ring. */ export const FROM = { g_lych: [0, KD, 26], g_tomb: [6.4, KD, 17], a_way: [7.4, KD, 2.2] };
const BRIDGE = ['c_way1', 'c_way2'];
let frontDown = false;
export const close = {
  id: 'close', chapter: 43, name: 'The Close', line: 'White goes, dark stays', biome: 'minster', weapons: GUNS,
  setup(m, how) { onMinster(m, 'close'); m.put('close', how.respawn ? 'cp_close' : 'close_start'); },
  *play(m, how) {
    if (!how.respawn) frontDown = false; m.ctx.player.heal?.(100, 'story'); m.music('minster_explore', 3); further(m, 'close'); aid(m, how, 'close', 1.6, KD, 31.2); spare(m, 'close', BRIDGE, 'worn'); spare(m, 'close', ['c_t2', 'c_h4', 'c_h5']); const over = at(m, 'close', (l) => l.z < 18.2);
    if (!how.respawn) { m.ctx.ui?.caption?.('THE CLOSE', 'On the hill behind the town. Rain', 3.4, true); m.say('lark_close', { delay: 0.6 }); }
    if (!frontDown) {
      m.aim('Go in among the stones', ['close', [0, KD, 28.4]]); const seen = m.now + (how.respawn ? 1 : 5); yield () => over() || (here(m, 'close') && m.local('close').z < 30.6) || m.now > seen; m.music('minster_combat', 1.4);
      m.wave('ka', 'close', spread(m, 1.4, [['drudge', 'close_1', { delay: 0.4 }], ['drudge', 'close_2', { delay: 1.6 }], ['skitter', 'close_hatch_1', { delay: 6 }], ['drudge', 'close_6', { delay: 9 }], ['drudge', 'close_4', { delay: 12, min: 1 }], ['skitter', 'close_hatch_2', { delay: 15, min: 1 }], ['drudge', 'close_3', { delay: 18, min: 2 }]]));
      yield* fight(m, 'close', 'Clear the churchyard', ['ka'], () => m.cleared('ka')() || over()); frontDown = true; m.music('minster_explore', 3); supplies(m, 'close', [['ammo', 1.6, KD, 24.6], ['health', -1.8, KD, 25]]); if (!how.respawn) m.say('office_close', { delay: 0.4, wait: 40, beat: null }); yield 0.8;
    }
    m.spawns.dismiss('ka'); if (!melted(m, 'close', 'c_lych')) m.say('lark_close_spout', { priority: 'urgent', once: how.respawn });
    m.go(function* () { yield () => melted(m, 'close', 'c_lych'); m.say('lark_close_open', { priority: 'urgent', once: true, delay: 0.8 }); }, 'a door'); yield* open(m, 'close', { spout: 'g_lych', stone: 'c_lych', from: FROM.g_lych, to: 'cp_close_mid', texts: { shoot: 'Shoot the round plate', go: 'Go through the wall' }, over });
  },
};

/** The steps on this bank of the drain, and on the other. */ const NEAR = { of: ([, z]) => z > -7 }, FAR = { of: ([, z]) => z < -7 };
/** On the far bank. */ const beyond = (m) => at(m, 'close', (l) => l.z < -10.6 && l.y > KD - 0.5), OVER = [5, KD, -13];
/** Over the drain, by the causeway while it stands (and under an awning if somebody has let one out), by the granite stairs when it does not. Nobody has to wait for anything. */
function* crossDrain(m, over) {
  const L = () => m.local('close'), sunk = () => L().y < KD - 1.2, whole = () => BRIDGE.every((id) => !melted(m, 'close', id)), nearest = (...xs) => { const x = L().x; return xs.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))[0]; }, head = () => [nearest(-9.8, 19.8), KD, 3.6], out = astray(m, 'close'), away = { is: () => out.is() && !sunk(), back: out.back };
  const what = () => (sunk() ? 'up' : !whole() ? (Math.hypot(L().x - head()[0], L().z - 0) < 4.4 ? 'foot' : 'down') : m.awning('close', 'a_way')?.state !== 'in' ? 'go' : inSight(m, 'close', 'awning', 'a_way') ? 'shoot' : 'near');
  const SHOW = { shoot: () => aimPlate(m, 'close', 'awning', 'a_way', 'Shoot the square plate'), near: () => m.aim('Keep the causeway dry', ['close', FROM.a_way]), go: () => m.aim('Cross the causeway', ['close', OVER]), down: () => m.aim('Go down through the drain', ['close', head()]), foot: () => m.aim('Go down through the drain', ['close', [head()[0], KD - 4.2, -6]]), up: () => m.aim('Take the steps on the far side', ['close', [nearest(-14.2, 15.2), KD, -17.6]]) };
  yield* keep(m, away, over, function* () { for (;;) { const w = what(); if (w !== 'shoot') noPlate(m); SHOW[w](); yield 0.3; yield () => what() !== w; } }); noPlate(m);
}
let tombDown = false, bankDown = false, across = false, farDown = false;
export const closeMid = {
  id: 'close_mid', chapter: 43, name: 'The drain', biome: 'minster', weapons: GUNS,
  setup(m, how) { onMinster(m, 'close_mid'); if (!how.respawn || !tombDown) crewIn(m, 'kb', 'close', 'close_tomb'); if (how.respawn && across) m.put('close', OVER); else m.put('close', 'cp_close_mid', -25); },
  *play(m, how) {
    if (!how.respawn) tombDown = bankDown = across = farDown = false; further(m, 'close_mid'); aid(m, how, 'close', ...(across ? [6.6, KD, -13.4] : [-1.8, KD, 17.2])); if (how.fresh) yield 0.7; const over = beyond(m), kept = across ? null : spare(m, 'close', BRIDGE, 'worn');
    if (!tombDown) {
      m.music('minster_explore', 2); const tomb = spare(m, 'close', ['c_t2', 'c_h4', 'c_h5']); if (!m.spawns.left('kb')) crewIn(m, 'kb', 'close', 'close_tomb'); m.say('lark_close_tomb', { priority: 'urgent', once: how.respawn });
      yield* gift(m, 'close', 'g_tomb', 'kb', 'Wash their tomb away', { over, from: FROM.g_tomb, wait: 70 }); tomb.cancel(); tombDown = true;
    }
    if (!bankDown && !over()) {
      if (m.spawns.level > 0) yield* fight(m, 'close', 'Clear the churchyard', ['kb'], () => m.cleared('kb', 1)() || over(), NEAR); /* first those who have lost their tomb, then the ones from the bank, all of them in front */
      m.music('minster_combat', 1.4); m.wave('kc', 'close', spread(m, 1.5, [['drudge', 'close_bank_2', { delay: 1 }], ['drudge', 'close_bank_3', { delay: 5 }], ['skitter', 'close_hatch_3', { delay: 9 }], ['drudge', 'close_bank_4', { delay: 12, min: 1 }], ['drudge', 'close_bank_1', { delay: 16 }], ['stoker', 'close_heavy', { delay: 21, min: 1 }], ['wasp', 'close_air_1', { delay: 25, min: 2 }]]));
      yield* fight(m, 'close', 'Clear the churchyard', ['kb', 'kc'], () => (m.cleared('kb')() && m.cleared('kc')()) || over(), NEAR); bankDown = true; m.music('minster_explore', 3); supplies(m, 'close', [['ammo', 1.4, KD, 3.4], ['health', 12.6, KD, 4.2]]); yield 0.6;
    }
    m.spawns.dismiss('kb'); m.spawns.dismiss('kc');
    if (!across) { m.stoneTo('close', 'c_way1', 'worn'); m.stoneTo('close', 'c_way2', 'worn'); /* and a little more of it than that is what it has */ kept?.cancel(); m.say('lark_close_awning', { priority: 'urgent', once: how.respawn }); yield* crossDrain(m, over); across = true; }
    if (!farDown) {
      /* All of them on the left and in front: the causeway ends in the middle of the yard, and with others on the right there was no side of a stone to be on. */ const text = 'Clear the far yard', both = () => m.cleared('kd')() && m.cleared('ke')(); m.music('minster_combat', 1.4); aid(m, how, 'close', 6.4, KD, -13.4);
      m.wave('kd', 'close', spread(m, 1.5, [['drudge', 'close_far_1', { delay: 0.4 }], ['drudge', 'close_far_3', { delay: 1.2 }], ['drudge', 'close_far_2', { delay: 2.4 }], ['skitter', 'close_hatch_6', { delay: 8 }], ['drudge', 'close_gate_1', { delay: 12, min: 1 }]])); yield* fight(m, 'close', text, ['kd'], m.cleared('kd', m.spawns.level < 2 ? 1 : 0), FAR);
      m.wave('ke', 'close', spread(m, 1.6, [['drudge', 'close_gate_1', { delay: 0.6 }], ['drudge', 'close_gate_2', { delay: 2 }], ['lancer', 'close_gate_3', { delay: 6, min: 2 }], ['skitter', 'close_hatch_6', { delay: 9 }], ['stoker', 'close_heavy_2', { delay: 14 }], ['drudge', 'close_gate_4', { delay: 18, min: 2 }]])); yield* fight(m, 'close', text, ['kd', 'ke'], both, FAR); farDown = true; m.music('minster_explore', 3); supplies(m, 'close', [['ammo', 1.8, KD, -31], ['health', -1.8, KD, -31]]); yield 0.8;
    }
    m.say('lark_close_clear', { once: how.respawn }); yield* goThrough(m, 'close', 'nave', 'Go in by the west door', { away: astray(m, 'close', FAR.of) });
  },
};
