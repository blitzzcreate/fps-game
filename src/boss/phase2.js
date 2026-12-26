// Phase 2, "The Wheel": it closes in and works the deck with the bucket wheel. High sweeps are ducked, low sweeps jumped, the saw run
// and the slam side-stepped. Then the harpoon tender comes alongside, and the player's own winch takes the arm off.
import { Vector3 } from 'three';
import { clamp, clamp01, ease, lerp, noise1 } from '../core/math.js';
import RIG from './rig.json';
import { BAYS, BULWARKS, DECK } from './arena.js';
import { tween } from './script.js';

const FACE = -Math.PI / 2, R = RIG.arm_r.wheel, FORE = RIG.arm_r.fore, FULL = FORE + RIG.arm_r.carrier, SHOULDER = RIG.joints.up_r.at[0];
const _v = new Vector3(), _w = new Vector3(), _s = new Vector3(), _d = new Vector3(), UP = new Vector3(0, 1, 0);
export const TENDER = { x: -12.8, z: -82.4 };
/** Distance the base keeps: close for sweeps, further out while the tender is in between. */
const NEAR = -22.5, FAR = -32;

// ── arm poses in gun-deck coordinates (h: height above the deck)
/** Gantry level across the deck. s: {x, h, z} is a point at distance L along the arm from the elbow; roll turns the wheel flat, bend lifts it. */
const level = (b, s) => (o) => { const G = b.arena.G, S = G.toLocal(b.rig.armR.S, _s), ez = S.z + clamp((s.z - S.z) * 0.42, -5, 5), sn = clamp((s.z - ez) / s.L, -0.62, 0.62), cs = Math.sqrt(1 - sn * sn); G.toWorld(o.E.set(s.x - s.L * cs, DECK + s.h, s.z - s.L * sn), o.E); G.dirToWorld(o.dir.set(cs, 0, sn), o.dir); G.dirToWorld(o.top.set(0, 1, 0), o.top); o.roll = s.roll; o.bend = s.bend; };
/** Wheel upright with its hub at {x, h, z}, the arm coming down on it from above. */
const chop = (b, s) => (o) => { b.arena.G.toWorld(_w.set(s.x, DECK + s.h, s.z), _w); b.rig.armR.reach(o, _w, { up: s.up ?? 10.5 }); };
/** Elbow low in front of the tender, wheel raised over it: the joint is there to be hit. */
const present = (b) => (o) => { const G = b.arena.G, t = b.rig.t; G.toWorld(o.E.set(-25 + noise1(t * 0.5, 61) * 0.5, DECK + 6 + noise1(t * 0.6, 62) * 0.7, 5.4 + noise1(t * 0.45, 63) * 0.8), o.E); o.dir.set(0.44 + noise1(t * 0.4, 64) * 0.05, 0.89, -0.12); o.top.set(-0.89, 0.44, 0); o.roll = 0; o.bend = -0.35; };

/** Bring the shoulder level with deck z. */
const station = (b, z, x = b.tenderIn ? FAR : NEAR, o = { maxSpeed: 7, smooth: 1.5 }) => b.rig.drive(x, -86.5 + clamp(z, -30, 30) - SHOULDER, o);
/** Drive level with deck z and wait (briefly) until the shoulder is there, arm held ready. */
function* align(b, z, tol = 3.5, max = 2.4) { const { rig, arena: A } = b, want = clamp(z, -30, 30), t0 = b.script.now; station(b, z, undefined, { maxSpeed: 10, smooth: 1.1 }); yield () => Math.abs(A.G.toLocal(rig.armR.S, _s).z - want) < tol || b.script.now - t0 > max; }
/** Gap between the player and the moving arm, from the pose that was drawn this tick. */
function reachGap(b) { const { rig, arena: A } = b, a = rig.armR; return Math.min(A.gapDisc(a.H, a.axle, R - 0.05, 0.7), A.gapBox(rig.get('fore_r').matrixWorld, 0, 0, -FORE / 2, 0.8, 0.36, FORE / 2), A.gapBox(rig.get('carrier').matrixWorld, 0.4, 0, -3.1, 0.7, 0.4, 3.1)); }
/** While active, touching the arm hurts once. push(dirZ) in m/s. */
function contact(b, name, damage, vel, done) { b.contact = () => { if (reachGap(b) < 0 && b.arena.strike(damage, { dir: vel(), point: b.ctx.player.eyePos, push: _d.copy(vel()).normalize().multiplyScalar(9).setY(5).clone(), weapon: name, source: 'boss' })) { b.contact = null; b.sound('boss_saw_hit', { pos: b.ctx.player.eyePos }); b.fx('spark_shower', { pos: b.ctx.player.eyePos, scale: 0.8 }); done?.(); } }; }
/** Quick start, then constant speed. */
const ramp = (u, a = 0.22) => (u < a ? (u * u) / (2 * a * (1 - a / 2)) : (u - a / 2) / (1 - a / 2));

