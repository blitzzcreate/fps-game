// Phase 2, "Custody": it cannot run any more, so it sits down in the middle of the pond where the conveyor crosses, lets a header down through the ice and makes one block of it to the bed. Two rings of rime wall go up round it, with gaps, and turn.
// Every fifteen seconds a cold snap goes out from it: be behind something. The three coils on its back are under rime a hand thick, until the salt of a hopper comes down on one; the hoppers go round overhead, because it needs their salt for its own brine.
import { Walls } from './walls.js';
import { glaze, seal, snap } from './attacks.js';

/** Seconds a coil lies bare; from one cold snap to the next; to the first one. */ export const COLD = { bare: 7, every: 15, first: 9 };

export function* phase2(b, fresh) {
  const { rig, drive: D } = b; b.setPhase(2); b.unlock(); if (!fresh) { b.supply(true); yield* home(b); } else { D.put(0, 0, Math.PI / 2); yield 0.6; } D.still(30);
  b.custody(true); rig.header.target = 1; b.sound('trustee_sit', { node: rig.loc.center, volume: 1 }); b.fx('header_lower', { pos: rig.at('header_c').clone(), seconds: 1.6, platform: b.arena.G }); const hum = b.hum('trustee_header_loop', { node: rig.loc.header_c, volume: 0.8 }); yield fresh ? 0.4 : 1.2; b.chain(true);
  const jobs = [b.script.run(keep(b)), b.script.run(clock(b)), b.script.run(crew(b))]; try { yield () => b.left(2).length === 0; } finally { for (const j of jobs) j.stop(); b.end(hum); b.chain(false); b.custody(false); rig.header.target = 0; b.walls.clear(false); b.chill = 0; }
}
/** To the middle of the pond, and round until it lies along the conveyor. */
export function* home(b) {
  const { drive: D } = b; let t = 0; for (const [x, z] of D.way(0, 0)) { D.mode = 'go'; D.turn = null; D.to = [x, z]; const near = x || z ? 3 : 0.9; while (Math.hypot(D.x - x, D.z - z) > near && t < 12) t += yield; }
  D.mode = 'own'; D.vx = D.vz = D.w = 0; const x0 = D.x, z0 = D.z, y0 = D.yaw, dy = Math.atan2(Math.sin(Math.PI / 2 - y0), Math.cos(Math.PI / 2 - y0)), T = 0.5 + Math.abs(dy) / 1.6; for (let s = 0; s < T; ) { s += yield; const k = Math.min(1, s / T), e = k * k * (3 - 2 * k); D.x = x0 * (1 - e); D.z = z0 * (1 - e); D.yaw = y0 + dy * e; } D.put(0, 0, Math.PI / 2);
}
/** The keep goes up, and what is shot out of it grows again after a while. */
function* keep(b) { for (const [i, k] of Walls.places()) { if (b.walls.ring(i, k)) { if (k % 6 === 0) b.sound('trustee_wall', { node: b.walls.list.find((w) => w.on && w.k === k && w.ring === i).node, volume: 0.8 }); yield 0.07; } } for (;;) { yield b.gap(6); for (const [i, k] of Walls.places()) if (b.walls.ring(i, k)) break; } }
/** Seals, glaze and the snap, by the clock. */
function* clock(b) {
  let next = b.script.now + COLD.first; const every = COLD.every / Math.min(1.15, b.ctx.difficulty.tempo);
  for (let i = 0; ; i++) { yield b.gap(1.4); if (b.script.now >= next - 1.5) { yield () => b.script.now >= next; yield* snap(b); next = b.script.now + every - 3; yield 0.6; continue; } if (i % 4 === 3 && b.arena.where() === 'bank') yield* glaze(b); else yield* seal(b, { count: 2 + (b.lost > 5) + (b.temper > 1) }); }
}
/** Sealers over the banks, packers on the ice. */
function* crew(b) { yield b.gap(11); for (let i = 0; ; i++) { if (b.count() < 1 + (b.lost > 5)) b.call(i % 2 ? 'packer' : 'sealer'); const n = b.lost; let t = 0; while (t < b.gap(16) && b.lost === n) t += yield; yield b.gap(2.5); } }
