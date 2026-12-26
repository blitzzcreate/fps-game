// Phase 3, "Furnace": one arm left, it hangs on to the gun deck and opens the furnace. The rail lance has to go into it three times.
import { Vector3 } from 'three';
import { clamp, clamp01, ease, lerp, noise1 } from '../core/math.js';
import { BULWARKS, DECK } from './arena.js';
import { tween } from './script.js';
import { cannon, strafe } from './phase1.js';
import { impact } from './phase2.js';

const FACE = -Math.PI / 2, _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _o = new Vector3(), _s = new Vector3();
/** Where it stands (world) and where the grab holds the deck (gun-deck x, z). */
export const HOLD = { x: -22, z: -95 }, CLAMP = { x: -5.4, z: -26 };
/** The rail lance: slams land beside it, never on it. */ const LANCE = { x: -1.4, z: -21.5, r: 4.4 };
const GRIP = 4.1; // wrist height above the deck when the closed fingers bite

/** Stump of the right arm: twitches beside the body. */
export const stump = (rig) => (o) => { const t = rig.t; rig.armR.body(o, [12.6 + noise1(t * 1.4, 71) * 0.8, 13.5 + noise1(t * 1.1, 72) * 1.2, -2.5 + noise1(t * 1.3, 73) * 1.4], [0, 0, -1], [0, 1, 0]); };
/** Grab at gun-deck {x, h, z}, pointing down. */
const reach = (b, s) => (o) => { const G = b.arena.G; G.toWorld(_w.set(s.x, DECK + s.h, s.z), o.W); o.axis.set(s.ax ?? 0.12, -1, 0); o.pole.set(-0.35, 1, 0.25); o.open = s.open; o.spin = s.spin ?? 0; };
const clamped = (b) => reach(b, { x: CLAMP.x, h: GRIP, z: CLAMP.z, open: 0.12, spin: 0.3 });

/** Take the hanging-on pose. quick: at once, for direct starts. */
export function hold(b, quick = false) { const { rig } = b; if (quick) { rig.place(HOLD.x, HOLD.z, FACE); rig.crouch.reset(2.2); rig.lean.reset(0.24); rig.armL.to(clamped(b), 0); b.hanging = true; b.grip(true); } rig.crouch.target = 2.2; rig.lean.target = 0.24; rig.waist.target = FACE; rig.drive(HOLD.x, HOLD.z, { maxSpeed: 5, smooth: 1.6 }); }

export function* phase3(b, fresh) {
  const { ctx, rig, arena: A } = b; if (fresh) { b.setPhase(3); yield 1.2; } b.targets.joint.alive = false; rig.head.target = () => ctx.player.eyePos; const t0 = b.script.now; yield () => !b.falling || b.falling.done; yield () => A.where() === 'gundeck' || b.script.now - t0 > 16; if (!fresh) yield 1.5;
  ctx.turrets?.setActive?.('lance', true); b.targetParts = ['furnace']; yield* grabDeck(b);
  for (let round = 0; b.coreLeft > 0; round++) { yield* open(b, round); if (b.coreLeft <= 0) break; yield* rage(b, { round }); }
}