export function* phase2(b, fresh) {
  const { ctx, rig } = b; b.setPhase(2); b.targetParts = []; b.tenderIn = false; b.hooked = null; rig.head.target = () => ctx.player.eyePos; b.lamps(1.6); rig.waist.target = FACE; rig.drive(NEAR - 4, -92, { maxSpeed: 11, smooth: 2 }); rig.wheelSpin.target = 6; rig.armR.to(rig.armR.cock, 2.2); rig.lean.target = 0.1;
  for (const r of ctx.turrets?.raiders?.list ?? []) if (r.alive && !r.free) r.die({ dir: new Vector3(1, 0, 0) }); if (!fresh) yield* takeBattery(b); else yield 2;
  let loop = b.script.run(pattern(b)); const t0 = b.script.now;
  try { yield () => tenderState(ctx) !== 'none' || b.script.now - t0 > (b.tenderAfter ?? 42); if (tenderState(ctx) === 'none') callTender(ctx); b.tenderIn = true;
    for (let bite = 1; ; bite++) { yield* offer(b); loop.stop(); b.contact = null; yield* tug(b, bite); if (bite === BITES) break; yield* ripOut(b); loop = b.script.run(pattern(b)); }
  } finally { loop.stop(); b.contact = null; }
  yield* tear(b);
}
function* pattern(b) {
  const { ctx, arena: A } = b, rng = ctx.rng; let n = 0; const order = ['high', 'low', 'slam', 'thrust', 'high', 'slam', 'low', 'thrust'];
  for (;;) {
    if (b.tenderIn) { yield* tenderLoop(b); continue; }
    const z = A.player().z; let name = order[n++ % order.length]; if (name === 'high' && (z < -19 || z > 25)) name = 'slam'; if (name === 'low' && !bayOf(z)) name = rng.chance(0.5) ? 'high' : 'thrust'; if (name === 'high' && (z < -19 || z > 25)) name = 'slam'; if (name === 'thrust' && z < -18.5 && z > -24.5) name = 'slam';
    yield* ATTACK[name](b); yield b.gap(0.75);
  }
}
export const bayOf = (z) => BAYS.find((B) => z <= B.z0 + 1.1 && z >= B.z1 - 1.1) ?? null;

// ── attacks
/** Wheel flat at waist height along the car. Slide or crouch under it, or drop into the trench. */
export function* high(b, { from } = {}) {
  const { rig, arena: A } = b, side = from ?? (A.player().z > 4 ? -1 : 1), z0 = side > 0 ? 20 : -12.5, z1 = side > 0 ? -12.5 : 20, s = { x: 2.6, h: 7, z: z0, L: FULL, roll: Math.PI / 2, bend: 0 }; let strip = null, sp = 0;
  try {
    rig.wheelSpin.target = 9.5; rig.armR.to(level(b, s), 1.35); rig.lean.target = 0.12; yield 0.45; yield* align(b, z0 * 0.7, 5);
    const T = b.windup(1.3); b.tell('sweep_high', 'telegraph', T, rig.at('hub', _v)); b.lamps(1.7); strip = A.wires([-6.4, -2.2, 2.0, 6.2], z0 + side * 5, z1 - side * 5, 1.2, T + 2.2);
    yield* tween(T, (k, t) => { s.h = lerp(7, 2.05, ease.outCubic(clamp01(t / (T * 0.7)))); s.z = z0 + side * 1.6 * Math.sin(clamp01(t / T) * Math.PI * 0.5); }, (k) => k); const zs = s.z, len = Math.abs(z1 - zs), D = len / (15 * Math.sqrt(b.ctx.difficulty.tempo)); sp = -side * 15;
    b.tell('sweep_high', 'start', D, rig.at('hub', _v)); contact(b, 'boss_wheel', 30, () => _w.set(0, 0, sp)); rig.waist.target = FACE + side * 0.12; let spark = 0;
    yield* tween(D, (k, t, dt) => { s.z = lerp(zs, z1, ramp(t / D)); station(b, s.z * 0.8 + (z1 - z0) * 0.08, NEAR, { maxSpeed: 12, smooth: 0.8 }); spark += dt * 26; while (spark > 1) { spark -= 1; const B = BULWARKS.find((q) => Math.abs(q[1] - s.z) < 4.6 && Math.random() < 0.6); if (B) b.fx('sparks', { pos: A.world(B[0] + (Math.random() - 0.5) * 2.4, 1.22, B[1]), dir: new Vector3(0, 0.6, -side), scale: 1.4 }); } }, (k) => k);
    b.contact = null; A.drop(strip); b.tell('sweep_high', 'end'); yield* tween(0.7, (k) => { s.h = lerp(2.05, 9, k); }); rig.waist.target = FACE;
  } finally { b.contact = null; A.drop(strip); rig.armR.to(rig.armR.cock, 1.2); rig.wheelSpin.target = 5; }
}

