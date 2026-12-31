// Turns body state into the gameplay camera: eye height, head bob, leans, landing dips, field of view, death.
import { Vector3, Quaternion, Euler } from 'three';
import { CONFIG } from '../core/config.js';
import { TUNE } from './tuning.js'; import { Spring, clamp, clamp01, damp, ease, lerp, noise1 } from '../core/math.js';

const _e = new Euler(0, 0, 0, 'YXZ'), _u = new Vector3(), _q = new Quaternion(), _vel = new Vector3();

export class CameraFeel {
  constructor(ctx, p, move) {
    this.ctx = ctx; this.p = p; this.move = move; this.land = new Spring(190, 17); this.landPitch = new Spring(150, 15); this.from = { pos: new Vector3(), quat: new Quaternion(), fov: 70 }; this.mounted = { pos: new Vector3(), quat: new Quaternion(), fov: 70 }; this.blend = 1; this.blendT = 0.3; /** Shots: how far the head is pushed back (metres), and the field of view that opens with it (degrees). Neither moves the middle of the view, so shots still go where the screen points. */ this.push = new Spring(230, 17); this.wide = new Spring(260, 21); this.nod = new Spring(210, 15); this.reset();
  }
  reset() { this.eye = CONFIG.eyeStand; this.step = 0; this.bob = 0; this.roll = 0; this.lean = 0; this.fov = 0; this.sway = 0; this.t = 0; this.slideSide = 1; this.climb = 0; this.land.reset(); this.landPitch.reset(); this.push.reset(); this.wide.reset(); this.nod.reset(); this.blend = 1; this.bobX = this.bobY = 0; }
  /** Start a short blend from wherever the camera is now (entering or leaving a turret). */
  startBlend(seconds = 0.3) { const b = this.ctx.cameraRig.base; this.from.pos.copy(b.pos); this.from.quat.copy(b.quat); this.from.fov = b.fov; this.blend = 0; this.blendT = seconds; }
  /** A shot, by the climb the gun asked for (radians): a carbine taps the head back, a shotgun or a coil rifle shoves it and it settles again. */
  shot(up) { const s = this.ctx.settings.shake ?? 1, k = Math.min(1.4, up / 0.055) * s; if (!(k > 0) || this.p.mounted) return; this.push.kick(0.16 * Math.sqrt(k) + 0.9 * k); this.nod.kick(0.35 * k); if (k > 0.3) this.wide.kick(58 * k); }
  /** A kill: the view breathes out for a moment. Barely there on purpose. */
  kill() { this.wide.kick(-11 * (this.ctx.settings.shake ?? 1)); }
  onLand(v) { const k = Math.min(v, 15); this.land.kick(-k * 0.27); this.landPitch.kick(-k * 0.03); if (v > 9) this.ctx.cameraRig.shake(clamp((v - 9) * 0.05, 0.05, 0.3)); }

  /** From the feet to the eye, metres, along the player's own up. */ get height() { return Math.max(0.18, this.eye - this.step + clamp(this.land.x, -0.32, 0.1)); }
  /** The boots take hold of steel, or let go of it: a short tug downwards, or the weight coming off them. What is down has changed already. */
  boots({ plate, was, by }) { if (by === 'drop' || plate === was) return; const s = this.ctx.settings.shake ?? 1; if (plate) { this.land.kick(-1.25); this.landPitch.kick(-0.12); this.ctx.cameraRig.shake(0.1); } else if (by === 'off' || by === 'knock') { this.land.kick(0.7); this.wide.kick(24 * s); if (by === 'knock') this.ctx.cameraRig.shake(0.3); } }

  /** Eye position; runs before anything reads player.eyePos this tick. */
  eyes(dt) {
    const { p, move } = this, b = p.body, dead = !p.alive; let h = p.sliding ? 0.68 : p.crouched ? CONFIG.eyeCrouch : CONFIG.eyeStand, k = p.sliding ? 17 : 13; if (p.tumbling) { h = 0.55; k = 20; } else if (p.mantling) { h = CONFIG.eyeCrouch + 0.25; k = 12; } if (dead) { h = 0.3; k = 5.5; }
    this.eye = damp(this.eye, h, k, dt); this.step = damp(this.step + b.stepOffset, 0, 13, dt); this.step = clamp(this.step, -0.6, 0.6); this.land.update(dt); this.landPitch.update(dt);
    p.eyePos.copy(b.pos).addScaledVector(p.up, this.height); p.plateEye(p.eyePos); this._surface(dt); return move;
  }

  /** The eye and the surface of the water: over it, or (held down, or for a moment in a race) well under it, never half in it. */
  _surface(dt) {
    const { p, ctx } = this, w = p.water; if (!(w?.depth > 0) || p.overboard) { this.dived = false; return; } const y = w.level; if (p.under) p.eyePos.y = Math.min(p.eyePos.y, y - 0.35); else { if (p.swimming && !p.mantling) p.eyePos.y += Math.sin(this.t * 1.7) * 0.025; if (p.eyePos.y < y + 0.2) p.eyePos.y = y + 0.2; }
    if (p.under !== this.dived) { this.dived = p.under; if (p.under) ctx.render?.pulse?.({ blur: 0.5, desat: 0.35, vignette: 0.5, time: 0.45 }); }
  }