/** It leans in, swings the grab over and hangs on to the front corner of the deck. */
function* grabDeck(b) {
  const { ctx, rig, arena: A } = b, s = { x: CLAMP.x - 1, h: 15, z: CLAMP.z, open: 1 }; let mark = null;
  try {
    rig.drive(HOLD.x, HOLD.z, { maxSpeed: 10, smooth: 1.5 }); rig.waist.target = FACE; rig.armL.to(reach(b, s), 1.5); b.lamps(1.6); yield 1.3; const T = 1.2; b.tell('clamp', 'telegraph', T, A.world(CLAMP.x, 1, CLAMP.z)); mark = A.circle(CLAMP.x, CLAMP.z, 4.6, T + 0.3); yield* tween(T, (k) => { s.h = 15 + 2 * k; }); rig.lean.target = 0.36; yield* tween(0.32, (k) => { s.h = lerp(17, GRIP, k); s.x = lerp(CLAMP.x - 1, CLAMP.x, k); }, ease.inCubic);
    s.open = 0.9; b.tell('clamp', 'start', 0, A.world(CLAMP.x, 0, CLAMP.z)); fistHit(b, CLAMP.x, CLAMP.z, 4.4, 30); impact(b, CLAMP.x, CLAMP.z, 1.1); yield* tween(0.3, (k) => { s.open = lerp(0.9, 0.12, k); s.spin = 0.3 * k; }); b.tell('clamp', 'end'); rig.armL.to(clamped(b), 0.2); hold(b); b.hanging = true; b.grip(true); b.sound('metal_groan', { node: rig.get('grab'), volume: 1 }); ctx.convoy.jolt('gundeck', { roll: 0.5, heave: -0.6 }); yield 0.9;
  } finally { A.drop(mark); }
}
function fistHit(b, x, z, r, dmg) { const { arena: A, ctx } = b, l = A.player(), d = Math.hypot(l.x - x, l.z - z); if (A.onDeck() && d < r && ctx.player.body.pos.y < A.world(x, 1.4, z, _v).y) return A.strike(dmg * (1 - 0.35 * (d / r)), { dir: _w.set(l.x - x, 0.2, l.z - z), push: new Vector3(l.x - x, 0, l.z - z).normalize().multiplyScalar(8).setY(5), weapon: 'boss_slam' }); return false; }

/** Doors open: sweeps, then a long breath in which the furnace just burns. Ends when the lance hits, or it closes up again. */
function* open(b, round) {
  const { ctx, rig } = b, F = rig.loc.furnace; b.lanced = null; const L = ctx.turrets?.get?.('lance'); if (L && !L.active) b.sound('lance_ready', { node: L.root }); ctx.turrets?.setActive?.('lance', true); b.sound('boss_core_open', { node: F }); b.glow.furnaceT = 0.7; rig.doors.target = 1; b.targets.furnace.alive = true; const heat = b.loop('fire', { node: F, scale: 1.6 }), smoke = b.loop('smoke_column', { node: F, scale: 1.1 }); b.tell('doors', 'start', 20, rig.at('furnace', _v));
  const job = b.script.run((function* () { yield b.gap(1.1); for (let i = 0; ; i++) { yield* beam(b, { mode: (i + round) % 2 ? 'low' : 'high' }); if (round > 0 && i % 2 === 0) { yield b.gap(0.4); yield* beam(b, { mode: round > 1 ? 'high' : 'low' }); } yield b.gap(6.2 - round * 0.6); if (i % 2 === 1) yield* strafe(b, { time: 2.0 }); } })());
  const t0 = b.script.now; try { yield () => b.lanced || b.script.now - t0 > 30; } finally { job.stop(); b.end(heat); b.end(smoke); }
  if (b.lanced) yield* pierced(b, round); else { rig.doors.target = 0; b.glow.furnaceT = 0.25; b.sound('door_slam', { node: F }); yield 0.6; } b.targets.furnace.alive = false; b.tell('doors', 'end');
}
/** The lance went in. */
function* pierced(b, round) {
  const { ctx, rig } = b, F = rig.loc.furnace, at = rig.at('furnace').clone(), left = b.coreLeft; b.lanced = null; b.targets.furnace.alive = false; /* one opening, one hit */ ctx.game.hitstop?.(110); ctx.game.slowmo?.(0.3, 0.7, 14); b.glow.furnace = 3; b.glow.flash = 1; b.boom(at, 'large', 9); for (let i = 0; i < 3; i++) b.fx('spark_shower', { pos: at, scale: 2.4 }); ctx.cameraRig.shake(0.8, { pos: at, radius: 80 }); rig.jolt({ lean: -1.6, tilt: round % 2 ? 0.7 : -0.7, twist: 0.5, heave: -2 }); b.stagger(true); const name = ['plate_c1', 'plate_c2', 'plate_c3'][2 - left]; if (name && !rig.isDetached(name)) { const o = rig.detach(name, b.wreckage); b.debris.add(o, { vel: new Vector3(12, 8, 6), spin: 3, r: 0.8 }); b.fx('debris_metal', { pos: at, scale: 2 }); }
  b.loop('fire', { node: rig.get('torso'), pos: at.clone().add(new Vector3(-1.5, 2.5 + round, (round - 1) * 3)), scale: 1.6 }); if (left <= 0) return; ctx.events.emit('boss:part', { name: `core_${3 - left}`, pos: at }); yield 1.5; rig.doors.target = 0; b.glow.furnaceT = 0.25; b.sound('door_slam', { node: F }); yield 0.5; b.stagger(false); b.sound('boss_roar', { node: rig.loc.horn });
}

