// Phase 1, "In state": it hangs seven metres up under the tower and goes from bay to bay on its chains, dry under its canopy. Four gilt ribs hold the canopy out, and they can be broken only while they carry a load.
// Run a spout while it hangs in the ring: the cloth fills, sags and pulls it down, and every rib is bare for seven seconds. Or wait until it has stamped its seal: the ribs nearest to the player are bare for three.
import { Vector3 } from 'three';
import { MID, ROOM } from './arena.js';
import { PACE } from './drive.js';
import { drench, fromRing, pair, seal, writ } from './attacks.js';

/** Seconds the ribs are bare when the canopy is full, and after a stamp; how long it hangs at a place; how near a stream has to come to its middle to run into the canopy; for so long after it has been full it goes where no gutter reaches. */ export const SAG = { open: 7, slow: 3, stay: [5.5, 4.2], r: 6.4, dry: 5 };
const _p = new Vector3();

export function* phase1(b, fresh) {
  const { drive: D, arena: A } = b; b.setPhase(1); D.raise(A.keel.up, 5); const hum = b.hum('crown_chain_loop', { node: b.rig.loc.center, volume: 0.7 }), jobs = [b.script.run(clerk(b)), b.script.run(roam(b)), b.script.run(crew(b))]; let turn = 0; yield fresh ? 1.6 : 1.2;
  try {
    while (b.left(1).length) {
      let at = null; const job = b.script.run(item(b, turn)); try { yield () => job.done || !b.left(1).length || !!(at = soaked(b)); } finally { job.stop(); } if (!b.left(1).length) break;
      if (!at) { turn++; const t = b.script.now + b.gap(1.2 - 0.12 * b.lost); yield () => b.script.now >= t || !!(at = soaked(b)); } if (at) { yield* full(b, at); yield b.gap(0.8); }
    }
  } finally { for (const j of jobs) j.stop(); b.end(hum); b.unlock(); b.busy = false; }
}
/** One thing after another; two at a time once it has begun to lose ribs. */
function* item(b, i) { const L = [() => drench(b), () => writ(b), () => stamp(b), () => writ(b), () => drench(b), () => stamp(b)], n = i % L.length; yield* (b.lost > 1 && n === 0 ? pair(b, L[n](), writ(b)) : L[n]()); if (b.temper > 1 && i % 2) yield* writ(b); }
/** The seal, and then it stands there for a moment with the weight of itself on the ribs. */
export function* stamp(b) {
  const { arena: A, drive: D } = b, secs = SAG.slow / Math.sqrt(b.ctx.difficulty.tempo); let list = []; try { yield* seal(b, { then: function* () { const l = A.player(); list = b.left(1).map((q) => { b.rig.here(q.name, _p); return [q, Math.hypot(_p.x - l.x, _p.z - l.z)]; }).sort((p, q) => p[1] - q[1]).slice(0, 2).map((q) => q[0]); yield 0.25; for (const q of list) b.setOpen(q, true, secs, { cause: 'seal' }); const n = b.lost; yield () => !list.some((q) => q.open) || (b.lost > n && !list.some((q) => q.alive)); } }); }
  finally { for (const q of list) b.setOpen(q, false); if (b.left(1).length) D.raise(A.keel.up, 4); }
}
/** A spout the player has run that comes down on the canopy, or null. Nothing fills it while it stands on the floor or comes down. */
export function soaked(b) { const D = b.drive; if (D.keel < 2.5 || D.fall || b.phase !== 1) return null; return b.works.spouts.list.find((q) => q.platform === ROOM && q.state === 'running' && q.by === 'player' && fromRing(q, D.x, D.z) + q.def.ring[2] < SAG.r) ?? null; }
/** The canopy is full. Everything stops, the weight pulls it down on its chains, and every rib there is glows. */
export function* full(b, spout) {
  const { arena: A, drive: D, rig, ctx } = b, secs = SAG.open / Math.sqrt(ctx.difficulty.tempo), at = rig.at('center').clone(), list = b.left(1); b.busy = true;
  try {
    b.stagger(true, secs); D.still(); D.raise(A.keel.low, 5); rig.sagT = 1; ctx.events.emit('crown:canopy', { state: 'sag', time: secs, pos: at, spout: spout.id }); b.fx('canopy_sag', { pos: at, node: rig.loc.center, seconds: secs, scale: 1, platform: A.G }); b.sound('crown_canopy_sag', { pos: at, volume: 1 }); rig.jolt.kick(-8); ctx.cameraRig.shake(0.3, { pos: at, radius: 50 }); ctx.game.slowmo?.(0.5, 0.25);
    yield 0.4; for (const q of list) b.setOpen(q, true, secs, { cause: 'stream' }); yield () => !list.some((q) => q.open);
  } finally { b.stagger(false); for (const q of list) b.setOpen(q, false); rig.sagT = 0; b.busy = false; b.wetT = b.script.now; if (b.active && !b.dying && b.left(1).length) { ctx.events.emit('crown:canopy', { state: 'up', pos: rig.at('center').clone() }); D.raise(A.keel.up, 3.4); } }
}
/** From one place on its rail to the next: four of them are corners with two gutters over each, and there it stays; a middle one only now and then, on its way. Cloth that is in its way it tears. */
function* roam(b) {
  const { arena: A, drive: D } = b; let last = null; for (let i = 0; ; i++) {
    yield () => !b.busy; const l = A.player(), dry = b.script.now - b.wetT < SAG.dry, mid = i % 4 === 3 || dry, list = A.rail.filter(([x, z]) => (Math.abs(x) > 5 && Math.abs(z - MID[1]) > 5) !== mid && `${x} ${z}` !== last && (x !== MID[0] || z !== MID[1])).map((q) => [q, Math.abs(Math.hypot(q[0] - l.x, q[1] - l.z) - 14) + b.ctx.rng.next() * 7 + Math.hypot(q[0] - D.x, q[1] - D.z) * 0.2]).sort((p, q) => p[1] - q[1]), [x, z] = list[0][0]; last = `${x} ${z}`;
    b.clearCloth(x, z); D.to(x, z, PACE.hang * Math.min(1.1, b.ctx.difficulty.tempo)); const t0 = b.script.now; yield () => b.busy || D.left < 0.6 || b.script.now - t0 > 6; if (b.busy) continue; const stay = dry ? b.gap(4) : mid ? 1 : b.gap(SAG.stay[b.lost > 0 ? 1 : 0]), t1 = b.script.now; yield () => b.busy || b.script.now - t1 > stay;
  }
}
/** It has every gutter in its hand: from the first broken rib on one spout is locked, the one that was used last. Another one after every rib. */
function* clerk(b) { yield () => b.lost > 0; for (;;) { const n = b.lost; b.lockOne(); yield () => b.lost !== n; } }
/** Vergers, with their umbrellas. */
function* crew(b) { yield b.gap(14); for (;;) { if (b.about < 1 + (b.lost > 1)) b.call('verger'); const n = b.lost; let t = 0; while (t < b.gap(17) && b.lost === n) t += yield; yield b.gap(2.5); } }
