// Phase 1, "Inventory": the player is on the quays, the hull is armoured, and what can be hurt lies under water: four sea-cocks, two a side.
// Let the basin out through the sea gate and they hang in the open air until it has filled again. Or wait until it takes a heavy crate from the far side: for 3 s after that it hauls the cocks on the player's side up their racks, to trim itself.
import { grab, lot, sweep, tag } from './works.js';

/** How long the basin stays down before it is pumped up again: before it has lost a cock, and after. */ export const REST = [9, 6];

export function* phase1(b, fresh) {
  b.setPhase(1); b.hold(false); yield fresh ? 1 : 1.4; const jobs = [b.script.run(agenda(b)), b.script.run(foreman(b)), b.script.run(crew(b))];
  try { yield () => b.left(1).length === 0; } finally { for (const j of jobs) j.stop(); b.unlockAll(); }
}
/** One thing after another. What it does with the jib it does on the quays; whoever is down in the basin gets tags and the grab. */
function* agenda(b) {
  const quay = [() => lot(b), () => tag(b, { count: 2 + (b.lost > 1) }), () => sweep(b), () => lot(b), () => tag(b, { count: 3 })], low = [() => tag(b, { count: 2 }), () => grab(b, { count: 1 }), () => tag(b, { count: 2 }), () => lot(b)];
  for (let i = 0; ; i++) { const w = b.arena.where(); if (w === 'over' || w === 'under') { yield 0.4; continue; } const L = w === 'quay' ? quay : low; yield* L[i % L.length](); if (b.temper > 0 && i % 2) yield* tag(b, { count: b.temper }); yield b.gap(1 - 0.1 * b.lost); }
}
/** It learns: from the first broken cock on the plate that was used last does not answer. Another one after every cock. */
function* foreman(b) { yield () => b.lost > 0; for (;;) { const n = b.lost; b.lockOne(); yield () => b.lost !== n; } }
/** Leggers on the water while there is any, a diver on the bed when there is not, hands over the coping otherwise. */
function* crew(b) {
  yield b.gap(7); for (;;) { const dry = b.arena.basin?.state === 'low'; if (dry ? b.count('diver') < 1 && b.lost > 0 : false) b.call('diver'); else if (b.count() < 2 + (b.lost > 1)) b.call(!dry && b.count('legger') < 2 ? 'legger' : 'drudge'); const n = b.lost; let t = 0; while (t < b.gap(13) && b.lost === n) t += yield; yield b.gap(2.5); }
}