/** Gantry dropped flat across one bay and dragged along it. Jump it; the trench is safe too. */
export function* low(b, { bay, from, passes } = {}) {
  const { ctx, rig, arena: A } = b, pz = A.player().z; bay = typeof bay === 'string' ? BAYS.find((q) => q.id === bay) : bay ?? bayOf(pz) ?? BAYS[1]; const start = from ?? (Math.abs(pz - bay.z0) > Math.abs(pz - bay.z1) ? 0 : 1); let z0 = start === 0 ? bay.z0 : bay.z1, z1 = start === 0 ? bay.z1 : bay.z0; const s = { x: 5.4, h: 9, z: z0, L: FORE, roll: 0, bend: 1.08 }; const marks = [], n = passes ?? (ctx.difficulty.tempo > 1.1 ? 2 : 1);
  try {
    rig.wheelSpin.target = 7; rig.armR.to(level(b, s), 1.3); rig.lean.target = 0.2; yield 0.45; yield* align(b, (z0 + z1) / 2, 2.2);
    const T = b.windup(1.15), dir = Math.sign(z1 - z0); b.tell('sweep_low', 'telegraph', T, A.world(-1, 1, z0)); b.lamps(1.7); marks.push(A.strip(-1.3, z0, -1.3, z1, 13.4, T + 0.5), A.strip(-8, z0, 5.4, z0, 1.9, T + 0.2, { color: [1, 0.5, 0.05] }));
    yield* tween(T, (k, t) => { s.h = 9 + Math.sin(t * 24) * 0.12 - 1.5 * k; }); contact(b, 'boss_wheel', 26, () => _w.set(0, 0, dir * 8)); yield* tween(0.24, (k) => { s.h = lerp(7.5, 0.5, k); }, ease.inQuad); clang(b, z0);
    yield 0.2;
    for (let i = 0; i < n; i++) {
      const v = 10.5 * Math.sqrt(ctx.difficulty.tempo), D = Math.abs(z1 - z0) / v, d2 = Math.sign(z1 - z0); b.tell('sweep_low', 'start', D, A.world(-1, 1, z0)); contact(b, 'boss_wheel', 26, () => _w.set(0, 0, d2 * 8)); let acc = 0; const a = z0, c = z1;
      yield* tween(D, (k, t, dt) => { s.z = lerp(a, c, ramp(t / D, 0.18)); acc += dt * 40; while (acc > 1) { acc -= 1; b.fx('sparks', { pos: A.world(-8 + Math.random() * 13, 0.08, s.z), dir: new Vector3(0, 0.5, -d2), scale: 0.9 }); } }, (k) => k); if (i + 1 < n) { yield 0.35; [z0, z1] = [z1, z0]; }
    }
    b.contact = null; b.tell('sweep_low', 'end'); yield* tween(0.6, (k) => { s.h = lerp(0.5, 10, k); });
  } finally { b.contact = null; for (const m of marks) A.drop(m); rig.armR.to(rig.armR.cock, 1.2); rig.lean.target = 0.1; rig.wheelSpin.target = 5; }
}
function clang(b, z) { const { ctx, rig, arena: A } = b; b.sound('boss_slam', { pos: A.world(-2, 0, z) }); ctx.cameraRig.shake(0.55, { pos: A.world(-2, 0, z), radius: 40 }); ctx.convoy.jolt('gundeck', { roll: 0.16, heave: -0.7 }); rig.jolt({ lean: 0.2, heave: 0.8 }); for (let i = 0; i < 5; i++) b.fx('spark_shower', { pos: A.world(-7 + i * 2.8, 0.1, z), scale: 0.7 }); b.fx('dust_land', { pos: A.world(-2, 0.05, z), scale: 2.4 }); ctx.events.emit('convoy:bump', { id: 'gundeck', strength: 0.7, pos: A.world(-7.6, 0, z) }); }

