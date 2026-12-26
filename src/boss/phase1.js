// Phase 1, "Broadside": it paces the convoy on the left and shells the gun deck. Both shoulder pods have to go, armour first.
import { Vector3 } from 'three';
import { clamp, clamp01, damp, ease, lerp } from '../core/math.js';
import { tween } from './script.js';

const FACE = -Math.PI / 2, _v = new Vector3(), _w = new Vector3(), _d = new Vector3();
const podsLeft = (b) => (b.pods.l.alive ? 1 : 0) + (b.pods.r.alive ? 1 : 0);
const alive = (b) => (b.pods.l.alive ? (b.pods.r.alive ? (b.ctx.rng.chance(0.5) ? 'l' : 'r') : 'l') : 'r');

export function* phase1(b) {
  const { ctx, rig } = b; b.setPhase(1); b.targetParts = ['pod_l', 'pod_r']; b.glow.weakT = 0.9; rig.head.target = () => ctx.player.eyePos; if (rig.armR.fn !== rig.armR.carry) rig.armR.to(rig.armR.carry, 2); yield* broadside(b, 1); if (podsLeft(b)) { yield* intoTheStorm(b); yield* broadside(b, 0); } b.targetParts = []; b.glow.weakT = 0.15; for (const k of ['l', 'r']) rig.hatch[k].target = 0; yield 1.9;
}
/** Shell the deck until only `left` pods are standing. */
function* broadside(b, left) { const pace = b.script.run(drift(b)); yield b.gap(1.4); const loop = b.script.run(pattern(b)), cover = b.script.run(guard(b)); try { yield () => podsLeft(b) <= left; } finally { loop.stop(); cover.stop(); pace.stop(); } }
/** Drift forward and back beside the train, roughly level with the player, facing them. */
function* drift(b) {
  const { rig, arena: A } = b; let t = b.ctx.rng.range(0, 20); for (;;) { const dt = yield; t += dt; const pz = A.player().z, near = podsLeft(b) === 1; rig.drive((near ? -45 : -50) + Math.sin(t * 0.19) * 4, clamp(-86.5 + pz * 0.55 + Math.sin(t * 0.27) * 13, -112, -62), { maxSpeed: 6.5, smooth: 3 }); rig.waist.target = FACE + Math.atan2(rig.pos.z - (pz - 86.5), -rig.pos.x) * 0.8 - rig.yaw; rig.lean.target = 0.02; }
}
/** It learns where the shells come from: the pod under fire disappears behind the wheel for a few seconds, and the other one is open. */
function* guard(b) {
  const { ctx, rig } = b, arm = rig.armR, at = () => ctx.player.eyePos; yield b.gap(8);
  for (;;) {
    yield () => ['l', 'r'].some((k) => b.pods[k].alive && b.script.now - b.pods[k].hitAt < 0.6); const k = b.pods.l.alive && (!b.pods.r.alive || b.pods.l.hitAt > b.pods.r.hitAt) ? 'l' : 'r', two = podsLeft(b) === 2; b.guarding = k; rig.wheelSpin.target = 9; b.tell('guard', 'start', 5, rig.at(`cells_${k}`, _v)); arm.to(arm.shield(k, at), 1.1);
    try { const end = b.script.now + (two ? 5.5 : 3.6); yield () => b.script.now > end || !b.pods[k].alive; } finally { b.guarding = null; rig.wheelSpin.target = 2; arm.to(arm.carry, 1.5); b.tell('guard', 'end'); } yield b.gap(two ? 4.5 : 6.5);
  }
}
/** One pod gone: it falls back into the storm until only its lamps show, and the interceptors take over, with one volley out of the haze. Then it charges back in, horn first and closer than before. */
function* intoTheStorm(b) {
  const { ctx, rig } = b, R = ctx.turrets?.raiders, two = b.targetParts; b.targetParts = []; rig.armR.to(rig.armR.carry, 1.6); rig.lean.target = -0.08; yield 1.4; b.sound('metal_groan', { node: rig.loc.center }); rig.waist.target = FACE; rig.drive(-122, clamp(rig.pos.z + 16, -100, -60), { maxSpeed: 17, smooth: 2.2 }); b.glow.eyeT = 0.55; yield 2.6;
  R?.spawnWave?.({ count: 3, side: -1, kind: 'mixed' }); const t0 = b.script.now; yield 6.5; if (podsLeft(b)) yield* volley(b, { count: 5 }); yield () => !(R?.alive > 0) || b.script.now - t0 > 24;
  b.sound('boss_horn', { node: rig.loc.horn }); b.lamps(1.9); rig.lean.target = 0.14; rig.drive(-46, -86.5, { maxSpeed: 19, smooth: 1.5 }); const t1 = b.script.now; yield () => rig.pos.x > -60 || b.script.now - t1 > 8; b.targetParts = two.filter((n) => b.pods[n.slice(4)]?.alive);
}
function* pattern(b) {
  const { rng } = b.ctx; let n = 0;
  for (;;) {
    const last = podsLeft(b) === 1; yield* volley(b, { count: last ? 8 : 6 }); yield b.gap(last ? 0.5 : 0.9); yield* cannon(b, { shots: last ? 3 : 2 }); yield b.gap(last ? 0.6 : 1.1); if (n++ % 2 === (last ? 0 : 1) || rng.chance(0.25)) { yield* strafe(b); yield b.gap(0.8); }
  }
}

