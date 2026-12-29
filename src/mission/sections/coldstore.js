// The cold store, roofed and dark. Local z runs from 36 (the foot of the slip, x 14) to -36 (gate, x 0). Aisles of glaze between stacks of blocks with gritted ways (`way_1` z 19..22, one down either side); the door at x 19, z 7.7 to the blast tunnel (ice on the near side, grit on the far one), out of it at x -19;
// the sump room, a floor of ice of 28 x 17 m over four metres of water with two hoppers and four cold plates; the door at x 20, z -25.7 to the passage of the engine house with the compressors behind glass and the cold dial.
import { few, GUNS } from './common.js';
import { at, COLD, crewIn, fight, gift, goThrough, here, onWorks, shutUp, spread, supplies, throughDoor, WD } from './icework.js';

/** The grade of the store: the weather does not know that there is a roof. */ const dark = (m, s = 1.5) => m.grade('coldroom', s);
let aisleDown = false, sealerDown = false;
export const coldstore = {
  id: 'coldstore', chapter: 37, name: 'The Cold Store', line: 'Kept as found', biome: 'mole', weapons: GUNS,
  setup(m) { onWorks(m, 'coldstore', { indoors: true }); m.put('coldstore', 'cp_coldstore'); },
  *play(m, how) {
    if (!how.respawn) aisleDown = sealerDown = false; shutUp(m, 'tankroom', 'coldstore'); dark(m); m.music('mole_explore', 2); m.chill(COLD.coldstore, 25); if (!how.respawn) { m.ctx.ui?.caption?.('THE COLD STORE', 'Shut the door behind you', 3.4, true); m.say('trustee_store', { delay: 0.4 }); m.say('lark_store', { delay: 1, wait: 40 }); }
    const text = 'Clear the aisles';
    if (!aisleDown) {
      m.aim(text); if (how.fresh) yield 0.8; m.music('mole_combat', 1.4); m.wave('ca', 'coldstore', spread(m, 1.8, [['drudge', 'coldstore_8', { delay: 0.8 }], ['packer', 'coldstore_skate_2', { delay: 3 }], ['drudge', 'coldstore_7', { delay: 5 }], ['packer', 'coldstore_skate_1', { delay: 9, min: 1 }], ['skitter', 'coldstore_hatch_3', { delay: 11 }], ['drudge', 'coldstore_4', { delay: 13, min: 2 }]]));
      yield* fight(m, 'coldstore', text, ['ca'], m.cleared('ca')); aisleDown = true; supplies(m, 'coldstore', [['ammo', 13.4, WD, 21.4], ['health', 12, WD, 21.4]]); yield 0.8;
    }
    if (!sealerDown) { // Somebody new, and nearly by itself. It comes along the gritted way.
      m.music('mole_combat_high', 1.4); m.go(function* () { yield () => (m.ctx.enemies.alive ?? []).some((e) => e.type === 'sealer'); m.hints.offer('coat', { seconds: 9 }); }, 'coat hint'); m.wave('cs', 'coldstore', [['sealer', 'coldstore_heavy', { delay: 0.6 }]]); m.wave('cb', 'coldstore', [['drudge', 'coldstore_12', { delay: 11, min: 1 }], ['packer', 'coldstore_skate_4', { delay: 15, min: 2 }]]);
      yield* fight(m, 'coldstore', 'Get the sealer onto the grit', ['cs', 'cb'], m.cleared('cs')); yield* fight(m, 'coldstore', text, ['cb'], m.cleared('cb')); sealerDown = true; m.hints.drop('coat'); m.music('mole_explore', 3); supplies(m, 'coldstore', [['ammo', 22, WD, 17.6]]); yield 0.8;
    }
    m.aim('Go on to the blast tunnel', ['coldstore', 'cp_coldstore_mid']); yield () => m.near('coldstore', 'cp_coldstore_mid', 2.8)();
  },
};

