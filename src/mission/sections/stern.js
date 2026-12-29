// The freight mouth, under the tail. Local z runs from 24 to -24 (gate). The stage with the skiff on its right (z 16), a bridge 4 m wide in the lane of cell `s1`, a porch in the lane of `s2`, and `s2` itself in the way of the gate.
import { GUNS } from './common.js';
import { crewIn, fight, gift, goThrough, inShip, lv, pass, supplies } from './ship.js';

/** The crew on the bridge, and the one after it: whoever dies after that does not do it again. */ let crewDown = false;
export const stern = {
  id: 'stern', chapter: 27, name: 'The freight mouth', line: 'Visitors are asked to hold the rail', biome: 'air', weapons: GUNS,
  setup(m) { inShip(m, 'stern', { lie: 'stage' }); m.put('stern', 'cp_stern'); },
  *play(m, how) {
    if (!how.respawn) crewDown = false; m.music('air_explore', 2); m.townLights(0.15, 20); if (!crewDown && !m.spawns.left('sa')) crewIn(m, 'sa', 'stern', 'stern_lane'); if (!how.respawn) { m.ctx.ui?.caption?.('THE FREIGHT MOUTH', 'Total loss department. Deliveries only', 3.4, true); }
    // One panel, and four of them in front of the valve.
    const over = m.past('stern', -7); if (!crewDown) {
      m.aim('Look along the bridge', ['stern', [0, lv(0), 14]]); if (!how.respawn) m.say('lark_stern_cell', { priority: 'urgent', delay: 0.4 }); yield* gift(m, 'stern', 's1', 'sa', 'Shoot the amber panel', { over }); m.music('air_combat', 1.4); yield* fight(m, 'stern', 'Clear the bridge', ['sa'], m.cleared('sa')); crewDown = true;
    }
    if (!how.respawn) m.say('office_stern', { delay: 0.6, wait: 40 }); m.music('air_combat', 1.4); m.wave('sb', 'stern', [['drudge', 'stern_5', { delay: 0.8 }], ['drudge', 'stern_7', { delay: 2.4 }], ['skitter', 'stern_hatch_3', { delay: 6 }], ['drudge', 'stern_6', { delay: 9, min: 1 }], ['wasp', 'stern_air_3', { delay: 12, min: 1 }], ['skitter', 'stern_hatch_1', { delay: 14, min: 2 }]]);
    yield* fight(m, 'stern', 'Hold the stage', ['sb'], m.cleared('sb')); m.music('air_explore', 3); supplies(m, 'stern', 0, [['ammo', -1.6, 13], ['health', 1.6, 13]]); yield 0.9; m.aim('Go to the bridge', ['stern', 'cp_stern_mid']); yield m.past('stern', 12.4);
  },
};

/** The crew on the porch, and whoever came after it. */ let firstDown = false, porchDown = false;
export const sternMid = {
  id: 'stern_mid', chapter: 27, name: 'The porch', biome: 'air', weapons: GUNS,
  setup(m) { inShip(m, 'stern', { lie: 'stage' }); m.put('stern', 'cp_stern_mid'); },
  *play(m, how) {
    if (!how.respawn) firstDown = porchDown = false; if (how.fresh) yield 0.7;
    if (!porchDown) {
      // The next crew stands in front of the valve of the cell that is in the way: one shot does both.
      if (!firstDown) crewIn(m, 'sc', 'stern', 'stern_porch', { unseen: 4 }); if (!how.respawn || !m.dialogue.heard.has('lark_stern_slack')) m.say('lark_stern_slack', { delay: 0.6 }); if (!firstDown) yield* gift(m, 'stern', 's2', 'sc', 'Shoot the amber panel'); m.music('air_combat', 1.4); if (m.spawns.level >= 2) yield* fight(m, 'stern', 'Clear the porch', ['sc'], m.cleared('sc')); /* on hard one after the other, and only once */ firstDown = firstDown || m.cleared('sc')();
      m.wave('sd', 'stern', [['drudge', 'stern_heavy_2', { delay: 1.4 }], ['skitter', 'stern_hatch_4', { delay: 4 }], ['stoker', 'stern_drop_4', { delay: 9, intro: 'drop', min: 2 }], ['drudge', 'stern_porch_3', { delay: 11, min: 1 }], ['skitter', 'stern_drop_3', { delay: 13, intro: 'drop', min: 1 }], ['lancer', 'stern_heavy', { delay: 15, min: 2 }]]);
      yield* fight(m, 'stern', 'Clear the porch', ['sc', 'sd'], () => m.cleared('sc')() && m.cleared('sd')()); porchDown = true; m.music('air_explore', 3); supplies(m, 'stern', 0, [['ammo', -1.4, -9], ['health', 1.4, -9]]); yield 0.8;
    } else m.music('air_explore', 2);
    const under = () => pass(m, 'stern', 's2', { vent: 'Let the gas out of the cell', go: 'Walk under it', to: [0, lv(0), -22.2], over: m.past('stern', -21.5) }); yield* under();
    /* Whoever turns round once more finds it full again. */ yield* goThrough(m, 'stern', 'keel', 'Go into the keel', { away: { is: () => m.on('stern')() && m.local('stern').z > -17.7, back: under }, ahead: () => crewIn(m, 'ka', 'keel', 'keel_lane') });
  },
};
