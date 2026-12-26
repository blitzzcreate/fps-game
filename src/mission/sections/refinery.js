// Car four, the brine refinery: the closing shutter, steam, the shotgun, skitters, a bulwark, and then the coupling goes.
// Local z runs from 26 (rear) to -26. The upper catwalk is 3.4 m above the deck.
import { D, beside } from './common.js';

const shutter = (m, open, s) => m._try(() => m.ctx.convoyArt.shutter?.('refinery', 'shutter_1', open, s), 'shutter');
const vents = (m, on) => m._try(() => m.ctx.convoyArt.vents?.setActive?.('refinery', on), 'vents');
/** A weapon the player does not own yet, in an open case at a spot; its front faces the point look [x, z]. Returns the offer, or null if they have it. */
export function gunOffer(m, id, label, platform, at, look) {
  if (m.owned.has(id)) return null; const { ctx } = m, box = m._try(() => m.props.weaponCase(id, platform, at, look), 'weapon case');
  return m.offer({ platform, at, label: `Take the ${label}`, onUse: () => { box?.take(); m.owned.add(id); m._try(() => ctx.weapons.give?.(id, { equip: true })); ctx.events.emit('pickup', { kind: 'weapon', id, label, amount: 1, pos: ctx.convoy.get(platform).toWorld(m._at(at)) }); } });
}

export const refinery = {
  id: 'refinery', chapter: 2, name: 'Brine Refinery', line: 'Car 4', weapons: ['kestrel'],
  setup(m) { m.put('refinery', 'cp_refinery'); m.weather('clear', 0); shutter(m, true, 0); },
  *play(m, how) {
    // The shutter starts down while the player is still in the air. It always stops 1.05 m above the deck, so it can only ever cost time.
    shutter(m, false, 2.4); m.say('pa_shutter', { priority: 'urgent' }); m.say('lark_shutter', { priority: 'urgent' }); m.music('combat', 1); m.aim('Slide under the shutter', ['refinery', [0, D, 19.6]]); m.hints.offer('slide', { seconds: 15, when: () => m.local('refinery').z > 21 && m.on('refinery')() });
    yield m.past('refinery', 21.3); vents(m, true); m.music('explore', 3);
    const gun = gunOffer(m, 'anvil', 'ANVIL shotgun', 'refinery', [4.1, D, 16.95], [2.4, 22]); if (gun) m.aim('Take the shotgun', ['refinery', [4.1, D, 16.95]], { kind: 'take', use: () => gun.use() });
    if (!how.respawn) m.say('foreman_refinery', { delay: 0.8 });
    yield* m.until(() => !gun || gun.done || m.past('refinery', 15)(), 14); m.aim('Fight through the refinery', ['refinery', [0.5, D, -3]], { show: false });
    m.wave('ref_a', 'refinery', [['drudge', 'ref_1'], ['drudge', 'ref_2', { delay: 0.6 }], ['drudge', 'ref_3', { delay: 1.2, min: 1 }]]); m.music('combat', 1.5); m.say('lark_steam', { delay: 1.2 });
    yield () => m.cleared('ref_a', 1)() || m.past('refinery', 4)(); m.wave('ref_a', 'refinery', [['drudge', 'ref_4', { intro: 'climb' }], ['drudge', 'ref_3', { delay: 2, intro: 'climb', min: 2 }]]);
    yield () => (m.cleared('ref_a')() && m.past('refinery', 6)()) || m.past('refinery', -1.4)();
  },
};

