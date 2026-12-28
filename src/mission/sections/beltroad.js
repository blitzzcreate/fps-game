// The belt road. Local z runs from 36 (door) to -36 (gate). A ledge (level 2), then the long road (level 1) with belt `a` down the middle, an air door at z 12, the crosscut with belt `b` (its breaker on the right, z 3), an air door
// at z -6, the foot of the road with the breaker of `a` (z -24). `r7` leaves the heap that leads up to `bench_by` (level 2), and from there it is down to level 0 and the gate. Nobody passes an air door but on the belt.
import { few, GUNS } from './common.js';
import { climb, crewUnder, fight, goDown, inPit, lv, rideBelt, roofGuide, shutUp, supplies, turnGuide } from './pit.js';

export const beltroad = {
  id: 'beltroad', chapter: 24, name: 'The Belt Road', line: 'Everything they ever sold came out this way', biome: 'pit', weapons: GUNS,
  setup(m) { inPit(m, 'beltroad'); m.put('beltroad', 'cp_beltroad'); },
  *play(m, how) {
    // Whoever jumps on the belt at once is through the air door before the fight is over, and there is no need to go back for it.
    const thru = m.past('beltroad', 11), tags = ['ba', 'bb'], done = (...t) => () => thru() || t.every((x) => m.cleared(x)()); shutUp(m, 'landing', 'beltroad'); m.music('pit_explore', 2); if (!m.spawns.left('ba')) crewUnder(m, 'ba', 'beltroad', 'beltroad_under'); if (!how.respawn) yield* m.cine.district('beltroad', 'THE BELT ROAD', 'Level two. Outgoing');
    if (!how.respawn) m.say('office_pit_beltroad', { delay: 0.3 }); m.aim('Go down to the belt', ['beltroad', [3, lv(1), 26.8]]); yield* m.until(() => thru() || (m.local('beltroad').z < 29.6 && m.ctx.player.body.grounded), 40);
    const drop = 'Bring the roof down on them'; yield* m.race({ gone: done('ba'), down: fight(m, 'beltroad', 'Clear the road', ['ba'], () => m.bay('beltroad', 'r1')?.state === 'down' || done('ba')(), drop), wait: 45 }); m.music('pit_combat', 1.4); if (!done('ba')()) { m.spawns.rouse('ba'); m._try(() => m.ctx.enemies.alert?.(), 'alert'); }
    if (!thru()) m.wave('bb', 'beltroad', [['drudge', 'beltroad_3', { delay: 0.8 }], ['drudge', 'beltroad_4', { delay: 3 }], ['skitter', 'beltroad_drop_1', { delay: 7, intro: 'drop' }], ['skitter', 'beltroad_hatch_2', { delay: 9, min: 1 }], ['drudge', 'beltroad_5', { delay: 12 }], ['lancer', 'beltroad_heavy', { delay: 14, min: 2 }]]);
    yield* fight(m, 'beltroad', 'Clear the road', tags, done(...tags)); for (const t of tags) m.spawns.dismiss(t); m.music('pit_explore', 3);
    if (!thru()) { supplies(m, 'beltroad', 1, [['ammo', 3.4, 27], ['health', 5, 27]]); yield 0.8; } m.say('lark_pit_belt', { priority: 'urgent' });
    yield* rideBelt(m, 'beltroad', 'a', 1, { up: 'Ride the belt through the air door', ride: 'Step off behind the door', over: () => m.on('beltroad')() && m.local('beltroad').z < (m.ctx.player.body.belt ? -7.2 : 11) && m.ctx.player.body.grounded });
  },
};

