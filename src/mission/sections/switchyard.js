// The switchyard under its gantries. Local z runs from 36 (door, x 0) to -36 (gate, x 0). Transformer bays on both sides, the cable trench `y1` across the way in (dry, a pipe at -14,25.4) and the wet pan `y2` (x -8..8, z 4..15) on one bar with two breakers: there the first condenser stands. Then the chain, four pans in a row (z -16..-4, wet, dry, wet, dry) with a bar over every joint,
// and in the wall behind it the shutter of the bus tunnel (x 14, z -20.7), which hangs on the last of them. The tunnel goes left past the charge dial (8.6,-27.3) and out to the gate.
import { few, GUNS } from './common.js';
import { at, carry, fight, further, gift, goThrough, here, onStation, SD, shutUp, spread, supplies, through } from './station.js';

const at_ = (m, id, seconds) => { m.weather('thunderhead', 12); further(m, id, seconds); };
let baysDown = false;
export const switchyard = {
  id: 'switchyard', chapter: 41, name: 'The Switchyard', line: 'Danger of death', biome: 'pans', weapons: GUNS,
  setup(m) { onStation(m, 'switchyard'); m.put('switchyard', 'cp_switchyard'); },
  *play(m, how) {
    if (!how.respawn) baysDown = false; shutUp(m, 'cellhouse', 'switchyard'); at_(m, 'switchyard'); m.music('pans_explore', 2); if (!how.respawn) { m.say('charge_yard', { delay: 0.4 }); yield* m.cine.look('switchyard', 'cam_switchyard', 'THE SWITCHYARD', 'All assets to be labelled'); }
    const text = 'Clear the bays', on = at(m, 'switchyard', (l) => l.z < 3);
    if (!baysDown) {
      m.aim(text); if (how.fresh) yield 0.8; m.music('pans_combat', 1.4); m.wave('sa', 'switchyard', spread(m, 1.5, [['drudge', 'switchyard_6', { delay: 0.6 }], ['drudge', 'switchyard_8', { delay: 2 }], ['drudge', 'switchyard_3', { delay: 5 }], ['skitter', 'switchyard_hatch_1', { delay: 9 }], ['jumper', 'switchyard_spark_2', { delay: 13 }], ['drudge', 'switchyard_4', { delay: 17 }], ['lancer', 'switchyard_far_2', { delay: 21, min: 1 }], ['skitter', 'switchyard_hatch_2', { delay: 24, min: 1 }], ['stoker', 'switchyard_10', { delay: 28, min: 2 }]]));
      yield* fight(m, 'switchyard', text, ['sa'], () => m.cleared('sa')() || on()); baysDown = true; m.music('pans_explore', 3); supplies(m, 'switchyard', [['ammo', 4.6, SD, 21.6], ['health', 6, SD, 21.6]]); if (!how.respawn) m.say('office_yard', { delay: 0.8, priority: 'banter', wait: 24 }); yield 0.6;
    }
    m.aim('Go on past the trench', ['switchyard', 'cp_switchyard_mid']); yield () => on() || m.near('switchyard', 'cp_switchyard_mid', 2.4)();
  },
};

