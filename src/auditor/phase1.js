// Phase 1, "Inventory": it patrols the car and works from above. Ingot drops, twin guns along two lanes, the lifting beam at head height.
// Two of its four drive trucks have to go.
import { Vector3 } from 'three';
import { clamp, clamp01, ease, lerp } from '../core/math.js';
import { tween } from '../boss/script.js';
import { DECK } from './arena.js';
import { REACH } from './rig.js';
import { BUNDLE } from './hazards.js';

const _v = new Vector3(), _w = new Vector3(), _d = new Vector3();
/** The hoist hangs this far behind the middle of the crane. */ const HOOK_Z = 2.6;

export function* phase1(b) {
  b.setPhase(1); b.targetParts = b.standing(); b.pace = true; yield 1.4;
  const job = b.script.run(inventory(b)); try { yield () => b.broken >= 2; } finally { job.stop(); }
}
function* inventory(b) {
  const list = [() => guns(b), () => drop(b), () => hook(b), () => drop(b, { count: 2 }), () => guns(b, { lanes: 2 }), () => hook(b), () => drop(b, { count: 3 }), () => guns(b, { lanes: 2 })];
  for (let i = 0; ; i++) { yield* list[i % list.length](); if (b.temper > 1 && i % 2) yield* guns(b, { lanes: 2 }); yield b.gap(i < 2 ? 2.4 : 1.7); }
}

/** The very front of the car, where only the guns reach. */ const beyond = (A) => A.player().z < HOOK_Z - REACH - 1 || A.player().z > 32;

/** ... from right above, over the top of any cover. */ export function* overhead(b) { const { rig, arena: A } = b; b.hold(); try { for (let t = 0; t < 7; ) { rig.drive(A.player().z, { max: 7, acc: 7 }); t += yield; if (Math.abs(rig.z - rig.goal.z) < 1) break; } yield* guns(b, { lanes: 2 }); } finally { b.release(); } }

/** Magnet drop: the crane runs over the player and lets a bundle of ingots go. Leave the circle; the bundle stays as cover. */
export function* drop(b, { count = 1, x, z } = {}) {
  const { rig, arena: A } = b, RAD = 2.1; if (z === undefined && beyond(A)) { yield* overhead(b); return; } let mark = null, e = null; b.hold();
  try {
    for (let i = 0; i < count; i++) {
      let X = 0, Z = 0; const pick = () => { const l = A.player(), v = b.ctx.player.body.vel; const f = A.free(clamp(x ?? l.x + v.x * 0.25, -5.4, 5.4), clamp(z ?? l.z + v.z * 0.25, HOOK_Z - REACH, REACH + HOOK_Z), BUNDLE.x + 0.12); X = f.x; Z = clamp(f.z, HOOK_Z - REACH, REACH + HOOK_Z); }; pick();
      e = b.bundles.take(); rig.hook.goal = 0.1; const carry = () => { rig.here('hook_tip', _v); b.bundles.hold(e, _v.x, _v.y - DECK - 1.12, _v.z, rig.swing.a * -0.5); }, go = (max) => { rig.drive(Z - HOOK_Z, { max, acc: 13 }); rig.hoist.goal = X; carry(); };
      for (let t = 0; t < 4 && Math.abs(rig.z + HOOK_Z - Z) > 6; ) { t += yield; pick(); go(8); }
      const T = b.windup(i ? 1.15 : 1.5); mark = A.circle(X, Z, RAD, T + 0.4); b.tell('drop', 'telegraph', T + 0.4, A.world(X, 1, Z));
      for (let t = 0; t < T; ) { t += yield; if (t < T - 0.35) { pick(); mark.set({ pos: A.world(X, 0, Z) }); } go(10); }
      // Let go: it falls to the middle of the circle.
      const p = e.node.position.clone(); b.tell('drop', 'start', 0.4, A.world(X, 1, Z)); rig.heave.kick(0.7); yield* tween(0.4, (k) => b.bundles.hold(e, lerp(p.x, X, Math.min(1, k * 1.6)), (p.y - DECK) * (1 - k), lerp(p.z, Z, Math.min(1, k * 1.6))), ease.inQuad); A.drop(mark); mark = null; land(b, e, X, Z, RAD); e = null; b.tell('drop', 'end'); yield b.gap(0.35);
    }
  } finally { A.drop(mark); if (e) b.bundles.free(e); rig.hook.goal = 0; b.release(); }
}
function land(b, e, x, z, R) {
  const { ctx, arena: A } = b, l = A.player().clone(), d = Math.hypot(l.x - x, l.z - z), at = A.world(x, 0.1, z); b.bundles.land(e, x, z);
  b.fx('magnet_drop_dust', { pos: at, scale: 1.4, platform: A.G }); b.fx('dust_land', { pos: at, scale: 1.8, platform: A.G }); b.fx('sparks', { pos: at, scale: 2 }); ctx.cameraRig.shake(0.4, { pos: at, radius: 26 }); ctx.convoy.jolt('casthouse', { roll: -x * 0.03, heave: -0.35 });
  if (A.onDeck() && d < R && l.y - DECK < 1.7) A.strike(32 * (1 - 0.35 * (d / R)), { dir: _w.set(l.x - x, 0.2, l.z - z), push: new Vector3(l.x - x, 0, l.z - z).normalize().multiplyScalar(6).setY(4), weapon: 'auditor_drop' });
  A.clearOf(x, z, BUNDLE.x, BUNDLE.z, 1.1);
  b.crush((t) => Math.hypot(t.x - x, t.z - z) < 1.5, 140, 'auditor_drop');
}

