// Phase 3, "Settlement": the lantern comes down on its chain to the deck and does everything at once, in patterns with one safe place. After each it has to wait for the wax to melt: 5 s with the lantern lifted and the seal open to fire.
// A jet of c3 or c4 let loose by the player blows right across it: at any other time that staggers it at once, for 6.5 s. Afterwards it holds those two locked for a while.
import { Vector3 } from 'three';
import { G1 } from './arena.js';
import { DOWN, HOME } from './rig.js';
import { POOL, drip, fan, stamp, sweep, sweepStones, vents } from './swing.js';

const _v = new Vector3(), ACROSS = ['c3', 'c4'];

export function* phase3(b, fresh) {
  const { rig } = b; b.setPhase(3); b.targetParts = []; b.stagger(true); b.unlockAll(); for (const id of ACROSS) b.lock(id, true); if (!fresh) yield 0.4; sweepStones(b, fresh); yield* descend(b, fresh); b.stagger(false); b.shock = false; rig.sway = 1; const g = b.script.run(guard(b));
  try {
    for (let round = 0; ; round++) {
      b.shock = false; const job = b.script.run(pattern(b, round)); try { yield () => job.done || b.shock; } finally { job.stop(); } const hit = b.shock; if (hit) yield* reel(b); yield* open(b, { seconds: hit ? 6.5 : 5, cause: hit ? 'gas' : 'pattern' }); if (b.sealLeft <= 0) return;
      if (round > 0 && b.count('adjuster') < 1) b.call('adjuster'); else if (b.count() < 2) b.call(round % 2 ? 'rigger' : 'drudge'); yield b.gap(0.8);
    }
  } finally { g.stop(); }
}
/** Along the jib to the front, then down. The shutter opens: now it looks. */
function* descend(b, fresh) {
  const { rig, ctx } = b, H = rig.head; rig.shutter.target = 0; if (!fresh) { b.sound('writer_lantern_down', { node: rig.get('head'), volume: 1 }); H.max = 9; H.goal.set(0, HOME.y, DOWN.z); yield () => Math.abs(H.p.z - DOWN.z) < 0.4; H.max = 7; H.goal.copy(DOWN); yield () => H.p.y - DOWN.y < 0.25; } else { H.p.copy(DOWN); H.goal.copy(DOWN); H.v.set(0, 0, 0); yield 0.6; }
  rig.jolt.kick(-4); ctx.cameraRig.shake(0.35, { pos: rig.at('eyes', _v), radius: 60 }); b.fx('lantern_open', { node: rig.loc.eyes, scale: 1 }); rig.shutter.target = 1; b.glow.ringT = 1; b.glow.glassT = 1; b.solidHead(true); yield 0.8;
}
/** The panels of the two cells that blow across it: locked at first, then free, until one of them has been used. */
function* guard(b) { const D = Math.min(1.1, Math.max(1, b.ctx.difficulty.tempo)); yield 5 * D; for (;;) { yield () => !b.staggered; for (const id of ACROSS) b.lock(id, false); b.gassed = false; yield () => b.gassed || b.staggered; for (const id of ACROSS) b.lock(id, true); const long = b.gassed; yield () => !b.staggered; if (long) yield 13 * D; } }
/** Two things a round, three when it is losing patience. */
function* pattern(b, round) { const list = [beam, ring, gas, fan]; for (let i = 0; i < 2; i++) { yield* list[(round * 2 + i + (round >> 1)) % list.length](b); yield b.gap(0.3); } if (b.temper > 0) { yield* stamp(b, { count: 1 + b.temper }); yield b.gap(0.4); } }

/** The bare hooks at the ends of the beam, low and high in turn: jump the one that drags, go under the one that flies. */
export function* beam(b, { first = null, ...o } = {}) { let low = first === null ? b.ctx.rng.next() < 0.5 : first === 'low'; for (let i = 0; i < 2; i++) { yield* sweep(b, { half: 15, warn: 1.6, ...o, low, name: 'beam', side: i ? 'l' : 'r' }); low = !low; } }

/** A lane of gas, and wax for whoever stands beside it. */ function* gas(b) { const job = b.script.run(stamp(b, { count: 3, gap: 0.9 })); try { yield* vents(b); yield () => job.done; } finally { job.stop(); } }

