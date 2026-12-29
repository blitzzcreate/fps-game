// The ice factory. Local z runs from 32 (door, x 4) to -32 (the foot of the slip, x 14). The thaw pit `t1` (x -16..2, z 12..22) on the left and the dip tank `t2` (x 9..19, z 2..11) on the right stand knee deep in water and have a cold plate each; between them and the can floor a strip of glaze under the hopper `s_t1`
// at -7,7.2, which is where packers run. The can floor (y 6.8, x -21..9, z -20..1.4) is timber with two shiny strips; on the right the stairs go up to the tip (y 8.4), and from there the slip goes down to the store.
import { few, GUNS } from './common.js';
import { at, crewIn, fight, gift, here, onWorks, shutUp, spread, supplies, WD } from './icework.js';

const TIP = WD + 2.4;
/** The crew in the dip tank, up to the knee in it and busy. They need water: whatever is ice there now goes. */
const dipCrew = (m) => { if (m.sheet('tankroom', 't2')?.state !== 'water') m.sheetTo('tankroom', 't2', 'water', 0.5); crewIn(m, 'tc', 'tankroom', 'tankroom_dip'); };
let packerDown = false, hallDown = false;
export const tankroom = {
  id: 'tankroom', chapter: 36, name: 'The Tank Room', line: 'Blocks to order, sixty years in arrears', biome: 'mole', weapons: GUNS,
  setup(m) { onWorks(m, 'tankroom'); m.put('tankroom', 'cp_tankroom'); },
  *play(m, how) {
    if (!how.respawn) packerDown = hallDown = false; shutUp(m, 'mole', 'tankroom'); m.music('mole_explore', 2); m.chill(0.6, 25); if (!how.respawn) { m.ctx.ui?.caption?.('THE TANK ROOM', 'Keep the lids on', 3.4, true); m.say('trustee_tankroom', { delay: 0.4 }); }
    const text = 'Clear the tank room', o = { salt: 'Drop the salt', cold: 'Set it round their legs' }, on = () => at(m, 'tankroom', (l) => l.z < 1.4 || (l.x > 8.8 && l.z < 16))();
    if (!packerDown) { // Somebody new, and nearly by itself: on the glaze, under the hopper.
      m.aim(text); if (how.fresh) yield 0.8; m.music('mole_combat', 1.4); m.wave('ta', 'tankroom', [['packer', 'tankroom_skate_2', { delay: 3 }], ['drudge', 'tankroom_8', { delay: 9 }], ['drudge', 'tankroom_7', { delay: 12, min: 1 }]]); yield* fight(m, 'tankroom', text, ['ta'], () => m.cleared('ta')() || on(), o); packerDown = true;
    }
    if (!hallDown) {
      m.music('mole_combat', 1.4); m.wave('tb', 'tankroom', spread(m, 1.8, [['drudge', 'tankroom_5', { delay: 0.8 }], ['drudge', 'tankroom_pit_2', { delay: 2.4 }], ['packer', 'tankroom_skate_1', { delay: 5 }], ['skitter', 'tankroom_hatch_1', { delay: 8 }], ['drudge', 'tankroom_pit_4', { delay: 10, min: 1 }], ['packer', 'tankroom_skate_2', { delay: 13, min: 1 }], ['lancer', 'tankroom_big_6', { delay: 16, min: 2 }]]));
      yield* fight(m, 'tankroom', text, ['ta', 'tb'], () => (m.cleared('ta')() && m.cleared('tb')()) || on(), o); hallDown = true; m.music('mole_explore', 3); supplies(m, 'tankroom', [['ammo', 8.2, WD, 22.6], ['health', 9.4, WD, 21.4]]); yield 0.6;
    }
    m.spawns.dismiss('ta'); m.spawns.dismiss('tb'); if (!m.spawns.left('tc')) dipCrew(m); m.aim('Go on past the tank', ['tankroom', 'cp_tankroom_mid']); yield () => on() || m.near('tankroom', 'cp_tankroom_mid', 2.4)();
  },
};

