// The Paymaster's attacks, usable in any phase, and the walking between them. Each is a generator for the boss module's script runner; `finally` puts everything away.
import { Vector3 } from 'three';
import { clamp, damp, ease, lerp } from '../core/math.js';
import { tween } from '../boss/script.js';
import { EAVES, FLOOR, INK, ROOF } from './arena.js';
import { slug } from './hazards.js';

const _v = new Vector3(), _w = new Vector3(), _e = new Vector3(), f_ = {};
const bodyBox = (b, pad = 0) => b.arena.gapBox(b.rig.root.matrixWorld, 0, 3.1, 0, 2.75 + pad, 3.1, 2.7 + pad);

// ───────────────────────── walking
/** Keeps it on the move while nothing else does: it closes in, prowls round the player, and prefers places from which it can see them. only: names it may go to. */
export function* prowl(b, { only = null, near = 9 } = {}) {
  let t = 0; for (;;) { const dt = yield; t += dt; const W = b.walker; if (b.stand || b.staggered || W.over > 0) { if (!b.own) W.stop(); t = 9; continue; } if (!W.still && t < 2.6) continue; const n = choose(b, only, near); if (n && W.go(n)) t = 0; }
}
export function choose(b, only, near) {
  const W = b.walker, l = b.arena.player(), here = W.at?.name ?? W.to.name, D = W.field(here); let best = null, bs = Infinity;
  for (const n of W.nodes.values()) {
    if (n.tier !== W.tier || !D.has(n.name) || (only ? !only.includes(n.name) : n.name.startsWith('step_'))) continue; const d = Math.hypot(n.x - l.x, n.z - l.z); let s = Math.abs(d - near) + D.get(n.name) * 0.18 + b.ctx.rng.range(0, 4); if (n.name === here) s += 7;
    b.arena.world(n.x, n.y + 5.4, n.z, _v); if (!b.arena.sees(_v)) s += 9; /* it swaggers about under its own ropeway */ if (/^[bd]/.test(n.name) && b.phase === 1 && b.sealsLeft().length === 3) s -= 3; /* once bitten it keeps from under the cables for a while */ if (/^[bd]/.test(n.name) && b.script.now < b.wary) s += 9; if (s < bs) { bs = s; best = n.name; }
  } return best;
}

