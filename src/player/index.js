// The player: body, health, view and the camera base pose. Movement rules live in movement.js, numbers in tuning.js.
import { Vector3, Euler, Object3D, Quaternion } from 'three';
import { makeBody } from '../core/physics.js';
import { CONFIG } from '../core/config.js';
import { clamp, damp, ease, wrapPi } from '../core/math.js';
import { Movement } from './movement.js';
import { Vitals } from './vitals.js'; import { Tether } from './tether.js';
import { CameraFeel } from './cameraFeel.js';
import { TUNE } from './tuning.js';
import { attachRumble, friction } from './pad.js'; import { NearMiss } from './nearMiss.js';
import { mod } from '../perks/mod.js'; import { addLamp } from '../core/lamp.js'; import { addOverboard } from '../core/overboard.js'; import { addWater } from '../core/water.js'; import { addFooting } from '../core/ice.js'; import { addCurrent } from '../core/current.js'; import { addMelt } from '../core/melt.js'; import { addPlating } from '../core/plating.js';

/** A shove straight off the plating that is stronger than this (m/s) is more than the boots hold. */ const OFF_PLATE = 2.5;
const PITCH = 1.5, _e = new Euler(0, 0, 0, 'YXZ'), _v = new Vector3(), _w = new Vector3(), _fq = new Quaternion();

const MAX_HEALTH = 100;