/** In the sump room or past it. */ const beyond = (m) => at(m, 'coldstore', (l) => l.z < 0.6);
let tunnelDown = false;
export const coldstoreMid = {
  id: 'coldstore_mid', chapter: 37, name: 'The blast tunnel', biome: 'mole', weapons: GUNS,
  setup(m) { onWorks(m, 'coldstore', { indoors: true }); m.put('coldstore', 'cp_coldstore_mid'); },
  *play(m, how) {
    if (!how.respawn) tunnelDown = false; dark(m); m.music('mole_explore', 2); if (how.fresh) yield 0.7; m.say('lark_store_tunnel', { once: how.respawn }); const over = beyond(m), inside = at(m, 'coldstore', (l) => l.z < 7.2 && l.z > 1);
    /** Behind the door again: it stands open, so there is only the marker. */ const away = { is: () => here(m, 'coldstore') && m.ctx.player.body.grounded && m.local('coldstore').z > 8.2, back: function* () { m.aim('Go into the tunnel', ['coldstore', [18, WD, 3]]); yield () => m.local('coldstore').z < 7; } };
    if (!inside() && !over()) yield* throughDoor(m, 'coldstore', 'door_tunnel', 'way_tunnel', 'Open the tunnel', [18, WD, 3], () => inside() || over()); m.door('coldstore', 'door_tunnel', true, 1);
    if (!tunnelDown) {
      m.music('mole_combat', 1.4); m.wave('cc', 'coldstore', spread(m, 1.8, [['drudge', 'coldstore_tunnel_1', { delay: 0.2 }], ['packer', 'coldstore_skate_5', { delay: 1.2 }], ['drudge', 'coldstore_tunnel_2', { delay: 3 }], ['drudge', 'coldstore_tunnel_3', { delay: 6 }], ['packer', 'coldstore_skate_5', { delay: 9, min: 1 }], ['stoker', 'coldstore_tunnel_2', { delay: 13, min: 2 }]]));
      yield* fight(m, 'coldstore', 'Clear the tunnel', ['cc'], () => m.cleared('cc')() || over(), { away }); m.spawns.dismiss('cc'); tunnelDown = true; m.music('mole_explore', 3); supplies(m, 'coldstore', [['ammo', -20.2, WD, 3]]);
    }
    if (!over()) { if (!m.spawns.left('cd')) sumpCrew(m); m.aim('Go through the tunnel', ['coldstore', 'cp_coldstore_big']); yield over; }
  },
};

/** The crew on the floor of the sump, under the near hopper. Nobody in the tunnel can see them come. */ const sumpCrew = (m) => crewIn(m, 'cd', 'coldstore', 'coldstore_sheet');
let crewDown = false, floorDown = false, lastDown = false;
export const coldstoreBig = {
  id: 'coldstore_big', chapter: 37, name: 'The sump room', biome: 'mole', weapons: GUNS,
  setup(m, how) { onWorks(m, 'coldstore', { indoors: true }); if (!how.respawn || !crewDown) sumpCrew(m); m.put('coldstore', 'cp_coldstore_big'); },
  *play(m, how) {
    if (!how.respawn) crewDown = floorDown = lastDown = false; dark(m); if (how.fresh) yield 0.7; const text = 'Clear the sump room', o = { salt: 'Open the ice under them', cold: 'Shut the lid' }, over = at(m, 'coldstore', (l) => l.z < -26.4);
    /** Back in the tunnel or the aisles, by whatever way. */ const away = { is: () => here(m, 'coldstore') && m.ctx.player.body.grounded && m.local('coldstore').z > 1.4, back: function* () { m.door('coldstore', 'door_tunnel', true, 0.8); m.aim('Go back to the sump room', ['coldstore', 'cp_coldstore_big']); yield beyond(m); } };
    if (!crewDown) {
      m.music('mole_explore', 2); m.say('lark_store_sump', { priority: 'urgent', once: how.respawn }); if (!m.spawns.left('cd')) sumpCrew(m); yield* gift(m, 'coldstore', 'salt', 's_k1', 'cd', 'Shoot the square plate', { from: [-8.6, WD, -1.6], wait: 40 });
      m.music('mole_combat', 1.4); m.wave('ce', 'coldstore', spread(m, 1.8, [['drudge', 'coldstore_sheet_5', { delay: 0.6 }], ['drudge', 'coldstore_big_2', { delay: 3 }], ['packer', 'coldstore_skate_7', { delay: 7 }], ['drudge', 'coldstore_big_6', { delay: 12 }], ['packer', 'coldstore_skate_6', { delay: 16, min: 2 }], ['skitter', 'coldstore_hatch_4', { delay: 19 }]])); yield* fight(m, 'coldstore', text, ['cd', 'ce'], () => m.cleared('cd')() && m.cleared('ce', few(m))(), { ...o, away }); crewDown = true; supplies(m, 'coldstore', [['ammo', -17.6, WD, -5.6], ['health', -16.4, WD, -5.6]]);
    }
    if (!floorDown) {
      if (!how.respawn) m.say('office_store', { delay: 5, wait: 40, priority: 'banter' });
      m.music('mole_combat_high', 1.6); m.wave('cf', 'coldstore', spread(m, 1.8, [['drudge', 'coldstore_big_4', { delay: 0.6 }], ['packer', 'coldstore_skate_7', { delay: 5 }], ['sealer', 'coldstore_heavy_3', { delay: 10 }], ['drudge', 'coldstore_sheet_9', { delay: 17 }], ['skitter', 'coldstore_drop_2', { delay: 21, intro: 'drop' }]])); yield* fight(m, 'coldstore', text, ['ce', 'cf'], () => m.cleared('ce')() && m.cleared('cf', few(m))(), { ...o, away }); floorDown = true; supplies(m, 'coldstore', [['ammo', -17.6, WD, -5.6], ['health', 17.4, WD, -5.6]]);
    }
    if (!lastDown) {
      m.music('mole_combat_high', 1.6); m.wave('cg', 'coldstore', spread(m, 1.8, [['packer', 'coldstore_skate_6', { delay: 0.6 }], ['drudge', 'coldstore_big_7', { delay: 4 }], ['packer', 'coldstore_skate_8', { delay: 9 }], ['sealer', 'coldstore_heavy_2', { delay: 15 }], ['drudge', 'coldstore_big_10', { delay: 23 }]])); yield* fight(m, 'coldstore', text, ['cf', 'cg'], () => m.cleared('cf')() && m.cleared('cg')(), { ...o, away }); lastDown = true; m.music('mole_explore', 3); supplies(m, 'coldstore', [['ammo', 18, WD, -22.6], ['health', 19.4, WD, -22.6]]); yield 0.8;
    }
    m.compressors(true); m.say('lark_store_clear', { once: how.respawn }); yield* throughDoor(m, 'coldstore', 'door_plant', 'way_plant', 'Go through to the engines', 'cp_plant', over);
  },
};