// ───────────────────────── coin guns
/** The coin guns run along a marked lane through the player's place; with two guns there is a second lane beside it. Step out of the lane, or stand behind something. */
export function* strafe(b, { guns = 1, side = null } = {}) {
  const { arena: A, rig, ctx } = b; if (A.where() === 'bucket') { yield* flak(b); return; } const L = [], marks = [], T = b.windup(1.05), s2 = side ?? ctx.rng.sign(); const mk = () => ({ a: new Vector3(), b: new Vector3() }); for (let i = 0; i < guns; i++) L.push(mk());
  const pick = () => { const l = A.player(), y = A.ground(), dx = l.x - rig.pos.x, dz = l.z - rig.pos.z, d = Math.hypot(dx, dz) || 1, x = dx / d, z = dz / d, back = Math.min(5, Math.max(1.5, d - 2.5)); L.forEach((q, i) => { const o = i * s2 * 3.1; q.a.set(l.x - x * back - z * o, y, l.z - z * back + x * o); q.b.set(l.x + x * 7 - z * o, y, l.z + z * 7 + x * o); if (y > ROOF - 0.3 && Math.abs(l.x) > EAVES.in - 0.3) for (const p of [q.a, q.b]) p.x = Math.sign(l.x) * clamp(p.x * Math.sign(l.x), EAVES.in + 0.2, EAVES.out - 0.3); for (const p of [q.a, q.b]) { p.x = clamp(p.x, -21.4, 21.4); p.z = clamp(p.z, -37.3, 37.4); } }); };
  const lane = (q) => ({ from: A.world(q.a.x, q.a.y + 0.03, q.a.z), to: A.world(q.b.x, q.b.y + 0.03, q.b.z) });
  try {
    pick(); for (const q of L) marks.push(A.strip(q.a.x, q.a.z, q.b.x, q.b.z, q.a.y, 1.5, T, { color: INK })); b.tell('strafe', 'telegraph', T, rig.at('gun_l', _v)); const gun = (i) => 'lr'[guns > 1 ? i : b.gunSide()];
    const g = L.map((_, i) => gun(i)); g.forEach((k, i) => { rig.aimAt[k] = A.world(L[i].a.x, L[i].a.y, L[i].a.z); }); for (let t = 0; t < T; ) { t += yield; b.glow.gunT = 0.3 + 0.7 * (t / T); if (t < T - 0.4) { pick(); L.forEach((q, i) => { marks[i]?.set?.(lane(q)); A.world(q.a.x, q.a.y, q.a.z, rig.aimAt[g[i]]); }); } }
    for (const m of marks) A.drop(m); const RUN = 1.15, R = 0.075; b.tell('strafe', 'start', RUN, rig.at('muzzle_l', _v)); let next = 0; b.glow.gunT = 1.2;
    for (let t = 0; t < RUN; ) { t += yield; const u = Math.min(1, t / RUN); L.forEach((q, i) => { const p = _w.lerpVectors(q.a, q.b, u); A.world(p.x, p.y + 0.35, p.z, rig.aimAt[g[i]]); }); if ((next -= b.script.dt) <= 0) { next += R; g.forEach((k, i) => { rig.gun[k].kick = 1; const m = rig.at(`muzzle_${k}`, new Vector3()); slug(b, m, rig.aimAt[k].clone().add(_e.set(ctx.rng.range(-1, 1), 0, ctx.rng.range(-1, 1)).multiplyScalar(0.25 + m.distanceTo(rig.aimAt[k]) * 0.011))); b.fx('muzzle_coin', { pos: m, node: rig.loc[`muzzle_${k}`], dir: rig.aimAt[k].clone().sub(m).normalize(), scale: 1 }); void i; }); } }
  } finally { for (const m of marks) A.drop(m); rig.aimAt.l = rig.aimAt.r = null; b.glow.gunT = 0; b.tell('strafe', 'end', 0); }
}
/** Somebody rides a bucket: both guns lead them, a blue line shows where. Drop flat behind the salt, or jump. */
export function* flak(b) {
  const { arena: A, rig, ctx } = b, T = b.windup(1.3), rays = [], at = new Vector3(), vel = new Vector3(); const lead = () => { A.velocity(vel); at.copy(ctx.player.body.pos); at.y += 1.0; };
  try {
    lead(); for (const k of ['l', 'r']) { rig.aimAt[k] = at; rays.push(b.loop('laser_sight', { from: rig.at(`muzzle_${k}`).clone(), to: at.clone(), color: [0.4, 1, 7], width: 0.05 })); } b.tell('strafe', 'telegraph', T, rig.at('gun_l', _v));
    for (let t = 0; t < T; ) { t += yield; b.glow.gunT = 0.3 + 0.7 * (t / T); if (t < T - 0.4) lead(); else at.addScaledVector(vel, b.script.dt); ['l', 'r'].forEach((k, i) => rays[i]?.set?.({ from: rig.at(`muzzle_${k}`).clone(), to: at.clone() })); } for (const r of rays) b.end(r);
    b.tell('strafe', 'start', 0.8, rig.at('muzzle_l', _v)); vel.y = 0; for (let i = 0; i < 12; i++) { const k = 'lr'[i % 2], m = rig.at(`muzzle_${k}`, new Vector3()), d = m.distanceTo(at) / 46; rig.gun[k].kick = 1; slug(b, m, at.clone().addScaledVector(vel, d).add(_e.set(ctx.rng.range(-0.3, 0.3), ctx.rng.range(-0.3, 0.3), ctx.rng.range(-0.3, 0.3)))); b.fx('muzzle_coin', { pos: m, node: rig.loc[`muzzle_${k}`], scale: 1 }); for (let t = 0; t < 0.066; ) { const dt = yield; t += dt; at.addScaledVector(vel, dt); } }
  } finally { for (const r of rays) b.end(r); rig.aimAt.l = rig.aimAt.r = null; b.glow.gunT = 0; b.tell('strafe', 'end', 0); }
}