/** Gun pods: one or two marked lanes along the car, then bullets walk down them. Cross to the space between, or get behind a mould. */
export function* guns(b, { lanes = 1, time = 1.6, rate = 16 } = {}) {
  const { ctx, rig, arena: A } = b, l = A.player(), px = clamp(l.x, -6.4, 6.4), pz = l.z, s = Math.sign(rig.z - pz) || 1, h = 0.8 + A.perch(), far_ = Math.max(31, Math.abs(pz) + 3) /* the guns also reach whoever has hopped on to the next car */, z0 = clamp(pz + s * 9, -far_, far_), z1 = clamp(pz - s * 13, -far_, far_), other = px > 0 ? px - 3.6 : px + 3.6, T = b.windup(1.05), work = [];
  const near = px < 0 ? 'l' : 'r', far = near === 'l' ? 'r' : 'l'; work.push({ s: near, x: px }); if (lanes > 1) work.push({ s: far, x: other }); const aim = (w, z) => A.world(w.x, h, z, w.at ??= new Vector3());
  try {
    for (const w of work) { aim(w, z0); w.strip = A.strip(w.x, z0, w.x, z1, 1.7, T + time * 0.5, { color: [1, 0.3, 0.05] }); rig.guns[w.s].target = w.at; w.laser = b.loop('laser_sight', { from: rig.at('muzzle_' + w.s).clone(), to: w.at.clone(), color: [9, 0.5, 0.1], width: 0.03 }); }
    b.tell('guns', 'telegraph', T, A.world(px, 1, pz)); for (let t = 0; t < T; ) { t += yield; for (const w of work) w.laser.set({ from: rig.at('muzzle_' + w.s, _v), to: w.at }); }
    for (const w of work) { b.end(w.laser); w.laser = null; } b.tell('guns', 'start', time, rig.at('muzzle_' + near, _v)); let acc = 0, n = 0;
    for (let t = 0; t < time; ) {
      const dt = yield; t += dt; acc += dt * rate; for (const w of work) aim(w, lerp(z0, z1, clamp01(t / time)));
      while (acc >= 1) { acc -= 1; n++; for (const w of work) { rig.at('muzzle_' + w.s, _v); _d.subVectors(w.at, _v).normalize(); const sp = 0.011 / ctx.difficulty.accuracy; _d.x += ctx.rng.range(-sp, sp); _d.y += ctx.rng.range(-sp, sp); _d.z += ctx.rng.range(-sp, sp); _d.normalize(); ctx.combat.hitscan({ origin: _v.clone(), dir: _d.clone(), range: 90, damage: 7, team: 'enemy', weapon: 'auditor_guns', source: 'auditor', muzzle: _v.clone() }); rig.guns[w.s].kick = 1; if (n & 1) { b.fx('muzzle_enemy', { pos: _v, dir: _d.clone(), scale: 1.8 }); if (w === work[0]) b.sound('auditor_guns', { pos: _v, volume: 0.9 }); } } }
    }
  } finally { for (const w of work) { b.end(w.laser); A.drop(w.strip); rig.guns[w.s].target = null; } b.tell('guns', 'end'); }
}