let plantDown = false;
export const plant = {
  id: 'plant', chapter: 37, name: 'The engine house', line: 'Two compressors, in work', biome: 'mole', weapons: GUNS,
  setup(m) { onWorks(m, 'plant', { indoors: true }); m.put('coldstore', 'cp_plant', 60); },
  *play(m, how) {
    if (!how.respawn) plantDown = false; dark(m); m.compressors(true); m.chill(COLD.plant, 14); if (!how.respawn) m.say('office_plant', { delay: 0.8 }); /* nobody follows them in here */ m.go(function* () { yield () => m.local('coldstore').z < -28; m.door('coldstore', 'door_plant', false, 1.4); }, 'door behind');
    if (!plantDown) {
      /* the door shuts behind them, and what lies in the sump room stays there */ supplies(m, 'coldstore', [['health', 21.6, WD, -31.6]]);
      m.music('mole_combat', 1.4); /* no sealer: there is no salt in here */ m.wave('ch', 'coldstore', spread(m, 1.5, [['drudge', 'coldstore_plant_4', { delay: 0.8 }], ['drudge', 'coldstore_plant_1', { delay: 5 }], ['drudge', 'coldstore_plant_3', { delay: 10 }], ['stoker', 'coldstore_heavy_4', { delay: 15, min: 1 }], ['drudge', 'coldstore_plant_4', { delay: 20, min: 2 }]]));
      yield* fight(m, 'coldstore', 'Clear the engine house', ['ch'], m.cleared('ch')); plantDown = true; m.music('mole_explore', 3); supplies(m, 'coldstore', [['ammo', 9.6, WD, -33.6], ['health', 11, WD, -33.6], ['ammo', 12.4, WD, -33.6]]); yield 0.8;
    } else m.music('mole_explore', 2);
    const word = m.say('lark_plant', { once: how.respawn }); m.aim('Read the dial', ['coldstore', [6.2, WD, -33.4]]); yield* m.until(() => word.done || m.near('coldstore', [6.2, WD, -33.4], 2.4)(), 14);
    // Behind that door is the pond, and daylight.
    yield* goThrough(m, 'coldstore', 'pond', 'Open the door to the pond', { ahead: () => { m.biome('pond', 0); m.weather('frost', 0); } }); shutUp(m, 'coldstore', 'pond'); m.aim('Go out onto the bank', ['pond', [0, WD, 33.4]]); yield () => here(m, 'pond') && m.on('pond')() && m.local('pond').z < 36.4; m.aim('', null); yield* m.cine.trusteeArrives();
  },
};