/** Impact points around the player: one on top of them, the rest spread so that there is always a gap to move into. */
function points(b, count) {
  const { ctx, arena: A } = b, p = ctx.player, l = A.player().clone(), on = p.mounted?.id === 'battery', out = [], rng = ctx.rng; const x0 = on ? -6.2 : clamp(l.x, -6.4, 7), z0 = clamp(l.z, -29, 29);
  out.push([x0, z0]); let guard = 0; while (out.length < count && guard++ < 200) { const x = on ? rng.range(-6.8, 1.5) : rng.range(-6.4, 7), z = clamp(z0 + rng.range(-17, 17), -30, 30); if (out.every((q) => Math.hypot(q[0] - x, q[1] - z) > 5.9)) out.push([x, z]); else if (guard > 120) break; } return out;
}
/** Missile volley from one pod. Circles on the deck show every impact point for the whole flight. */
export function* volley(b, { count = 6, pod = alive(b) } = {}) {
  const { ctx, rig, arena: A } = b; const T = b.windup(1.15), node = rig.get(`msl_${pod}`); b.tell('missiles', 'telegraph', T, rig.at(`cells_${pod}`, _v)); rig.hatch[pod].target = 1; b.glow.weakT = 1.4; rig.armR.sway = 0.4;
  yield* tween(T, (k) => { node.rotation.x = 0.42 * k; }, ease.outCubic); if (!b.pods[pod].alive) return; b.tell('missiles', 'start', count * 0.17 + 2.6, rig.at(`cells_${pod}`, _v)); const list = points(b, count), marks = [];
  try {
    for (let i = 0; i < list.length; i++) { if (!b.pods[pod].alive) break; const [x, z] = list[i], t = 2.55 + ctx.rng.range(0, 0.25); marks.push(A.circle(x, z, 3.0, t)); b.launch(pod, i, A.world(x, 0, z), t); rig.at(`cells_${pod}`, _v); if (i) b.sound('boss_missile', { pos: _v }); b.fx('muzzle_boss', { pos: _v, dir: _d.set(0.3, 0.9, 0).clone(), scale: 0.6 }); rig.jolt({ lean: -0.035, tilt: pod === 'l' ? 0.02 : -0.02 }); yield 0.17; }
    yield* tween(1.1, (k) => { node.rotation.x = 0.42 * (1 - k); }); rig.hatch[pod].target = 0; b.glow.weakT = 0.9; yield () => !b.missiles.length;
  } finally { for (const m of marks) A.drop(m); rig.armR.sway = 1; if (b.pods[pod].alive) node.rotation.x = 0; b.tell('missiles', 'end'); }
}

