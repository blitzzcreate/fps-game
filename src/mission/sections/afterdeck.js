// The after deck, and the bridge that leads there: the empty mooring, the skiff, the ship. Three lessons, each a place where the old way is the long one: a crew behind a coaming that a shot has to go round (bend), a crew between a coil and its crate (fly), a locked gate in a deckhouse whose wall is plating (walk).
// Local z runs from 32 (the stern, one is put down at 29.6) to -32 (gate, x 0). The coaming at z 12, x -7..5.4, with coil a_bend at the far end behind it; the lane of a_fly along z -5; the deckhouse from z -18 to -24, 4.4 m high (a_walk, plating a_wall x -4..4; rungs at x 13; stairs down in front at x -14.4).
import { Vector3 } from 'three';
import { makePath } from '../../core/magnet.js';
import { GUNS } from './common.js';
import { aid, aimPlate, at, crewIn, fight, further, gift, goThrough, hush, inSight, LD, noPlate, onFoot, onShip, ripe, shutUp, spread, strikesMe, supplies, walk } from './lodestar.js';

const ROOF = LD + 4.4, DECK = 'afterdeck';
/** Where one sees each plate from, clear of every lane. */ export const FROM = { a_bend: [8.4, LD, 19.4], a_fly: [7.6, LD, 5], a_walk: [2.4, LD, -11.6] };
/** The bridge from nowhere: the second campaign begins with it. No place to come back to: whoever leaves here starts on the stern. */
export const buoy = {
  id: 'buoy', chapter: 47, save: false, saveAs: 'afterdeck', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'afterdeck'); m.put(DECK, 'afterdeck_start'); },
  *play(m) { m.aim('', null); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); yield* m.cine.buoy(); },
};

const _d = new Vector3(), _e = new Vector3(), _o = new Vector3(), _path = makePath();
/** Where to point the gun so that the shot goes round the corner to them: a point (local) at the end of the coaming, or null. Asks the same question as the shot itself; while the coil has them flat against it, and eats what comes too near, the way that ends nearest to one of them. */
const round = (m, tag) => {
  const { ctx } = m, P = ctx.convoy.get(DECK), eye = _o.copy(ctx.player.eyePos), foes = (ctx.enemies.alive ?? []).filter((e) => e.tag === tag && e.target?.aimPoint).map((e) => e.target.aimPoint(new Vector3())); if (!foes.length || P.toLocal(eye, new Vector3()).z < 12.6) return null; let best = null, bs = 6;
  for (let i = 0; i <= 28; i++) { const to = P.toWorld(_e.set(4 + i * 0.3, LD + 1.2, 12), _e); _d.subVectors(to, eye).normalize(); const h = ctx.combat.raycastTargets?.(eye, _d, 60, { team: 'player' }); if (h?.bent && h.target?.team === 'enemy') return P.toLocal(to.clone(), new Vector3()); const w = ctx.physics.magnet.bend(eye, _d, 40, _path); if (!w.bent || w.points[1] === undefined || ctx.physics.raycast(eye, _d, eye.distanceTo(to) + 0.6, { solidOnly: true, salt: false })) continue; for (let k = 1; k < w.n; k++) for (const f of foes) { const d = f.distanceTo(w.points[k]); if (d < bs) { bs = d; best = P.toLocal(to.clone(), new Vector3()); } } } return best;
};
/** The first lesson: switch the coil on, then shoot past the end of the coaming. Ends when they are gone or the player has gone round by themselves. */
function* bend(m, tag, over) {
  const gone = m.cleared(tag), coil = () => m.coil(DECK, 'a_bend')?.state, what = () => (coil() === 'on' ? 'round' : coil() === 'warn' ? 'warn' : ripe(m, DECK, 'a_bend') ? (strikesMe(m, DECK, 'a_bend') ? 'aside' : inSight(m, DECK, 'coil', 'a_bend') ? 'shoot' : 'near') : 'wait');
  yield* m.race({ gone, over, late: 120, guide: (function* () {
    for (;;) {
      const w = what(); if (w === 'warn') { yield () => what() !== w; continue; } if (w === 'shoot') aimPlate(m, DECK, 'coil', 'a_bend', 'Shoot the round plate'); else { noPlate(m); if (w === 'round') { const q = round(m, tag); m.aim('Shoot past the end of the coaming', [DECK, q ? q.toArray() : [6.4, LD + 1.5, 12]], { kind: 'mark', label: 'Past here' }); m.hints.offer('bend', { seconds: 6 }); } else m.aim(w === 'aside' ? 'Get out of the lane' : w === 'near' ? 'Shoot the round plate' : 'Wait for the coil, or go round', [DECK, w === 'wait' ? 'way_bend' : FROM.a_bend]); }
      const end = m.now + 0.6; yield () => what() !== w || (w === 'round' && m.now > end);
    }
  })() }); noPlate(m); m.hints.drop('bend');
  if (!gone()) { m.spawns.rouse(tag); m._try(() => m.ctx.enemies.alert?.(), 'alert'); }
}

