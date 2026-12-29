// The way up. Lark flies the route `approach` and the player shoots from her deck: two gun blisters on the right flank, then under the belly, where the ballast comes down, a third blister on the left, and the freight mouth under the tail.
// She waits at every hold until its gun is dead, or for 45 s; nobody has to be good at this. Falling off is taught by falling off.
import { GUNS } from './common.js';
import { boat, blister, crewIn, heldAt, inShip, onBoat, onward, restock } from './ship.js';

/** The pithead, supper, and why it has gone dark. */
export const shadow = {
  id: 'shadow', save: false, saveAs: 'skiff', biome: 'pithead', weapons: GUNS,
  *play(m) { m.aim('', null); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); m.lamp(false); m.cine.wantFar(); m.music('shadow', 3); yield* m.cine.shadow(); },
};

/** What Lark and the Underwriter say about the first cell and the first gun, whenever that is. Belongs to the script that starts it. */
const lessons = (m) => m.go(function* () {
  const e = m.ctx.events, sig = { gas: false, gun: false }, off = [e.on('cell:jet', (p) => { if (p.on && p.by === 'player') sig.gas = true; }), e.on('blister:dead', (p) => { if (p.by === 'jet') sig.gun = true; })];
  try { yield () => sig.gun || sig.gas; yield* m.until(() => sig.gun, 1.5); if (sig.gun) yield m.say('lark_skiff_blister_hit', { priority: 'urgent', once: true, delay: 0.3 }); m.say('writer_gas', { once: true, delay: 0.4, wait: 30 }); yield () => false; } finally { for (const f of off) f(); }
}, 'lessons');
/** Wasps that come along while she is under way. They keep up with her by themselves. */
const wasps = (m, tag, list) => m.wave(tag, list[0][0], list.map(([, marker, delay, min = 0]) => ['wasp', marker, { delay, min }]));

export const skiff = {
  id: 'skiff', chapter: 27, name: 'The Skiff', line: 'She flies, you shoot', biome: 'air', weapons: GUNS,
  setup(m) { inShip(m, 'skiff', { lie: { route: 'approach', at: 0 } }); m.put('skiff', 'skiff_start'); },
  *play(m, how) {
    const { ctx } = m; ctx.player.heal?.(100, 'story'); restock(m); m.music('air_explore', 2); m.aim('Stay on the skiff'); lessons(m); if (!how.respawn) m.say('lark_skiff_1', { delay: 0.6 }); m.hints.offer('plates', { seconds: 16, when: () => onBoat(m) }); onward(m);
    yield heldAt(m, 'blister_1'); m.music('air_combat', 1.4); m.say('lark_skiff_blister', { priority: 'urgent', once: how.respawn }); yield* blister(m, 'blister_1');
    // On, and not alone.
    yield 0.8; m.aim('Shoot the wasps'); wasps(m, 'wa', [['back', 'back_air_2', 0.4], ['back', 'back_air_5', 2.4, 1]]); onward(m); m.hints.offer('overboard', { seconds: 9 });
    yield heldAt(m, 'blister_2'); restock(m); yield* blister(m, 'blister_2'); yield* m.until(m.cleared('wa'), 14); yield 0.8; m.music('air_explore', 3); m.aim('Stay on the skiff'); onward(m); m.hints.offer('overboard', { seconds: 6 }); yield heldAt(m, 'belly');
  },
};

/** Which bay hangs over which end of the deck, and where to stand meanwhile: at the other end. The cabin is in front, so the fore end is shorter. */
const BAYS = [{ bay: 'ballast_2', to: [0, 0, 2.2] }, { bay: 'ballast_3', to: [0, 0, -1.5] }];
export const skiffMid = {
  id: 'skiff_mid', chapter: 27, name: 'Under the belly', biome: 'air', weapons: GUNS,
  setup(m) { inShip(m, 'skiff', { lie: { route: 'approach', at: 'belly' } }); m.put('skiff', 'skiff_start'); },
  *play(m, how) {
    const S = boat(m); m.spawns.dismiss('wa'); restock(m); lessons(m); m.music('air_combat', 1.4); m.aim('Watch the doors above you'); if (how.fresh) yield 0.8; const told = m.say('lark_skiff_belly', { priority: 'urgent', once: how.respawn }); yield* m.until(() => told.done, 9); yield 0.6;
    // Fore, aft, fore: never both at once, and never before the last one is through. Whoever is at the other end is always right.
    for (let i = 0; i < 4 + m.spawns.level; i++) {
      const { bay, to } = BAYS[i % 2]; yield () => S.state === 'holding' && !m.ctx.player.overboard; const q = m._try(() => m.ctx.convoyArt.ballast?.drop?.(bay), 'ballast'); m.aim('Get to the other end', ['skiff', to]); m.hints.offer('ballast', { seconds: 4 });
      if (q) yield* m.until(() => q.gone || q.pos.y < S.pos.y - 2, 6); else yield 1; m.aim('Watch the doors above you'); yield 0.55;
    }
    // Up the left side.
    m.hints.drop('ballast'); yield 0.6; m.aim('Shoot the wasps'); wasps(m, 'wb', [['stern', 'stern_air_2', 2], ['stern', 'stern_air_2', 5]]); onward(m); yield heldAt(m, 'blister_3'); restock(m); yield* blister(m, 'blister_3'); yield* m.until(m.cleared('wb'), 14);
    // Round the tail and in at the side. Whoever works on the bridge has not looked round yet.
    yield 0.8; m.music('air_explore', 3); m.say('lark_skiff_stern', { delay: 0.6 }); if (!m.spawns.left('sa')) crewIn(m, 'sa', 'stern', 'stern_lane'); m.aim('Stay on the skiff'); onward(m); yield () => S.state === 'docked' && S.station === 'stage'; restock(m);
    m.aim('Step across to the stage', ['stern', 'dock_stage'], { ride: { skiff: true, on: null, off: 'dock_stage' } }); yield () => !m.ctx.player.overboard && m.on('stern')() && m.ctx.player.body.grounded; m.spawns.dismiss('wb');
  },
};
