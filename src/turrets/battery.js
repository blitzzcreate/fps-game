// The rail battery: twin autocannon on an armoured carriage that runs along the left edge of the gun deck.
import { Vector3 } from 'three';
import { approach, clamp, clamp01, damp } from '../core/math.js';
import { Turret } from './turret.js';

const DEG = Math.PI / 180, _v = new Vector3(), _d = new Vector3(), _w = new Vector3();
export const BATTERY = { rate: 10, damage: 34, speed: 205, heat: 0.0235, cool: 0.36, coolDelay: 0.22, lockUntil: 0.22, slide: 11, accel: 17, brake: 12, body: 1.45 };

export class Battery extends Turret {
  constructor(ctx) {
    super(ctx, { id: 'battery', platform: 'gundeck', label: 'Man the rail battery', yaw0: Math.PI / 2, yawRange: 115 * DEG, pitch: [-24 * DEG, 58 * DEG], lag: 15, eye: [0, 0.62, 0.92], fov: 64, zoom: 38, rest: -0.04, body: [0.75, 1.05, 0], exit: [1.95, 0.02, 0], use: { h: 1.5, radius: 3.0 } });
    this.z = 0; this.v = 0; this.cool = 0; this.wait = 0; this.side = 0; /** True while the guns are too hot to fire. */ this.overheated = false; this.recoil = [0, 0]; this.mount.velocity = () => this.v;
  }
  build() {
    const P = this.P; this.col = P.collider('battery_carriage'); this.min = P.marker('battery_max').pos.z; this.max = P.marker('battery_min').pos.z; this.home = P.marker('battery').pos.z; this.x = P.marker('battery').pos.x; this.deck = P.marker('battery_min').pos.y; this.wheels = [...this.nodes].filter(([n]) => n.startsWith('WHEEL_')).map(([, o]) => o); this.z0 = ['barrel_l', 'barrel_r'].map((n) => this.node(n)?.position.z ?? 0);
  }
  onReset() { this.z = this.home; this.v = 0; this.cool = this.wait = 0; this.overheated = false; this.recoil[0] = this.recoil[1] = 0; this.siren?.stop?.(0.1); this.siren = null; if (this.wreck) { for (const h of this.wreck.fx) h.stop?.(); this.wreck = null; } if (this.root.parent !== this.P.object3D) { this.P.object3D.add(this.root); this.root.quaternion.identity(); } this.root.visible = true; this.root.scale.set(1, 1, 1); if (this.col) { this.col.enabled = true; this._place(); } }
  _place() { this.local.set(this.x, this.deck, this.z); const c = this.col; if (Math.abs(c.center.z - this.z) > 1e-5) { c.center.z = this.z; c.refresh(); this.P.refreshBounds(); } }
  onLeave() { this.firing = false; }