let condenserDown = false, crewDown = false;
export const switchyardMid = {
  id: 'switchyard_mid', chapter: 41, name: 'China feet', biome: 'pans', weapons: GUNS,
  setup(m) { onStation(m, 'switchyard_mid'); m.put('switchyard', 'cp_switchyard_mid'); },
  *play(m, how) {
    if (!how.respawn) condenserDown = crewDown = false; m.spawns.dismiss('sa'); at_(m, 'switchyard_mid'); if (how.fresh) yield 0.7; const foe = () => (m.ctx.enemies.alive ?? []).find((e) => e.type === 'condenser');
    if (!condenserDown) { // Somebody new, and nearly by itself: in the middle of a wet pan, with a breaker on either side.
      m.music('pans_combat_high', 1.4); m.wave('sb', 'switchyard', [['condenser', 'switchyard_heavy', { delay: 0.6 }]]); m.wave('sc', 'switchyard', [['drudge', 'switchyard_far_6', { delay: 12, min: 1 }], ['drudge', 'switchyard_far_1', { delay: 17, min: 2 }]]);
      m.go(function* () { yield foe; yield 13; if (foe()) { m.say('lark_yard_feet', { priority: 'urgent', once: true }); m.hints.offer('feet', { seconds: 8 }); } }, 'the feet');
      const O = { shock: 'It is on the ground now. Shoot the breaker', wet: 'Wet the pan again' }; yield* fight(m, 'switchyard', 'Break two of its feet', ['sb', 'sc'], m.cleared('sb'), O); yield* fight(m, 'switchyard', 'Clear the yard', ['sc'], m.cleared('sc')); condenserDown = true; m.hints.drop('feet'); supplies(m, 'switchyard', [['ammo', 9.6, SD, 11], ['health', -9.4, SD, 11.4]]); yield 0.6;
    }
    if (!crewDown) {
      m.music('pans_combat', 1.4); m.wave('sd', 'switchyard', spread(m, 1.5, [['drudge', 'switchyard_pan_4', { delay: 0.6 }], ['drudge', 'switchyard_pan_5', { delay: 1.6 }], ['jumper', 'switchyard_spark_3', { delay: 5 }], ['drudge', 'switchyard_far_6', { delay: 9 }], ['skitter', 'switchyard_hatch_4', { delay: 13 }], ['drudge', 'switchyard_pan_3', { delay: 16, min: 1 }]]));
      yield* fight(m, 'switchyard', 'Clear the yard', ['sd'], m.cleared('sd', few(m))); crewDown = true; m.music('pans_explore', 3); supplies(m, 'switchyard', [['ammo', 4, SD, 2.2], ['health', -4, SD, 2.4]]); yield 0.6;
    }
    m.aim('Go on to the long row', ['switchyard', 'cp_switchyard_big']); yield m.near('switchyard', 'cp_switchyard_big', 2.6);
  },
};

/** Where one sees each plate from, on dry ground. */ export const FROM = { w_y4: [-2.6, SD, 1.2], w_y6: [14.6, SD, 0.2], b_y3: [-9, SD, 2.4], b_y5: [10, SD, 1.4] };
const CHAIN = { bar: 'b_y3', pans: ['y3', 'y4', 'y5', 'y6'], pipes: ['w_y4', 'w_y6'] }, TUNNEL = [14, SD, -24], inTunnel = (m) => at(m, 'switchyard', (l) => l.z < -21.8);
/** Half the works, standing in the four pans with their backs to the yard. On story two to a pan. */
const chainCrew = (m) => { m.panTo('switchyard', 'y4', 'dry'); m.panTo('switchyard', 'y6', 'dry'); m.wave('se', 'switchyard', Array.from({ length: 12 }, (_, i) => ['drudge', `switchyard_big_${i + 1}`, { ry: 0, doze: 'deep', min: i % 3 === 2 ? 2 : 0 }])); };
let chainDown = false, restDown = false;
export const switchyardBig = {
  id: 'switchyard_big', chapter: 41, name: 'Four in a row', biome: 'pans', weapons: GUNS,
  setup(m, how) { onStation(m, 'switchyard_big'); if (!how.respawn || !chainDown) chainCrew(m); m.put('switchyard', 'cp_switchyard_big'); },
  *play(m, how) {
    if (!how.respawn) chainDown = restDown = false; m.spawns.dismiss('sd'); at_(m, 'switchyard_big'); if (how.fresh) yield 0.7; const text = 'Clear the row', over = inTunnel(m), o = { shock: 'Send it down the row', wet: 'Wet the dry ones first' };
    if (!chainDown) {
      m.music('pans_explore', 2); if (!m.spawns.left('se')) chainCrew(m); m.say('lark_yard_chain', { priority: 'urgent', once: how.respawn }); if (!how.respawn) yield* m.cine.look('switchyard', 'cam_switchyard_2');
      yield* gift(m, 'switchyard', CHAIN, 'se', { wet: 'Wet the dry pans', shock: 'Now the first breaker', idle: 'Wait for the brine', from: FROM }, { over, wait: 80 });
      m.music('pans_combat_high', 1.4); m.wave('sf', 'switchyard', spread(m, 1.6, [['drudge', 'switchyard_end_3', { delay: 1.5 }], ['drudge', 'switchyard_big_5', { delay: 4 }], ['jumper', 'switchyard_spark_6', { delay: 8 }], ['drudge', 'switchyard_big_8', { delay: 12 }], ['skitter', 'switchyard_hatch_5', { delay: 15 }], ['drudge', 'switchyard_big_2', { delay: 18, min: 1 }], ['jumper', 'switchyard_spark_4', { delay: 22, min: 1 }]]));
      yield* fight(m, 'switchyard', text, ['se', 'sf'], () => (m.cleared('se')() && m.cleared('sf', few(m))()) || over(), o); chainDown = true; supplies(m, 'switchyard', [['ammo', 1.6, SD, 1.6], ['health', -1.6, SD, 1.6]]);
    }
    if (!restDown && !over()) {
      m.music('pans_combat_high', 1.6); m.wave('sg', 'switchyard', spread(m, 1.6, [['condenser', 'switchyard_heavy_2', { delay: 0.8 }], ['drudge', 'switchyard_end_4', { delay: 5 }], ['drudge', 'switchyard_big_10', { delay: 9 }], ['drudge', 'switchyard_big_7', { delay: 12, min: 1 }], ['skitter', 'switchyard_hatch_6', { delay: 16 }], ['jumper', 'switchyard_spark_5', { delay: 21, min: 1 }], ['condenser', 'switchyard_heavy_4', { delay: 28, min: 2 }]]));
      yield* fight(m, 'switchyard', text, ['sf', 'sg'], () => (m.cleared('sf')() && m.cleared('sg')()) || over(), o); restDown = true; m.music('pans_explore', 3); supplies(m, 'switchyard', [['ammo', 1.6, SD, 1.6], ['health', 11, SD, 1.4]]); yield 0.8;
    }
    m.spawns.dismiss('se'); m.spawns.dismiss('sf'); m.spawns.dismiss('sg'); if (over()) return; m.say('lark_yard_clear', { once: how.respawn });
    yield* carry(m, 'switchyard', { motor: 'm_tunnel', bar: 'b_y5', pans: ['y6'], pipes: ['w_y6'], texts: { wet: 'Wet the last pan', shock: 'Shoot the breaker', go: 'Go in to the tunnel', idle: 'Wait for the breaker', from: FROM }, to: TUNNEL, over });
  },
};

