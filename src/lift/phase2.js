// Phase 2, "Under way": the rest of the steamer goes over the side, and it lets itself down and walks. Four feet, each a magnet, and three of them have to break.
// It likes to stand on the ship's coils, one foot on a plate. Whoever switches that coil on then has it by the foot for five seconds, and the coil draws every shot that comes near. Or wait until it has fished for salvage: with all that on it the foot nearest to the player cannot be lifted for three seconds.
import { Vector3 } from 'three';
import { DECK, MID } from './arena.js';
import { FOOT, PACE, footAngle } from './drive.js';
import { chain, pair, plating, rivet, salvage } from './attacks.js';
import { wrapPi } from '../core/math.js';

/** Seconds a foot is held by a coil, and by its own load; how many have to go; how near the middle of a coil it has to stand; how long it stays on one. */ export const GRIP = { open: 5, slow: 3, need: 3, near: 2.3, stay: 5.5 };
const _p = new Vector3();

export function* phase2(b, fresh) {
  const { drive: D, arena: A } = b; b.setPhase(2); if (!fresh) { b.supply(true); yield* down(b); } else { settle(b); yield 0.6; } const jobs = [b.script.run(walk(b)), b.script.run(crew(b)), b.script.run(steps(b))]; let turn = 0; void A; void D;
  try {
    while (b.gone(2) < GRIP.need) {
      const job = b.script.run(item(b, turn)), n = b.gone(2); try { yield () => job.done || b.jolted || b.gone(2) >= GRIP.need; } finally { job.stop(); } if (b.gone(2) >= GRIP.need) break;
      if (b.jolted) { b.jolted = false; b.busy = true; try { D.still(); yield () => !b.left(2).some((q) => q.open) || b.gone(2) > n; yield 1.1; } finally { b.busy = false; b.stagger(false); } } else { turn++; const t = b.script.now + b.gap(1.2 - 0.12 * n); yield () => b.script.now >= t || b.jolted || b.gone(2) >= GRIP.need; }
    }
  } finally { for (const j of jobs) j.stop(); b.busy = b.jolted = false; for (const f of D.feet) f.pin = null; D.held = false; b.stagger(false); }
}
/** On its feet, at once. */ export function settle(b) { const { drive: D, rig, arena: A } = b; D.legs = true; rig.legs = rig.legsT = 1; D.put(...MID, A.keel.down); for (const q of rig.junk) { q.mode = 'gone'; q.s = 0; } }
/** What is left of the steamer goes over the side, both ways, and it comes down in the middle and unfolds. */
function* down(b) {
  const { rig, ctx, drive: D, arena: A } = b, pos = rig.at('center').clone(); b.busy = true; b.stagger(true, 3.4); try { rig.jolt.kick(-8); ctx.cameraRig.shake(0.4, { pos, radius: 60 }); b.boom(pos, 'medium', 5); b.fx('lift_strip', { pos, normal: new Vector3(0, 1, 0), scale: 2.4, platform: A.G }); b.sound('lift_strip', { pos, volume: 1 }); b.shedAll(); for (const q of rig.junk) q.mode = 'gone'; yield 0.8; D.to(...MID, 7); const t0 = b.script.now; yield () => D.left < 0.8 || b.script.now - t0 > 4; D.still(); const mark = A.circle(D.x, DECK, D.z, FOOT.r + 1, 1.5); D.raise(A.keel.down, 5); rig.legsT = 1; yield () => D.keel < 2.2; D.legs = true; D.stand(); yield () => D.keel < A.keel.down + 0.1; A.drop(mark); rig.jolt.kick(-6); b.sound('lift_step', { pos: A.world(D.x, DECK, D.z), volume: 1 }); ctx.cameraRig.shake(0.25, { pos: A.world(D.x, DECK, D.z), radius: 30 }); b.crush((e) => Math.hypot(e.x - D.x, e.z - D.z) < 4.5 && Math.abs(e.y - DECK) < 3, 200, 'lift_drop'); yield 0.6; } finally { b.busy = false; b.stagger(false); }
}
/** From coil to coil, a foot on each; the foot that needs the least turning. The next one is never the last one, and rather one the player can see. */
function* walk(b) {
  const { arena: A, drive: D, ctx } = b; let last = null; for (;;) {
    yield () => !b.busy; const l = A.player(), c = A.coils.filter((k) => k.id !== last).map((k) => [k, Math.abs(Math.hypot(k.x - l.x, k.z - l.z) - 15) * 0.6 + Math.hypot(k.x - D.x, k.z - D.z) * 0.35 + ctx.rng.next() * 6]).sort((p, q) => p[1] - q[1])[0][0]; last = c.id; b.goal = c.id;
    // Its middle: on the line from the coil towards the middle of the deck.
    const u = [MID[0] - c.x, MID[1] - c.z], m = Math.hypot(...u), x = c.x + (u[0] / m) * FOOT.r, z = c.z + (u[1] / m) * FOOT.r, a = Math.atan2(c.x - x, c.z - z), i = b.left(2).map((q) => +q.name.slice(-1) - 1).sort((p, q) => Math.abs(wrapPi(a - footAngle(p) - D.yaw)) - Math.abs(wrapPi(a - footAngle(q) - D.yaw)))[0]; if (i === undefined) return;
    D.look = a - footAngle(i); const n = b.gone(2), t0 = b.script.now, limp = PACE.walk * (1 - 0.08 * n) * Math.min(1.12, ctx.difficulty.tempo); D.to(x, z, limp); b.guard(c); yield () => b.busy || D.left < 0.7 || b.script.now - t0 > 16; if (b.busy) { yield () => !b.busy; if (b.gone(2) > n || b.script.now - t0 > 14) continue; /* it had been on its way: on it goes */ D.to(x, z, limp); yield () => b.busy || D.left < 0.7 || b.script.now - t0 > 24; }
    const f = D.feet[i]; f.pin = [c.x, c.z]; const t1 = b.script.now; try { yield () => b.gone(2) > n || b.script.now - t1 > b.gap(GRIP.stay); } finally { f.pin = null; }
  }
}
/** Which of its feet stands on a coil? */ export const footOn = (b, c) => b.left(2).find((q) => { const f = b.drive.feet[+q.name.slice(-1) - 1]; return f.t < 0 && Math.hypot(f.x - c.x, f.z - c.z) < GRIP.near; }) ?? null;
/** A coil that is on and has a foot of it on its plate. */
export function grip(b, c) { const q = footOn(b, c); if (!q || b.gone(2) >= GRIP.need || b.left(2).some((k) => k.open && k.cause === 'coil')) return false; hold(b, q, GRIP.open / Math.sqrt(b.ctx.difficulty.tempo), 'coil', c.id); b.jolted = true; return true; }
/** A foot that cannot be lifted. */
export function hold(b, q, secs, cause, coil = null) {
  const { rig, drive: D, ctx } = b, pos = rig.at(q.name).clone(), f = D.feet[+q.name.slice(-1) - 1]; f.held = true; D.held = true; b.setOpen(q, true, secs, { cause, coil }); b.fx('lift_foot_hold', { pos, node: q.node, seconds: secs, scale: 1.2, platform: b.arena.G }); b.sound('lift_foot_hold', { pos, volume: 1 }); rig.jolt.kick(-5); ctx.cameraRig.shake(0.2, { pos, radius: 30 }); b.stagger(true, secs);
}
/** Rivets, salvage, the plating under one's feet, the chain; two at a time once it has begun to lose feet. */
function* item(b, i) { const L = [() => rivet(b), () => haul(b), () => plating(b), () => rivet(b), () => haul(b), () => chain(b)], n = i % L.length; if (b.ctx.player.plate && n !== 2) yield* plating(b); yield* (b.gone(2) > 0 && n === 2 ? pair(b, L[n](), rivet(b), 0.5) : L[n]()); if (b.temper > 1 && i % 2) yield* rivet(b); }
/** Salvage; and with all of that on it, one foot is stuck for a while. */
export function* haul(b) { yield* salvage(b, { then: function* () { const l = b.arena.player(), D = b.drive, q = b.left(2).filter((k) => !k.open).map((k) => { const f = D.feet[+k.name.slice(-1) - 1]; return [k, Math.hypot(f.x - l.x, f.z - l.z)]; }).sort((p, k) => p[1] - k[1])[0]?.[0]; yield 0.2; if (!q) return; hold(b, q, GRIP.slow / Math.sqrt(b.ctx.difficulty.tempo), 'salvage'); try { yield () => !q.open; } finally { if (q.cause === 'salvage') b.setOpen(q, false); if (!b.jolted) b.stagger(false); } } }); }
/** Its feet. */ function* steps(b) { let f = null; for (;;) { yield () => b.drive.down && b.drive.down !== f; f = b.drive.down; b.drive.down = null; b.sound('lift_step', { pos: b.arena.world(f.x, DECK, f.z), volume: 0.7 }); f = null; } }
/** Keepers, in front of the plates of the coil it is going to; a brass hand in between. */
function* crew(b) { yield b.gap(9); for (let i = 0; ; i++) { if (b.about < 1 + (b.gone(2) > 1)) b.call(i % 2 ? 'brasshand' : 'keeper'); const n = b.lost; let t = 0; while (t < b.gap(19) && b.lost === n) t += yield; yield b.gap(2.5); } }
void _p;
