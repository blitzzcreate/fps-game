// Phase 2, "Realisation": it stops trying to keep clear of the sea, lets down its suction pipe and pumps the basin up the hill, up and down on its own clock, with a race through the middle each time. Three pump engines stand on its deck, armoured except while the basin is rising and their governors lift.
// The way aboard is the barge at the boarding stage: on the bed when the basin is low, level with the stage when it is high. Whoever is in a hurry shoots a paddle while the basin is full: it goes down at once, and is up again sooner. Or stands so that the grab comes down beside an engine.
import { grab, lot, sweep, tag } from './works.js';

/** Seconds it stays up, stays down, and stays down when the player has let it out; how long a governor stays up after the basin is full; how long one that has been knocked open does. */ export const TIDE = { up: 6.5, low: 2.8, quick: 0.9, after: 1.2, jar: 2.6 };

export function* phase2(b, fresh) {
  const { rig, arena: A } = b; b.setPhase(2); b.unlockAll(); b.hold(true); rig.pipe.target = 1; b.sound('receiver_servo', { node: rig.get('suction'), volume: 1 }); if (!fresh) b.supply(true); yield fresh ? 0.6 : 1.8; const hum = b.hum('receiver_suction_loop', { node: rig.loc.suction_c, volume: 0.8 }), swirl = b.loop('suction_swirl', { pos: A.world(-11, 1, 0), scale: 1, platform: A.G }), jobs = [b.script.run(tide(b)), b.script.run(agenda(b)), b.script.run(crew(b))];
  try { yield () => b.left(2).length === 0; } finally { for (const j of jobs) j.stop(); b.end(hum); b.end(swirl); b.unlockAll(); b.hold(false); rig.pipe.target = 0; }
}
/** The clock of the basin. */
function* tide(b) {
  const { arena: A } = b, D = Math.min(1.15, Math.max(0.9, b.ctx.difficulty.tempo)), state = () => A.basin?.state ?? 'high'; let last = null;
  for (;;) {
    if (state() !== 'high') { b.basinTo('high'); b.liftGovernors(3 + TIDE.after); yield () => state() === 'high'; } else if (!last) b.liftGovernors(TIDE.jar); last = 'up'; let t = 0; while (t < TIDE.up / D && state() === 'high') t += yield;
    const mine = state() === 'high'; if (mine) b.basinTo('low'); else b.ctx.events.emit('receiver:cycle', { to: 'low', time: 3, by: 'player' }); yield () => state() === 'low' || !A.basin; yield mine ? TIDE.low / D : TIDE.quick; if (b.lost > 4) b.lockOne();
  }
}
/** On its deck: the grab and tags. Whoever keeps away from it gets what they got before. */
function* agenda(b) {
  const deck = [() => grab(b, { count: 2 }), () => tag(b, { count: 2 }), () => grab(b, { count: 1 }), () => tag(b, { count: 3 }), () => grab(b, { count: 3 })], quay = [() => tag(b, { count: 2 }), () => lot(b, { strain: false }), () => sweep(b)], low = [() => tag(b, { count: 1 }), () => grab(b, { count: 1 })]; let idle = 0;
  for (let i = 0; ; i++) { const w = b.arena.where(); if (w === 'over' || w === 'under' || w === 'house') { yield 0.4; continue; } const aboard = w === 'deck', L = aboard ? deck : w === 'quay' ? quay : low, t0 = b.script.now; yield* L[i % L.length](); yield b.gap(aboard ? 1.1 : idle > 20 ? 0.6 : 1.8); idle = aboard ? 0 : idle + b.script.now - t0; }
}
/** Deck hands over the side, where the player is. */
function* crew(b) { yield b.gap(6); for (;;) { const deck = b.arena.where() === 'deck'; if (b.count() < 2) b.call(deck ? 'drudge' : 'legger', { deck }); let t = 0; const n = b.lost; while (t < b.gap(12) && n === b.lost) t += yield; yield b.gap(2); } }
