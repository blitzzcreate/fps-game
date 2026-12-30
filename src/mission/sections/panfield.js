// The stove, the telephone and the debenture; then the pan fields. Local z runs from 36 (where the pipe track comes in, x 10) to -36 (gate, x 2). `p1` (x -9..5, z 15..26) is wet and has a crew in it and a breaker beside it: the first lesson. `p3` (x -4..10, z 1..11) is dry, and so is the crew in it: wet it first.
// Behind the wall at z -19.3 is the yard before the gate; its shutter hangs on `b_p5`, and between that and `b_p4`, whose breaker one can reach, lies the dry pan `p5`: carry it.
import { GUNS } from './common.js';
import { at, crewIn, fight, carry, further, gift, goThrough, here, onStation, SD, spread, supplies, through } from './station.js';

/** Noon, the stove, and the telephone. */
export const demand = {
  id: 'demand', save: false, saveAs: 'panfield', biome: 'town', weapons: GUNS,
  *play(m) { m.aim('', null); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); m.music('demand', 2); yield* m.cine.demand(); },
};

/** Where one sees each plate from, on dry ground. */ export const FROM = { b_p1: [10, SD, 29.6], w_p3: [3.6, SD, 14.2], b_p3: [-1.6, SD, 14.4], w_p5: [11.5, SD + 0.25, 2.4], b_p4: [14.8, SD, 14.6] };
const FIRST = { bar: 'b_p1', pans: ['p1'] }, SECOND = { bar: 'b_p3', pans: ['p3'], pipes: ['w_p3'] };
let crewDown = false;
export const panfield = {
  id: 'panfield', chapter: 39, name: 'The Pans', line: 'Four pounds of salt in the first year', biome: 'pans', weapons: GUNS,
  setup(m, how) { onStation(m, 'panfield'); if (!how.respawn || !crewDown) crewIn(m, 'pa', 'panfield', 'panfield_pan'); /* they are there before the player looks */ m.put('panfield', how.respawn ? 'cp_panfield' : 'panfield_start'); },
  *play(m, how) {
    if (!how.respawn) crewDown = false; m.ctx.player.heal?.(100, 'story'); m.music('pans_explore', 3); further(m, 'panfield'); const over = at(m, 'panfield', (l) => l.z < 13.6); if (!how.respawn) { m.ctx.ui?.caption?.('THE PANS', 'Behind the town. Afternoon, and close', 3.4, true); m.say('lark_pans', { delay: 0.6 }); }
    if (!crewDown) {
      if (!m.spawns.left('pa')) crewIn(m, 'pa', 'panfield', 'panfield_pan'); m.aim('Look at the first pan', ['panfield', FROM.b_p1]); const gone = m.cleared('pa'), seen = m.now + 3; yield* m.until(() => gone() || over() || (m.now > seen && here(m, 'panfield') && m.local('panfield').z < 31), 40);
      m.say('lark_pans_breaker', { priority: 'urgent', once: how.respawn }); yield* gift(m, 'panfield', FIRST, 'pa', { shock: 'Shoot the round plate', idle: 'Wait for the brine', from: FROM }, { over, wait: 75 }); m.music('pans_combat', 1.4); m.say('lark_pans_boards', { priority: 'urgent', once: true, delay: 1.6, wait: 45 });
      // More of them, round the two wet pans on both sides. The drains fill them again.
      m.wave('pb', 'panfield', spread(m, 1.4, [['drudge', 'panfield_5', { delay: 1.5 }], ['drudge', 'panfield_6', { delay: 4 }], ['skitter', 'panfield_hatch_1', { delay: 8 }], ['drudge', 'panfield_pan_2', { delay: 12 }], ['drudge', 'panfield_pan_3', { delay: 14, min: 1 }], ['drudge', 'panfield_3', { delay: 18 }], ['wasp', 'panfield_air_1', { delay: 21, min: 1 }], ['skitter', 'panfield_hatch_1', { delay: 24, min: 2 }]]));
      yield* fight(m, 'panfield', 'Clear the first pans', ['pa', 'pb'], () => m.cleared('pa')() && m.cleared('pb')()); crewDown = true; m.music('pans_explore', 3); supplies(m, 'panfield', [['ammo', 9, SD, 27.6], ['health', 10.4, SD, 27.6]]); yield 0.8;
    }
    if (!m.spawns.left('pc')) dryCrew(m); m.aim('Go on along the boards', ['panfield', 'cp_panfield_mid']); yield () => over() || m.near('panfield', 'cp_panfield_mid', 2.4)();
  },
};

