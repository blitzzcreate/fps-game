// The keel, between the cells. Local z runs from 36 (gate) to -36; the way out is `side_door`, on the right at z -30, one level up. A walk, a cross walk in the lane of `k1`, the cell `k1` in the way; a floor in the lane of `k2`, whose netting is
// the way up to the left gallery (level 1); over a gap to the cell `k3`; down the steps to the last floor, and up on the riser `k4` to the right gallery. Under all of it there is only the cover.
import { few, GUNS } from './common.js';
import { board, crewIn, fight, gift, inShip, keep, lost, lv, pass, ply, rise, shutUp, supplies } from './ship.js';

/** The player stands on a gallery (level 1) of the keel: 'l', 'r' or null. */
const up = (m) => { const l = m.local('keel'); return m.on('keel')() && m.ctx.player.body.grounded && l.y > lv(1) - 0.35 ? (l.x < 0 ? 'l' : 'r') : null; };

let crewDown = false;
export const keel = {
  id: 'keel', chapter: 28, name: 'The Keel', line: 'We regret the floor', biome: 'air', weapons: GUNS,
  setup(m) { inShip(m, 'keel'); m.put('keel', 'cp_keel'); },
  *play(m, how) {
    if (!how.respawn) crewDown = false; shutUp(m, 'stern', 'keel'); m.music('air_explore', 2); m.townLights(0.35, 20); if (!crewDown && !m.spawns.left('ka')) crewIn(m, 'ka', 'keel', 'keel_lane'); if (!how.respawn) { m.ctx.ui?.caption?.('THE KEEL', 'The public is not admitted', 3.4, true); m.say('writer_keel', { delay: 0.3 }); m.say('lark_keel', { delay: 1, wait: 30 }); }
    const thru = m.past('keel', 4.4), done = (...t) => () => thru() || t.every((x) => m.cleared(x)());
    if (!crewDown) {
      m.aim('Walk down the keel', ['keel', [0, lv(0), 24]]); yield* m.until(m.past('keel', 30), 40); yield* gift(m, 'keel', 'k1', 'ka', 'Blow them off the walk', { over: thru }); m.music('air_combat', 1.4);
      m.wave('kb', 'keel', [['drudge', 'keel_4', { delay: 1 }], ['skitter', 'keel_hatch_3', { delay: 4 }], ['drudge', 'keel_5', { delay: 6 }], ['skitter', 'keel_hatch_2', { delay: 9, min: 1 }]]); yield* fight(m, 'keel', 'Clear the walk', ['ka', 'kb'], done('ka', 'kb'));
      // Somebody new, and nearly by itself: on a line, and no jet shifts it.
      if (!thru()) { yield 1.1; m.wave('kc', 'keel', [['rigger', 'keel_5', { delay: 0.3 }], ['drudge', 'keel_4', { delay: 7, min: 1 }], ['rigger', 'keel_drop_2', { delay: 12, min: 2 }]]); yield* fight(m, 'keel', 'Cut the rigger off its line', ['kc'], done('kc')); }
      crewDown = true; for (const t of ['ka', 'kb', 'kc']) m.spawns.dismiss(t); m.music('air_explore', 3); if (!thru()) { supplies(m, 'keel', 0, [['ammo', -1, 19.4], ['health', 1, 19.4]]); yield 0.8; }
    }
    yield* pass(m, 'keel', 'k1', { vent: 'Let the gas out of the cell', go: 'Walk under it', to: 'cp_keel_mid', over: thru });
  },
};

/** The floor in the middle has been cleared, and whoever waited on the gallery. */ let floorDown = false, highDown = false;
/** The way up to the left gallery. */
const NET = { vent: 'Let the gas out of the cell', go: 'Climb the netting', to: [-7.5, lv(1), -6], net: [-7.5, lv(0), 1.7] };
const HERE = (m) => !lost(m) && m.on('keel')() && m.ctx.player.body.grounded, down = (m) => HERE(m) && !up(m) && m.local('keel').z > -12;
/** On the wrong side of the first cell, where somebody may have been put back after a fall. */ const behind = (m) => HERE(m) && !up(m) && m.local('keel').z > 4.8;
const K1 = (m) => pass(m, 'keel', 'k1', { vent: 'Let the gas out of the cell', go: 'Walk under it', to: 'cp_keel_mid', over: m.past('keel', 4.4) }), K2 = (m, over = () => up(m) === 'l') => pass(m, 'keel', 'k2', { ...NET, over }), K3 = (m, over) => pass(m, 'keel', 'k3', { vent: 'Let the gas out of the cell', go: 'Walk under it', to: [-9.5, lv(1), -17.6], over });
export const keelMid = {
  id: 'keel_mid', chapter: 28, name: 'The netting', biome: 'air', weapons: GUNS,
  setup(m) { inShip(m, 'keel'); m.put('keel', 'cp_keel_mid'); },
  *play(m, how) {
    if (!how.respawn) floorDown = highDown = false; if (how.fresh) yield 0.7; const high = () => up(m) === 'l' && !lost(m), first = { is: () => behind(m), back: () => K1(m) };
    if (!floorDown && !high()) {
      m.music('air_combat', 1.2); m.wave('kd', 'keel', [['drudge', 'keel_7', { delay: 0.3 }], ['drudge', 'keel_lane_k2_3', { delay: 1.6 }], ['drudge', 'keel_6', { delay: 4 }], ['skitter', 'keel_hatch_4', { delay: 7 }], ['drudge', 'keel_lane_k2_4', { delay: 9, min: 1 }], ['rigger', 'keel_8', { delay: 12, min: 1 }], ['skitter', 'keel_drop_3', { delay: 15, intro: 'drop', min: 2 }]]);
      yield* fight(m, 'keel', 'Clear the floor', ['kd'], () => m.cleared('kd')() || high(), { away: first }); m.spawns.dismiss('kd'); floorDown = true; m.music('air_explore', 3); supplies(m, 'keel', 0, [['ammo', -1.4, -1.6], ['health', 1.4, -1.6]]); yield 0.8;
    }
    floorDown = true; if (!high()) { m.say('lark_keel_net'); yield* keep(m, first, high, () => K2(m)); } /** Whoever drops off the gallery is led up the netting again, and then on. */ const away = { is: () => down(m), back: function* () { yield* first.back(); yield* K2(m); } };
    // Two of them on the far side of the next one, where nobody can see them come.
    if (!highDown) { m.wave('ke', 'keel', [['rigger', 'keel_up_3', { delay: 0.2 }], ['drudge', 'keel_up_4', { delay: 0.4 }], ['drudge', 'keel_up_3', { delay: 7, min: 2 }]]); } const past = () => !lost(m) && up(m) === 'l' && m.local('keel').z < -16.3;
    const beyond = m.go(function* () { yield () => !!m.cell('keel', 'k3') && m.cell('keel', 'k3').state !== 'full'; m.music('air_combat', 1.4); }, 'behind the cell'); yield* keep(m, away, past, () => K3(m, past));
    beyond.cancel(); yield* fight(m, 'keel', 'Clear the gallery', ['ke'], m.cleared('ke'), { away }); highDown = true;
  },
};

