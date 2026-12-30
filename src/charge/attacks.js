// What it does with the beds and whoever is on them: fires the bars, throws bolts along the joints between the pans, drops fixing on marked circles, sends a surge out through every wet pan at once, runs the pans round one arm after another, throws a ring of bolts with one gap, and calls lightning down.
// All the current it uses is the works' own (ctx.convoyArt.bars and pipes): what a pan does to the player is the core's business, and the frames are the hazards'. Everything is a generator for the boss module's script runner, and cleans up after itself when it is stopped half way.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';
import { VOLT } from '../world/layout.js';
import { BOARD, EDGE, FLOOR, ROOM, WALK } from './arena.js';

const _w = new Vector3(), _u = new Vector3();
/** A bolt: how long the lane stands still before it comes, half its width off the boards and along them, m/s, what it costs. */ export const BOLT = { still: 0.8, half: 0.9, walk: WALK + 0.15, speed: 45, amount: 26 };
/** Fixing: radius, how long it holds, seconds in the air, how long what it leaves stands, how many of those at once. */ export const FIX = { r: 1.6, hold: 2.5, fly: 0.8, seconds: 20, most: 6 };
/** Lightning: radius, what it costs. */ export const STRIKE = { r: 2.3, amount: 24 };
/** The order in which it runs the bars round, and seconds from one to the next: with the brine that stands in all of them each takes two pans, and the last arm the middle as well. */
export const SWEEPS = { spiral: [['b_n1'], ['b_n3'], ['b_n9'], ['b_n7']], counter: [['b_n7'], ['b_n9'], ['b_n3'], ['b_n1']], across: [['b_n1', 'b_n9'], ['b_n3', 'b_n7']] }, STEP = 1.1;