/** Wax all round the player, circle beside circle, and one gap. */
export function* ring(b, { seed = null } = {}) {
  const { arena: A, ctx } = b, w = A.where(); if (w === 'skiff' || w === 'over') { yield 0.5; return; } const l = A.player().clone(), Y0 = A.ground(l.x, l.z, l.y), T = b.windup(2.3), S = 3.3, cells = [], jobs = [], body = A.P.body, eye = A.world(l.x, Y0 + 0.5, l.z);
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = l.x + (i + (j & 1 ? 0.5 : 0)) * S, z = l.z + j * S * 0.87, d = Math.hypot(x - l.x, z - l.z); if (d > S * 2.7 || !(Y0 > G1 + 4 ? Math.abs(x) < 4.6 && z > 31.3 && z < 37 : A.clearAt(x, z, Y0, 0.3))) continue; const y = A.ground(x, z, Y0 + 0.8); if (Math.abs(y - Y0) > 1.4) continue; cells.push({ x, y, z, d }); }
  // The gap: near, on this level, with room to stand and nothing in between, and where the player is looking if there is one there.
  const fit = cells.filter((c) => c.d > 1.5 && c.d < S * 1.6 && Math.abs(c.y - Y0) < 0.2 && !ctx.physics.overlapsCapsule(A.world(c.x, c.y + 0.03, c.z, _v), body.radius + 0.1, 1.8, 0.02) && ctx.physics.clearLine(eye, A.world(c.x, c.y + 0.5, c.z))), look = A.P.forward, seen = look ? fit.filter((c) => ((c.x - l.x) * look.x + (c.z - l.z) * look.z) / c.d > 0.45) : [], from = seen.length ? seen : fit, safe = from[Math.floor((seed ?? ctx.rng.next()) * from.length) % (from.length || 1)] ?? { x: l.x, z: l.z }, gap = A.world(safe.x, Y0, safe.z);
  b.tell('stamp', 'telegraph', T, gap, { gap: gap.clone(), ring: true }); b.rig.head.look = Math.atan2(safe.x - DOWN.x, safe.z - DOWN.z) * 0.6;
  try { for (const c of cells) if (Math.hypot(c.x - safe.x, c.z - safe.z) > POOL.r + 0.55) jobs.push(b.script.run(drip(b, T + Math.min(0.4, c.d * 0.04), { x: c.x, y: c.y, z: c.z, quiet: true, hot: 0.9, amount: 24 }))); yield T; b.tell('stamp', 'start', 1, gap, { gap: gap.clone(), ring: true }); b.sound('writer_wax_hiss', { pos: gap, volume: 1 }); yield () => jobs.every((j) => j.done); yield 0.9; } finally { for (const j of jobs) j.stop(); b.tell('stamp', 'end', 0, gap, { ring: true }); }
}

/** Cold gas right across a hot lamp. */
function* reel(b) { const { rig, ctx } = b, at = rig.at('eyes').clone(); b.stagger(true); b.gassed = true; rig.jolt.kick(-7); rig.head.v.x += 5; b.fx('spark_shower', { pos: at, scale: 1.8 }); ctx.cameraRig.shake(0.45, { pos: at, radius: 60 }); ctx.game.slowmo?.(0.45, 0.35); yield 0.35; }

/** It waits for the wax: the lantern is lifted off, the seal turns its face to the deck, and it lies open to fire. Ends early once a third of it has been shot away. */
export function* open(b, { seconds = 5, cause = 'pattern' } = {}) {
  const { rig, ctx } = b, W = seconds / Math.sqrt(ctx.difficulty.tempo), flag = (on, time) => ctx.events.emit('underwriter:open', { name: 'seal', on, time, pos: rig.at('seal').clone() }); b.pierced = false; b.floorLeft = Math.ceil(b.sealLeft * 3 - 1e-6) - 1; let wax = null;
  try {
    b.stagger(true); rig.head.look = 0; rig.hood.target = 1; rig.seal.target = 1; b.glow.ringT = 0.25; b.glow.sealT = 1.4; b.targetParts = ['seal']; wax = b.loop('wax_drip', { node: rig.get('hood'), scale: 1 }); b.tell('open', 'start', W, rig.at('seal', _v), { cause }); yield 0.45; b.open = true; flag(true, W); const t0 = b.script.now; yield () => b.pierced || b.script.now - t0 > W;
    if (b.pierced) { const at = rig.at('seal').clone(), n = 3 - Math.round(b.sealLeft * 3); b.open = false; ctx.game.hitstop?.(90); ctx.game.slowmo?.(0.35, 0.45); b.glow.seal = 4; b.boom(at, 'medium', 5); b.fx('spark_shower', { pos: at, scale: 2 }); rig.jolt.kick(-6); if (b.sealLeft > 0) { b.part(`seal_${n}`, at); b.supply(true); yield 1.5; } }
  } finally { b.open = false; b.targetParts = []; flag(false, 0); rig.hood.target = 0; rig.seal.target = 0; b.glow.ringT = 1; b.glow.sealT = 0.15; b.end(wax); b.stagger(false); b.tell('open', 'end', 0, rig.at('seal', _v)); }
}