// ───────────────────────── stamp
/** A foreleg goes up and comes down: whoever stands under it is hit, and a ring runs out across the ground. Jump the ring. Under the belly the whole vault comes down instead. */
export function* stamp(b, { how = null } = {}) {
  const { arena: A, rig } = b, l = A.player(), up = rig.pos.y > ROOF - 1, w = A.where(), d = Math.hypot(l.x - rig.pos.x, l.z - rig.pos.z); if (how === 'plaster' || (!how && up && w.startsWith('under'))) { yield* plaster(b); return; } if (how === 'sit' || (!how && d < 3)) { yield* sit(b); return; }
  let mark = null; const T = b.windup(0.95); b.stand = true; const right = (l.x - rig.pos.x) * Math.cos(rig.yaw) - (l.z - rig.pos.z) * Math.sin(rig.yaw), f = rig.foot(right < 0 ? 'fl' : 'fr'), to = rig._home(f, 0, new Vector3()), y = rig.pos.y;
  try {
    f.own = true; mark = A.circle(to.x, y + 0.03, to.z, 2.4, T + 0.12, { color: INK }); b.tell('stamp', 'telegraph', T, A.world(to.x, y, to.z)); rig.pitch.target = 0.12; rig.roll.target = f.home.x < 0 ? -0.06 : 0.06; f.hand = new Vector3(); const F = rig.facing(f_); for (let t = 0; t < T; ) { t += yield; const u = ease.outQuad(Math.min(1, t / (T * 0.8))); f.hand.set(to.x + F.x * 0.35, y + 2.1 * u, to.z + F.z * 0.35); b.glow.gunT = 0; }
    f.hand = null; rig.step(f, to, 0.12, 0); rig.pitch.target = -0.08; yield 0.12; A.drop(mark); mark = null; hit(b, to.x, y, to.z, 2.4, 28); b.script.run(ring(b, to.x, y, to.z)); yield b.gap(0.45);
  } finally { A.drop(mark); f.own = false; f.hand = null; rig.pitch.target = 0; rig.roll.target = 0; b.stand = false; b.tell('stamp', 'end', 0); }
}
/** The moment something heavy lands: at x, y, z. */
export function hit(b, x, y, z, R, amount) {
  const { arena: A, ctx } = b, at = A.world(x, y + 0.05, z), l = A.player(), d = Math.hypot(l.x - x, l.z - z); b.tell('stamp', 'start', 0.1, at); ctx.cameraRig.shake(0.55, { pos: at, radius: 34 }); b.fx('dust_land', { pos: at, scale: 2.6 }); b.fx('dust_puff', { pos: at, scale: 2 });
  if (d < R && Math.abs(l.y - y) < 1.8) A.strike(amount * (1 - 0.3 * (d / R)), { dir: _w.set(l.x - x, 0.2, l.z - z), weapon: 'paymaster_stamp', push: new Vector3(l.x - x, 0, l.z - z).normalize().multiplyScalar(7).setY(4) }); b.crush((t) => Math.hypot(t.x - x, t.z - z) < R && Math.abs(t.y - y) < 2.5, 160, 'paymaster_stamp');
}
export const RING = { speed: 11, r: 17, damage: 18 };
export function* ring(b, x, y, z) {
  const { arena: A } = b, at = A.world(x, y + 0.06, z), h = b.fx('stomp_ring', { pos: at, radius: RING.r, speed: RING.speed, time: RING.r / RING.speed, life: RING.r / RING.speed, normal: new Vector3(0, 1, 0), color: INK, platform: A.G }); if (h) b.fxs.add(h); let done = false;
  try { for (let r = 1.6; r < RING.r; ) { const dt = yield, r0 = r; r += RING.speed * dt; const l = A.player(), d = Math.hypot(l.x - x, l.z - z); if (!done && d > r0 - 0.3 && d < r + 0.3 && l.y - y < 0.4 && l.y - y > -0.5) { if (A.strike(RING.damage, { dir: _w.set(l.x - x, 0.3, l.z - z), weapon: 'paymaster_ring', push: new Vector3(l.x - x, 0, l.z - z).normalize().multiplyScalar(4).setY(3.5) })) done = true; } } } finally { if (h) b.fxs.delete(h); }
}
/** Sits down on whoever has crept under it. */
function* sit(b) {
  const { arena: A, rig } = b, T = b.windup(1), y = rig.pos.y; let mark = null; b.stand = true; try { mark = A.circle(rig.pos.x, y + 0.03, rig.pos.z, 3.3, T, { color: INK }); b.tell('stamp', 'telegraph', T, b.center); rig.lift.target = 0.3; for (let t = 0; t < T; ) t += yield; A.drop(mark); mark = null; rig.lift.target = -2.05; rig.lift.kick(-9); yield 0.14; const { x, z } = rig.pos; hit(b, x, y, z, 3.2, 30); b.stepSound(1); b.script.run(ring(b, x, y, z)); yield 0.7; } finally { A.drop(mark); rig.lift.target = b.stoop; b.stand = false; b.tell('stamp', 'end', 0); }
}
/** On a roof with the player in the arcade below: it stamps, and the ceiling comes down in lumps on marked circles. */
function* plaster(b) {
  const { arena: A, rig } = b, live = [], R = 2; b.stand = true; const one = function* (T) { const l = A.player(); let x = l.x, z = l.z, mark = A.circle(x, FLOOR + 0.03, z, R, T); try { b.tell('stamp', 'telegraph', T, A.world(x, FLOOR, z)); for (let t = 0; t < T; ) { t += yield; if (t < T - 0.5) { const q = A.player(); x = clamp(q.x, -21, 21); z = q.z; mark?.set?.({ pos: A.world(x, FLOOR + 0.03, z) }); } } A.drop(mark); mark = null; const at = A.world(x, FLOOR + 0.1, z), l2 = A.player(); b.tell('stamp', 'start', 0.1, at); b.fx('panel_breach', { pos: A.world(x, ROOF - 0.5, z), dir: new Vector3(0, -1, 0), scale: 0.8 }); b.fx('dust_land', { pos: at, scale: 2 }); b.ctx.cameraRig.shake(0.3, { pos: at, radius: 18 }); if (Math.hypot(l2.x - x, l2.z - z) < R + 0.1 && l2.y < FLOOR + 1.8) A.strike(18, { dir: _w.set(0, -1, 0.1), weapon: 'paymaster_plaster', point: at }); } finally { A.drop(mark); } };
  try { for (let i = 0; i < 3; i++) { const f = rig.foot(i % 2 ? 'fr' : 'fl'); if (!f.swing) { rig.step(f, rig._home(f, 0, _v), 0.5, 1.1); } live.push(b.script.run(one(b.windup(i ? 1.15 : 1.4)))); yield 0.75; } yield () => live.every((j) => j.done); } finally { for (const j of live) j.stop(); b.stand = false; b.tell('stamp', 'end', 0); }
}