/** Letting go of the deck, it takes the power with it: the lance trips, throws off whoever sits there and stays dark until the doors open again. Nobody waits out the rage in the seat. */
function trip(b) {
  const { ctx, arena: A } = b, L = ctx.turrets?.get?.('lance'), on = ctx.player.mounted?.id === 'lance'; ctx.convoy.jolt('gundeck', { roll: -0.55, heave: 0.7 }); if (!L?.active) return; const at = A.world(LANCE.x, 2.6, LANCE.z);
  ctx.turrets.setActive('lance', false); if (on) A.shove(new Vector3(1.5, 4.5, 4.5)); b.sound('boss_armor_break', { pos: at, volume: 0.7, rate: 1.4 }); b.fx('spark_shower', { pos: at, scale: 1.6, life: 0.7 }); for (let i = 0; i < 5; i++) b.fx('electric_arc', { from: at.clone().add(new Vector3((Math.random() - 0.5) * 2, Math.random() * 1.2 - 0.6, (Math.random() - 0.5) * 2)), life: 0.25 + i * 0.12 }); ctx.cameraRig.shake(on ? 0.6 : 0.3, { pos: at, radius: 30 });
}

/** Doors shut: it lets go, hammers the deck with the grab, throws skitters and shells at the player, and takes hold again. */
export function* rage(b, { round = 0 } = {}) {
  trip(b);
  const { ctx, rig, arena: A } = b, n = 2 + round; b.lamps(1.8); const marks = ['gun_skit_1', 'gun_skit_2', 'gun_skit_3']; for (let i = 0; i < Math.min(3, 1 + round + (ctx.difficulty.tempo > 1.1 ? 1 : 0)); i++) ctx.enemies.spawn('skitter', { platform: 'gundeck', marker: marks[i], intro: 'climb', tag: 'boss', delay: i * 0.7 }); b.hanging = false; b.grip(false); rig.lean.target = 0.14; rig.crouch.target = 1.2;
  const chase = b.script.run(stalk(b)); try { const calm = round ? 1 : 1.6; /* the first one is for learning */ for (let i = 0; i < n; i++) { yield* fist(b); yield b.gap(0.5 * calm); if (i === 0 || A.player().z > 4 || A.perch() > 1.5) { yield* cannon(b, { shots: 1 + round, period: 1.1 }); yield b.gap(0.4 * calm); } yield* rake(b); yield b.gap(0.6 * calm); if (i === 1 && round > 0) { yield* strafe(b, { time: 2.2 }); yield b.gap(0.5); } } } finally { chase.stop(); } rig.drive(HOLD.x, HOLD.z, { maxSpeed: 10, smooth: 1.2 });
  const s = { x: CLAMP.x, h: 14, z: CLAMP.z, open: 0.9 }; let mark = null; try { rig.armL.to(rig.armL.raise, 1.0); const t0 = b.script.now; yield 0.6; yield () => Math.abs(rig.pos.z - HOLD.z) < 1.5 || b.script.now - t0 > 4; rig.armL.to(reach(b, s), 0.9); yield 0.6; mark = A.circle(CLAMP.x, CLAMP.z, 4.4, 1.4); b.tell('clamp', 'telegraph', 1.0, A.world(CLAMP.x, 1, CLAMP.z)); yield* tween(0.9, () => {}); yield* tween(0.3, (k) => { s.h = lerp(14, GRIP, k); }, ease.inCubic); b.tell('clamp', 'start', 0, A.world(CLAMP.x, 0, CLAMP.z)); fistHit(b, CLAMP.x, CLAMP.z, 4.2, 28); impact(b, CLAMP.x, CLAMP.z, 0.9); rig.armL.to(clamped(b), 0.3); b.hanging = true; b.grip(true); hold(b); } finally { A.drop(mark); } yield 0.8;
}