// ── the works
/** How far a place is from the copper of a bar, in plan. */
export function fromBar(def, x, z) { let d = 1e9; for (let i = 0; i + 1 < def.pts.length; i++) { if (def.over?.includes(i)) continue; const [ax, az] = def.pts[i], [bx, bz] = def.pts[i + 1], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; }
const free = (b) => (b.works.bars?.list ?? []).filter((q) => q.platform === ROOM && q.state === 'ready' && !q.locked);
/** The bar whose current would get to a pan soonest, as things stand. */
function towards(b, pan) { let best = null, bt = 1e9; const I = b.ctx.physics.current; for (const q of free(b)) for (const r of I.reach(ROOM, q.id)) if (r.kind === 'pan' && r.id === pan && r.t < bt) { bt = r.t; best = q; } return best; }
/** The wet pans it could get at from here, for the dial and the frames. */ const reached = (b, ids) => [...new Set(ids.flatMap((id) => b.ctx.physics.current.reach(ROOM, id).filter((r) => r.kind === 'pan').map((r) => r.id)))];
/** A bar goes live under the player: the pan they stand in if there is brine to carry it, a standpipe opened first if it is dry, else the copper nearest to them. Whatever it fires, the string that hangs nearest is bare for a moment. */
export function* fire(b, { bar = null } = {}) {
  const { arena: A, works: W } = b; if (!W.bars) { yield 0.5; return; } const l = A.player(), p = A.pan(l.x, l.z, 0.8), state = p && W.pans.get(ROOM, p.id)?.state; let q = bar ? W.bars.get(ROOM, bar) : null;
  if (!q && p && state === 'dry') { const w = W.pipes.list.find((k) => k.platform === ROOM && k.pan === p.id); if (w && W.pipes.open(ROOM, w.id, 'charge')) { b.tell('fire', 'telegraph', VOLT.warnBy, A.world(...((c) => [c[0], FLOOR, c[1]])(w.def.at)), { pipe: w.id }); yield VOLT.warnBy + VOLT.flood + 0.1; } }
  const m = A.player(), at = A.pan(m.x, m.z, 0.8); q ??= (at && towards(b, at.id)) || free(b).sort((x, y) => fromBar(x.def, m.x, m.z) - fromBar(y.def, m.x, m.z))[0]; if (!q || !W.bars.fire(ROOM, q.id, 'charge')) { yield 0.4; return; }
  const [x, z] = q.def.pts[1], pos = A.world(x, q.def.y, z); b.tell('fire', 'telegraph', VOLT.warnBy, pos, { bar: q.id }); b.flare = Math.max(b.flare, 0.7); yield VOLT.warnBy; b.tell('fire', 'start', VOLT.live, pos, { bar: q.id }); if (b.phase === 1) b.bare(q.def); yield VOLT.live; b.tell('fire', 'end', 0, pos, { bar: q.id });
}

// ── bolts
/** One bolt down a lane: along the boards if the player is on them, from one end to the other; otherwise straight at them, and then something solid between is cover. */
export function* bolt(b, { warn = 1.7, amount = BOLT.amount } = {}) {
  const { arena: A, drive: D, rig } = b; if (A.where() === 'far') { yield 0.4; return; } const T = b.windup(warn), L = {}; let mark = null; const info = () => ({ from: A.world(L.x0, L.y, L.z0), to: A.world(L.x1, L.y, L.z1), width: L.half * 2, still: BOLT.still, joint: !!L.walk });
  const l0 = A.player(), j = A.joint(l0.x, l0.z, 0.25); if (j) { const flip = Math.hypot(j.x0 - D.x, j.z0 - D.z) > Math.hypot(j.x1 - D.x, j.z1 - D.z); Object.assign(L, { walk: j, x0: flip ? j.x1 : j.x0, z0: flip ? j.z1 : j.z0, x1: flip ? j.x0 : j.x1, z1: flip ? j.z0 : j.z1, y: BOARD, half: BOLT.walk }); }
  const aim = () => { if (L.walk) return; const l = A.player(), d = Math.hypot(l.x - D.x, l.z - D.z) || 1, ux = (l.x - D.x) / d, uz = (l.z - D.z) / d, s = Math.max(0, d - 14); Object.assign(L, { x0: D.x + ux * s, z0: D.z + uz * s, x1: l.x + ux * 5, z1: l.z + uz * 5, y: FLOOR, half: BOLT.half }); };
  try {
    aim(); mark = A.strip(L.x0, L.z0, L.x1, L.z1, L.y, L.half * 2, T); b.tell('bolt', 'telegraph', T, A.world(L.x0, L.y, L.z0), info()); b.fx('bolt_charge', { node: rig.loc.eyes, seconds: T, scale: 1.6 }); for (let t = 0; t < T; ) { t += yield; b.glow.lampT = 0.7 + (0.6 * t) / T; if (t < T - BOLT.still && !L.walk) { aim(); mark?.set?.({ from: A.world(L.x0, L.y + 0.04, L.z0), to: A.world(L.x1, L.y + 0.04, L.z1) }); } }
    const i = info(), len = Math.hypot(L.x1 - L.x0, L.z1 - L.z0) || 1, ux = (L.x1 - L.x0) / len, uz = (L.z1 - L.z0) / len; b.tell('bolt', 'start', len / BOLT.speed, i.from, i); b.flare = 1.6; b.fx('bolt', { from: rig.at('lamp', _w).clone(), to: i.from.clone(), seconds: 0.3 }); b.fx('bolt', { from: i.from.clone(), to: i.to.clone(), seconds: 0.45 }); b.sound('charge_bolt', { pos: i.from, volume: 1 }); b.ctx.cameraRig.shake(0.18, { pos: i.to, radius: 24 }); let hit = false;
    for (let s = 0; s < len + 1; ) { s += BOLT.speed * (yield); if (hit) continue; const l = A.player(), u = (l.x - L.x0) * ux + (l.z - L.z0) * uz, v = Math.abs(-(l.x - L.x0) * uz + (l.z - L.z0) * ux); if (u > s || u < s - 5 || u < -0.3 || u > len + 0.3 || v > L.half + 0.2 || l.y > L.y + 2.2) continue; if (!L.walk && !A.sees(l.x, FLOOR + 1.1, l.z, L.x0, FLOOR + 1.1, L.z0, (c) => ['charge', 'gantry', 'bar', 'post'].includes(c.kind))) continue; hit = A.strike(amount, { dir: _w.set(ux, 0.2, uz), push: _u.set(ux * 5, 3, uz * 5), weapon: 'charge_bolt' }); }
    b.crush((e) => { const u = (e.x - L.x0) * ux + (e.z - L.z0) * uz, v = Math.abs(-(e.x - L.x0) * uz + (e.z - L.z0) * ux); return u > 0 && u < len && v < L.half && e.y < FLOOR + 2.4; }, 40, 'charge_bolt');
  } finally { A.drop(mark); b.glow.lampT = 0.7; b.tell('bolt', 'end', 0, b.eyes); }
}
/** Bolts all round the player, circle beside circle, and one gap. */
export function* ring(b, { seed = null } = {}) {
  const { arena: A, ctx } = b, w = A.where(); if (w === 'far') { yield 0.4; return; } const l = A.player().clone(), T = b.windup(2.4), S = 3, R = 1.75, cells = [], jobs = [], body = A.P.body;
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = l.x + (i + (j & 1 ? 0.5 : 0)) * S, z = l.z + j * S * 0.87, d = Math.hypot(x - l.x, z - l.z); if (d > S * 2.7 || Math.abs(x) > EDGE[0] + 0.6 || Math.abs(z) > EDGE[1] + 0.6) continue; const [u, v] = b.drive.from(x, z); if (Math.abs(u) < 10.6 && Math.abs(v) < 2.8) continue; cells.push({ x, y: A.ground(x, z), z, d }); }
  // The gap: near, with room to stand and nothing in between, and where the player is looking if there is one there.
  const eye = A.world(l.x, l.y + 1, l.z), fit = cells.filter((c) => c.d > 1.4 && c.d < S * 1.6 && A.clearAt(c.x, c.z, 0.45) && !ctx.physics.overlapsCapsule(A.world(c.x, c.y + 0.04, c.z, _u), body.radius + 0.1, 1.8, 0.03) && ctx.physics.clearLine(eye, A.world(c.x, c.y + 0.6, c.z))), look = A.P.forward, seen = look ? fit.filter((c) => ((c.x - l.x) * look.x + (c.z - l.z) * look.z) / c.d > 0.45) : [], from = seen.length ? seen : fit, safe = from[Math.floor((seed ?? ctx.rng.next()) * from.length) % (from.length || 1)] ?? { x: l.x, y: FLOOR, z: l.z }, gap = A.world(safe.x, safe.y, safe.z);
  b.tell('ring', 'telegraph', T, gap, { gap: gap.clone() }); b.fx('bolt_charge', { node: b.rig.loc.eyes, seconds: T, scale: 2 }); try { for (const c of cells) if (Math.hypot(c.x - safe.x, c.z - safe.z) > R + 0.5) jobs.push(b.script.run(drop(b, T + Math.min(0.4, c.d * 0.04), { x: c.x, y: c.y, z: c.z, r: R, amount: 18, weapon: 'charge_bolt', fx: c.d < S * 1.4 }))); yield T; b.flare = 1.4; b.sound('charge_bolt', { pos: gap, volume: 1 }); b.tell('ring', 'start', 1, gap, { gap: gap.clone() }); yield () => jobs.every((j) => j.done); yield 0.5; } finally { for (const j of jobs) j.stop(); b.tell('ring', 'end', 0, gap); }
}
/** Something out of the air onto a circle, T seconds from now. */
function* drop(b, T, { x, y, z, r, amount, weapon, fx = true, strike = false }) {
  const { arena: A, ctx } = b, mark = A.circle(x, y, z, r, T); try {
    yield T; const at = A.world(x, y + 0.03, z), l = A.player(); if (strike) { ctx.render?.flash?.(0.8); b.fx('strike', { pos: at, radius: r, platform: A.G }); b.sound('lightning_strike', { pos: at, volume: 1 }); ctx.cameraRig.shake(0.35, { pos: at, radius: 30 }); } else if (fx) b.fx('bolt', { from: A.world(x * 0.55, 9, z * 0.55), to: at.clone(), seconds: 0.25 });
    if (b.active && !b.dying && Math.hypot(l.x - x, l.z - z) < r + 0.05 && l.y - y < 2.4) A.strike(amount, { dir: _w.set(l.x - x, 0.5, l.z - z), weapon, point: at }); b.crush((e) => Math.hypot(e.x - x, e.z - z) < r && e.y < FLOOR + 3, 60, weapon);
  } finally { A.drop(mark); }
}