/** The parts of the fight on the last floor. */ let firstDown = false, secondDown = false;
export const keelBig = {
  id: 'keel_big', chapter: 28, name: 'The last cell', biome: 'air', weapons: GUNS,
  setup(m) { inShip(m, 'keel'); m.put('keel', 'cp_keel_big'); },
  *play(m, how) {
    if (!how.respawn) firstDown = secondDown = false; if (how.fresh) yield 0.6; const hard = m.spawns.level >= 2, text = 'Clear the last floor', wake = () => m.local('keel').z < -24 || !!up(m);
    /** Back over the gap from the wrong side: the whole way, by the netting. */ const short = () => HERE(m) && m.local('keel').z > -15.9, away = { is: short, back: function* () { yield* K1(m); while (short()) { yield* K2(m, () => up(m) === 'l' || (HERE(m) && !short())); yield* K3(m, () => HERE(m) && (!short() || down(m))); } } };
    if (!firstDown) {
      m.music('air_combat', 1.2); m.aim('Go down to the last floor', ['keel', [-9, lv(0), -30.4]]); m.wave('kf', 'keel', [['drudge', 'keel_big_2', { delay: 0.4 }], ['drudge', 'keel_big_4', { delay: 1.4 }], ['drudge', 'keel_big_6', { delay: 5 }], ['skitter', 'keel_hatch_6', { delay: 8 }], ['rigger', 'keel_big_3', { delay: 10, min: 1 }], ['stoker', 'keel_big_5', { delay: 14, min: 2 }], ['skitter', 'keel_drop_5', { delay: 17, intro: 'drop', min: 2 }]]);
      yield* m.until(() => wake() && m.local('keel').y < lv(1) - 1, 6); yield* fight(m, 'keel', text, ['kf'], m.cleared('kf', few(m)), { away }); firstDown = true; supplies(m, 'keel', 0, [['ammo', -8, -32], ['health', -6.8, -32]]);
    }
    if (!secondDown) {
      m.music('air_combat_high', 1.6); if (hard) yield 1.4; m.wave('kg', 'keel', hard ? [['bulwark', 'keel_heavy', { delay: 0.8 }], ['skitter', 'keel_hatch_5', { delay: 9 }]] /* the big one comes nearly alone: this floor is twenty metres by eleven */ : [['stoker', 'keel_heavy', { delay: 0.8 }], ['rigger', 'keel_big_3', { delay: 3 }], ['drudge', 'keel_big_5', { delay: 7 }], ['skitter', 'keel_hatch_5', { delay: 11 }], ['wasp', 'keel_air_2', { delay: 14, min: 1 }]]);
      yield* fight(m, 'keel', text, ['kf', 'kg'], () => m.cleared('kf')() && m.cleared('kg')(), { away }); secondDown = true; m.music('air_explore', 3); supplies(m, 'keel', 0, [['ammo', 2.6, -30], ['health', 1.4, -29.4]]); yield 0.9;
    } else m.music('air_explore', 2);
    // Up in the order she says it in. She is outside by then: the door is shut, and nobody sees her come.
    const high = () => up(m) === 'r'; if (!high()) m.say('lark_keel_riser'); const top = () => !lost(m) && high(), RISE = () => rise(m, 'keel', 'k4', { to: [12, lv(1), -29.4], over: high }); yield* keep(m, away, top, RISE);
    m.say('lark_keel_clear'); yield* ply(m, 'keel_out', 'back_in'); m.aim('Go out at the side', ['keel', 'gate_keel']); yield* m.until(m.near('keel', 'gate_keel', 4), 20); m.door('keel', 'side_door', true, 1.6);
    // Whoever drops down again meanwhile goes up by the riser once more.
    yield* keep(m, { is: () => HERE(m) && !high(), back: () => keep(m, away, top, RISE) }, m.on('back'), () => board(m, 'keel_out', 'back_in', { ride: 'Hold on', started: () => { m.weather('nightfall', 9); m.music('air_explore', 2); m.say('office_keel', { delay: 0.6, wait: 40, beat: null, once: true }); } }));
  },
};