/** The crosscut has been cleared once: whoever is taken by the breaker beyond the second door goes straight back to the belt. */ let crossDown = false;
export const beltroadMid = {
  id: 'beltroad_mid', chapter: 24, name: 'The crosscut', biome: 'pit', weapons: GUNS,
  setup(m) { inPit(m, 'beltroad'); m.put('beltroad', 'cp_beltroad_mid'); },
  *play(m, how) {
    const thru = m.past('beltroad', -7.2), done = (...t) => () => thru() || t.every((x) => m.cleared(x)()); if (!how.respawn) crossDown = false; m.beltTo('beltroad', 'b', 1); /* it carries salt out until somebody wants it otherwise */ if (how.fresh) yield 0.6;
    if (!crossDown && !thru()) {
      m.music('pit_combat', 1.2); m.wave('bc', 'beltroad', [['drudge', 'beltroad_cross_7', { delay: 0.3 }], ['drudge', 'beltroad_cross_5', { delay: 3 }], ['skitter', 'beltroad_hatch_3', { delay: 8, min: 1 }]]); yield* fight(m, 'beltroad', 'Clear the crosscut', ['bc'], () => thru() || m.cleared('bc', few(m))());
      // They come in on the belt. Turned round, it takes them back to where it ends.
      if (!thru()) {
        m.beltTo('beltroad', 'b', -1); m.wave('bd', 'beltroad', [['drudge', null, { belt: 'b', delay: 1.4 }], ['drudge', null, { belt: 'b', delay: 3.4 }], ['skitter', null, { belt: 'b', delay: 5.6 }], ['drudge', null, { belt: 'b', delay: 7.6, min: 1 }], ['drudge', null, { belt: 'b', delay: 9.8 }], ['skitter', 'beltroad_drop_3', { delay: 14, intro: 'drop', min: 2 }]]);
        m.go(function* () { yield 1.8; m.say('lark_pit_reverse', { priority: 'urgent' }); }, 'reverse'); const turn = m.go(turnGuide(m, 'beltroad', 'b', 'Clear the crosscut', ['bc', 'bd']), 'belt switch'); yield done('bc', 'bd'); turn.cancel(); m.hints.drop('reverse'); m.beltTo('beltroad', 'b', 1);
      }
      // Somebody new, and nearly by itself.
      if (!thru()) { yield 1.2; m.wave('be', 'beltroad', [['shotfirer', 'beltroad_cross_4', { delay: 0.2 }], ['drudge', 'beltroad_cross_1', { delay: 5 }], ['shotfirer', 'beltroad_cross_6', { delay: 10, min: 1 }]]); yield* fight(m, 'beltroad', 'Shoot the shotfirer', ['be'], done('be')); }
      for (const t of ['bc', 'bd', 'be']) m.spawns.dismiss(t); crossDown = true; m.music('pit_explore', 3); if (!thru()) { supplies(m, 'beltroad', 1, [['ammo', -2.6, 0.6], ['health', -3.8, 0.6]]); yield 0.9; }
    } else m.music('pit_explore', 2);
    yield* rideBelt(m, 'beltroad', 'a', 2, { up: 'Ride through the second door', ride: 'Get off before the breaker', over: () => thru() && !m.ctx.player.body.belt && m.ctx.player.body.grounded });
  },
};

/** The first wave at the foot of the road, and both of them, have been fought once: whoever dies after that does not have to do it again. */ let crewDown = false, footDown = false; /** The crew on the lower road has been beaten; what is left there is its guard, which on hard comes alone. */ let lowDown = false;
/** The way over the breaker. */ const OVER = { id: 'r7', drop: 'Bring the roof down under the ledge', up: 'Climb the fall' };
/**
 * Whoever steps on the big belt while it brings robots in is carried back through the air door, and could not come through again as long as it runs that way. So then it is sent forward, they are shown where to get on, and
 * once they are back it goes on as before. Runs `guide` until `done()`.
 */