/** The lifting beam comes down to head height and the crane runs it down a marked lane. Slide under it, or leave the lane. */
export function* hook(b, { x } = {}) {
  const { ctx, rig, arena: A } = b; if (beyond(A)) { yield* overhead(b); return; } let mark = null, hit = false; b.hold();
  try {
    // Room to swing: it stands at least 11 m away first.
    let s = Math.sign(rig.z - A.player().z) || 1; if (A.player().z + s * 11 > REACH) s = -1; if (A.player().z + s * 11 < -REACH) s = 1; const far = () => Math.abs(rig.z + HOOK_Z - A.player().z); if (far() < 10 || Math.sign(rig.z - A.player().z) !== s) { for (let t = 0; t < 4; ) { t += yield; rig.drive(A.player().z + s * 12.5, { max: 8, acc: 10 }); if (far() > 9.5 && Math.sign(rig.z - A.player().z) === s) break; } }
    const T = b.windup(1.5), pick = () => clamp(x ?? A.player().x, -4.8, 4.8); let X = pick(); rig.drive(rig.z, { max: 2 }); rig.hook.goal = 0.79; /* underside 1.32 m above the deck */ const end = () => clamp(A.player().z - s * 8, -REACH, REACH); let E = end(); const lane = () => ({ from: A.world(X, 0, rig.z + HOOK_Z), to: A.world(X, 0, E + HOOK_Z) }); mark = A.strip(X, rig.z + HOOK_Z, X, E + HOOK_Z, 4, T + 1); b.tell('hook', 'telegraph', T, A.world(X, 1.4, A.player().z));
    for (let t = 0; t < T; ) { t += yield; if (t < T - 0.5) { X = pick(); E = end(); mark.set(lane()); } rig.hoist.goal = X; }
    b.tell('hook', 'start', Math.abs(E - rig.z) / 8, rig.at('hook_tip', _v)); const H = rig.get('hook'); rig.drive(E, { max: 9, acc: 14 });
    for (let t = 0; t < 7 && (Math.abs(rig.z - E) > 0.3 || t < 0.3); ) {
      t += yield; if (!hit && Math.abs(rig.v) > 1.5 && (A.gapBox(H.matrixWorld, 0, -0.35, 0, 1.6, 0.2, 0.2) < 0 || A.gapBox(H.matrixWorld, 0, -0.48, 0, 0.72, 0.25, 0.72) < 0)) { const l = A.player(), side = l.x > rig.hoist.x ? 1 : -1; if (A.strike(28, { dir: _w.set(0, 0, Math.sign(rig.v)), push: new Vector3(side * 2.5, 4.5, Math.sign(rig.v) * 6), weapon: 'auditor_hook' })) { hit = true; b.sound('gantry_hit', { pos: ctx.player.eyePos }); } }
      if (Math.abs(rig.v) > 4) b.crush((q) => Math.abs(q.x - rig.hoist.x) < 1.9 && Math.abs(q.z - rig.z - HOOK_Z) < 1 && q.h > 1.05, 90, 'auditor_hook');
    } b.tell('hook', 'end'); yield 0.3;
  } finally { A.drop(mark); rig.hook.goal = 0; b.release(); }
}