// ───────────────────────── charge
/** The straight way over its graph that comes nearest to the player, or null. */
export function lane(b) {
  const W = b.walker, l = b.arena.player(), w = b.arena.where(); if (w === 'bucket') return null; const mine = W.tier === 'roof' ? w.startsWith('roof_') && Math.sign(l.x) === Math.sign(W.pos.x) : !w.startsWith('roof_'); if (!mine) return null; let best = null, bp = Infinity;
  for (const r of W.runs()) { const dx = l.x - W.pos.x, dz = l.z - W.pos.z, along = dx * r.x + dz * r.z, off = Math.abs(dx * r.z - dz * r.x); if (r.ram ? r.len < 3 || along < 2 || along > r.len + 9.5 || off > 4.4 : r.len < 9 || along < 3 || along > r.len + 4.5 || off > 3.4) continue; if (off < bp) { bp = off; best = r; } } return best;
}
/** Head down along a marked lane. A dash clears it. Against an arcade it wedges itself between the pillars and is stuck for two seconds. */
export function* charge(b, { run = lane(b) } = {}) {
  if (!run) { yield* strafe(b); return; } const { arena: A, rig, walker: W, ctx } = b, T = Math.max(0.9, b.windup(0.9)), y = rig.pos.y, tip = run.ram ? 2.6 : 3; let mark = null, struck = false; b.stand = b.own = true; const yaw = Math.atan2(-run.x, -run.z), seat = [W.max, W.acc, W.brake];
  try {
    W.stop(); mark = A.strip(W.pos.x, W.pos.z, W.pos.x + run.x * (run.len + tip), W.pos.z + run.z * (run.len + tip), y + 0.03, 6, T + run.len / 13, { color: INK }); b.tell('charge', 'telegraph', T, b.center); b.face = () => yaw; b.turn = 4; rig.pitch.target = -0.13; rig.lift.target = -0.4; b.glow.lampT = 2;
    for (let t = 0; t < T; ) { t += yield; mark?.set?.({ progress: Math.min(1, t / T) }); } W.max = 13 + b.temper; W.acc = 30; W.brake = 24; W.go(run.end.name); rig.wheelV = 20; b.tell('charge', 'start', run.len / 13, b.center); let puff = 0;
    while (!W.still) {
      const dt = yield; if ((puff -= dt) < 0) { puff = 0.12; b.fx('dust_plume', { pos: A.world(rig.pos.x - run.x * 2.4, y + 0.2, rig.pos.z - run.z * 2.4), scale: 0.8 }); } if (run.ram && W.left() < 0.6) break;
      if (W.v > 4) { if (!struck && bodyBox(b) < 0) { const l = A.player(), o = (l.x - W.pos.x) * run.z - (l.z - W.pos.z) * run.x, s = o < 0 ? -1 : 1; struck = A.strike(34, { dir: _w.set(run.x, 0.2, run.z), weapon: 'paymaster_charge', push: new Vector3(run.z * s * 9 + run.x * 3, 4.5, -run.x * s * 9 + run.z * 3) }); } b.crush((t) => Math.hypot(t.x - W.pos.x, t.z - W.pos.z) < 3.2 && Math.abs(t.y - y) < 4, 300, 'paymaster_charge'); }
    }
    A.drop(mark); mark = null; if (run.ram) { const s = Math.sign(run.x); W.reset(run.end.name, true); for (let t = 0; t < 0.09; ) { t += yield; W.over = Math.min(0.95, t * 12); W._pos(); } const at = A.world(s * 15.2, FLOOR + 2.8, rig.pos.z); ctx.cameraRig.shake(0.7, { pos: at, radius: 40 }); b.fx('panel_breach', { pos: at, dir: new Vector3(-s, 0.2, 0), scale: 1.2 }); b.fx('dust_land', { pos: A.world(s * 14.5, FLOOR, rig.pos.z), scale: 2.5 }); b.boomless(at); rig.pitch.kick(2.2); rig.lift.kick(-2); b.tell('charge', 'end', 0); b.stagger(true, 'pillar'); rig.pitch.target = -0.1; b.glow.lampT = 0.35; for (let t = 0; t < 2; ) { t += yield; rig.roll.target = Math.sin(t * 13) * 0.05; } b.stagger(false); while (W.over > 0) { W.over = Math.max(0, W.over - (yield) * 3); W._pos(); } }
  } finally { A.drop(mark); [W.max, W.acc, W.brake] = seat; W.stop(); b.face = null; b.turn = null; b.stand = b.own = false; rig.pitch.target = rig.roll.target = 0; rig.lift.target = b.stoop; b.glow.lampT = 1; rig.wheelV = 0; if (!run.ram) b.tell('charge', 'end', 0); if (b.staggered === 'pillar') b.stagger(false); }
}