/** Chest cannon: shells at the battery carriage, or at the player on foot. The aim locks shortly before the shot, so moving on beats it. */
export function* cannon(b, { shots = 2, period = 1.25, lead = 0.45 } = {}) {
  const { ctx, rig, arena: A } = b, gun = rig.get('cannon'), barrel = rig.get('cannon_barrel'), p = ctx.player, aim = new Vector3(), SP = 78; let mark = null, laser = null; const muzzle = () => rig.at('muzzle_cannon', _v);
  const point = (l) => { const t = A.player(), vz = p.mounted?.velocity ? p.mounted.velocity() : p.body.vel.z, vx = p.mounted ? 0 : p.body.vel.x; const fly = 0.35 + rig.at('muzzle_cannon', _w).distanceTo(p.body.pos) / SP; return aim.set(clamp((p.mounted?.id === 'battery' ? -6.4 : t.x) + vx * fly * l, -7.4, 7.6), p.mounted?.id === 'lance' ? 2.4 : Math.max(0.1, A.perch()), clamp(t.z + vz * fly * l, -31, 31)); };
  const track = (dt) => { A.world(aim.x, aim.y, aim.z, _w); gun.parent.worldToLocal(_w); _w.sub(gun.position); gun.rotation.set(damp(gun.rotation.x, clamp(Math.atan2(_w.y, Math.hypot(_w.x, _w.z)), -0.6, 0.4), 9, dt), damp(gun.rotation.y, clamp(Math.atan2(-_w.x, -_w.z), -0.8, 0.8), 9, dt), 0, 'YXZ'); };
  try {
    for (let i = 0; i < shots; i++) {
      const T = i === 0 ? b.windup(1.2) : b.gap(period); point(lead); b.tell('cannon', 'telegraph', T, muzzle()); laser = b.loop('laser_sight', { from: muzzle().clone(), to: A.world(aim.x, aim.y, aim.z), color: [9, 1.6, 0.2], width: 0.05 });
      for (let t = 0; t < T; ) { const dt = yield; t += dt; if (t < T - 0.34) point(lead * ctx.difficulty.accuracy); track(dt); laser.set({ from: muzzle(), to: A.world(aim.x, aim.y, aim.z, _w) }); if (!mark && t > T - 0.75) mark = A.circle(aim.x, aim.z, 2.8, 1.35); mark?.set({ pos: A.world(aim.x, 0, aim.z, _w).clone() }); }
      b.end(laser); laser = null; muzzle(); const to = A.world(aim.x, aim.y, aim.z), dir = to.clone().sub(_v).normalize(); ctx.combat.spawnProjectile({ kind: 'shell', pos: _v, vel: dir.clone().multiplyScalar(SP), team: 'enemy', damage: 0, radius: 0.2, life: 3, source: 'boss', scale: 1.5, splash: { radius: 2.8, damage: 32, kind: 'medium' } });
      b.tell('cannon', 'start', 0, _v); b.fx('muzzle_boss', { pos: _v, dir, scale: 1 }); rig.jolt({ lean: -0.22, twist: 0.1 }); b.script.run(recoil(barrel)); const m = mark; mark = null; b.script.run((function* () { try { yield 0.75; } finally { A.drop(m); } })());
    }
    yield 0.5;
  } finally { b.end(laser); A.drop(mark); b.tell('cannon', 'end'); b.script.run(park(gun)); }
}
/** Swing the gun back up and out, clear of the furnace. */
export const PARK = { x: 0.3, y: 0.42 };
function* park(o) { const x = o.rotation.x, y = o.rotation.y; yield* tween(1.2, (k) => { o.rotation.set(lerp(x, PARK.x, k), lerp(y, PARK.y, k), 0, 'YXZ'); }); }
function* recoil(o) { yield* tween(0.06, (k) => { o.position.z = o.userData.z0 ??= o.position.z; o.position.z = o.userData.z0 + 1.1 * k; }, ease.outQuad); yield* tween(0.7, (k) => { o.position.z = o.userData.z0 + 1.1 * (1 - k); }); }

/** Machine-gun line that walks along the deck. Cover, the trench, or a quick move across it. */
export function* strafe(b, { time = 2.5, rate = 20 } = {}) {
  const { ctx, rig, arena: A } = b, gun = rig.get('mg'), l = A.player(), s = l.z > 0 ? 1 : -1, z0 = clamp(l.z + s * 11, -31, 31), z1 = clamp(l.z - s * 14, -31, 31), x = clamp(l.x, -6.2, 7), T = b.windup(1.0), aim = new Vector3(); let acc = 0, n = 0; const at = (z) => { A.world(x, ctx.player.mounted ? 1.95 : 0.8 + A.perch(), z, aim); rig.at('muzzle_mg', _v); _w.copy(aim); gun.parent.worldToLocal(_w); _w.sub(gun.position); gun.rotation.set(Math.atan2(_w.y, Math.hypot(_w.x, _w.z)), clamp(Math.atan2(-_w.x, -_w.z), -1.1, 1.1), 0, 'YXZ'); };
  const strip = A.strip(x, z0, x, z1, 1.8, T + time * 0.5, { color: [1, 0.3, 0.05] }), laser = b.loop('laser_sight', { from: rig.at('muzzle_mg', _v).clone(), to: A.world(x, 0.7, z0), color: [9, 0.5, 0.1], width: 0.03 });
  try {
    b.tell('strafe', 'telegraph', T, _v); for (let t = 0; t < T; ) { t += yield; at(z0); laser.set({ from: rig.at('muzzle_mg', _v), to: aim }); } b.end(laser); b.tell('strafe', 'start', time, _v);
    for (let t = 0; t < time; ) {
      const dt = yield; t += dt; acc += dt * rate; at(lerp(z0, z1, clamp01(t / time))); while (acc >= 1) { acc -= 1; rig.at('muzzle_mg', _v); _d.subVectors(aim, _v).normalize(); const sp = 0.011 / ctx.difficulty.accuracy; _d.x += ctx.rng.range(-sp, sp); _d.y += ctx.rng.range(-sp, sp); _d.z += ctx.rng.range(-sp, sp); _d.normalize(); ctx.combat.hitscan({ origin: _v.clone(), dir: _d.clone(), range: 120, damage: 7, team: 'enemy', weapon: 'boss_mg', source: 'boss', muzzle: _v.clone() }); if ((n++ & 1) === 0) { b.fx('muzzle_enemy', { pos: _v, dir: _d.clone(), scale: 1.8 }); b.sound('raider_fire', { pos: _v, volume: 0.8 }); } }
    }
  } finally { b.end(laser); A.drop(strip); b.tell('strafe', 'end'); }
}
