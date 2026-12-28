// Phase 2, "Robbing": it puts the main out. Fought by the cap lamp and by its own three. The booms come right out and cut the pillars, and the roof round them comes down.
// Four housings, a slew and a knuckle on each boom: open for 4 s after the head has stuck in a pillar, and for good once the bay over that boom has come down on it.
import { boomFor, rob, strike, sweep } from './booms.js';
import { blocks, feed, sweepStones } from './phase1.js';

export function* phase2(b, fresh) {
  const { rig } = b; b.setPhase(2); b.targetParts = []; b.stagger(true); if (!fresh) { rig.jolt.kick(-3); yield 1; } rig.shearer.goal = 0; rig.drumT = 3; b.signal('pit_boss_2', [2, 2]); b.main(false, 0.9); b.lamps.all(1); sweepStones(b, fresh); b.convoyBelt(1); yield fresh ? 1 : 1.6; b.raise(b.fallen(), true); yield 0.8; b.stagger(false); b.targetParts = b.housingsLeft();
  const jobs = [b.script.run(robbing(b)), b.script.run(crew(b))]; try { yield () => b.housingsLeft().length === 0; } finally { for (const j of jobs) j.stop(); }
  b.targetParts = []; b.stagger(true); rig.jolt.kick(-4); b.sound('numberone_booms_dead', { node: rig.loc.center, volume: 1 }); b.ctx.game.slowmo?.(0.4, 0.4); yield 2.2; b.stagger(false);
}
/** The booms take turns at the pillars. While one is stuck the other goes for the player; with only one left the roof does that. */
function* robbing(b) {
  yield b.gap(0.4); let last = 'r', alt = 0;
  for (let i = 0; ; i++) {
    const other = last === 'l' ? 'r' : 'l', k = !b.rig.booms[other].dead ? other : last, mate = k === 'l' ? 'r' : 'l'; last = k; const jobs = [b.script.run(rob(b, { boom: k })), b.script.run((function* () {
      yield b.windup(1.9) + 0.9; const l = b.seen(); if (boomFor(b, l.x, l.z, mate)) yield* (alt++ % 2 ? strike : sweep)(b, { boom: mate }); else yield* blocks(b, { count: 1 + (b.temper > 0) + (b.housingsLeft().length < 3), gap: 0.9 });
    })())]; try { yield () => jobs.every((j) => j.done); } finally { for (const j of jobs) j.stop(); }
    yield b.gap(0.6); if (i % 3 === 2 || b.temper > 1) { yield* blocks(b, { count: 1 + b.temper }); yield b.gap(0.4); }
  }
}
/** A hewer brings a light of its own; the belt brings the rest. */
function* crew(b) { yield b.gap(10); for (;;) { if (b.count() < 2) { if (b.housingsLeft().length < 3 && b.count('hewer') < 1) b.call('hewer'); else { yield* feed(b, { count: 1 }); b.convoyBelt(1); } } yield b.gap(18); } }