/** Saw run: wheel upright, cutting across the car in one lane. Step or dash out of the lane. */
export function* thrust(b, { z } = {}) {
  const { rig, arena: A } = b; let lane = clamp(z ?? A.player().z + b.ctx.player.body.vel.z * 0.25, -30.5, 30.5); for (const [, bz] of BULWARKS) if (Math.abs(lane - bz) < 1.35) lane = bz + (lane >= bz ? 1.35 : -1.35); if (lane < -18 && lane > -25) lane = lane > -21.5 ? -17.9 : -25.1; const s = { x: -14, h: 12, z: lane, up: 11 }; let strip = null;
  try {
    rig.wheelSpin.target = 11; rig.armR.to(chop(b, s), 1.15); rig.lean.target = 0.12; yield 0.4; yield* align(b, lane, 7); const T = b.windup(1.05); b.tell('saw', 'telegraph', T, A.world(-9, 4, lane)); b.lamps(1.6); strip = A.strip(-8, lane, 8, lane, 2.5, T + 0.9);
    yield* tween(T, (k) => { s.h = lerp(12, R - 0.12, ease.outCubic(k)); s.x = -14 - Math.sin(k * Math.PI) * 1.2; }, (k) => k); b.tell('saw', 'start', 1.35, A.world(-9, 4, lane)); contact(b, 'boss_saw', 32, () => _w.set(7, 0, 0)); let acc = 0, dent = -5;
    yield* tween(1.35, (k, t, dt) => { s.x = lerp(-14, 4.2, ramp(k, 0.2)); acc += dt * 60; while (acc > 1) { acc -= 1; if (s.x > -8.5) b.fx('sparks', { pos: A.world(s.x + (Math.random() - 0.5) * 2, 0.06, lane + (Math.random() - 0.5) * 1.4), dir: new Vector3(-0.8, 0.8, 0), scale: 1.6 }); } if (s.x > dent + 3.4) { dent = s.x; b.dents.add(s.x, lane, 1.1, 0); b.ctx.convoy.jolt('gundeck', { roll: -0.05, heave: -0.2 }); } b.ctx.cameraRig.shake(dt * 1.6, { pos: A.world(s.x, 0, lane), radius: 26 }); }, (k) => k);
    b.contact = null; b.tell('saw', 'end'); yield* tween(0.7, (k) => { s.h = lerp(R - 0.12, 15, k); s.x = lerp(4.2, -3, k); });
  } finally { b.contact = null; A.drop(strip); rig.armR.to(rig.armR.cock, 1.1); rig.wheelSpin.target = 5; }
}

/** Overhead slam. The circle follows the player, then locks. */
export function* slam(b, { x, z } = {}) {
  const { ctx, rig, arena: A } = b, fixed = x !== undefined, tx = () => (fixed ? x : clamp(A.player().x + ctx.player.body.vel.x * 0.12, -5.6, 6.2)), tz = () => (fixed ? z : clamp(A.player().z + ctx.player.body.vel.z * 0.12, -29.5, 29.5)), s = { x: tx() - 5, h: 24, z: tz(), up: 9.5 }; let mark = null, X = tx(), Z = tz(); const RAD = 3.7;
  try {
    rig.wheelSpin.target = 8; rig.armR.to(chop(b, s), 1.1); station(b, Z); rig.lean.target = -0.06; yield 0.55; const T = b.windup(1.2); b.tell('slam', 'telegraph', T, A.world(X, 1, Z)); b.lamps(1.8); mark = A.circle(X, Z, RAD, T + 0.3);
    for (let t = 0; t < T; ) { t += yield; if (t < T - 0.42) { X = tx(); Z = tz(); mark.set({ pos: A.world(X, 0, Z) }); station(b, Z); } const k = clamp01(t / T); s.x = lerp(s.x, X - 6 + 1.5 * k, 0.2); s.z = lerp(s.z, Z, 0.25); s.h = 24 + 2.5 * k; }
    const h0 = s.h, x0 = s.x, zq = s.z; rig.lean.target = 0.3; rig.jolt({ lean: 0.5 }); let hit = false; b.contact = () => { if (!hit && reachGap(b) < 0 && A.strike(34, { dir: _w.set(1, -0.4, 0), push: new Vector3(6, 4, 0), weapon: 'boss_slam' })) hit = true; };
    yield* tween(0.34, (k) => { s.h = lerp(h0, R - 0.45, k); s.x = lerp(x0, X, Math.min(1, k * 1.2)); s.z = lerp(zq, Z, Math.min(1, k * 1.4)); }, ease.inCubic); b.contact = null; b.tell('slam', 'start', 0, A.world(X, 0, Z)); impact(b, X, Z);
    if (!hit && A.onDeck()) { const l = A.player(), d = Math.hypot(l.x - X, l.z - Z); if (d < RAD && ctx.player.body.pos.y < A.world(X, 1.0, Z, _v).y) A.strike(34 * (1 - 0.35 * (d / RAD)), { dir: _w.set(l.x - X, 0, l.z - Z).setY(0.2), push: new Vector3(l.x - X, 0, l.z - Z).normalize().multiplyScalar(8).setY(5.5), weapon: 'boss_slam' }); }
    A.drop(mark); mark = null; rig.wheelSpin.v *= 0.25; let acc = 0; yield* tween(0.85, (k, t, dt) => { acc += dt * 30; while (acc > 1) { acc -= 1; b.fx('sparks', { pos: A.world(X + (Math.random() - 0.5) * 3, 0.1, Z + (Math.random() - 0.5) * 1.2), scale: 1.3 }); } }); b.tell('slam', 'end'); rig.lean.target = 0.05; yield* tween(0.55, (k) => { s.h = lerp(R - 0.45, 17, k); s.x = lerp(X, X - 5, k); });
  } finally { b.contact = null; A.drop(mark); rig.armR.to(b.tenderIn ? present(b) : rig.armR.cock, 1.2); rig.lean.target = 0.1; rig.wheelSpin.target = 5; }
}
export function impact(b, x, z, k = 1) {
  const { ctx, rig, arena: A } = b, p = A.world(x, 0.05, z); ctx.cameraRig.shake(0.85 * k, { pos: p, radius: 46 }); ctx.convoy.jolt('gundeck', { roll: -0.03 * x * k, pitch: -0.004 * z * k, heave: -1.8 * k }); ctx.convoy.jolt('crane', { heave: -0.5 * k }); ctx.game.hitstop?.(50); rig.jolt({ lean: -0.35 * k, heave: 1.4 * k });
  b.fx('shockwave', { pos: p, scale: 1.2 * k, platform: 'gundeck' }); b.fx('dust_land', { pos: p, scale: 3.4 * k, platform: 'gundeck' }); b.fx('spark_shower', { pos: p, scale: 1.8 * k, platform: 'gundeck' }); b.fx('debris_metal', { pos: p, scale: 1.6 * k, platform: 'gundeck' }); b.dents.add(x, z, 1.7 * k, 0); ctx.events.emit('convoy:bump', { id: 'gundeck', strength: k, pos: p });
}