function* atFoot(m, done, guide) {
  const back = () => m.on('beltroad')() && m.ctx.player.body.grounded && m.local('beltroad').z > -5.8, here = () => m.local('beltroad').z < -7.2 && !m.ctx.player.body.belt && m.ctx.player.body.grounded;
  while (!done()) { const g = m.go(guide(), 'guide'); yield () => done() || back(); g.cancel(); m.hints.drop('reverse'); m.hints.drop('roof'); if (done()) return; const want = m.belt('beltroad', 'a')?.want ?? 1; yield* rideBelt(m, 'beltroad', 'a', 2, { up: 'Ride back through the door', ride: 'Get off before the breaker', over: () => done() || here() }); if (!done()) m.beltTo('beltroad', 'a', want); }
}
export const beltroadBig = {
  id: 'beltroad_big', chapter: 24, name: 'The breaker', biome: 'pit', weapons: GUNS,
  setup(m) { inPit(m, 'beltroad'); m.put('beltroad', 'cp_beltroad_big'); },
  *play(m, how) {
    if (!how.respawn) crewDown = footDown = lowDown = false; if (how.fresh) yield 0.7;
    if (!footDown) {
      if (!crewDown) { m.music('pit_combat', 1.2); m.wave('bf', 'beltroad', [['drudge', 'beltroad_foot_5', { delay: 0.3 }], ['drudge', 'beltroad_foot_2', { delay: 1.6 }], ['stoker', 'beltroad_foot_4', { delay: 6, min: 1 }], ['skitter', 'beltroad_hatch_5', { delay: 9 }]]); yield* atFoot(m, m.cleared('bf', few(m)), () => roofGuide(m, 'beltroad', 'Clear the foot of the road', ['bf'])); crewDown = true; }
      // The big one, the other way round.
      m.music('pit_combat_high', 1.6); m.beltTo('beltroad', 'a', -1); m.wave('bg', 'beltroad', [['drudge', null, { belt: 'a', delay: 1.6 }], ['drudge', null, { belt: 'a', delay: 4 }], ['shotfirer', 'beltroad_foot_1', { delay: 6, min: 1 }], ['drudge', null, { belt: 'a', delay: 8, or: 'beltroad_foot_2' }], ['drudge', 'beltroad_foot_3', { delay: 11 }], ['skitter', null, { belt: 'a', delay: 12, or: 'beltroad_hatch_4' }], ['stoker', null, { belt: 'a', delay: 15, or: 'beltroad_foot_4' }], ['drudge', null, { belt: 'a', delay: 18, min: 2, or: 'beltroad_foot_5' }]]);
      yield* atFoot(m, () => m.cleared('bf')() && m.cleared('bg')(), () => turnGuide(m, 'beltroad', 'a', 'Clear the foot of the road', ['bf', 'bg'])); m.beltTo('beltroad', 'a', 1); footDown = true; m.music('pit_explore', 3); supplies(m, 'beltroad', 1, [['ammo', 8.6, -9.4], ['health', 8.6, -12]]); yield 0.9;
    } else m.music('pit_explore', 2);
    if (!lowDown) crewUnder(m, 'bh', 'beltroad', 'beltroad_under_r8'); yield* climb(m, 'beltroad', 'r7', OVER); const hard = m.spawns.level >= 2, text = 'Clear the lower road', gone = m.cleared('bh');
    if (!lowDown) {
      const drop = 'Bring the roof down on them'; yield* m.race({ gone, down: fight(m, 'beltroad', 'Go down to the gate', ['bh'], () => m.bay('beltroad', 'r8')?.state === 'down' || m.local('beltroad').y < lv(0) + 1 || gone(), drop, OVER), wait: 60 }); m.music('pit_combat', 1.4); if (!gone()) { m.spawns.rouse('bh'); m._try(() => m.ctx.enemies.alert?.(), 'alert'); }
      if (hard) yield* fight(m, 'beltroad', text, ['bh'], gone, undefined, OVER); m.wave('bi', 'beltroad', [['drudge', 'beltroad_big_4', { delay: 1 }], ['drudge', 'beltroad_big_5', { delay: 4 }], ['skitter', 'beltroad_hatch_6', { delay: 7 }]]); yield* fight(m, 'beltroad', text, ['bh', 'bi'], () => gone() && m.cleared('bi', few(m))(), undefined, OVER); lowDown = true; if (hard) { supplies(m, 'beltroad', 0, [['health', -1, -33.6]]); yield 1.5; }
    }
    m.music('pit_combat', 1.4); m.wave('bj', 'beltroad', hard ? [['bulwark', 'beltroad_heavy_2', { delay: 0.6 }]] : [['stoker', 'beltroad_big_3', { delay: 1 }], ['drudge', 'beltroad_big_1', { delay: 5, min: 1 }]]); yield* fight(m, 'beltroad', text, ['bi', 'bj'], () => m.cleared('bi')() && m.cleared('bj')(), undefined, OVER);
    m.music('pit_explore', 3); supplies(m, 'beltroad', 0, [['ammo', 1, -33], ['health', -1, -33]]); yield 0.9; m.say('lark_pit_beltroad_clear'); yield* goDown(m, 'beltroad', 'rooms', 'Go on down', () => crewUnder(m, 'ra', 'rooms', 'rooms_under'), OVER);
  },
};