// ── fixing
/** Drops of it onto lit circles: whoever stands there is held by the feet; every second one comes down where they are going. A dash breaks it. Where it meets nobody a pillar of crystal stands. */
export function* fix(b, { count = 2, x, z, gap = 0.6, hold = FIX.hold, ahead = false } = {}) { const live = new Set(); try { for (let i = 0; i < count; i++) { live.add(b.script.run(blob(b, b.windup(i ? 1.35 : 1.55), { x, z, hold, ahead: ahead || i % 2 === 1 }))); yield gap; } yield () => [...live].every((j) => j.done); } finally { for (const j of live) j.stop(); b.tell('fix', 'end', 0, b.eyes); } }
/** One of them, T seconds from now. With x and z it is aimed there; otherwise at the player until it is in the air. */
function* blob(b, T, { x, z, amount = 12, r = FIX.r, hold, ahead = false }) {
  const { arena: A, rig, ctx } = b; let X = 0, Y = 0, Z = 0, shot = null, done = false; if (x === undefined && A.where() === 'far') return; const pick = () => { const l = A.player(), v = A.P.body.vel, k = ahead ? 0.7 : 0; X = A.clampX(x ?? l.x + v.x * k); Z = A.clampZ(z ?? l.z + v.z * k); Y = A.ground(X, Z); }; pick(); const mark = A.circle(X, Y, Z, r, T);
  try {
    b.tell('fix', 'telegraph', T, A.world(X, Y, Z)); for (let t = 0; t < T; ) {
      t += yield; const left = T - t; if (x === undefined && !shot && left > FIX.fly - 0.1) { if (A.where() === 'far') return; pick(); mark?.set?.({ pos: A.world(X, Y + 0.04, Z) }); }
      if (!done && left <= FIX.fly) { done = true; const f = rig.here('eyes', _u), g = 9; b.flare = Math.max(b.flare, 0.8); b.sound('charge_fix', { node: rig.loc.eyes, volume: 0.9 }); shot = ctx.combat.spawnProjectile({ kind: 'boltshot', pos: A.world(f.x, f.y, f.z), vel: _w.set((X - f.x) / left, (Y + 0.1 - f.y) / left + 0.5 * g * left, (Z - f.z) / left), gravity: g, damage: 0, radius: 0.05, life: left, team: 'enemy', source: 'charge', data: { slug: true } }); if (shot) shot.radius = 0; /* it goes over whatever stands in the way */ }
    }
    if (shot) shot.alive = false; land(b, X, Y, Z, r, amount, hold);
  } finally { A.drop(mark); if (shot?.alive) shot.alive = false; }
}
function land(b, x, y, z, r, amount, hold) {
  const { arena: A, ctx } = b, at = A.world(x, y + 0.03, z); b.tell('fix', 'start', hold, at, { radius: r }); if (!b.active || b.dying) return; const l = A.player(), near = Math.hypot(l.x - x, l.z - z) < r + 0.05 && l.y - y < 1.4; let what = 'floor';
  if (near && A.strike(amount, { dir: _w.set(l.x - x, 0.6, l.z - z), weapon: 'charge_fix', point: at }) && A.grip(hold, 'fix')) { what = 'player'; b.fx('fix_crust', { pos: A.P.body.pos, seconds: hold, platform: A.G }); b.sound('charge_fix_hold', { pos: at, volume: 1 }); }
  else if (!near && A.clearAt(x, z, 0.5) && !A.joint(x, z, 0.3) && Math.hypot(...b.drive.from(x, z).map((v, i) => Math.max(0, Math.abs(v) - [10.6, 2.8][i]))) > 0 && b.stands.length < FIX.most) { if (b.works.pans?.pillar?.(ROOM, { x, z }, FIX.seconds, { what: 'light', by: 'charge' })) what = 'pillar'; }
  b.crush((e) => Math.hypot(e.x - x, e.z - z) < r && e.y < FLOOR + 3, 30, 'charge_fix'); ctx.events.emit('charge:fix', { id: ++b.fixed, pos: at.clone(), what });
}

