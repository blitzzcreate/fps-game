// Phase 1, "Apologies for absence": the Chair is shuttered. It moves the room at the player: drawers out of the walls, bays that rise and sink, canisters from the message tubes, the seal press.
// Three governors in the pits of the hoists run the room. A car dropped on one breaks it; or shoot it while its glass is up, for 3 s after its car has come down to the lower stop.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';
import { FLOOR, G1 } from './arena.js';
import { press, scribble } from './hands.js';
import { HOISTS } from './rig.js';

const _w = new Vector3();
/** The drawers: their lanes, z, from the rear. */ export const LANES = [19, 11, -6, -12];

export function* phase1(b) {
  b.setPhase(1); b.targetParts = b.governorsLeft(); for (const h of b.governorsLeft()) b.rig.gov[h.slice(-1)].vT = 7; yield 1.4;
  const jobs = [b.script.run(agenda(b)), b.script.run(clerk(b)), b.script.run(staff(b)), b.script.run(scribble(b))]; try { yield () => b.governorsLeft().length === 0; } finally { for (const j of jobs) j.stop(); b.unlockAll(); }
}
function* agenda(b) {
  const list = [() => drawers(b), () => canisters(b, { count: 2 + (b.lost > 0) }), () => press(b), () => bays(b), () => canisters(b, { count: 3 }), () => drawers(b, { count: 2 })];
  for (let i = 0; ; i++) { yield* list[i % list.length](); if (b.temper > 0 && i % 2) yield* canisters(b, { count: 1 + b.temper }); yield b.gap(i ? 1.2 - 0.2 * b.lost : 1.6); }
}
/** He learns: from the first broken governor on he locks the brake plates and lets them go for a few seconds, one hoist at a time. */
function* clerk(b) {
  yield () => b.lost > 0; const D = b.ctx.difficulty; let last = null;
  for (;;) {
    const n = b.lost, left = HOISTS.filter((h) => b.governors[h].alive); for (const h of left) b.lock(h, true); let t = 0; const T = (n > 1 ? 18 : 14) * Math.min(1.1, Math.max(1, D.tempo)); while (t < T && b.lost === n) t += yield;
    // Two left: not the same one twice running, so that both get their turn.
    const pick = left.find((h) => h !== last && b.governors[h].alive) ?? left[0]; last = pick; if (!pick || b.lost !== n) continue; b.lock(pick, false); t = 0; while (t < 6.5 / Math.min(1.1, D.tempo) && b.lost === n) t += yield;
  }
}
/** Ushers and registrars, brought up by the hoists. */
function* staff(b) { yield b.gap(9); for (;;) { if (b.count() < 2) { if (b.lost > 1 && b.count('registrar') < 1) b.registrar(); else b.usher(); } const n = b.lost; let t = 0; while (t < b.gap(17) && b.lost === n) t += yield; yield b.gap(2.5); } }

/** Filing drawers across the lanes nearest to the player. Step out of the lane. */
export function* drawers(b, { count = 1, names = null, warn = null } = {}) {
  const { arena: A } = b, D = b.ctx.convoyArt?.drawers, l = A.player(), at = A.where(); if (!names && (l.y > FLOOR + 1.3 || at === 'lift')) { yield* canisters(b, { count: count + 1 }); return; } const T = warn ?? b.windup(1.1), fired = [];
  const pool = names ?? LANES.flatMap((z, i) => ['l', 'r'].map((s) => [`drawer_${s}${i + 1}`, Math.abs(z - l.z) + ((s === 'l') === l.x < 0 ? 0 : 6 + Math.abs(l.x) * 0.3), s, z])).filter((q) => !b.floor.blocked(q[2], q[3])).sort((p, q) => p[1] - q[1]).map((q) => q[0]);
  for (const n of pool) { if (fired.length >= (names ? names.length : count)) break; if (D?.fire?.(n, { warn: T + fired.length * (names ? 0 : 0.5) })) fired.push(n); } if (!fired.length) { yield* canisters(b, { count: 2 }); return; }
  const z = LANES[+fired[0].slice(-1) - 1], pos = A.world(fired[0].includes('_l') ? -13 : 13, FLOOR + 1, z); b.tell('drawers', 'telegraph', T, pos, { names: fired }); b.slap(fired[0].includes('_l') ? 'l' : 'r'); yield T; b.tell('drawers', 'start', 0.35, pos, { names: fired }); yield 0.9 + 0.5 * (names ? 0 : fired.length - 1); b.tell('drawers', 'end', 0, pos, { names: fired });
}

