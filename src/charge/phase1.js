// Phase 1, "Floating": it goes round the beds on the ring nine metres up, over everything and touching nothing. Four strings of porcelain carry it, and they can be broken only while they are under load.
// Make the pan live that its collector chains hang over: the current goes up them, it is staggered and comes down, and two strings glow. Or wait until it fires a bar itself: the string nearest that bar is bare for a moment.
import { ROOM } from './arena.js';
import { PACE } from './drive.js';
import { jointAt } from './rig.js';
import { bolt, fire, fix } from './attacks.js';

/** Seconds two strings glow when the current has gone up its chains; seconds one is bare when it has fired a bar; how long brine may have stood in a pan before it lifts its chains over it, once it has learned; how far ahead it looks. */ export const JOLT = { open: 6, slow: 3, late: 3, ahead: 0.7 };

export function* phase1(b, fresh) {
  const { drive: D } = b; b.setPhase(1); D.raise(D.def.keel.up); D.round(); const hum = b.hum('charge_travel_loop', { node: b.rig.loc.bogie, volume: 0.9 }), jobs = [b.script.run(clerk(b)), b.script.run(careful(b)), b.script.run(crew(b)), b.script.run(pace(b))]; let turn = 0; yield fresh ? 1.6 : 1.2;
  try {
    while (b.left(1).length) {
      let at = null; const job = b.script.run(item(b, turn)); try { yield () => job.done || !b.left(1).length || !!(at = earthed(b)); } finally { job.stop(); } if (!b.left(1).length) break;
      if (at) { yield* jolt(b, at); yield b.gap(0.8); } else { turn++; yield b.gap(1.2 - 0.12 * b.lost); }
    }
  } finally { for (const j of jobs) j.stop(); b.end(hum); b.unlock(); D.pace = 1; b.rig.want.fill(1); }
}
/** One thing after another, as it goes; two at a time once it has begun to lose strings. */
function* item(b, i) { const L = [() => fire(b), () => fix(b, { count: 2 }), () => fire(b), () => bolt(b), () => fire(b), () => fix(b, { count: 3 }), () => fire(b), () => bolt(b)], n = i % L.length; yield* (b.lost > 1 && n % 2 === 0 ? pair(b, L[n](), fix(b, { count: 1 + (n % 4 === 2) })) : L[n]()); if (b.temper > 0 && i % 2) yield* fix(b, { count: b.temper }); }
/** Two things at once. */
export function* pair(b, one, two, after = 0.7) { const job = b.script.run((function* () { yield after; yield* two; })()); try { yield* one; yield () => job.done; } finally { job.stop(); } }
/** A pan that the player has made live under a chain that is let down: {pan, i} (which chain), or null. */
export function earthed(b) { for (let i = 0; i < 4; i++) { if (b.rig.down[i] < 0.75) continue; const [x, z] = b.tip(i), p = b.arena.pan(x, z); if (!p) continue; const q = b.works.pans?.get(ROOM, p.id); if (q?.state === 'live' && q.by === 'player') return { pan: p.id, i }; } return null; }
/** Up the chain it goes. Everything stops, it comes down on its cables, and one string on each side glows, those nearest to the player. */
export function* jolt(b, { i }) {
  const { arena: A, drive: D, rig, ctx } = b, secs = JOLT.open / Math.sqrt(ctx.difficulty.tempo), l = A.player(), list = [1, -1].map((s) => b.left(1).filter((q) => q.side === s).sort((p, q) => near(b, p, l) - near(b, q, l))[0]).filter(Boolean), at = rig.at(`chain_${i + 1}`).clone();
  try {
    b.stagger(true, secs); D.still(); D.raise(D.def.keel.low, 7); b.fx('chain_arc', { pos: at, to: rig.at('center').clone(), seconds: 1.2, platform: A.G }); b.sound('charge_chain_arc', { pos: at, volume: 1 }); b.flare = 2.4; rig.jolt.kick(-9); rig.needle.kick(14); ctx.cameraRig.shake(0.35, { pos: b.center, radius: 60 }); ctx.game.slowmo?.(0.5, 0.25);
    yield 0.45; for (const q of list) b.setOpen(q, true, secs, { cause: 'earth' }); yield () => !list.some((q) => q.open);
  } finally { b.stagger(false); for (const q of list) b.setOpen(q, false); D.raise(D.def.keel.up, 3.4); if (b.phase === 1 && b.left(1).length) D.round(); }
}
const near = (b, q, l) => { const [x, , z] = jointAt(q.name), [u, v] = b.drive.spot(x, z); return Math.hypot(u - l.x, v - l.z); };
/** It learns: from the first broken string on one breaker is locked, the one that was used last. Another one after every string. */
function* clerk(b) { yield () => b.lost > 0; for (;;) { const n = b.lost; b.lockOne(); yield () => b.lost !== n; } }
/** And it lifts its chains over a pan the brine has stood in for a while, and always out of the way of its own current. */
function* careful(b) {
  for (;;) { yield; const own = (b.works.danger?.(ROOM) ?? []).filter((d) => d.kind === 'live' && d.by === 'charge').map((d) => d.id); for (let i = 0; i < 4; i++) { let up = false; for (const t of [0, JOLT.ahead / 2, JOLT.ahead]) { const p = b.arena.pan(...b.tip(i, t), 0.3); if (p && (own.includes(p.id) || (b.lost > 0 && b.stood(p.id) > JOLT.late))) up = true; } b.rig.want[i] = up ? 0 : 1; } }
}
/** Slower while there is something to shoot at. */ function* pace(b) { const P = Math.min(1.12, Math.max(0.85, b.ctx.difficulty.tempo)); for (;;) { yield; b.drive.pace = b.open ? PACE.slow / PACE.round : P; } }
/** Jumpers on the banks while it goes round. */
function* crew(b) { yield b.gap(9); for (;;) { if (b.count() < 1 + (b.lost > 1)) b.call('jumper'); const n = b.lost; let t = 0; while (t < b.gap(14) && b.lost === n) t += yield; yield b.gap(2.5); } }
