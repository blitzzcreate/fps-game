// The one place that writes to the camera. The player sets rig.base every tick; cinematics push overrides; anything can add shake.
import { Vector3, Quaternion, Euler } from 'three';
import { clamp01, damp, noise1, ease, lerp, SpringV } from './math.js';

const _e = new Euler(0, 0, 0, 'YXZ'), _q = new Quaternion();

export class CameraRig {
  constructor(ctx) {
    this.ctx = ctx; this.camera = ctx.camera;
    /** Gameplay pose. Written by the player (or a mounted weapon) each tick. */ this.base = { pos: new Vector3(0, 9, 20), quat: new Quaternion(), fov: 80 };
    this.out = { pos: new Vector3(), quat: new Quaternion(), fov: 80 }; this.cine = { pos: new Vector3(), quat: new Quaternion(), fov: 60 };
    this.trauma = 0; this.rumble = 0; this.t = 0; this.kickRot = new SpringV(170, 20); this.kickPos = new SpringV(140, 18); this.fn = null; this.w = 0; this.wTarget = 0; this.wRate = 1000;
  }
  /** 0..1 impulse of shake. With pos/radius it falls off with distance from the camera. */
  shake(amount, { pos, radius = 40 } = {}) { let a = amount; if (pos) a *= clamp01(1 - this.camera.position.distanceTo(pos) / radius); this.trauma = Math.min(1, this.trauma + a); }
  /** Continuous low rumble level 0..1; call every tick while it lasts. */
  setRumble(v) { this.rumble = Math.max(this.rumble, v); }
  /** Springy angular kick in radians/s (pitch, yaw, roll). */
  kick(pitch = 0, yaw = 0, roll = 0) { this.kickRot.kick(pitch, yaw, roll); }
  /** Take over the camera: fn(dt, out{pos,quat,fov}) runs every tick until release(). */
  override(fn, { blend = 0 } = {}) { this.fn = fn; this.wTarget = 1; this.wRate = blend > 0 ? 1 / blend : 1000; if (!blend) this.w = 1; }
  release({ blend = 0.6 } = {}) { this.wTarget = 0; this.wRate = blend > 0 ? 1 / blend : 1000; if (!blend) { this.w = 0; this.fn = null; } }
  get overridden() { return this.w > 0.001; }
  lookAt(out, from, to, roll = 0) { out.pos.copy(from); const d = _d.subVectors(to, from); _e.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), roll); out.quat.setFromEuler(_e); }
  update(dt, realDt = dt) {
    this.t += realDt; const s = this.ctx.settings?.shake ?? 1; this.trauma = Math.max(0, this.trauma - realDt * 1.15); this.w = this.w < this.wTarget ? Math.min(this.wTarget, this.w + realDt * this.wRate) : Math.max(this.wTarget, this.w - realDt * this.wRate);
    if (this.fn && this.w > 0) this.fn(realDt, this.cine); if (this.w <= 0 && this.wTarget === 0) this.fn = null;
    const o = this.out, k = ease.inOutCubic(clamp01(this.w)); o.pos.lerpVectors(this.base.pos, this.cine.pos, k); o.quat.slerpQuaternions(this.base.quat, this.cine.quat, k); o.fov = lerp(this.base.fov, this.cine.fov, k);
    const kr = this.kickRot.update(realDt), kp = this.kickPos.update(realDt), t2 = this.trauma * this.trauma, r = this.rumble; this.rumble = damp(this.rumble, 0, 8, realDt); const T = this.t;
    const ax = (t2 * 0.055 * noise1(T * 22, 1) + r * 0.006 * noise1(T * 31, 4)) * s + kr.x, ay = (t2 * 0.05 * noise1(T * 20, 2) + r * 0.004 * noise1(T * 28, 5)) * s + kr.y, az = (t2 * 0.07 * noise1(T * 18, 3) + r * 0.005 * noise1(T * 26, 6)) * s + kr.z;
    this.camera.position.copy(o.pos).add(kp); this.camera.position.x += (t2 * 0.12 * noise1(T * 19, 7) + r * 0.008 * noise1(T * 33, 8)) * s; this.camera.position.y += (t2 * 0.12 * noise1(T * 21, 9) + r * 0.012 * noise1(T * 37, 10)) * s;
    this.camera.quaternion.copy(o.quat).multiply(_q.setFromEuler(_e.set(ax, ay, az))); if (Math.abs(this.camera.fov - o.fov) > 0.01) { this.camera.fov = o.fov; this.camera.updateProjectionMatrix(); } this.camera.updateMatrixWorld();
  }
  reset() { this.trauma = this.rumble = 0; this.kickRot.reset(); this.kickPos.reset(); this.fn = null; this.w = this.wTarget = 0; }
}
const _d = new Vector3();