export function create(ctx) {
  const body = makeBody({ radius: TUNE.radius, height: TUNE.stand }), root = new Object3D(); root.name = 'player'; ctx.scene.add(root);
  /** View recoil: t is where the gun wants the view, x is where it is now. Recovers when firing stops. */
  const rec = { x: 0, y: 0, tx: 0, ty: 0, since: 9 }; let look = null;
  const hb = { node: root, type: 'capsule', c: [0, 0.9, 0], r: 0.38, h: 1.8, zone: 'body', mult: 1, surface: 'rubber' };
  const p = {
    body, yaw: 0, pitch: 0, viewYaw: 0, viewPitch: 0, health: 100, maxHealth: MAX_HEALTH, segments: TUNE.segments, alive: true, regenerating: false, god: false, invuln: 0,
    crouched: false, sliding: false, dashing: false, mantling: false, sprinting: false, tumbling: false, mounted: null, surface: 'metal', targetSpeed: 0, stamina: 1, maxStamina: 1,
    /** Full dash charges, the maximum, and 0..1 progress of the one that is recharging. */ dashCharges: 2, dashMax: 2, dashRecharge: 1,
    /** {platform, local, yaw} of the last spot worth returning to after a fall. */ lastSafe: null,
    forward: new Vector3(0, 0, -1), eyePos: new Vector3(),
    target: {
      id: 'player', team: 'player', alive: true, root, platform: null, radius: 2, center: new Vector3(0, 0.9, 0), hitboxes: [hb], blastRadius: 0.5,
      aimPoint: (o) => o.copy(body.pos).addScaledVector(p.up, body.height * 0.68),
      velocity: (o) => { o.copy(body.vel); if (body.platform) o.add(body.platform.velocityAt(body.pos, _v)); if (body.belt) o.add(body.beltVel); return o.add(body.push); },
      onDamage: (i) => { const dealt = p.damage(i.amount, i); return { dealt, killed: !p.alive, blocked: false }; },
    },
    /** Upgrades of the run mode only: shield takes damage before health does; it is 0 in the campaign. */ shield: 0, get shieldMax() { return mod(ctx, 'player.shieldMax', 0); }, addShield: (a) => vitals.addShield(a),
    /** The upgrades held have changed: look at the maximum again. */ refit() { p.maxHealth = mod(ctx, 'player.maxHealth', MAX_HEALTH); if (p.health > p.maxHealth) p.health = p.maxHealth; if (p.shield > p.shieldMax) p.shield = p.shieldMax; },
    damage: (a, info) => vitals.damage(a, info), heal: (a, source) => vitals.heal(a, source), die: (info) => vitals.die(info),
    /** Put the player at a world position (feet) with a view direction in radians. */
    teleport(pos, yaw = p.yaw, pitch = 0) {
      p.overboardDrop(); p.waterDrop(); p.iceDrop(); p.currentDrop(); p.meltDrop(); p.plateDrop(); body.push.set(0, 0, 0); p.blown = null; tether.end('gone'); body.pos.copy(pos); body.vel.set(0, 0, 0); body.platform = null; body.grounded = false; body.airTime = 0; body.stepOffset = 0; body.walls.length = 0; p.yaw = yaw; p.pitch = pitch; look = null; rec.x = rec.y = rec.tx = rec.ty = 0;
      if (p.sliding) move._slideEnd(); p.sliding = p.dashing = p.mantling = p.crouched = p.tumbling = false; move.mantle = move.tumble = null; move.lastPlat = null; move.airRef.set(0, 0, 0); move.jumped = false; move.jumpBuf = move.slideBuf = 0; body.height = TUNE.stand; feel.eye = CONFIG.eyeStand; feel.step = 0; feel.blend = 1; view(0);
    },
    /** m: {id, camera(base), update?(dt), exitPos(out), canExit?, seat?(out), platform?} */
    mount(m) { if (p.mounted === m) return; if (p.mounted) p.dismount(); p.waterDrop(); p.iceDrop(); p.currentDrop(); p.meltDrop(); p.plateDrop(); tether.end('gone'); if (p.sliding) move._slideEnd(); p.sliding = p.dashing = p.mantling = p.crouched = p.sprinting = false; move.mantle = null; body.height = TUNE.stand; body.vel.set(0, 0, 0); rec.x = rec.y = rec.tx = rec.ty = 0; if (m.platform) body.platform = m.platform; feel.startBlend(0.32); p.mounted = m; ctx.events.emit('player:mount', { mount: m }); },
    dismount(pos) {
      const m = p.mounted; if (!m) return; feel.startBlend(0.26); _e.setFromQuaternion(ctx.cameraRig.base.quat); p.yaw = _e.y; p.pitch = clamp(_e.x, -PITCH, PITCH); p.mounted = null; let at = pos ?? null; if (!at && m.exitPos) at = m.exitPos(_w) ?? _w; if (at) body.pos.copy(at);
      body.vel.set(0, 0, 0); body.grounded = false; body.airTime = 0; feel.eye = CONFIG.eyeStand; feel.step = 0; move.lastPlat = null; ctx.events.emit('player:dismount', { mount: m });
    },
    /** Shove the player: v in m/s. Control comes back over a quarter of a second. On plating a shove away from the steel takes the boots off it, and so does any with `off`. */
    knockback(v, { off = false } = {}) { if (p.mounted || p.mantling || !p.alive) return; if (p.sliding) move._slideEnd(); body.vel.add(v); const up = v.dot(p.up); if (up > 0.5) body.grounded = false; if (p.plate && (off || up > OFF_PLATE)) p.plateOff('knock'); move.knockT = 0.28; },
    /** Turn the view to a world point (Vector3 or () => Vector3) over some seconds. The mouse is ignored meanwhile. */
    lookAt(point, seconds = 0.7) { look = point ? { point, t: 0, dur: Math.max(0.01, seconds), yaw: p.yaw, pitch: p.pitch } : null; },
    /**
     * Something has hold of the player and pulls them along the ground: {from(out) world point, speed m/s, seconds, onBreak(reason), by}. Walking still counts for a little.
     * It ends by itself after `seconds` ('time'), with a dash ('dash') or when the player is gone ('gone'); release() lets go without calling onBreak.
     */
    tether: (o) => tether.start(o), get tethered() { return tether.on; },
    /** View recoil in radians, called by weapons. */
    addRecoil(up, side) { feel.shot(up); rec.tx += up; rec.ty += side; rec.since = 0; },
    /** Stick slowdown over targets, 1 for the mouse. */ friction: () => friction(ctx), recoil: rec, move: null, vitals: null, feel: null,
    /** World point the player's hand holds during a mantle, or null. */
    mantlePoint(out) { const m = move.mantle; return m ? m.platform.toWorld(m.hand, out) : null; }, mantleT: () => (move.mantle ? move.mantle.t : 0),

    update(dt) {
      const I = ctx.input; if (p.mounted) mounted(dt, I); else if (dt > 0) { if (p.alive && !p.tumbling) turn(I); aim(dt); move.tick(dt); aim(0); } else { if (p.alive && !p.tumbling) turn(I); aim(0); }
      p.stow(); p.lampKey(); tether.tick(dt); vitals.tick(dt); near.update(dt); view(dt);
    },
    reset() { p.overboardDrop(); p.waterDrop(); p.iceDrop(); p.currentDrop(); p.meltDrop(); p.plateDrop(); p.slid = 0; p.lastDeck = p.lastWashed = null; p.blown = p.lastBlown = null; body.push.set(0, 0, 0); p.lampReset(); p.mounted = null; p.maxHealth = MAX_HEALTH; look = null; p.god = false; rec.x = rec.y = rec.tx = rec.ty = 0; body.vel.set(0, 0, 0); body.platform = null; body.grounded = false; p.lastSafe = null; p.pitch = 0; tether.drop(); vitals.reset(); move.reset(); feel.reset(); near.reset(); },
  };
  addLamp(ctx, p); const move = (p.move = new Movement(ctx, p)), vitals = (p.vitals = new Vitals(ctx, p)), feel = (p.feel = new CameraFeel(ctx, p, move)), near = (p.near = new NearMiss(ctx, p)), tether = (move.tether = new Tether(ctx, p));
  /** A swimmer has no hands for a gun. Whoever else had put it away already gets it back themselves. */ let stowed = false; const stow = () => { const W = ctx.weapons; if (!W?.setHidden || W.visible === false) return; stowed = true; W.setHidden(true); }, draw = () => { if (stowed) { stowed = false; ctx.weapons?.setHidden?.(false); } }; addWater(ctx, p, { guns: (on) => (on ? draw() : stow()) }); p.stow = () => { if (p.swimming && ctx.weapons?.visible) stow(); };
  /** On ice, and held by the feet: player.onIce, player.held, player.hold({seconds, by, onBreak}). */ addFooting(ctx, p, { lift: (dy) => { feel.step = clamp(feel.step + dy, -0.6, 0.6); } });
  /** Rain and streams, and the crypt: player.wet, player.inCrypt. */ addMelt(ctx, p, { hurt: (a, info) => vitals.damage(a, info) });
  /** Steel that is a floor for a while: player.plate, player.up, player.down, player.frame. */ addPlating(ctx, p, { stand: TUNE.stand, eye: () => feel.height, changed: (e) => { move.replant(e); feel.boots(e); if (look) { look.dur = Math.max(0.01, look.dur * (1 - look.t)); look.t = 0; look.yaw = p.yaw; look.pitch = p.pitch; } } });
  /** Which pan they stand in, and what a live one does: player.inPan, player.insulated. */ addCurrent(ctx, p, { hurt: (a, info) => vitals.damage(a, info) });
  p.onLand = (v) => feel.onLand(v);
  addOverboard(ctx, p, { back: (P, local, yaw) => { p.teleport(P.toWorld(local, _w).setY(_w.y + 0.03), yaw, 0); move.lastPlat = P; p.invuln = 1.2; }, hurt: (a, info) => { if (p.sliding) move._slideEnd(); p.dashing = false; tether.end('gone'); p.damage(a, info); } }); /** What blows at the player just now: 'gust', 'jet', 'riser' or null. */ p.blown = null;

  /** Mouse look. Pulling against the recoil eats the recoil first, so controlling a burst does not leave you aiming at your feet. */
  function turn(I) {
    if (look) return; let lx = I.look.x, ly = I.look.y;
    if (ly < 0 && rec.tx > 0) { const t = Math.min(-ly, rec.tx); rec.tx -= t; rec.x = Math.max(0, rec.x - t); ly += t; } if (lx * rec.ty < 0) { const t = Math.min(Math.abs(lx), Math.abs(rec.ty)) * Math.sign(rec.ty); rec.ty -= t; rec.y -= t; lx += t; }
    p.yaw += lx; p.pitch = clamp(p.pitch + ly, -PITCH, PITCH);
  }
  function aim(dt) {
    if (look && dt > 0) { const pt = typeof look.point === 'function' ? look.point() : look.point; look.t += dt / look.dur; _v.subVectors(pt, p.eyePos); if (p.plate) p.into(_v); const k = ease.inOutCubic(Math.min(1, look.t)), y = Math.atan2(-_v.x, -_v.z), x = Math.atan2(_v.y, Math.hypot(_v.x, _v.z)); p.yaw = look.yaw + wrapPi(y - look.yaw) * k; p.pitch = clamp(look.pitch + (x - look.pitch) * k, -PITCH, PITCH); if (look.t >= 1) look = null; }
    if (dt > 0) { rec.since += dt; if (rec.since > 0.1) { const k = rec.since > 0.22 ? 8.5 : 4; rec.tx = damp(rec.tx, 0, k, dt); rec.ty = damp(rec.ty, 0, k, dt); } rec.x = damp(rec.x, rec.tx, 42, dt); rec.y = damp(rec.y, rec.ty, 42, dt); }
    p.viewPitch = clamp(p.pitch + rec.x, -1.55, 1.55); p.viewYaw = p.yaw + rec.y; _e.set(p.viewPitch, p.viewYaw, 0); p.forward.set(0, 0, -1); if (p.plate || p.turning > 0) p.forward.applyQuaternion(p.plateLook(_fq.setFromEuler(_e))); else p.forward.applyEuler(_e);
  }
  function mounted(dt, I) {
    const m = p.mounted; m.update?.(dt); const can = typeof m.canExit === 'function' ? m.canExit() : m.canExit !== false;
    if (p.mounted === m && p.alive && can && !ctx.game.cinematic && I.pressed('interact')) { I.consume('interact'); p.dismount(); }
  }
  /** Eye, camera, hit capsule. */
  function view(dt) {
    if (p.mounted) { const o = feel.mounted; feel.update(dt); if (p.mounted.seat) p.mounted.seat(body.pos); else { body.pos.copy(o.pos); body.pos.y -= 1.5; } p.eyePos.copy(o.pos); p.forward.set(0, 0, -1).applyQuaternion(o.quat); _e.setFromQuaternion(o.quat); p.yaw = p.viewYaw = _e.y; p.pitch = p.viewPitch = clamp(_e.x, -PITCH, PITCH); body.vel.set(0, 0, 0); }
    else { feel.eyes(dt); feel.update(dt); }
    p.target.platform = body.platform; hb.h = body.height; hb.c[1] = body.height / 2; p.target.center.copy(p.up).multiplyScalar(body.height / 2); root.quaternion.copy(p.frame); root.position.copy(body.pos); root.updateMatrixWorld();
  }
  ctx.events.on('hit', (e) => { if (e.killed && e.team === 'player' && e.target?.enemy && !p.mounted) feel.kill(); });
  attachRumble(ctx); ctx.combat.register(p.target); return p;
}
