// Phase 1, "On the hook": it hangs on its falls and goes about under the gantry with half a steamer round it. Six plates of wreck, and four of them have to go.
// A deck coil that is on while the Lift is within its reach pulls the nearest plate off it, and holds it off for as long as it is on and seven seconds more. Shots at what is bared go round with the coil's pull while it is on: cut it, and they fly straight. Or wait until it has dropped what it holds: its magnet is off for a moment then, and the plate nearest to the player hangs loose for four seconds.
import { Vector3 } from 'three';
import { DECK, MID } from './arena.js';
import { PACE } from './drive.js';
import { chain, drop, rivet } from './attacks.js';
import { wreckAngle } from './rig.js';

/** Seconds a plate stands off after the coil that pulled it has let go, and after a drop; how many have to go; how long it stays at a place; seconds it keeps out of reach of the coil that has just had it. */ export const COAT = { open: 7, slow: 4, need: 4, stay: [5, 3.8], shy: 5 };
/** Where it goes: over the corners it is within reach of a coil, over the middle it is not. */ const PLACES = [[-9, 12], [9, 12], [-9, -8], [9, -8]], DRY = [[0, 3], [0, 14], [-3, 1], [4, 2]];
const _p = new Vector3();

export function* phase1(b, fresh) {
  const { drive: D, arena: A } = b; b.setPhase(1); D.raise(A.keel.up, 5); const hum = b.hum('lift_gantry_loop', { node: b.rig.loc.center, volume: 0.6 }), jobs = [b.script.run(roam(b)), b.script.run(crew(b))]; let turn = 0; yield fresh ? 1.6 : 1.2;
  try {
    while (b.gone(1) < COAT.need) {
      const job = b.script.run(item(b, turn)), n = b.gone(1); try { yield () => job.done || b.jolted || b.gone(1) >= COAT.need; } finally { job.stop(); } if (b.gone(1) >= COAT.need) break;
      if (b.jolted) { b.jolted = false; b.busy = true; try { D.still(); yield 1.7; } finally { b.busy = false; b.stagger(false); } } else { turn++; const t = b.script.now + b.gap(1.1 - 0.12 * n); yield () => b.script.now >= t || b.jolted || b.gone(1) >= COAT.need; }
    }
  } finally { for (const j of jobs) j.stop(); b.end(hum); b.busy = b.jolted = false; b.stagger(false); }
}
/** One thing after another. */
function* item(b, i) { const L = [() => rivet(b), () => stamp(b), () => chain(b), () => rivet(b), () => stamp(b)]; yield* L[i % L.length](); if (b.temper > 1 && i % 2) yield* rivet(b); }
/** What it holds, let go; and while it has let go, one plate hangs loose. */
export function* stamp(b) { yield* drop(b, { then: function* () { const l = b.arena.player(), q = b.open ? null : b.left(1).map((k) => { b.rig.here(k.name, _p); return [k, Math.hypot(_p.x - l.x, _p.z - l.z)]; }).sort((p, k) => p[1] - k[1])[0]?.[0], secs = COAT.slow / Math.sqrt(b.ctx.difficulty.tempo); yield 0.2; if (!q) { yield 0.8; return; } b.setOpen(q, true, secs, { cause: 'drop' }); try { yield () => !q.open; } finally { if (q.cause === 'drop') b.setOpen(q, false); } } }); }
/** A coil that is on and has it within its reach: the plate nearest to that coil comes off. Once each time a coil runs. */
export function strip(b, c) {
  const { drive: D, rig, ctx } = b, q = b.left(1).filter((k) => !k.open).map((k) => { rig.here(k.name, _p); return [k, Math.hypot(_p.x - c.x, _p.z - c.z)]; }).sort((p, k) => p[1] - k[1])[0]?.[0]; if (!q || b.gone(1) >= COAT.need) return false;
  const pos = rig.at(q.name).clone(); b.shy = { x: c.x, z: c.z, until: b.script.now + COAT.shy }; b.setOpen(q, true, COAT.open / Math.sqrt(ctx.difficulty.tempo), { cause: 'coil', coil: c.id }); q.held = c.id; ctx.events.emit('lift:strip', { part: q.name, pos, coil: c.id }); b.fx('lift_strip', { pos, normal: b._out(pos), dir: b._out(pos), scale: 1.4, platform: b.arena.G }); b.sound('lift_strip', { pos, volume: 1 }); rig.jolt.kick(-9); ctx.cameraRig.shake(0.35, { pos, radius: 45 }); ctx.game.slowmo?.(0.5, 0.2); const d = Math.hypot(c.x - D.x, c.z - D.z) || 1; D.vx += ((c.x - D.x) / d) * 4; D.vz += ((c.z - D.z) / d) * 4; b.stagger(true, 1.7); b.jolted = true; return true;
}
/** From one place under the gantry to the next, never far from the player; the corners mostly, and away from a coil that has just had it. */
function* roam(b) {
  const { drive: D, ctx } = b; let last = null; for (let i = 0; ; i++) {
    yield () => !b.busy; const l = b.arena.player(), s = b.shy && b.shy.until > b.script.now ? b.shy : null, dry = !!s || i % 4 === 3, list = (dry ? DRY : PLACES).filter((q) => q !== last && !(s && Math.hypot(q[0] - s.x, q[1] - s.z) < 15)).map((q) => [q, Math.abs(Math.hypot(q[0] - l.x, q[1] - l.z) - 13) + ctx.rng.next() * 8]).sort((p, q) => p[1] - q[1]), [x, z] = (last = list[0]?.[0] ?? MID);
    D.to(x, z, PACE.hang * Math.min(1.12, ctx.difficulty.tempo)); b.cab = 'player'; const t0 = b.script.now; yield () => b.busy || D.left < 0.6 || b.script.now - t0 > 6; if (b.busy) continue; const stay = dry ? b.gap(2.4) : b.gap(COAT.stay[b.gone(1) > 0 ? 1 : 0]), t1 = b.script.now; yield () => b.busy || b.script.now - t1 > stay;
  }
}
/** Brass hands: no coil moves them. */
function* crew(b) { yield b.gap(13); for (;;) { if (b.about < 1 + (b.gone(1) > 1)) b.call('brasshand'); const n = b.lost; let t = 0; while (t < b.gap(17) && b.lost === n) t += yield; yield b.gap(2.5); } }
export { DECK, wreckAngle };