/** Between openings it follows the player along the deck, so that no corner is out of the grab's reach for long. */
function* stalk(b) { const { rig, arena: A } = b; for (;;) { rig.drive(HOLD.x, -86.5 + clamp(A.player().z + 8.5, HOLD.z + 86.5, 9), { maxSpeed: 6.5, smooth: 1.6 }); yield 0.2; } }
/** Deck z of the left shoulder: the grab reaches about 14 m either way. */
const shoulder = (b) => b.arena.G.toLocal(b.rig.armL.S, _s).z;

/** Rake: the open grab comes down on the far side and is dragged back across the deck. Out of its lane, behind a bulwark, or into the trench. */
export function* rake(b, { z } = {}) {
  const { ctx, rig, arena: A } = b, X0 = 0.4, X1 = -9.5, HW = 2.1; let Z = 0, mark = null;
  const pick = () => { const S = shoulder(b); let l = clamp(z ?? A.player().z + ctx.player.body.vel.z * 0.2, S - 12, S + 14); for (const [bx, bz] of BULWARKS) if (bx < 0 && Math.abs(l - bz) < 3.3) l = bz + (l >= bz ? 3.3 : -3.3); if (Math.abs(l - LANCE.z) < 5) l = LANCE.z + 5; return l; };
  Z = pick(); const s = { x: -4, h: 13, z: Z, open: 1, ax: 0.1 };
  try {
    rig.armL.to(reach(b, s), 0.9); yield 0.45; const T = b.windup(1.15); b.tell('rake_slam', 'telegraph', T, A.world(-2, 1, Z)); mark = A.strip(2.6, Z, -7.9, Z, HW * 2, T + 0.5);
    for (let t = 0; t < T; ) { t += yield; if (t < T - 0.6) Z += clamp(pick() - Z, -0.12, 0.12); mark.set({ from: A.world(2.6, 0, Z), to: A.world(-7.9, 0, Z) }); s.z += (Z - s.z) * 0.2; s.x += (X0 - 1 - s.x) * 0.12; s.h = 13 + 2 * clamp01(t / T); }
    const h0 = s.h, x0 = s.x, zq = s.z; rig.lean.target = 0.34; yield* tween(0.28, (k) => { s.h = lerp(h0, GRIP - 0.5, k); s.x = lerp(x0, X0, k); s.z = lerp(zq, Z, k); s.open = lerp(1, 0.55, k); }, ease.inCubic); b.tell('rake_slam', 'start', 1.2, A.world(X0, 0, Z)); let hit = A.player().y > DECK - 0.3 && fistHit(b, X0 + 0.6, Z, 2.6, 28); impact(b, X0 + 0.6, Z, 0.75);
    // The claws trail behind the wrist and take the player along, up and over: never towards the open edge.
    const claw = () => A.G.toLocal(_w.setFromMatrixPosition(rig.get('grab').matrixWorld), _d); b.contact = () => { if (hit) return; const c = claw(), l = A.player(); if (Math.abs(l.z - c.z) < HW && Math.abs(l.x - c.x - 0.7) < 1.7 && l.y > DECK - 0.3 && l.y < DECK + 3) hit = A.strike(28, { dir: _w.set(-1, 0, 0), push: new Vector3(3, 6, Math.sign(l.z - c.z) * 4), weapon: 'boss_claw' }); };
    const scrape = b.hum('metal_groan', { node: rig.get('grab'), volume: 1, rate: 1.3 }); let acc = 0, dent = X0; try { yield* tween(1.0, (k, t, dt) => { s.x = lerp(X0, X1, k); s.ax = 0.1 + 0.3 * Math.sin(k * Math.PI); acc += dt * 90; while (acc > 1) { acc -= 1; const x = s.x + 1 + Math.random() * 1.4; if (x > -7.8) b.fx('sparks', { pos: A.world(x, 0.06, Z + (Math.random() - 0.5) * HW * 1.7), dir: new Vector3(0.7, 0.7, 0), scale: 1.5 }); } if (s.x < dent - 3 && s.x > -6.5) { dent = s.x; b.dents.add(s.x, Z, 0.9, 0); ctx.convoy.jolt('gundeck', { roll: 0.05, heave: -0.15 }); } ctx.cameraRig.shake(dt * 1.5, { pos: A.world(s.x, 0, Z), radius: 24 }); }, ease.inOutQuad); } finally { b.end(scrape); }
    b.contact = null; A.drop(mark); mark = null; rig.lean.target = 0.16; yield* tween(0.5, (k) => { s.h = lerp(GRIP - 0.5, 12, k); s.x = lerp(X1, -6, k); }); b.tell('rake_slam', 'end');
  } finally { b.contact = null; A.drop(mark); }
}