let guardDown = false;
export const bustunnel = {
  id: 'bustunnel', chapter: 41, name: 'The bus tunnel', line: 'Paid in, not drawn out', biome: 'pans', weapons: GUNS,
  setup(m) { onStation(m, 'bustunnel'); m.put('switchyard', 'cp_bustunnel', 80); },
  *play(m, how) {
    if (!how.respawn) guardDown = false; at_(m, 'bustunnel', 14); m.music('pans_explore', 2); const away = through(m, 'switchyard', ['m_tunnel'], -20, TUNNEL, 'Go back in to the tunnel'); if (!how.respawn) m.say('office_tunnel', { delay: 0.8 });
    if (!guardDown) { // Nobody in here but the watch.
      m.music('pans_combat', 1.4); m.wave('sh', 'switchyard', [['drudge', 'switchyard_tunnel_2', { delay: 0.6 }], ['drudge', 'switchyard_tunnel_1', { delay: 4, min: 1 }], ['drudge', 'switchyard_tunnel_3', { delay: 8 }]]); yield* fight(m, 'switchyard', 'Clear the tunnel', ['sh'], m.cleared('sh'), { away }); guardDown = true; m.music('pans_explore', 3); supplies(m, 'switchyard', [['ammo', 1.8, SD, -28.6], ['health', -1.8, SD, -28.6]]); yield 0.6;
    }
    const DIAL = [8.4, SD, -25.6]; m.aim('Read the dial', ['switchyard', DIAL]); const near = m.near('switchyard', DIAL, 2.6); yield* m.until(near, 20); const word = m.say('lark_tunnel', { once: how.respawn }); yield* m.until(() => word.done, 12);
    // Behind that gate are the beds, and the sky.
    yield* goThrough(m, 'switchyard', 'beds', 'Open the gate to the beds', { away, ahead: () => m.biome('station', 0) }); shutUp(m, 'switchyard', 'beds'); m.aim('Go out onto the bank', ['beds', [0, SD, 33]]); yield () => here(m, 'beds') && m.on('beds')() && m.local('beds').z < 35.4; m.aim('', null); yield* m.cine.chargeArrives();
  },
};