// ───────────────────────── the ropeway
export const reachable = (b, q, r) => { const l = b.arena.G.toLocal(q.pos, _v); return Math.hypot(l.x - b.rig.pos.x, l.z - b.rig.pos.z) < r; };
/** A foreleg knocks a bucket that passes overhead off its balance. The leg goes up first: whoever is quick shoots the plate before it lands. */
export function* swat(b, { bucket } = {}) {
  const { rig, arena: A } = b, R = b.ctx.convoyArt?.ropeway; if (!bucket) return; const T = b.windup(0.95); b.stand = true; const l = A.G.toLocal(bucket.pos, new Vector3()), right = (l.x - rig.pos.x) * Math.cos(rig.yaw) - (l.z - rig.pos.z) * Math.sin(rig.yaw), f = rig.foot(right < 0 ? 'fl' : 'fr');
  try {
    b.tell('swat', 'telegraph', T, bucket.pos); f.own = true; f.hand = f.p.clone(); rig.pitch.target = 0.3; rig.lift.target = 0.5; const from = f.p.clone(); b.face = () => { A.G.toLocal(bucket.pos, l); return Math.atan2(-(l.x - rig.pos.x), -(l.z - rig.pos.z)); };
    for (let t = 0; t < T; ) { t += yield; A.G.toLocal(bucket.pos, l); l.y -= 2.7; const u = ease.inOutQuad(Math.min(1, t / T)); f.hand.lerpVectors(from, l, u * 0.86); }
    b.tell('swat', 'start', 0.2, bucket.pos); f.hand.copy(l); yield 0.1; if (bucket.full && bucket.state === 'riding') { b.mine.add(bucket); R?.release?.(bucket, 'paymaster'); b.fx('sparks', { pos: bucket.pos, scale: 1.6 }); } yield 0.25;
  } finally { b.face = null; f.hand = null; f.own = false; rig.pitch.target = 0; rig.lift.target = b.stoop; b.stand = false; b.tell('swat', 'end', 0); }
}
/** The horn: a line of the ropeway is stopped for a few seconds, and somebody is sent for. */
export function* notice(b, { line = 'e', seconds = 4, call = 'bailiff' } = {}) {
  const T = 0.9; try { b.tell('notice', 'telegraph', T); b.glow.chase = 1; yield T; b.tell('notice', 'start', 0.5); b.glow.lamp = 2.4; b.rig.pitch.kick(0.6); const R = b.ctx.convoyArt?.ropeway; if (line) R?.hold?.('square', line, seconds); if (call) b.call(call, { line: call === 'lineman' ? 'f' : null }); yield 0.5; } finally { b.glow.chase = 0; b.tell('notice', 'end', 0); }
}