/** Fist: the closed grab comes down, and a shock ring runs along the deck. Side-step the fist, jump the ring. */
export function* fist(b, { x, z } = {}) {
  const { ctx, rig, arena: A } = b, fixed = x !== undefined; const pick = () => { if (fixed) return; if (ctx.player.mounted?.id === 'lance') { X = -5.4; Z = -15.2; return; } const l = A.player(), S = shoulder(b); X = clamp(l.x, -6.5, 1.8); Z = clamp(l.z, S - 13, S + 15); const dx = X - LANCE.x, dz = Z - LANCE.z, d = Math.hypot(dx, dz); if (d < LANCE.r) { const k = d > 0.3 ? LANCE.r / d : 0; X = k ? LANCE.x + dx * k : LANCE.x - LANCE.r * 0.8; Z = k ? LANCE.z + dz * k : LANCE.z + LANCE.r * 0.6; if (X > 1.8) X = 1.8; } }; let X = x ?? 0, Z = z ?? 0, mark = null; pick(); const s = { x: X - 4, h: 13, z: Z, open: 0.02, ax: 0.1 }; const RAD = 3.2;
  try {
    rig.armL.to(reach(b, s), 0.9); yield 0.5; const T = b.windup(1.1); b.tell('fist_slam', 'telegraph', T, A.world(X, 1, Z)); mark = A.circle(X, Z, RAD, T + 0.25); for (let t = 0; t < T; ) { t += yield; if (t < T - 0.4) { pick(); mark.set({ pos: A.world(X, 0, Z) }); } s.x += (X - 2 - s.x) * 0.2; s.z += (Z - s.z) * 0.2; s.h = 13 + 2 * clamp01(t / T); }
    const h0 = s.h, x0 = s.x, zq = s.z; rig.lean.target = 0.34; yield* tween(0.3, (k) => { s.h = lerp(h0, GRIP - 0.3, k); s.x = lerp(x0, X, k); s.z = lerp(zq, Z, k); }, ease.inCubic); A.drop(mark); mark = null; b.tell('fist_slam', 'start', 1.6, A.world(X, 0, Z)); const direct = fistHit(b, X, Z, RAD, 32); impact(b, X, Z, 0.9); b.script.run(ring(b, X, Z, direct)); yield 0.55; rig.lean.target = 0.16; yield* tween(0.5, (k) => { s.h = lerp(GRIP - 0.3, 12, k); }); b.tell('fist_slam', 'end');
  } finally { A.drop(mark); }
}
/** Low ring running outwards over the deck plates. */
export function* ring(b, x, z, spent = false, { speed = 11.5, reach: far = 17, h = 0.5, damage = 18 } = {}) {
  const { ctx, arena: A } = b, m = A.circle(x, z, 2.4, 9, { color: [1, 0.42, 0.08], h: 0.03 }); let hit = spent, acc = 0;
  try { for (let r = 2.4; r < far; ) { const dt = yield; r += speed * dt; b.ringR = r; m.set({ radius: r, progress: 0.02 }); acc += dt * 50; while (acc > 1) { acc -= 1; const a = Math.random() * 6.283, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (Math.abs(px) < 7.9 && Math.abs(pz) < 31.8) b.fx('dust_puff', { pos: A.world(px, 0.05, pz), scale: 0.8, platform: 'gundeck' }); } if (!hit) { const l = A.player(), d = Math.hypot(l.x - x, l.z - z), up = l.y - DECK; if (Math.abs(d - r) < 0.45 && up < h && up > -0.3) { hit = A.strike(damage * (1 - 0.4 * (r / far)), { dir: _w.set(l.x - x, 0, l.z - z), push: new Vector3(l.x - x, 0, l.z - z).normalize().multiplyScalar(4).setY(4.5), weapon: 'boss_slam' }); } } } } finally { A.drop(m); b.ringR = 0; }
}