/** The wheel takes the rail battery off its rail: the end of phase 1's toy, and the first look at the new one. */
export function* takeBattery(b) {
  const { ctx, rig, arena: A } = b, gun = ctx.turrets?.get?.('battery'), P = ctx.player; if (!gun?.remove) { yield 2.5; return; } const at = () => gun.local.z; const s = { x: -8, h: 22, z: at(), up: 10 }; let mark = null;
  try {
    station(b, at(), NEAR, { maxSpeed: 12, smooth: 1.8 }); rig.armR.to(chop(b, s), 2.0); rig.wheelSpin.target = 10; yield 1.5; yield () => !ctx.game.cinematic; const T = 2.0; b.tell('slam_battery', 'telegraph', T, A.world(-6.8, 2, at())); gun.alarm?.(true); mark = A.circle(-6.8, at(), 3.4, T + 0.3);
    for (let t = 0; t < T; ) { t += yield; if (t < T - 0.5) { station(b, at(), NEAR, { maxSpeed: 12, smooth: 1.2 }); mark.set({ pos: A.world(-6.8, 0, at()) }); s.z += (at() - s.z) * 0.2; } if (t > T - 0.45 && P.mounted?.id === 'battery') P.dismount(); s.h = 22 + 2 * clamp01(t / T); }
    const Z = at(), h0 = s.h, zq = s.z; yield* tween(0.36, (k) => { s.h = lerp(h0, R + 0.4, k); s.z = lerp(zq, Z, k); s.x = lerp(-8, -7, k); }, ease.inCubic); if (P.mounted?.id === 'battery') P.dismount(); impact(b, -6.8, Z, 1.1); const l = A.player(); if (Math.hypot(l.x + 6.8, l.z - Z) < 3.2) A.strike(24, { dir: _w.set(1, 0.1, 0), push: new Vector3(8, 5, 0), weapon: 'boss_wheel' });
    b.boom(A.world(-6.8, 1.4, Z), 'large', 6); gun.remove(false); b.tell('slam_battery', 'start', 0, A.world(-6.8, 1, Z)); yield 0.35; yield* tween(1.0, (k) => { s.x = lerp(-7, -17, k); s.h = lerp(R + 0.4, 12, k); });
  } finally { A.drop(mark); gun.alarm?.(false); b.tell('slam_battery', 'end'); rig.armR.to(rig.armR.cock, 1.2); }
}