/** The crew in the dry pan, at its far end: whoever walks to the standpipe along the near edge comes within 5 m of the front places, and that would wake them. */ const dryCrew = (m) => { m.panTo('panfield', 'p3', 'dry'); m.wave('pc', 'panfield', [3, 4, 5].map((i) => ['drudge', `panfield_dry_${i}`, { ry: 0, doze: 'deep' }])); };
/** Behind the sluice. */ const YARD = [2.2, SD, -22], inYard = (m) => at(m, 'panfield', (l) => l.z < -20.4);
let dryDown = false, farDown = false, gateDown = false;
export const panfieldMid = {
  id: 'panfield_mid', chapter: 39, name: 'The sluice', biome: 'pans', weapons: GUNS,
  setup(m, how) { onStation(m, 'panfield_mid'); if (!how.respawn || !dryDown) dryCrew(m); if (how.respawn && farDown) { m.put('panfield', 'way_sluice'); m.runMotor('panfield', 'm_sluice', 14); /* they have done that one */ } else m.put('panfield', 'cp_panfield_mid', 40); },
  *play(m, how) {
    if (!how.respawn) dryDown = farDown = gateDown = false; further(m, 'panfield_mid'); if (how.fresh) yield 0.7; const over = inYard(m), text = 'Clear the pans';
    if (!dryDown) {
      m.music('pans_explore', 2); if (!m.spawns.left('pc')) dryCrew(m); m.say('lark_pans_pipe', { priority: 'urgent', once: how.respawn });
      yield* gift(m, 'panfield', SECOND, 'pc', { wet: 'Shoot the square plate', shock: 'Now the breaker', idle: 'Wait for the brine', from: FROM }, { over, wait: 75 }); m.music('pans_combat', 1.4);
      m.wave('pd', 'panfield', spread(m, 1.5, [['drudge', 'panfield_far_7', { delay: 1.5 }], ['drudge', 'panfield_8', { delay: 6 }], ['skitter', 'panfield_hatch_2', { delay: 11 }], ['drudge', 'panfield_far_3', { delay: 14 }], ['drudge', 'panfield_dry_3', { delay: 18, min: 1 }], ['lancer', 'panfield_far_5', { delay: 23, min: 1 }], ['stoker', 'panfield_heavy', { delay: 27, min: 2 }]]));
      yield* fight(m, 'panfield', text, ['pc', 'pd'], () => (m.cleared('pc')() && m.cleared('pd')()) || over()); dryDown = true; m.music('pans_explore', 3); supplies(m, 'panfield', [['ammo', 11.4, SD, -1.4], ['health', 12.4, SD, 12.4]]); if (!how.respawn) m.say('office_pans', { delay: 0.4, wait: 40 }); yield 0.8;
    } else m.music('pans_explore', 2);
    m.spawns.dismiss('pc'); m.spawns.dismiss('pd');
    if (!over()) { m.say('lark_pans_carry', { once: how.respawn }); yield* carry(m, 'panfield', { motor: 'm_sluice', bar: 'b_p4', pans: ['p5'], pipes: ['w_p5'], texts: { wet: 'Wet the pan between the bars', shock: 'Shoot the breaker', go: 'Go through the sluice', idle: 'Wait for the breaker', from: FROM }, to: YARD, over }); } farDown = true;
    const away = through(m, 'panfield', ['m_sluice'], -18.6, YARD);
    if (!gateDown) {
      m.music('pans_combat', 1.4); m.wave('pe', 'panfield', spread(m, 1.5, [['drudge', 'panfield_gate_2', { delay: 0.3 }], ['drudge', 'panfield_gate_5', { delay: 1.4 }], ['skitter', 'panfield_hatch_5', { delay: 5 }], ['drudge', 'panfield_gate_1', { delay: 8 }], ['drudge', 'panfield_gate_4', { delay: 12, min: 1 }], ['skitter', 'panfield_hatch_6', { delay: 15, min: 1 }], ['stoker', 'panfield_heavy_2', { delay: 19, min: 2 }]]));
      yield* fight(m, 'panfield', 'Clear the yard', ['pe'], m.cleared('pe'), { away }); gateDown = true; m.music('pans_explore', 3); supplies(m, 'panfield', [['ammo', 0.4, SD, -31.8], ['health', 3.8, SD, -31.6]]); yield 0.6;
    }
    m.say('lark_pans_clear', { once: how.respawn }); yield* goThrough(m, 'panfield', 'cellhouse', 'Go in to the cell house', { away });
  },
};