/**
 * Furnace beam. 'high' cuts the air at waist height from one end of the deck to the other: slide or crouch under it, or be in the trench.
 * 'low' burns along the deck plates: stand behind a bulwark, get in the trench, or jump it.
 */
export function* beam(b, { mode = 'high', from } = {}) {
  const { ctx, rig, arena: A } = b, H = mode === 'high' ? 1.32 : 0.0, WIDE = mode === 'high' ? 0.36 : 0.42, l = A.player(), side = from ?? (l.z > -8.5 ? 1 : -1), T = b.windup(1.35), O = _o; let z = 0, strip = null, laser = null, ray = null, hit = false; const zA = side > 0 ? 31 : -31, zB = -zA;
  // The beam pivots at the furnace; its far end runs along the right-hand rail (high) or down the middle of the player's lane (low).
  let tx = mode === 'high' ? 8 : clamp(l.x + 0.5, -5, 7.6); if (mode === 'low' && tx > 1.1 && tx < 4.3) tx = 1.1; /* the trench stays a safe place */ const point = (zz, out) => A.world(tx, H, zz, out); const cast = () => { rig.at('furnace', O); point(z, _w); _d.subVectors(_w, O); const L = _d.length(); _d.multiplyScalar(1 / L); const h = ctx.physics.raycast(O, _d, mode === 'high' ? 60 : L + 2, { salt: true }); return h ? _w.copy(h.point) : _w.copy(O).addScaledVector(_d, mode === 'high' ? 60 : L); };
  try {
    z = zA; b.glow.furnaceT = 1.6; rig.doors.target = 1; b.tell(mode === 'high' ? 'beam_high' : 'beam_low', 'telegraph', T, rig.at('furnace', _v)); b.lamps(1.7); strip = mode === 'high' ? A.wires([-6.4, -2.2, 2.0, 6.2], zA, zB, H - 0.1, T + 2.4) : A.strip(tx, zA, tx, zB, 1.8, T + 1.2); laser = b.loop('laser_sight', { from: rig.at('furnace', _v).clone(), to: cast().clone(), color: [9, 2, 0.4], width: 0.06 });
    for (let t = 0; t < T; ) { t += yield; const e = cast(); laser.set({ from: O, to: e }); b.fx('sparks', { pos: O, scale: 0.6 }); } b.end(laser); laser = null; b.glow.furnace = 2.4; ray = b.loop('beam', { from: O.clone(), to: cast().clone(), width: mode === 'high' ? 0.62 : 0.72, scale: 1.15, color: [20, 4.6, 0.7] }); const D = 2.7 / Math.sqrt(ctx.difficulty.tempo); b.tell(mode === 'high' ? 'beam_high' : 'beam_low', 'start', D, O); rig.jolt({ lean: -0.4 });
    // Constant angular speed: slow close by, fast far away, like a lighthouse.
    A.G.toLocal(O, _v); const dx = tx - _v.x, a0 = Math.atan2(zA - _v.z, dx), a1 = Math.atan2(zB - _v.z, dx), fz = _v.z; let dent = 0; for (let t = 0; t < D; ) { const dt = yield; t += dt; z = fz + Math.tan(lerp(a0, a1, clamp01(t / D))) * dx; const e = cast(); (b.beamEnd ??= new Vector3()).copy(e); ray.set({ from: O, to: e }); rig.waist.target = FACE + (z - fz) * -0.006; ctx.cameraRig.setRumble(0.7); dent += dt * 20; if (mode === 'low' && dent > 1) { dent -= 1; b.fx('fire', { pos: e, scale: 0.8, life: 0.9, platform: 'gundeck' }); }
      if (!hit && A.gapSegment(O, e, WIDE) < 0 && A.strike(27, { dir: _d, push: _w.set(4, 3, (zB - zA > 0 ? 1 : -1) * 3).clone(), weapon: 'boss_furnace' })) hit = true; }
  } finally { b.beamEnd = null; b.end(laser); b.end(ray); A.drop(strip); b.glow.furnaceT = 0.7; rig.waist.target = FACE; b.tell(mode === 'high' ? 'beam_high' : 'beam_low', 'end'); }
}