let dipDown = false, pitDown = false;
export const tankroomMid = {
  id: 'tankroom_mid', chapter: 36, name: 'The thaw pit', biome: 'mole', weapons: GUNS,
  setup(m, how) { onWorks(m, 'tankroom'); if (!how.respawn || !dipDown) dipCrew(m); /* they are there before the player looks */ m.put('tankroom', 'cp_tankroom_mid', 10); },
  *play(m, how) {
    if (!how.respawn) dipDown = pitDown = false; if (how.fresh) yield 0.7; const over = at(m, 'tankroom', (l) => l.z < -3.6), text = 'Clear the tanks';
    if (!dipDown) {
      m.music('mole_explore', 2); if (!m.spawns.left('tc')) dipCrew(m); m.say('lark_tank_pit', { priority: 'urgent', once: how.respawn }); yield* gift(m, 'tankroom', 'cold', 'c_t2', 'tc', 'Shoot the round plate', { over, from: [16, WD, 14.4], wait: 60 });
      m.music('mole_combat', 1.4); yield* fight(m, 'tankroom', 'Break them while they are held', ['tc'], () => m.cleared('tc')() || over()); dipDown = true;
    }
    if (!pitDown) { // The same again, awake, in the pit on the other side; and the ice they are held in is a rink for the next.
      if (m.sheet('tankroom', 't1')?.state !== 'water') m.sheetTo('tankroom', 't1', 'water', 2); if (!how.respawn) m.say('office_tankroom', { delay: 6, wait: 40, priority: 'banter' });
      m.music('mole_combat', 1.4); m.wave('td', 'tankroom', spread(m, 1.8, [['drudge', 'tankroom_pit_4', { delay: 0.6 }], ['drudge', 'tankroom_pit_2', { delay: 1.6 }], ['drudge', 'tankroom_pit_5', { delay: 2.6 }], ['packer', 'tankroom_skate_1', { delay: 7 }], ['drudge', 'tankroom_pit_3', { delay: 9, min: 1 }], ['skitter', 'tankroom_hatch_3', { delay: 11 }], ['packer', 'tankroom_skate_2', { delay: 14, min: 1 }], ['stoker', 'tankroom_5', { delay: 17, min: 2 }]]));
      yield* fight(m, 'tankroom', text, ['tc', 'td'], () => (m.cleared('tc')() && m.cleared('td', few(m))()) || over(), { salt: 'Drop the salt', cold: 'Set it round their legs' }); pitDown = true; m.music('mole_explore', 3); supplies(m, 'tankroom', [['ammo', 20, WD, 9], ['health', 20.4, WD, 6]]); yield 0.6;
    }
    m.aim('Go up to the can floor', ['tankroom', 'cp_tankroom_big']); yield () => over() || m.near('tankroom', 'cp_tankroom_big', 2.4)();
  },
};

let floorDown = false, guardDown = false;
export const tankroomBig = {
  id: 'tankroom_big', chapter: 36, name: 'The can floor', biome: 'mole', weapons: GUNS,
  setup(m) { onWorks(m, 'tankroom'); m.put('tankroom', 'cp_tankroom_big', 60); },
  *play(m, how) {
    if (!how.respawn) floorDown = guardDown = false; m.spawns.dismiss('tc'); m.spawns.dismiss('td'); if (how.fresh) yield 0.7; const text = 'Clear the can floor', gone = m.on('coldstore'); m.say('lark_tank_floor', { priority: 'urgent', once: how.respawn });
    if (!floorDown) {
      m.music('mole_combat', 1.4); m.wave('te', 'tankroom', spread(m, 1.4, [['drudge', 'tankroom_big_2', { delay: 0.8 }], ['packer', 'tankroom_skate_5', { delay: 4 }], ['drudge', 'tankroom_big_7', { delay: 8 }], ['drudge', 'tankroom_big_1', { delay: 12 }], ['skitter', 'tankroom_hatch_4', { delay: 15 }], ['packer', 'tankroom_skate_3', { delay: 19, min: 1 }], ['drudge', 'tankroom_big_9', { delay: 22, min: 1 }]]));
      yield* fight(m, 'tankroom', text, ['te'], () => m.cleared('te', few(m))() || gone()); floorDown = true; supplies(m, 'tankroom', [['ammo', 11, WD, -8.6], ['health', 12.2, WD, -8.8]]);
    }
    if (!guardDown) {
      m.music('mole_combat_high', 1.6); m.wave('tf', 'tankroom', spread(m, 1.4, [['stoker', 'tankroom_heavy_2', { delay: 1 }], ['packer', 'tankroom_skate_5', { delay: 6 }], ['drudge', 'tankroom_drop_4', { delay: 11, intro: 'drop' }], ['packer', 'tankroom_skate_3', { delay: 16 }], ['lancer', 'tankroom_tip_1', { delay: 20, min: 1 }], ['drudge', 'tankroom_big_10', { delay: 24, min: 1 }], ['stoker', 'tankroom_heavy_3', { delay: 29, min: 2 }]]));
      yield* fight(m, 'tankroom', text, ['te', 'tf'], () => (m.cleared('te')() && m.cleared('tf')()) || gone()); guardDown = true; m.music('mole_explore', 3); supplies(m, 'tankroom', [['ammo', 11, WD, -8.6], ['health', 12.2, WD, -8.8]]); yield 0.8;
    }
    // Down the way the blocks went.
    m.say('lark_tank_slip', { once: how.respawn }); if (!gone()) { yield* m.race({ gone, up: slipGate(m) }); const l = () => m.local('tankroom'); while (!gone()) { const top = here(m, 'tankroom') && l().z > -20.4; m.aim(top ? 'Sit down and go' : 'Go into the cold store', top ? ['tankroom', [14, TIP, -19.6]] : ['coldstore', 'cp_coldstore'], { ride: { run: 'run_slip', on: 'run_slip', off: 'slip_end' } }); m.hints.offer('slide_ice', { seconds: 9 }); yield () => gone() || (here(m, 'tankroom') && l().z > -20.4) !== top; } }
  },
};
/** Up to the head of the slip; its door opens when the player stands before it. The light of the store changes over while nobody can see it. */
function* slipGate(m) { const G = m.ctx.convoy.get('tankroom').marker('gate_tankroom').pos, near = () => m.on('tankroom')() && m.local('tankroom').distanceTo(G) < 4.6; m.aim('Go up to the slip', ['tankroom', 'gate_tankroom']); yield near; yield* m.until(() => m.ctx.player.forward.z < -0.25, 3); m.door('tankroom', 'gate', true, 1.6); }