let bendDown = false, flyDown = false, farDown = false;
export const afterdeck = {
  id: 'afterdeck', chapter: 47, name: 'The After Deck', line: 'Whatever is not held is lost', biome: 'sea', weapons: GUNS,
  setup(m, how) { onShip(m, 'afterdeck'); if (how.respawn && bendDown) m.put(DECK, 'way_bend'); else m.put(DECK, how.respawn ? 'cp_afterdeck' : 'afterdeck_start'); },
  *play(m, how) {
    if (!how.respawn) bendDown = flyDown = farDown = false; m.ctx.player.heal?.(100, 'story'); m.music('lodestar_explore', 3); further(m, 'afterdeck'); aid(m, how, DECK, ...(bendDown ? [10.6, LD, 12.6] : [2, LD, 26])); const past = at(m, DECK, (l) => l.z < 10.4), over = at(m, DECK, (l) => l.z < -9);
    if (!how.respawn) { m.ctx.ui?.caption?.('THE AFTER DECK', 'Nine miles out. Early', 3.4, true); m.say('lark_after', { delay: 0.6 }); }
    if (!bendDown) {
      m.wave('ab', DECK, [1, 2, 3].map((i) => ['drudge', `afterdeck_bend_${i}`, { ry: 0, doze: 'deep' }])); m.aim('Go forward', [DECK, FROM.a_bend]); const seen = m.now + (how.respawn ? 1 : 9); yield () => past() || at(m, DECK, (l) => l.z < 22.6)() || m.now > seen; if (!past()) yield* m.until(() => !m.dialogue.busy, 7); /* she finishes what she is saying, but nobody waits long for that */
      const word = m.say('lark_after_bend', { priority: 'urgent', once: how.respawn }), bent = m.stats.bent; m.go(function* () { yield () => m.stats.bent > bent || m.cleared('ab')(); hush(word); }, 'they have seen'); yield* bend(m, 'ab', past); if (!m.cleared('ab')()) { m.music('lodestar_combat', 1.4); yield* fight(m, DECK, 'Clear the after deck', ['ab'], m.cleared('ab'), { skip: ['a_fly', 'a_walk'] }); } bendDown = true; m.music('lodestar_explore', 3); supplies(m, DECK, [['ammo', 9.6, LD, 12.6]]); yield 0.6;
    }
    if (!flyDown) {
      yield* m.until(() => m.coil(DECK, 'a_bend')?.state !== 'on', 7); /* its reach goes as far as their lane, and it would have them out of it */ crewIn(m, 'af', DECK, 'afterdeck_fly', { unseen: 5 }); yield* m.until(() => !m.dialogue.busy, 5); const word = m.say('lark_after_scrap', { priority: 'urgent', once: how.respawn }); yield* gift(m, DECK, 'a_fly', 'af', 'Shoot the round plate', { over, from: FROM.a_fly, wait: 75 }); hush(word); flyDown = true;
      if (m.coil(DECK, 'a_fly')?.state === 'on') m.say('lark_after_cut', { once: true, delay: 0.4 });
    }
    if (!farDown) { // From in front and from the left: whoever has come round the right end of the coaming keeps their back free, and the lane is open again by then.
      m.music('lodestar_combat', 1.4); m.wave('ac', DECK, spread(m, 1.5, [['drudge', 'afterdeck_far_1', { delay: 0.6 }], ['drudge', 'afterdeck_far_4', { delay: 1.6 }], ['skitter', 'afterdeck_hatch_4', { delay: 5 }], ['drudge', 'afterdeck_far_3', { delay: 8, min: 1 }], ['drudge', 'afterdeck_fly_2', { delay: 12 }], ['skitter', 'afterdeck_hatch_5', { delay: 15, min: 1 }], ['stoker', 'afterdeck_heavy', { delay: 18, min: 2 }]]));
      m.go(function* () { yield () => m.coil(DECK, 'a_fly')?.state === 'on'; m.say('lark_after_cut', { once: true, delay: 0.8 }); }, 'the square one'); yield* fight(m, DECK, 'Clear the after deck', ['af', 'ac'], () => (m.cleared('af')() && m.cleared('ac')()) || over()); farDown = true; m.music('lodestar_explore', 3); supplies(m, DECK, [['ammo', 1.4, LD, -9.4], ['health', -3.4, LD, -9.4]]); yield 0.6;
    }
    yield* onFoot(m, DECK, 'Go on to the deckhouse', 'cp_afterdeck_mid', over);
  },
};