  update(dt) {
    const { ctx, p, move } = this, b = p.body, S = ctx.settings, base = ctx.cameraRig.base, bobK = S.headBob ?? 1, shake = S.shake ?? 1; this.t += dt;
    const ads = ctx.weapons?.current?.ads ?? 0, own = p.plate ? p.into(_vel.copy(b.vel)) : b.vel, sp = Math.hypot(own.x, own.z), ground = b.grounded && !p.sliding && !p.dashing && !p.mounted; const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), right = own.x * cy - own.z * sy; /* On ice the head follows a little later, and nobody's bobs who only glides. */ const ice = p.onIce, slow = ice ? TUNE.ice.settle : 1;
    // Head bob follows the footsteps: down on each footfall, side to side over two.
    this.bob = damp(this.bob, ground && p.alive ? clamp01(sp / 8.2) * (ice ? move.wishLen : 1) : 0, 9 * slow, dt); const ph = move.phase, amp = this.bob * bobK * (1 - 0.72 * ads); this.bobY = -Math.abs(Math.cos(ph)) * 0.052 * amp + 0.026 * amp; this.bobX = Math.sin(ph) * 0.03 * amp;
    // Leans
    let lean = 0; if (p.sliding) { if (move.slideT < 0.05) this.slideSide = Math.abs(right) > 1.5 ? Math.sign(right) : ctx.input.move.x ? Math.sign(ctx.input.move.x) : -1; lean = 0.062 * this.slideSide; } else if (p.mantling) lean = -0.05; else if (p.dashing) lean = clamp(-right * 0.004, -0.06, 0.06); else lean = clamp(-right * 0.0026, -0.022, 0.022) * (1 - 0.6 * ads);
    this.lean = damp(this.lean, lean * shake, (p.sliding || p.dashing ? 12 : 8) * slow, dt); if (b.platform) { _u.set(0, 1, 0).applyQuaternion(b.platform.quaternion); this.sway = damp(this.sway, -Math.asin(clamp(_u.x * cy - _u.z * sy, -1, 1)) * 0.65, 6, dt); } else this.sway = damp(this.sway, 0, 3, dt);
    let roll = this.lean + this.sway + Math.sin(ph) * 0.0042 * amp, pitchAdd = this.landPitch.x * shake;
    // Field of view kicks
    const want = (p.dashing ? 8 : p.sliding ? 7.5 : p.sprinting && sp > 6 ? 4.5 : 0) + (!b.grounded && sp > 8.6 ? 2.5 : 0); this.fov = damp(this.fov, want * clamp(shake, 0, 1) * (1 - ads), p.dashing ? 26 : want > this.fov ? 9 : 6, dt);

    _e.set(p.viewPitch + pitchAdd, p.viewYaw, roll);
    if (p.overboard) { const o = p.overboard, t = o.t, k = o.phase === 'fall' ? Math.min(1, t * 3) : Math.max(0, 1 - (t - 0.65) * 3); /* over the side: a lurch and a look down, no somersault; it settles as soon as her deck is there */ _e.z += Math.sin(t * 5) * 0.3 * k * shake; _e.x += (-0.45 - _e.x * 0.5) * k; }
    else if (p.tumbling || (!p.alive && move.tumble)) { const m = move.tumble, t = m.t; _e.z += Math.sin(t * 6.1 + m.seed) * 0.5 + t * 2.4; _e.x += Math.sin(t * 7.7) * 0.45 - 0.2; _e.y += noise1(t * 3, 3) * 0.7; }
    else if (!p.alive) { const t = p.vitals.deadT, f = ease.outCubic(clamp01(t / 0.9)), hit = Math.max(0, 1 - Math.abs(t - 0.62) * 9) * 0.05; _e.z += (this.deathSide ??= Math.random() < 0.5 ? -1 : 1) * 1.18 * f + hit; _e.x = lerp(_e.x, 0.12, f) + noise1(t * 0.6, 2) * 0.03; _e.y += 0.25 * f * this.deathSide; } else this.deathSide = undefined;
    const back = clamp(this.push.update(dt), -0.03, 0.075), nod = clamp(this.nod.update(dt), -0.02, 0.03), wide = clamp(this.wide.update(dt), -1.2, 3.2);
    const mag = ctx.weapons?.magnification ?? 1, fov = S.fov + this.fov + wide; const out = p.mounted ? this.mounted : base;
    if (p.letgo > 0) ctx.cameraRig.setRumble(0.35 + 0.9 * p.letgo); /* the steel sings before it lets go */
    if (p.mounted) { out.fov = S.fov; p.mounted.camera?.(out); }
    else { base.quat.setFromEuler(_e); const turned = p.plate || p.turning > 0; if (turned) p.plateLook(base.quat); const c = Math.cos(p.viewPitch) * back, off = _u.set(this.bobX * cy + Math.sin(p.viewYaw) * c, this.bobY + nod - Math.sin(p.viewPitch) * back, -this.bobX * sy + Math.cos(p.viewYaw) * c); if (turned) p.plateSwing(off); base.pos.copy(p.eyePos).add(off); base.fov = mag > 1.001 ? (2 * Math.atan(Math.tan((fov * Math.PI) / 360) / mag) * 180) / Math.PI : fov; }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / this.blendT); const k = ease.inOutCubic(this.blend), f = this.from; _q.copy(f.quat).slerp(out.quat, k); base.pos.set(lerp(f.pos.x, out.pos.x, k), lerp(f.pos.y, out.pos.y, k), lerp(f.pos.z, out.pos.z, k)); base.quat.copy(_q); base.fov = lerp(f.fov, out.fov, k); }
    else if (p.mounted) { base.pos.copy(out.pos); base.quat.copy(out.quat); base.fov = out.fov; }
  }
}