  tick(dt) {
    if (this.wreck) return this._fly(dt); const { ctx } = this, I = ctx.input, on = this.mounted && ctx.player.alive && !ctx.game.cinematic; const before = this.v; let want = 0;
    if (on) { this.aim(dt); want = -I.move.x * BATTERY.slide * (I.down('ads') ? 0.75 : 1); }
    // The carriage has real mass: it takes a moment to get going and to stop.
    const a = want === 0 ? BATTERY.brake : Math.sign(want) !== Math.sign(this.v) && Math.abs(this.v) > 0.5 ? BATTERY.accel * 1.35 : BATTERY.accel; this.v = approach(this.v, want, a * dt); this.z += this.v * dt;
    if (this.z < this.min || this.z > this.max) { this.z = clamp(this.z, this.min, this.max); const hit = Math.abs(this.v); this.v *= -0.22; if (hit > 2.5) { ctx.events.emit('convoy:bump', { id: 'gundeck', strength: clamp01(hit / 14), pos: this.P.toWorld(_v.set(this.x, this.deck + 0.4, this.z)).clone() }); if (on) ctx.cameraRig.shake(0.05 + hit * 0.025); } }
    if (on && Math.abs(this.v - before) > 1e-3) ctx.cameraRig.kickPos.kick(0, 0, 0); this._place();
    // Fire: alternating barrels, heat, lockout.
    this.wait -= dt; this.cool -= dt; const trigger = on && this.seatT >= 0.7 && I.down('fire') && !this.overheated; let n = 0; while (trigger && this.wait <= 0 && n++ < 3) { this.wait += 1 / BATTERY.rate; this._shoot(); if (this.overheated) break; } if (this.wait < 0 && !trigger) this.wait = 0;
    const was = this.heat; if (this.cool <= 0) this.heat = Math.max(0, this.heat - BATTERY.cool * dt * (this.overheated ? 0.85 : 1)); if (this.overheated && this.heat <= BATTERY.lockUntil) this.overheated = false; if (this.heat !== was || trigger) ctx.events.emit('turret:heat', { id: this.id, heat: this.heat, overheated: this.overheated });
    if (this.overheated && (this.steam = (this.steam ?? 0) - dt) <= 0) { this.steam = 0.16; for (const m of ['muzzle_l', 'muzzle_r']) ctx.fx.spawn('smoke_puff', { pos: this.muzzle(m, _v).clone(), scale: 0.5, dir: new Vector3(0, 1, 0) }); }
  }
  _shoot() {
    const { ctx } = this, s = (this.side ^= 1), m = this.muzzle(s ? 'muzzle_r' : 'muzzle_l', _v).clone(); this.converge(m, _d); const sp = 0.0028 + 0.006 * this.heat; _d.x += ctx.rng.range(-sp, sp); _d.y += ctx.rng.range(-sp, sp); _d.z += ctx.rng.range(-sp, sp); _d.normalize();
    ctx.combat.spawnProjectile({ kind: 'shell', pos: m, vel: _w.copy(_d).multiplyScalar(BATTERY.speed), team: 'player', damage: BATTERY.damage, radius: 0.16, gravity: 3, life: 2.2, source: 'battery', dmgType: 'bullet', impulse: 6, scale: 0.8, splash: { radius: 1.5, damage: 10, kind: 'small', selfDamage: 0 } });
    this.recoil[s] = 1; this.kick.v += 1.5; this.heat += BATTERY.heat; this.cool = BATTERY.coolDelay; if (this.heat >= 1) { this.heat = 1; this.overheated = true; }
    ctx.events.emit('turret:fire', { id: this.id, muzzle: m, dir: _d.clone(), node: this.node(s ? 'muzzle_r' : 'muzzle_l') }); ctx.fx.spawn('casing_battery', { pos: this.muzzle(s ? 'eject_r' : 'eject_l', _w).clone(), dir: new Vector3(s ? 1 : -1, 0.4, 0.5).applyAxisAngle(_up, this.gunYaw), platform: 'gundeck' }); ctx.cameraRig.shake(0.045); ctx.cameraRig.kick(0.045, (ctx.rng.next() - 0.5) * 0.05, (s ? 1 : -1) * 0.03);
  }
  pose(dt) { if (this.wreck) return; for (let i = 0; i < 2; i++) { this.recoil[i] = damp(this.recoil[i], 0, 13, dt); const b = this.node(i ? 'barrel_r' : 'barrel_l'); if (b) b.position.z = this.z0[i] + this.recoil[i] * 0.34; } for (const w of this.wheels ?? []) w.rotation.x = -this.z / 0.24; }

  /** Warning lights and siren while something is about to hit the mount. */
  alarm(on) { if (on === !!this.siren) return; if (on) this.siren = this.ctx.audio.play?.('alarm_loop', { platform: 'gundeck', pos: this.P.toWorld(_v.copy(this.local)).clone(), loop: true, volume: 0.9 }) ?? {}; else { this.siren?.stop?.(0.2); this.siren = null; } }
  /** Torn off its rail. quiet: it is simply gone (starting a later phase directly). */
  remove(quiet = false) {
    if (this.gone) return; this.leave(); this.setActive(false); this.gone = true; this.alarm(false); this.col.enabled = false; this.P.refreshBounds(); if (quiet) { this.root.visible = false; return; }
    this.ctx.scene.attach(this.root); this.wreck = { v: new Vector3(-11, 8.5, 5), w: new Vector3(1.6, 0.7, 2.6), t: 0, fx: [this.ctx.fx.spawn('fire', { node: this.root, scale: 1.8 }), this.ctx.fx.spawn('smoke_trail', { node: this.root, scale: 2.4 })] };
  }
  _fly(dt) {
    const k = this.wreck, r = this.root; k.t += dt; k.v.y -= 15 * dt; r.position.addScaledVector(k.v, dt); r.rotateX(k.w.x * dt); r.rotateZ(k.w.z * dt); r.rotateY(k.w.y * dt); if (r.position.y < 0.7) { r.position.y = 0.7; if (k.v.y < -3) { this.ctx.fx.spawn('salt_spray', { pos: r.position.clone().setY(0.1), scale: 2.4, dir: new Vector3(0, 0.7, 0.7) }); this.ctx.audio.play?.('debris', { pos: r.position.clone(), volume: 1.4 }); } k.v.y = Math.abs(k.v.y) * 0.32; k.v.z += (this.ctx.convoy.speed - k.v.z) * Math.min(1, dt * 12); k.w.x = 5; k.w.z *= 0.7; } if (k.t > 9 || r.position.z > 240) { r.visible = false; for (const h of k.fx) h.stop?.(); }
  }
  _pose(dt) { if (this.wreck || this.gone) { this.root.updateMatrixWorld(true); return; } super._pose(dt); }
}
const _up = new Vector3(0, 1, 0);