// ── the harpoon tender
/** 'none', 'coming' or 'here'. The mission may drive it in; otherwise callTender() does. */
export function tenderState(ctx) { const P = ctx.convoy.get('outrider_c'), v = P.vehicle; if (!P.enabled || v.hidden || v.severed) return 'none'; const d = Math.hypot(v.base.x - TENDER.x, v.base.z - TENDER.z); return d < 3.5 ? 'here' : v.target && Math.hypot(v.target.x - TENDER.x, v.target.z - TENDER.z) < 8 ? 'coming' : 'none'; }
export function callTender(ctx) { ctx.convoy.place('outrider_c', -20, 10); ctx.convoy.drive('outrider_c', { x: TENDER.x, z: TENDER.z, maxSpeed: 14, smooth: 2.2, weave: 0.4 }); ctx.turrets?.setActive?.('harpoon', true); }
/** While the tender is alongside: hold the joint out over it, slam the deck now and then. Nothing here can touch the tender. */
function* tenderLoop(b) {
  const { ctx, rig, arena: A } = b; station(b, 5.4, FAR, { maxSpeed: 8, smooth: 1.6 }); rig.armR.to(present(b), 1.6); rig.waist.target = FACE; yield () => tenderState(ctx) === 'here'; if (!ctx.turrets?.get?.('harpoon')?.active) ctx.turrets?.setActive?.('harpoon', true);
  for (;;) {
    yield b.gap(4.5); const w = A.where(); if (w === 'tender') { yield b.gap(1.5); if (A.where() === 'tender' && !ctx.player.mounted) yield* glare(b); } else { const l = A.player(); yield* slam(b, l.x < -4 && Math.abs(l.z - 4) < 9 ? { x: 1.5, z: clamp(l.z, -20, 26) } : {}); }
  }
}
/** Short machine-gun burst to keep the player moving on the tender's deck. */
function* glare(b) { const { ctx, rig } = b, gun = rig.get('mg'), aim = ctx.player.eyePos.clone(), sp = ctx.player.mounted ? 0.055 : 0.02; /* the gun's shields */ const T = b.windup(1.0), laser = b.loop('laser_sight', { from: rig.at('muzzle_mg', _v).clone(), to: aim, color: [9, 0.5, 0.1], width: 0.03 }); try { b.tell('strafe', 'telegraph', T, _v); for (let t = 0; t < T; ) { t += yield; if (t < T - 0.35) aim.copy(ctx.player.eyePos).setY(ctx.player.eyePos.y - 0.4); laser.set({ from: rig.at('muzzle_mg', _v), to: aim }); } b.end(laser); for (let i = 0; i < 9; i++) { rig.at('muzzle_mg', _v); _d.subVectors(aim, _v).normalize(); _d.x += ctx.rng.range(-sp, sp); _d.y += ctx.rng.range(-sp, sp); _d.z += ctx.rng.range(-sp, sp); _d.normalize(); ctx.combat.hitscan({ origin: _v.clone(), dir: _d.clone(), range: 90, damage: 6, team: 'enemy', weapon: 'boss_mg', source: 'boss', muzzle: _v.clone() }); b.fx('muzzle_enemy', { pos: _v, dir: _d.clone(), scale: 1.8 }); b.sound('raider_fire', { pos: _v, volume: 0.8 }); yield 0.09; } } finally { b.end(laser); b.tell('strafe', 'end'); } }

/** The harpoon has to bite twice before the arm gives. */
const BITES = 2;
/** The joint glows and burns until a harpoon is in it. */
function* offer(b) {
  b.hooked = null; b.targets.joint.alive = true; b.targetParts = ['arm']; b.glow.weakT = 1.6; const J = b.rig.loc.joint_r, hot = [b.loop('spark_shower', { node: J, scale: 0.35 }), b.loop('fire', { node: J, scale: 0.8 })]; try { yield () => b.hooked; } finally { for (const h of hot) b.end(h); }
}
/** Half way the joint's armour goes, and the harpoon with it. The machine tears itself loose and rakes the tender with its gun; then the joint comes back within reach. */
function* ripOut(b) {
  const { ctx, rig, arena: A } = b, gun = ctx.turrets?.get?.('harpoon'), at = rig.at('joint_r', _v).clone(); gun?.tearOut?.(); b.targets.joint.alive = false; b.targetParts = []; b.tell('tug', 'end'); b.sound('boss_arm_rip', { pos: at, volume: 0.8, rate: 1.15 }); b.boom(at, 'medium', 4); b.fx('debris_metal', { pos: at, scale: 2.4 }); b.fx('spark_shower', { pos: at, scale: 2.2 });
  ctx.convoy.jolt('outrider_c', { roll: -0.7, heave: 0.8 }); ctx.cameraRig.shake(0.5, { pos: at, radius: 70 }); ctx.game.hitstop?.(60); ctx.events.emit('boss:hurt', { zone: 'joint', amount: 100, point: at }); rig.jolt({ lean: 0.5, twist: -0.5, tilt: 0.3 }); rig.armR.to(rig.armR.cock, 1.2); rig.lean.target = 0.1; rig.wheelSpin.target = 9; yield 0.9;
  b.stagger(false); b.sound('boss_roar', { node: rig.loc.horn }); b.lamps(1.9); yield b.gap(1.0); for (let i = 0; i < 2 && A.where() === 'tender'; i++) { yield* glare(b); yield b.gap(0.7); }
}

