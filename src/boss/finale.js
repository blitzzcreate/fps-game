// The end of Foreman: it loses its grip, drags along beside the train, comes apart in stages and goes up behind the convoy. About eleven seconds.
import { Vector3 } from 'three';
import { clamp01, ease, lerp } from '../core/math.js';
import { tween } from './script.js';

const FACE = -Math.PI / 2, _v = new Vector3(), _w = new Vector3();
export function* death(b) {
  const { ctx, rig, arena: A } = b, at = rig.at('furnace').clone(); b.hanging = false; b.grip(false); b.stagger(true); rig.head.target = null; b.glow.furnaceT = 2.2; b.glow.furnace = 3.5; rig.doors.target = 1; ctx.cameraRig.shake(1, { pos: at, radius: 120 });
  // The grab slides along the deck edge, throwing sparks, and lets go.
  const s = { x: -5.4, h: 4.1, z: -26, open: 0.2 }; const grip = (o) => { A.G.toWorld(_w.set(s.x, 7 + s.h, s.z), o.W); o.axis.set(0.3, -1, 0.2); o.pole.set(-0.4, 1, 0.3); o.open = s.open; o.spin = 0; }; rig.armL.to(grip, 0.15); rig.goal.maxSpeed = 60; const z0 = rig.pos.z, x0 = rig.pos.x; let v = 0, t = 0, run = true;
  // From here the salt decides: the crawlers seize one by one and the train pulls away from it.
  const slide = b.script.run((function* () { let z = z0; for (;;) { const dt = yield; if (!run) return; t += dt; v = Math.min(25, v + dt * (t < 1.2 ? 1.6 : 5.2)); z += v * dt; rig.pos.z = z; rig.goal.z = z; rig.vel.z = v; rig.pos.x = rig.goal.x = lerp(x0, x0 - 5, ease.inOutQuad(clamp01(t / 7))); rig.trackSpeed = Math.max(0, 1 - t / 4); } })());
  const blast = (name, off, kind, scale = 1) => { const p = rig.at(name).add(_v.set(...off)); b.boom(p, kind); b.fx('debris_metal', { pos: p, scale: 2.2 * scale }); b.fx('spark_shower', { pos: p, scale: 2 * scale }); ctx.cameraRig.shake(0.4, { pos: p, radius: 90 }); return p.clone(); };
  const small = (name, o) => blast(name, o, 'small', 0.8);
  const off = (name, vel, spin, r, fire = 1) => { if (rig.isDetached(name)) return; const o = rig.detach(name, b.wreckage); b.debris.add(o, { vel: new Vector3(...vel).add(_v.set(0, 0, v)), spin, r, fire, g: 11 }); ctx.events.emit('boss:part', { name, pos: _w.setFromMatrixPosition(o.matrixWorld).clone() }); };
  let acc = 0; const scrape = b.script.run((function* () { for (;;) { acc += (yield) * 40; while (acc > 1) { acc -= 1; b.fx('sparks', { pos: A.world(s.x + (Math.random() - 0.5) * 2, 0.1, s.z), dir: new Vector3(0, 0.6, -0.8), scale: 2 }); } } })());
  try {
    blast('furnace', [0, 1, 0], 'large'); rig.jolt({ lean: -1.2, tilt: 0.8 }); rig.lean.target = 0.05; yield 0.5; blast('center', [0, 3, 3], 'medium'); yield* tween(1.5, (k) => { s.z = lerp(-26, -8, k); s.x = lerp(-5.4, -7.2, k); s.open = 0.2 + 0.4 * k; }, ease.inQuad); scrape.stop(); b.sound('metal_groan', { node: rig.get('grab'), volume: 1 });
    // Grip gone: the arm flails, the first crawler digs in and the body rolls away from the train.
    rig.armL.to(rig.armL.raise, 0.7); rig.lean.target = -0.2; rig.tilt.target = 0.12; blast('pod_fr', [0, 1, 0], 'medium'); rig.legs[1].on = false; rig.roll.target = -0.05; yield 0.55; small('door_l', [0, 1, 0]); off('door_l', [9, 9, -4], 3, 0.8); yield 0.5; off('door_r', [11, 7, 5], 2.6, 0.8); blast('furnace', [0, 0, 0], 'medium', 0.6);
    // The chassis drops on its nose and ploughs.
    b.sound('boss_slam', { node: rig.root }); rig.crouch.target = 3.6; rig.pitch.target = -0.16; rig.roll.target = -0.1; rig.lean.target = 0.35; rig.tilt.target = 0.3; b.dust(3); yield 0.7; off('pod_fr', [5, 9, -2], 2.2, 1.7); blast('leg_fr', [0, 0, 0], 'large'); yield 0.8; small('up_l', [0, 0, 0]); off('up_l', [7, 12, -6], 1.4, 1.4); yield 0.7; off('plate_c1', [8, 10, 2], 3, 0.8, 0); off('plate_c2', [7, 11, 5], 3, 0.8, 0); off('plate_c3', [10, 8, 0], 3, 0.8, 0); small('neck', [0, 0, 0]); rig.pitch.target = -0.26; rig.tilt.target = 0.5; yield 0.8;
    off('ballast', [-6, 8, 8], 0.9, 2.2); blast('ballast', [0, 1, 2], 'medium'); b.glow.eyeT = 0.4; yield 0.8; off('pod_bl', [-8, 10, 3], 1.8, 1.7); small('chassis', [-3, 0, 3]); rig.roll.target = 0.12; yield 0.7; off('head', [6, 13, -8], 1.7, 1.2); small('head', [0, 0, 0]); b.glow.eyeT = 0; b.glow.furnaceT = 4; yield 1.3;
    // And the furnace goes.
    const p = rig.at('center').clone(); p.y = 9; ctx.game.slowmo?.(0.35, 0.5); b.boom(p, 'boss', 26); ctx.cameraRig.shake(1); for (const [x, y, z] of [[-6, 3, 4], [7, 6, -3], [0, 14, 2], [3, 1, 9]]) b.boom(p.clone().add(new Vector3(x, y, z)), 'boss', 14); for (let i = 0; i < 6; i++) b.fx('debris_metal', { pos: p, scale: 4 }); ctx.environment?.lightning?.();
    for (const [n, vel, r] of [['up_r', [14, 20, -6], 1.3], ['leg_fl', [16, 16, -14], 1.6], ['leg_br', [-10, 18, 16], 1.6], ['torso', [2, 15, 6], 4], ['leg_bl', [-18, 14, 4], 1.4], ['leg_fr', [18, 12, 8], 1.4]]) off(n, vel, 0.8 + Math.random(), r); b.loop('smoke_column', { pos: p.clone().setY(2), scale: 6, life: 14 }); yield 2.6;
  } finally { run = false; slide.stop(); scrape.stop(); rig.trackSpeed = 1; b.stagger(false); }
  void FACE;
}