/** The bay under the player sinks or rises, and one next to it does the opposite. It hurts nobody; what comes after it finds the player in a hole or on a step. */
export function* bays(b) {
  const { arena: A, floor: F, ctx } = b, l = A.player(), q = F.under(l.x, l.z); if (!q || l.y > FLOOR + 2) { yield* canisters(b, { count: 3 }); return; }
  const up = ctx.rng.next() < 0.5, mate = F.list.find((o) => o.side === q.side && o.inner !== q.inner && o.row === q.row), next = F.list.find((o) => o.side === q.side && o.inner === q.inner && o.row === (q.row ? q.row - 1 : 1)), pos = A.world(q.x, FLOOR, q.z); b.tell('bays', 'telegraph', 1, pos, { names: [q.name] }); b.rig.head.speed = 8;
  F.set(q.name, up ? 1.1 : -1); F.set(mate.name, up ? -1 : 1.1); F.set(next.name, up ? -1 : 0); yield 1; b.tell('bays', 'start', 0.8, pos); yield 0.9; b.rig.head.speed = 4; b.tell('bays', 'end', 0, pos); const n = (b.bayTurn = (b.bayTurn ?? 0) + 1);
  b.script.run((function* () { yield 9; if (b.bayTurn === n && b.phase === 1) F.settle(); })()); yield* canisters(b, { count: 2, warn: 1.35 });
}

/** Message canisters drop out of the tubes under the ceiling onto marked circles, one after another. Keep moving. */
export function* canisters(b, { count = 3, x, z, warn = null, gap = 0.62 } = {}) {
  const { arena: A } = b, live = new Set(); try { for (let i = 0; i < count; i++) { live.add(b.script.run(canister(b, warn ?? b.windup(i ? 1.2 : 1.45), { x, z }))); yield gap; } yield () => [...live].every((j) => j.done); } finally { for (const j of live) j.stop(); b.tell('canisters', 'end', 0, A.world(0, FLOOR, 0)); }
}
const FALL = 0.55, G = 20; /** Radius of a burst. */ export const BURST = 2.1;
/** One canister, T seconds from now. With x and z it is aimed there; otherwise at the player until half a second before it lands. */
export function* canister(b, T, { x, z, y, amount = 18, quiet = false } = {}) {
  const { arena: A, ctx } = b; let X = 0, Yy = 0, Z = 0, can = null; const ride = x === undefined ? A.riding() : null; if (ride && ride.state === 'running') ctx.convoyArt.hoists.hold?.('boardroom', ride.id, T + 0.4); /* it stops the car first: a mark on something that moves would lie */
  const pick = () => { const l = A.player(); X = A.clampX(x ?? l.x); Z = A.clampZ(z ?? l.z); Yy = y ?? A.ground(X, Z, x === undefined ? l.y : G1 + 6); }; pick(); let mark = A.circle(X, Yy, Z, BURST, T);
  try {
    if (!quiet) b.tell('canisters', 'telegraph', T, A.world(X, Yy, Z)); for (let t = 0; t < T; ) { t += yield; if (x === undefined && t < T - FALL - 0.17) { pick(); mark?.set?.({ pos: A.world(X, Yy + 0.03, Z) }); } if (!can && t >= T - FALL) can = shoot(b, X, Yy, Z, T - t, amount, quiet); }
    let t = 0; while (can?.alive && t < 0.4) t += yield; if (can?.alive) { can.alive = false; burst(b, X, Yy, Z, amount, quiet); }
  } finally { A.drop(mark); if (can?.alive) can.alive = false; }
}
/** Let a canister go over a place, so that it lands in T seconds: out of the ceiling, or out of the tube under a gallery's floor. */
export function shoot(b, x, y, z, T, amount, quiet = false) {
  const { arena: A, ctx } = b, h = clamp(A.room(x, y, z) - 0.4, 1, 13.6), v = h / T - 0.5 * G * T; if (!quiet || ctx.rng.next() < 0.25) b.sound('tube_whoosh', { pos: A.world(x, y + h, z), volume: 0.8 }); // (the mouth is wherever the tube runs)
  return ctx.combat.spawnProjectile({ kind: 'tube_canister', pos: A.world(x, y + h, z), vel: _w.set(0, -v, 0), gravity: G, damage: 0, radius: 0.14, life: 3, team: 'enemy', source: 'chairman', onHit: (hit, p) => { const l = A.G.toLocal(p.pos.clone()); burst(b, l.x, l.y, l.z, amount, quiet); } });
}
export function burst(b, x, y, z, amount = 18, quiet = false) {
  const { arena: A, ctx } = b, at = A.world(x, y + 0.1, z); if (!quiet) b.tell('canisters', 'start', 0, at); ctx.cameraRig.shake(0.18, { pos: at, radius: 14 }); if (!(amount > 0) || !b.active || b.dying) return;
  const l = A.player(), d = Math.hypot(l.x - x, l.z - z); if (d < BURST + 0.05 && l.y - y < 1.7 && y - l.y < 1.9 && (d < 1 || A.sees(_w.copy(at).setY(at.y + 0.7)))) A.strike(amount, { dir: _w.set(l.x - x, 0.4, l.z - z), weapon: 'chairman_canister', type: 'explosive', point: at }); b.crush((e) => Math.hypot(e.x - x, e.z - z) < BURST && Math.abs(e.y - y) < 2.4, 60, 'chairman_canister');
}