// ───────────────────────── up and down
/** From the paving onto an arcade roof: forelegs up, a heave, hind legs after. From the step node it stands on. */
export function* climb(b) {
  const { rig, walker: W, arena: A } = b, S = W.at, R = W.get(S?.up); if (!R || S.tier !== 'floor') return false; const s = Math.sign(R.x), yaw = -s * Math.PI / 2; b.stand = b.own = b.busyLegs = true; W.stop();
  try {
    b.face = () => yaw; b.turn = 3; b.tell('climb', 'telegraph', 0.8); for (let t = 0; t < 2 && (t < 0.5 || Math.abs(b.yawOff(yaw)) > 0.06); ) t += yield; b.tell('climb', 'start', 2.3); b.sound('paymaster_climb', { node: rig.loc.center, volume: 1 });
    rig.auto = false; b.manual = true; const foot = (k, x, z, y, T, lift) => rig.step(rig.foot(k), _v.set(s * x, y, z), T, lift), z = R.z, Z = (k) => z + rig.spot(rig.foot(k).home.x, 0, _w).z - rig.pos.z; b.climbing = true;
    foot('fl', 16.0, Z('fl'), ROOF, 0.45, 1.6); yield 0.16; foot('fr', 16.0, Z('fr'), ROOF, 0.45, 1.6); rig.pitch.target = 0.2; const go = function* (T, x0, y0, x1, y1, e) { yield* tween(T, (k) => { rig.pos.set(s * lerp(x0, x1, k), lerp(y0, y1, k), z); }, e); };
    yield* go(0.55, 12.1, FLOOR, 12.7, FLOOR + 1.35, ease.inOutQuad); A.world(s * 15.4, ROOF, z, _e); b.fx('plaster_puff', { pos: _e, scale: 2.4 }); b.fx('dust_land', { pos: _e, scale: 2 }); foot('fr', 18.6, Z('fr'), ROOF, 0.4, 0.5);
    b.script.run((function* () { yield 0.18; foot('hl', 15.9, Z('hl'), ROOF, 0.62, 1.0); yield 0.16; foot('fl', 18.9, Z('fl'), ROOF, 0.4, 0.5); yield 0.06; foot('hr', 15.9, Z('hr'), ROOF, 0.62, 1.0); })()); yield* go(0.85, 12.7, FLOOR + 1.35, 16.2, ROOF + 0.3, ease.inOutQuad); rig.pitch.target = -0.04;
    foot('fl', 20.3, Z('fl'), ROOF, 0.4, 0.4); yield* go(0.7, 16.2, ROOF + 0.3, 18.4, ROOF, ease.outQuad); b.fx('dust_land', { pos: A.world(s * 18.4, ROOF, z), scale: 2.4 }); b.ctx.cameraRig.shake(0.4, { pos: b.center, radius: 40 }); W.reset(R.name, true); return true;
  } finally { b.landed(); b.tell('climb', 'end', 0); }
}
/** Off the roof again, at a roof node with a step under it: one leap onto a marked circle. fall: it does not mean to. */
export function* leap(b, { fall = false } = {}) {
  const { rig, walker: W, arena: A } = b, R = W.at, S = R?.up ? W.get(R.up) : null; if (!S || R.tier !== 'roof') return false; const s = Math.sign(R.x), yaw = s * Math.PI / 2; let mark = null; b.stand = b.own = b.busyLegs = true; W.stop(); const T = fall ? 1 : b.windup(1);
  try {
    b.face = () => yaw; b.turn = 3; mark = A.circle(S.x, FLOOR + 0.03, S.z, 3.7, T + 0.75, { color: INK }); b.tell('climb', 'telegraph', T + 0.75, A.world(S.x, FLOOR, S.z)); if (fall) { b.sound('metal_groan', { node: rig.loc.under, volume: 1 }); rig.roll.target = 0.16; } rig.lift.target = -0.7; for (let t = 0; t < T || (t < 2.4 && Math.abs(b.yawOff(yaw)) > 0.1); ) t += yield;
    b.tell('climb', 'start', 0.75); b.climbing = true; rig.auto = false; b.manual = true; const z = R.z, x0 = R.x, y0 = rig.pos.y; for (const f of rig.feet) f.own = true; rig.lift.target = 0; rig.pitch.target = fall ? -0.32 : -0.12; rig.lift.kick(3); const at = new Vector3();
    yield* tween(0.75, (k) => { rig.pos.set(lerp(x0, S.x, k), lerp(y0, FLOOR, k * k) + Math.sin(Math.PI * k) * 0.9 * (1 - k), z); for (const f of rig.feet) { rig.spot(f.home.x * (1 + 0.1 * Math.sin(k * 3)), f.home.z * (1 + 0.25 * Math.sin(Math.PI * k)), at); f.swing = false; f.p.set(at.x, Math.max(FLOOR, rig.pos.y + 0.35 * Math.sin(Math.PI * k) + (at.x * s > EAVES.in && rig.pos.y > ROOF - 2 ? 0 : 0)), at.z); } }, ease.linear);
    A.drop(mark); mark = null; W.reset(S.name, true); rig.lift.kick(fall ? -11 : -7); hit(b, S.x, FLOOR, S.z, 3.7, fall ? 30 : 26); if (fall) b.sound('paymaster_fall', { pos: A.world(S.x, FLOOR, S.z), volume: 1 }); else b.stepSound(1); b.fx('dust_land', { pos: A.world(S.x, FLOOR, S.z), scale: 4 }); yield fall ? 0.2 : 0.5; return true;
  } finally { A.drop(mark); b.landed(); b.tell('climb', 'end', 0); }
}
export { INK, damp };