export const refineryMid = {
  id: 'refinery_mid', chapter: 2, name: 'Catwalks', weapons: ['kestrel', 'anvil'],
  setup(m) { m.put('refinery', 'cp_refinery_mid'); m.weather('clear', 0); shutter(m, false, 0); vents(m, true); },
  *play(m, how) {
    if (!m.owned.has('anvil')) gunOffer(m, 'anvil', 'ANVIL shotgun', 'refinery', [3.9, D, -3.6], [1.5, -1.5]);
    yield how.fresh ? 0.8 : 1.6; m.say('lark_skitters'); m.music('combat', 1); m.aim('Hold off the skitters');
    m.wave('ref_skit', 'refinery', [['skitter', 'ref_skit_1', { delay: 1.4 }], ['skitter', 'ref_skit_2', { delay: 2.4 }], ['skitter', 'ref_skit_3', { delay: 5, min: 1 }], ['skitter', 'ref_skit_4', { delay: 6.5, min: 1 }], ['skitter', 'ref_skit_1', { delay: 9, min: 2 }]]); m.go(function* () { yield 3; m.hints.offer('switch', { seconds: 5 }); yield 5; m.hints.offer('melee', { seconds: 6 }); });
    yield m.cleared('ref_skit', 0); yield 1.2;
    m.aim('Clear the catwalks', ['refinery', [0, D, -15]], { show: false }); m.wave('ref_b', 'refinery', [['drudge', 'ref_8'], ['drudge', 'ref_7', { delay: 1.6 }], ['drudge', 'ref_5', { delay: 5, intro: 'climb', min: 1 }]]);
    yield m.cleared('ref_b'); yield 0.6;
  },
};

export const refineryBig = {
  id: 'refinery_big', chapter: 2, name: 'Bulwark', weapons: ['kestrel', 'anvil'],
  setup(m) { m.put('refinery', [2.0, D, -5.4]); m.weather('clear', 0); shutter(m, false, 0); vents(m, true); },
  *play(m, how) {
    if (how.fresh) yield 0.9; m.say('lark_bulwark'); m.music('combat_high', 1.5); m.aim('Get behind the bulwark'); m.wave('ref_big', 'refinery', [['bulwark', 'ref_heavy'], ['skitter', 'ref_skit_3', { delay: 14, min: 1 }], ['drudge', 'ref_6', { delay: 7, intro: 'climb', min: 2 }], ['skitter', 'ref_skit_4', { delay: 15, min: 2 }]]); m.go(function* () { yield 3; m.hints.offer('grenade', { seconds: 7 }); });
    yield m.cleared('ref_big'); m.music('explore', 4);
  },
};

export const sever = {
  id: 'sever', chapter: 2, name: 'Coupling', weapons: ['kestrel', 'anvil'],
  setup(m) { m.put('refinery', [2.6, D, -17.2]); m.weather('clear', 0); shutter(m, false, 0); vents(m, true); },
  *play(m, how) {
    const { stage, ctx } = m, R = stage.vehicle('refinery'), gate = -22.2; m.aim('Reach the front of the car', ['refinery', [2, D, -20]], { show: false });
    stage.station('outrider_a', () => ({ x: 30, z: R.base.z - 2 }), { maxSpeed: 16 }); yield how.fresh ? 1 : 2.2;
    yield m.say('foreman_sever'); yield 0.4;
    // Cut loose (the convoy art blows the coupling when it hears about it). The car hardly slows at first, so the gap to the train
    // opens slowly and then very fast.
    ctx.game.slowmo(0.3, 0.55); ctx.cameraRig.shake(0.6); stage.sever(['tail', 'refinery'], { brake: 0.3 }); m._try(() => ctx.convoyArt.couplingBlast?.(), 'coupling blast'); m.music('leap', 0.4);
    yield 1.1; m.say('lark_sever', { priority: 'urgent' });
    m.wave('oa', 'outrider_a', [['drudge', 'e1'], ['drudge', 'e2', { min: 1 }]]); let widen = 0;
    stage.station('outrider_a', () => ({ x: beside(2.2 + widen), z: R.base.z + gate - 1.2 }), { maxSpeed: 14, smooth: 1.2, weave: 0.35 }); yield* m.until(stage.settled('outrider_a', 2.5), 6);
    m.aim('Jump onto the truck beside you', ['outrider_a', 'land'], { kind: 'leap', gap: ['refinery', 'outrider_a'] });
    m.go(function* () { yield 5; m.say('lark_sever_hurry', { priority: 'urgent' }); for (;;) { yield; widen = Math.min(1.7, widen + 0.055 * ctx.time.dt); } });
    // Someone who vaulted across to the crane car early has simply been faster than the script.
    const how2 = yield* m.race({ aboard: m.on('outrider_a'), ahead: m.on('crane'), late: 38 });
    if (how2 === 'late') { stage.drive('outrider_a', 40, -60, { maxSpeed: 20 }); stage.brake(['tail', 'refinery'], 4); m.aim('Too late'); yield 3.5; m.lose('left_behind'); yield 5; }
  },
};
