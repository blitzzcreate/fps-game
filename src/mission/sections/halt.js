// Basin Nine. Breakfast, the announcement, and the market street: nobody about, then one crew that stands exactly where it should not, then a street
// that ends at a barricade with a ropeway over it. Local z runs from 28 (rear wall) to -28 (gate). Line `a` runs up the right side at x = 3.7: level with the
// roof of house_r1 at z 8 to 2, over the alley and the barricade (z -11 to -12.6), level with the roof of house_r2 from z = -20 on.
import { DOWN, GUNS, onTown, onYard, overhead, passOn, plateOf, rideAcross, TD } from './common.js';
import { AT_CONSOLE } from './dispatch.js';

export const breakfast = {
  // Not a place to start from: the Matins is in the sand, and whoever leaves here goes on in the town.
  id: 'breakfast', save: false, saveAs: 'halt', biome: 'yard', weapons: GUNS,
  setup(m) { onYard(m); m._try(() => m.ctx.dispatch?.wreck?.(), 'wreck'); m.put('tower', AT_CONSOLE); },
  *play(m) { m.aim('', null); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); m.music('dawn', 4); yield* m.cine.breakfast(); },
};

/** The spot in the dead end under the cable, and the crew that has been told to stand there. */
const UNDER = [3.2, TD, -4.4];
const crew = (m) => m.wave('hb', 'halt', [1, 2, 3, 4].map((i) => ['drudge', `halt_under_${i}`, { ry: DOWN.ahead, doze: 'deep', unseen: 7, min: i === 4 ? 1 : 0 }]));

export const halt = {
  id: 'halt', chapter: 15, name: 'Basin Nine', line: 'The town at the end of the line', biome: 'town', weapons: GUNS,
  setup(m) { onTown(m, 'halt'); m.put('halt', 'cp_halt'); },
  *play(m, how) {
    const { ctx } = m, P = ctx.convoy.get('halt'); ctx.player.heal?.(100, 'story'); m.pressure(0.18, 20); m.music('curfew', 3);
    // Shutters down, stalls standing as they were left. It is quiet for as long as it takes to notice that it is.
    m.aim('Walk up the market street', ['halt', [-1.6, TD, 14.6]]); yield* m.until(m.past('halt', 19.6), 40); if (!how.respawn) { m.say('office_halt', { delay: 0.6 }); yield 6.5; } yield* m.until(m.past('halt', 16.4), 30);
    m.wave('ha', 'halt', [['drudge', 'halt_3'], ['drudge', 'halt_4', { delay: 1.4 }], ['drudge', 'halt_7', { delay: 5, min: 1 }], ['skitter', 'halt_wall_3', { delay: 9 }], ['drudge', 'halt_wall_2', { delay: 11, intro: 'climb', min: 2 }]]);
    m.music('town_combat', 1.6); m.aim('Clear the market'); yield m.cleared('ha'); m.music('town_explore', 3); yield 0.8;
    // The first load. A bucket waits over their heads for as long as it takes; whoever would rather shoot them may.
    // They are told to wait there while the first bucket is already on its way, so that everything is in one picture the first time one looks up the street.
    // Whoever jumped on an earlier bucket is over the barricade already, and there is no way back: then the crew is left out.
    const all = m.cleared('hb'), over = m.past('halt', -12.8), gone = () => all() || over(), here = () => (ctx.enemies.count('hb') || 0) > 0, at = P.toWorld(m._at(UNDER)); crew(m); m.aim('Go on up the street', ['halt', [-0.6, TD, 9]]); const wait = m.go(function* () { for (let i = 0; i < 3 && !gone(); i++) { yield* overhead(m, 'halt', 'a', at, { seconds: 28, until: gone }); yield* m.until(gone, 2.6); } }, 'bucket');
    yield () => here() || gone(); m.say('lark_buckets', { priority: 'urgent' });
    const show = m.go(function* () { for (;;) { const b = m.buckets('halt', 'a').find((x) => x.full && x.state === 'riding' && Math.hypot(x.pos.x - at.x, x.pos.z - at.z) < 5); if (b) { m.aim('Drop a bucket on them', ['halt', UNDER], { kind: 'mark', label: 'Release plate', track: plateOf(b, P) }); m.hints.offer('drop', { seconds: 25 }); yield () => !b.full || b.state !== 'riding'; } m.aim('Drop a bucket on them'); yield 0.1; } }, 'plate');
    yield wait;
    show.cancel(); m.hints.drop('drop'); if (!gone()) { m.music('town_combat', 1.4); m.spawns.rouse('hb'); m._try(() => ctx.enemies.alert?.(), 'alert'); m.aim('Clear the street'); yield gone; } if (!all()) m.spawns.dismiss('hb'); m.aim(''); yield 1.6;
    // The street is a dead end. The way on goes past overhead every four seconds.
    m.music('town_explore', 3); m.say('lark_ropeway'); yield* rideAcross(m, 'halt', 'a', 1, { up: 'Get up on the roof and step onto a bucket', ride: 'Ride over the barricade', over });
  },
};

export const haltMid = {
  id: 'halt_mid', chapter: 15, name: 'Over the barricade', biome: 'town', weapons: GUNS,
  setup(m) { onTown(m, 'halt', { pressure: 0.18 }); m.put('halt', 'cp_halt_mid'); },
  *play(m, how) {
    // From the bucket or the roof, with the high ground for once and a load of salt passing every four seconds.
    if (how.fresh) yield 0.8; m.music('town_combat', 1.2); m.aim('Clear the way to the gate');
    // Two at a time: there is a kerb to crouch behind up here and nothing else.
    m.wave('hc', 'halt', [['drudge', 'halt_9'], ['drudge', 'halt_10', { delay: 5, min: 1 }], ['skitter', 'halt_wall_1', { delay: 9 }]]); yield* m.until(m.cleared('hc', 1), 45);
    m.wave('hc', 'halt', [['drudge', 'halt_11', { delay: 0.6 }], ['drudge', 'halt_12', { delay: 5 }], ['skitter', 'halt_wall_1', { delay: 9, min: 1 }], ['wasp', 'halt_air_2', { delay: 14, min: 2 }]]);
    yield m.cleared('hc'); m.music('town_explore', 3); yield 0.8; yield* passOn(m, 'halt', 'gate', 'rows', -25.1, 'Go through to the rows');
  },
};
