// Minimal walker. The real player module must offer at least this surface.
import { Vector3, Euler, Object3D } from 'three'; import { makeBody } from '../core/physics.js'; import { CONFIG } from '../core/config.js'; import { clamp, damp } from '../core/math.js'; import { addLamp } from '../core/lamp.js'; import { addOverboard, safeAboard } from '../core/overboard.js'; import { GUST, WASH } from '../world/layout.js'; import { addWater } from '../core/water.js'; import { addFooting } from '../core/ice.js'; import { TUNE } from '../player/tuning.js';
export function create(ctx) {
  const body = makeBody(), e = new Euler(0, 0, 0, 'YXZ'), root = new Object3D(); ctx.scene.add(root); let eye = CONFIG.eyeStand; const wish = new Vector3();
  const p = {
    body, yaw: 0, pitch: 0, health: 100, maxHealth: 100, alive: true, crouched: false, sliding: false, mounted: null, forward: new Vector3(0, 0, -1), eyePos: new Vector3(),
    target: { id: 'player', team: 'player', alive: true, root, radius: 2, center: new Vector3(0, 0.9, 0), hitboxes: [{ node: root, type: 'capsule', c: [0, 0.9, 0], r: 0.38, h: 1.8, zone: 'body', mult: 1 }], aimPoint: (o) => o.copy(body.pos).setY(body.pos.y + 1.2), velocity: (o) => o.copy(body.vel), onDamage: (i) => { p.damage(i.amount, i); return { dealt: i.amount, killed: !p.alive }; } },
    damage(a, info) { if (!p.alive || ctx.game.cinematic) return; p.health -= a; ctx.events.emit('player:damage', { amount: a, info, health: p.health }); if (p.health <= 0) { p.alive = p.target.alive = false; ctx.events.emit('player:death', { info }); ctx.game.setState('dead'); } },
    heal(a) { p.health = Math.min(p.maxHealth, p.health + a); }, teleport(pos, yaw = 0, pitch = 0) { p.overboardDrop(); p.waterDrop(); p.iceDrop(); body.push.set(0, 0, 0); body.pos.copy(pos); body.vel.set(0, 0, 0); body.platform = null; body.grounded = false; p.yaw = yaw; p.pitch = pitch; },
    mount(m) { p.mounted = m; ctx.events.emit('player:mount', { mount: m }); }, dismount(pos) { const m = p.mounted; p.mounted = null; if (pos) body.pos.copy(pos); ctx.events.emit('player:dismount', { mount: m }); }, tether() { return { release() {} }; }, tethered: false, knockback(v) { body.vel.add(v); body.grounded = false; },
    update(dt) {
      const I = ctx.input; p.lampKey(); if (p.alive && !p.mounted) { p.yaw += I.look.x; p.pitch = clamp(p.pitch + I.look.y, -1.52, 1.52); }
      e.set(p.pitch, p.yaw, 0); p.forward.set(0, 0, -1).applyEuler(e);
      if (!p.mounted && dt > 0) { p.iceTick(dt); p.waterTick(dt); } if (!p.mounted && dt > 0 && !p.overboardTick(dt)) {
        p.crouched = I.down('slide') && !p.wading && !p.swimming; body.height = p.crouched ? 0.95 : 1.8; const sp = p.swimming ? WASH.stroke : p.wading ? 5.6 * WASH.slow : p.crouched ? 3 : I.down('sprint') ? 8.2 : 5.6; wish.set(I.move.x, 0, -I.move.y).applyAxisAngle(_up, p.yaw).multiplyScalar(p.alive ? sp : 0); const ice = p.onIce ? TUNE.ice : null, v = Math.hypot(body.vel.x, body.vel.z); p.sliding = !!ice && I.down('slide') && v > 4.5; if (p.held && I.pressed('dash')) p.freeHold('dash');
        const k = body.grounded || p.swimming ? 12 * (ice ? (I.move.x || I.move.y ? ice.accel : ice.stop) : 1) : p.footing === 'ice' && !(I.move.x || I.move.y) ? 0 : 2.5; if (!p.sliding) { body.vel.x = damp(body.vel.x, wish.x, k, dt); body.vel.z = damp(body.vel.z, wish.z, k, dt); } if (ice && v > ice.top) { body.vel.x *= ice.top / v; body.vel.z *= ice.top / v; } if (p.held) body.vel.x = body.vel.z = 0; p.iceSlope(dt, TUNE.ice.top); if (I.pressed('jump') && body.grounded && !p.held) body.vel.y = 7.2; if (p.swimming && I.pressed('jump')) { body.vel.y = 9.5; p.hop = 0.5; } p.hop = Math.max(0, (p.hop ?? 0) - dt); if (p.swimming && !p.hop) p.buoy(dt); else body.vel.y -= CONFIG.gravity * dt; const { lift, by } = ctx.physics.draughts.at(body.pos, body.height, body.push); if (p.crouched) body.push.multiplyScalar(GUST.crouch); p.blown = by?.kind ?? null; if (by) p.lastBlown = { kind: by.kind, t: ctx.time.now }; if (lift > 0) { body.vel.y = Math.max(body.vel.y, Math.min(lift, Math.max(body.vel.y, -4) + 75 * dt)); body.grounded = false; }
        body.push.add(p.wash); ctx.physics.moveBody(body, dt); p.yaw += body.carryYaw;
        if (body.grounded && body.platform && ctx.convoy.train >= 7 && (!body.platform.def.noNav || body.platform.def.skiff) && safeAboard(ctx, body.platform, body.groundCollider, body.pos)) p.lastSafe = { platform: body.platform, local: body.platform.toLocal(body.pos), yaw: p.yaw };
        if (body.onSalt && p.alive && ctx.game.state === 'playing') p.damage(999, { type: 'fall' }); // nobody dies behind the title
      }
      eye = damp(eye, p.crouched ? CONFIG.eyeCrouch : CONFIG.eyeStand, 14, dt); p.eyePos.copy(body.pos); p.eyePos.y += eye; root.position.copy(body.pos); root.updateMatrixWorld();
      const b = ctx.cameraRig.base; if (p.mounted?.camera) p.mounted.camera(b); else { b.pos.copy(p.eyePos); b.quat.setFromEuler(e); b.fov = ctx.settings.fov; }
    },
    reset() { p.overboardDrop(); p.waterDrop(); p.iceDrop(); p.slid = 0; p.lastWashed = null; p.lastDeck = p.lastSafe = null; p.lampReset(); p.health = p.maxHealth; p.alive = p.target.alive = true; p.mounted = null; body.vel.set(0, 0, 0); body.platform = null; },
  };
  addFooting(ctx, p); addWater(ctx, p, { guns: (on) => ctx.weapons?.setHidden?.(!on) }); addOverboard(ctx, p, { back: (P, local, yaw) => { p.teleport(P.toWorld(local.clone()), yaw, 0); body.pos.y += 0.03; }, hurt: (a, info) => { const d = Math.min(a, Math.max(0, p.health - info.spare)); if (d > 0) p.damage(d, info); } }); p.lastSafe = null; p.blown = null;
  addLamp(ctx, p); ctx.combat.register(p.target); return p;
}
const _up = new Vector3(0, 1, 0);