/** The winch bites. Progress comes from the harpoon gun; the machine fights back until the joint gives. bite counts from 1; the health bar runs through all of them. */
export function* tug(b, bite = BITES) {
  const { ctx, rig, arena: A } = b, gun = ctx.turrets?.get?.('harpoon'); b.tell('tug', 'start', 8, rig.at('joint_r', _v)); b.glow.weakT = 2; b.stagger(true); const P0 = present(b), base = (bite - 1) / BITES; let reel = 0, pull = base, stage = Math.floor(base / 0.3), yank = 1.6, acc = 0; const strain = b.hum('metal_groan', { node: rig.loc.joint_r, volume: 0.4 });
  rig.armR.to((o) => { P0(o); const k = b.pullNow ?? 0, t = rig.t; A.C.toWorld(_v.set(0, 8, 2.6), _v).sub(o.E).normalize(); o.E.addScaledVector(_v, 3.4 * k); o.E.x += Math.sin(t * 38) * 0.06 * k; o.E.y += Math.sin(t * 43) * 0.07 * k; o.dir.x += Math.sin(t * 3.1) * 0.12 * k; o.dir.z += Math.sin(t * 2.3) * 0.16 * k; }, 0.5); rig.lean.target = -0.16; rig.wheelSpin.target = 12;
  try {
    while (reel < 1) {
      const dt = yield; reel = gun?.latched ? gun.progress : Math.min(1, reel + dt * 0.14); pull = base + reel / BITES; b.pullNow = pull; b.armPull = pull * 0.92; yank -= dt; acc += dt * (4 + 22 * pull); while (acc > 1) { acc -= 1; b.fx('sparks', { pos: rig.at('joint_r', _v), scale: 1 + pull * 1.6 }); } if (Math.random() < dt * 5 * pull) b.fx('electric_arc', { from: rig.at('joint_r', _v).clone(), to: rig.at('stump_r', _w).clone().add(new Vector3(Math.random() * 2 - 1, Math.random() * 2, Math.random() * 2 - 1)), life: 0.15 });
      strain.set?.({ volume: 0.4 + 0.6 * pull, rate: 0.8 + 0.5 * pull }); rig.twist.kick(dt * Math.sin(rig.t * 5) * 1.2 * pull); if (yank <= 0) { yank = 1.7 + ctx.rng.range(0, 0.9); gun?.yank?.(0.05); ctx.convoy.jolt('outrider_c', { roll: 0.4 + 0.5 * pull, heave: 0.5, pitch: 0.06 }); rig.jolt({ lean: -0.35, twist: 0.3 }); b.sound('boss_servo', { node: rig.loc.joint_r, rate: 0.7 }); ctx.cameraRig.shake(0.25 + 0.2 * pull, { pos: rig.at('joint_r', _v), radius: 60 }); }
      if (pull > (stage + 1) * 0.3 && stage < 3) { stage++; rig.at('joint_r', _v); b.fx('debris_metal', { pos: _v, scale: 1.6 }); b.fx('explosion_small', { pos: _v }); b.sound('boss_armor_break', { pos: _v }); ctx.events.emit('boss:hurt', { zone: 'joint', amount: 100, point: _v.clone() }); rig.jolt({ tilt: 0.25 }); }
    }
  } finally { b.end(strain); b.pullNow = 0; }
}

