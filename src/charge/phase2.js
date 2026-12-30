// Phase 2, "Crystallised": it hangs by nothing any more. It stands across the middle three pans on its frame, fixed, and grows: crystal runs out from it along the boards, a ring more each time, and over the standpipes of its own pans.
// Every fifteen seconds it demands: a surge through every wet pan. The three tiers of jars are under crust, until the pan a tier stands over goes live, whoever sent the current there: then that crust cracks off.
import { ROOM } from './arena.js';
import { RINGS } from './crystal.js';
import { bolt, fix, surge } from './attacks.js';
import { pair } from './phase1.js';

/** Seconds a tier lies bare; from one demand to the next; to the first one; seconds until it has dried a pan of its own that somebody has wetted. */ export const HOLD = { bare: 7, every: 15, first: 9, dry: 5 };

export function* phase2(b, fresh) {
  const { rig } = b; b.setPhase(2); b.unlock(); if (!fresh) { b.supply(true); yield* settle(b); } else { b.stand(); yield 0.6; }
  for (const q of b.left(2)) rig.coat[+q.name.slice(-1) - 1] = 1; b.sound('charge_wall', { node: rig.loc.center, volume: 1 }); const jobs = [b.script.run(grow(b)), b.script.run(guard(b)), b.script.run(drain(b)), b.script.run(clock(b)), b.script.run(crew(b))];
  try { yield () => b.left(2).length === 0; } finally { for (const j of jobs) j.stop(); b.build = 0; }
}
/** The last string is gone: it swings in on what is left of its cables and comes down across the middle. Where it will stand is marked. */
export function* settle(b) {
  const { drive: D, rig, arena: A, ctx } = b, [x0, z0, y0, k0] = [D.x, D.z, D.yaw, D.keel], T = 3.2, turn = Math.atan2(Math.sin(-y0), Math.cos(-y0)); let mark = A.strip(-10.2, 0, 10.2, 0, 0.6, 4.8, T);
  try {
    b.stagger(true, T); rig.leave(); rig.jolt.kick(-8); D.mode = 'own'; D.v = D.vy = 0; b.sound('charge_servo', { node: rig.loc.center, volume: 1 }); for (let t = 0; t < T; ) { t = Math.min(T, t + (yield)); const k = t / T, e = k * k * (3 - 2 * k), fall = k < 0.72 ? 0.42 * (k / 0.72) ** 2 : 0.42 + 0.58 * ((k - 0.72) / 0.28) ** 2; D.x = x0 * (1 - e); D.z = z0 * (1 - e); D.yaw = y0 + turn * e; D.keel = D.lift = k0 + (D.def.keel.down - k0) * fall; }
    b.stand(); const at = A.world(0, 0.6, 0); b.fx('charge_drop', { pos: at, scale: 1, platform: A.G }); b.sound('charge_drop', { pos: at, volume: 1 }); b.boom(at, 'large', 6); ctx.cameraRig.shake(0.7, { pos: at, radius: 60 }); rig.jolt.kick(10); b.make(); yield 0.9;
  } finally { A.drop(mark); mark = null; b.stagger(false); }
}
/** A ring of crystal more every fifteen seconds; what is shot out of it grows again after a while. */
function* grow(b) { const C = b.crystal; yield 1.2; for (let r = Math.min(C.ring, RINGS.length - 1), t = 99; ; ) { if (r < RINGS.length && t >= HOLD.every / b.ctx.difficulty.tempo) { t = 0; C.ring = ++r; b.tell('wall', 'telegraph', 0.4, b.center); b.sound('charge_wall', { node: b.rig.loc.center, volume: 0.9 }); } const w = C.list.find((q) => !q.on && q.ring < r && q.again <= 0); if (w) { C.raise(w); yield 0.12; t += 0.12; } else t += yield; } }
/** And a lump over the standpipes of the pans it stands over, as long as there is something to guard with them. */
function* guard(b) { yield 6; for (;;) { for (const w of b.crystal.guards) { const pan = w.guard.slice(2), mine = b.left(2).some((q) => q.pan === pan); if (mine && !w.on && w.again <= 0) b.crystal.raise(w); else if (!mine && w.on) b.crystal.drop(w); } yield 0.5; } }
/** It dries its own pans as fast as it can: the brine comes first, and the current soon after it. */
function* drain(b) { const every = HOLD.dry / Math.sqrt(b.ctx.difficulty.tempo); for (;;) { yield 0.1; for (const id of ['n4', 'n6']) if (b.works.pans?.get(ROOM, id)?.state === 'wet' && b.stood(id) > every && !b.surging) b.works.pans.set(ROOM, id, 'dry', { by: 'charge' }); } }
/** Bolts, fixing, and the demand by the clock. */
function* clock(b) {
  let next = b.script.now + HOLD.first; const every = HOLD.every / Math.min(1.15, b.ctx.difficulty.tempo);
  for (let i = 0; ; i++) { yield b.gap(1.5); if (b.script.now >= next - 2.4) { yield () => b.script.now >= next; next = b.script.now + every; yield* surge(b); yield 0.5; continue; } if (i % 3 === 2) yield* (b.lost > 4 ? pair(b, bolt(b), fix(b, { count: 1 }), 1.2) : bolt(b)); else yield* fix(b, { count: 2 + (b.lost > 5) + (b.temper > 1) }); }
}
/** Condensers over the banks, a jumper now and then. */
function* crew(b) { yield b.gap(10); for (let i = 0; ; i++) { if (b.count() < 1 + (b.lost > 5)) b.call(i % 2 ? 'jumper' : 'condenser'); const n = b.lost; let t = 0; while (t < b.gap(17) && b.lost === n) t += yield; yield b.gap(2.5); } }