let gateDown = false;
export const afterdeckMid = {
  id: 'afterdeck_mid', chapter: 47, name: 'The deckhouse', biome: 'sea', weapons: GUNS,
  setup(m) { onShip(m, 'afterdeck_mid'); m.put(DECK, 'cp_afterdeck_mid'); },
  *play(m, how) {
    if (!how.respawn) gateDown = false; m.spawns.dismiss('af'); m.spawns.dismiss('ac'); further(m, 'afterdeck_mid'); aid(m, how, DECK, 2, LD, -12.6); m.music('lodestar_explore', 2); if (how.fresh) yield 0.7; const over = at(m, DECK, (l) => l.z < -18.2);
    const word = m.say('lark_after_walk', { priority: 'urgent', once: how.respawn }); yield* walk(m, DECK, 'a_walk', { shoot: 'Shoot the round plate', go: 'Walk up the wall', foot: 'way_wall', to: [0, ROOF, -18.4], over, from: FROM.a_walk }); hush(word);
    if (!gateDown) { // Down on the deck in front, and the player over them on the roof of the deckhouse. (She says what is on her list first: nobody has looked up yet.)
      if (!how.respawn) m.say('office_after', { delay: 0.6, wait: 30 }); m.wave('ag', DECK, spread(m, 1.5, [['drudge', 'afterdeck_gate_1', { ry: 180, doze: true }], ['drudge', 'afterdeck_gate_2', { ry: 180, doze: true }], ['drudge', 'afterdeck_gate_4', { ry: 180, doze: true, min: 1 }]])); m.aim('Go on over the roof', [DECK, 'way_roof']); yield* m.until(() => m.spawns.left('ag') < 2 || at(m, DECK, (l) => l.z < -20)() || (m.ctx.enemies.alive ?? []).some((e) => e.tag === 'ag' && e.aware), 9);
      m._try(() => m.ctx.enemies.alert?.(), 'alert'); m.music('lodestar_combat', 1.4); m.wave('ah', DECK, spread(m, 1.5, [['drudge', 'afterdeck_gate_3', { delay: 2 }], ['skitter', 'afterdeck_hatch_7', { delay: 6 }], ['stoker', 'afterdeck_gate_6', { delay: 10, min: 1 }], ['drudge', 'afterdeck_gate_5', { delay: 14, min: 2 }]]));
      yield* fight(m, DECK, 'Clear the way to the gate', ['ag', 'ah'], () => m.cleared('ag')() && m.cleared('ah')(), { skip: ['a_bend', 'a_fly', 'a_walk'] }); gateDown = true; m.music('lodestar_explore', 3); supplies(m, DECK, [['ammo', 1.8, LD, -28.4], ['health', -1.8, LD, -28.4]]); yield 0.6;
    }
    m.say('lark_after_clear', { once: how.respawn }); yield* goThrough(m, DECK, 'wreckhold', 'Go into the hold'); shutUp(m, DECK, 'wreckhold');
  },
};