/** The arm comes off. What is left of it dives into the salt behind the tender, stands for a while on its wheel, and topples onto it. */
export function* tear(b) {
  const { ctx, rig } = b, gun = ctx.turrets?.get?.('harpoon'), P = ctx.player; rig.at('joint_r', _v); const at = _v.clone(); const arm = b.loseArm(); b.hookNode = rig.loc.joint_r; ctx.game.slowmo?.(0.25, 0.8, 14); ctx.game.hitstop?.(90); b.boom(at, 'large', 7); for (let i = 0; i < 4; i++) b.fx('spark_shower', { pos: at, scale: 2 }); b.fx('debris_metal', { pos: at, scale: 3 }); ctx.cameraRig.shake(0.9, { pos: at, radius: 90 });
  b.loop('spark_shower', { node: rig.loc.stump_r, scale: 0.45 }); b.loop('fire', { node: rig.loc.stump_r, scale: 1.3 }); b.loop('smoke_column', { node: rig.loc.stump_r, scale: 1.2 }); rig.wheelSpin.target = 0; ctx.events.emit('boss:part', { name: 'arm', pos: at }); if (P.mounted?.id === 'harpoon') P.dismount(); gun?.finish?.(rig.loc.joint_r); b.falling = b.script.run(topple(b, arm)); b.setPhase(3); b.targetParts = [];
  rig.drive(-40, -97, { maxSpeed: 9, smooth: 1.6 }); rig.lean.target = -0.24; rig.jolt({ tilt: -0.8, lean: -0.9, twist: 0.9, heave: -2.5 }); yield 0.4; rig.armL.to(rig.armL.raise, 1.2); yield 2.2; rig.armL.to(rig.armL.idle, 2); rig.lean.target = 0; b.stagger(false);
}
function* topple(b, arm) {
  const { ctx, rig } = b, C = ctx.convoy.get('outrider_c'), P = ctx.player, Q = arm.quaternion.clone(), E0 = arm.position.clone(), hub = new Vector3(), dir = new Vector3(), E = new Vector3(), q = Q.clone(); let mark = null, alarm = null; rig.get('carrier').quaternion.identity(); rig.get('wrist_r').quaternion.identity();
  // The severed arm is posed by its hub (in the salt) and the direction from hub to elbow.
  const pose = (h, d) => { dir.copy(d).normalize(); E.copy(h).addScaledVector(dir, FULL); b.aim(q, dir.clone().negate(), _w.set(1, 0, 0)); }; const H1 = new Vector3(-19, 3.7, -64), D1 = new Vector3(-0.1, 0.97, 0.2), D2 = new Vector3(0.05, 0.98, -0.12), D3 = new Vector3(0.29, 0.13, -0.95);
  try {
    yield* tween(1.25, (k) => { pose(H1, D1); arm.position.lerpVectors(E0, E, k); arm.quaternion.copy(Q).slerp(q, Math.min(1, k * 1.1)); arm.updateMatrixWorld(true); }, ease.inQuad); b.sound('boss_slam', { pos: H1 }); for (let i = 0; i < 3; i++) b.fx('salt_spray', { pos: new Vector3(-19 + (Math.random() - 0.5) * 4, 0.1, -64), dir: new Vector3(0, 0.8, 0.6), scale: 3 }); b.fx('dust_land', { pos: new Vector3(-19, 0.1, -64), scale: 5 }); ctx.cameraRig.shake(0.5); const plume = b.loop('dust_plume', { pos: new Vector3(-19, 0.3, -62), dir: new Vector3(0, 0.6, 1), scale: 3 });
    const T = 8.6; let left = T, hurry = false; if (C.enabled && !C.vehicle.severed) { mark = b.arena._keep(ctx.fx.spawn('telegraph_strip', { from: C.toWorld(new Vector3(0, 6, 7)), to: C.toWorld(new Vector3(0, 6, -7)), width: 4.6, time: T + 0.6, life: T + 0.6, platform: 'outrider_c' })); alarm = b.hum('alarm_loop', { platform: C, pos: C.toWorld(new Vector3(0, 7, 0)) }); b.tell('topple', 'telegraph', T, C.toWorld(new Vector3(0, 7, 0))); }
    for (let t = 0; left > 0; ) { const dt = yield; t += dt; left -= dt * (hurry ? 6 : 1); if (!hurry && t > 1.2 && (b.arena.where() === 'gundeck' || C.vehicle.severed || !C.enabled)) hurry = true; const k = clamp01(1 - left / T); pose(H1, dir.copy(D1).lerp(D2, k * k)); arm.position.copy(E); arm.position.x += Math.sin(t * 21) * 0.05; arm.quaternion.copy(q); arm.updateMatrixWorld(true); if (Math.random() < dt * 1.2) { b.sound('metal_groan', { pos: E, volume: 0.7 }); b.fx('sparks', { pos: E, scale: 1.5 }); } }
    b.sound('metal_groan', { pos: E, volume: 1, rate: 0.8 }); const from = D2.clone(); yield* tween(0.95, (k) => { pose(H1, dir.copy(from).lerp(D3, k)); arm.position.copy(E); arm.quaternion.copy(q); arm.updateMatrixWorld(true); }, ease.inCubic); b.end(plume); A_crush(b, C, P);
    b.debris.add(arm, { vel: new Vector3(-1.5, 3.2, 7), spin: 0.35, axis: new Vector3(1, 0.2, 0.3), r: 2.2, g: 11 });
  } finally { if (mark) b.arena.drop(mark); b.end(alarm); b.falling = null; }
}
/** The boom lands on the tender. */
function A_crush(b, C, P) {
  const { ctx } = b, c = C.toWorld(new Vector3(0, 6.4, 0)); b.tell('topple_slam', 'start', 0, c); ctx.cameraRig.shake(0.8, { pos: c, radius: 60 }); const on = b.arena.where() === 'tender'; ctx.turrets?.get?.('harpoon')?.destroy?.();
  if (C.enabled && !C.vehicle.hidden) { ctx.convoy.jolt('outrider_c', { heave: -5, roll: -0.8, pitch: 0.35 }); for (const [x, z] of [[-1, -5], [1, 0], [0, 5]]) b.boom(C.toWorld(new Vector3(x, 6.4, z)), z ? 'medium' : 'large'); b.loop('fire', { platform: 'outrider_c', pos: C.toWorld(new Vector3(0, 6.2, 1)), scale: 2.6 }); b.loop('smoke_column', { platform: 'outrider_c', pos: C.toWorld(new Vector3(0, 7, -3)), scale: 2.4 }); if (!C.vehicle.severed) ctx.convoy.sever(['outrider_c'], { brake: 5 }); }
  if (on && P.alive) P.damage(400, { type: 'boss', source: 'boss', weapon: 'boss_wheel', lethal: true, dir: new Vector3(0, -1, 0.3) });
}
const ATTACK = { high, low, thrust, slam };