// ── the demand
/** Out through every wet pan at once. Not through the one it stands in: that would take its own crust off. What the player has wetted meanwhile is another matter. */
export function* surge(b) {
  const { arena: A, works: W } = b; if (!W.bars) return; const ids = free(b).filter((q) => q.id !== 'b_n5').map((q) => q.id), T = VOLT.warnBy, at = b.center.clone(), pans = reached(b, ids);
  b.tell('surge', 'telegraph', T, at, { pans }); b.ctx.events.emit('charge:surge', { stage: 'warn', time: T, pos: at.clone(), pans }); b.surging = true; try { for (const id of ids) W.bars.fire(ROOM, id, 'charge', { warn: T }); for (let t = 0; t < T; ) { t += yield; b.build = t / T; } b.build = 0; b.flare = 2; b.rig.jolt.kick(-6); b.tell('surge', 'start', VOLT.live + VOLT.hop, at, { pans }); b.ctx.events.emit('charge:surge', { stage: 'blow', time: VOLT.live + VOLT.hop, pos: at.clone(), pans }); b.ctx.cameraRig.shake(0.3, { pos: at, radius: 60 }); yield VOLT.hop + VOLT.live; } finally { b.surging = false; b.build = 0; b.tell('surge', 'end', 0, at); }
}
/** The pans one arm after another, round the beds, inwards at the end; or crosswise. Only the boards between them, and the banks, are left. */
export function* sweep(b, { kind = 'spiral' } = {}) {
  const { arena: A, works: W } = b; if (!W.bars) return; const order = SWEEPS[kind] ?? SWEEPS.spiral, at = b.center.clone(), pans = reached(b, order.flat()); yield* settled(b); b.tell('sweep', 'telegraph', VOLT.warnBy, at, { kind, pans }); b.ctx.events.emit('charge:sweep', { pans, time: VOLT.warnBy, kind }); b.sound('charge_sweep', { node: b.rig.loc.center, volume: 1 });
  try { for (const [i, arm] of order.entries()) { for (const id of arm) W.bars.fire(ROOM, id, 'charge', { warn: VOLT.warnBy }); b.flare = Math.max(b.flare, 0.9); if (i === 1) b.tell('sweep', 'start', STEP * order.length, at, { kind, pans }); yield STEP; } yield VOLT.warnBy - STEP + VOLT.hop * 3 + VOLT.live; } finally { b.tell('sweep', 'end', 0, at); }
}
/** Until the bars are there again to be fired, but not for ever. */ function* settled(b) { const t0 = b.script.now; yield () => free(b).length >= 5 || b.script.now - t0 > 5; }

// ── lightning
/** Down on marked circles: on the player, and on the way they are going. */
export function* strike(b, { count = 3, gap = 0.65, x, z } = {}) {
  const { arena: A, ctx } = b, jobs = []; try {
    for (let i = 0; i < count; i++) { const T = b.windup(1.5), l = A.player(), v = A.P.body.vel, k = i % 2 ? 0.8 : 0, X = A.clampX(x ?? l.x + v.x * k), Z = A.clampZ(z ?? l.z + v.z * k), Y = A.ground(X, Z), pos = A.world(X, Y, Z); if (A.where() === 'far') break; b.tell('strike', 'telegraph', T, pos, { radius: STRIKE.r }); if (!i) b.sound('charge_strike_warn', { pos, volume: 1 }); jobs.push(b.script.run((function* () { yield* drop(b, T, { x: X, y: Y, z: Z, r: STRIKE.r, amount: STRIKE.amount, weapon: 'charge_strike', strike: true }); b.tell('strike', 'start', 0.3, pos, { radius: STRIKE.r }); ctx.environment?.lightning?.({ near: true }); })())); yield gap; }
    yield () => jobs.every((j) => j.done);
  } finally { for (const j of jobs) j.stop(); b.tell('strike', 'end', 0, b.eyes); }
}
