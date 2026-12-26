// The rail lance on the plinth: hold the trigger to charge the coils, release for one shot that goes through anything.
import { Vector3 } from 'three';
import { clamp01 } from '../core/math.js';
import { Turret } from './turret.js';

const DEG = Math.PI / 180, _v = new Vector3(), _d = new Vector3(), _w = new Vector3();
export const LANCE = { charge: 2.5, cooldown: 6.5, hold: 4.5, damage: 1200, range: 400 };

export class Lance extends Turret {
  constructor(ctx) { super(ctx, { id: 'lance', platform: 'gundeck', label: 'Man the rail lance', yaw0: Math.PI / 2, yawRange: 0, pitch: [-22 * DEG, 48 * DEG], lag: 7, eye: [0, 1.08, 2.35], fov: 60, zoom: 34, rest: 0.05, body: [0, -1.0, 1.9], bodyTurns: true, exit: [1.9, -2.08, 1.6], use: { h: 0.2, radius: 3.4 } }); this.cool = 0; this.over = 0; this.ready = false; this.flash = 0; this.press = false; }
  build() { this.local.copy(this.P.marker('lance').pos); }
  onReset() { this.cool = this.over = this.flash = 0; this.ready = this.press = false; this.arc = 0; }
  onMount() { this.press = false; }
  onLeave() { this._set(0); this.ready = false; }
  /** 0..1: how far the cooldown has come. */ get reload() { return 1 - clamp01(this.cool / LANCE.cooldown); }
  _set(c) { const was = this.charge; this.charge = c; if (was !== c || c >= 1) this.ctx.events.emit('turret:charge', { id: this.id, charge: c, ready: c >= 1 }); }
  /** Nobody camps on top of the housing, above the beams and the fists: it shrugs them off after a moment. */
  _shrug(dt) {
    const b = this.ctx.player.body, l = this.P.toLocal(b.pos, _w), dx = l.x - this.local.x, dz = l.z - this.local.z, d = Math.hypot(dx, dz), on = !this.mounted && b.grounded && l.y > this.local.y - 0.4 && d < 1.5; this.perch = on ? (this.perch ?? 0) + dt : 0; if (this.perch < 1.1) return; this.perch = 0.5;
    const [x, z] = d > 0.15 ? [dx / d, dz / d] : [0.6, 0.8]; this.ctx.player.knockback(new Vector3(x * 4.5, 2.4, z * 4.5)); const at = this.node('pitch').getWorldPosition(new Vector3()); this.ctx.fx.spawn('electric_arc', { from: at, life: 0.2 }); this.ctx.audio.play?.('robot_servo', { pos: at, rate: 0.6 });
  }
  tick(dt) {
    this._shrug(dt); const { ctx } = this, I = ctx.input, on = this.mounted && ctx.player.alive && !ctx.game.cinematic; this.cool = Math.max(0, this.cool - dt); this.flash = Math.max(0, this.flash - dt * 2.6); if (on) this.aim(dt, 0.75 - 0.3 * this.charge);
    const hold = on && this.seatT >= 0.7 && I.down('fire') && this.cool <= 0;
    if (hold) { this.press = true; if (this.charge < 1) this._set(Math.min(1, this.charge + dt / LANCE.charge)); else { this.over += dt; this._set(1); } ctx.cameraRig.setRumble(0.25 + this.charge * 0.7); if (this.charge >= 1 && !this.ready) { this.ready = true; ctx.cameraRig.kick(0.05, 0, 0); } if (this.over > LANCE.hold) this._fire(); }
    else { if (this.press && this.charge >= 1) this._fire(); else if (this.charge > 0) this._set(Math.max(0, this.charge - dt * 1.1)); this.press = false; this.over = 0; if (this.charge < 1) this.ready = false; }
    if (this.charge > 0.25 && (this.arc = (this.arc ?? 0) - dt) <= 0) { this.arc = 0.16 - 0.1 * this.charge; const m = this.node('pitch'), z = -0.8 - Math.random() * 3.9 * this.charge, a = m.localToWorld(new Vector3(-0.3, 0.3, z)), b = m.localToWorld(new Vector3(0.3, -0.2 + Math.random() * 0.5, z - 0.4)); ctx.fx.spawn('electric_arc', { from: a, to: b, life: 0.09, scale: 0.6 + this.charge * 0.5 }); }
  }
  _fire() {
    const { ctx } = this, m = this.muzzle('muzzle', _v).clone(); this.converge(m, _d, LANCE.range); const dir = _d.clone(); this.charge = 0; this.ready = this.press = false; this.over = 0; this.cool = LANCE.cooldown; this.flash = 1; this.kick.v += 15; this.gunPitch += 0.09;
    ctx.events.emit('turret:charge', { id: this.id, charge: 0, ready: false }); ctx.events.emit('turret:fire', { id: this.id, muzzle: m, dir, node: this.node('muzzle') });
    const hits = ctx.combat.hitscan({ origin: m, dir, range: LANCE.range, damage: LANCE.damage, team: 'player', weapon: 'lance', source: 'lance', pierce: 6, impulse: 40, muzzle: m }); const end = _w.copy(hits.length ? hits[hits.length - 1].point : m).addScaledVector(dir, hits.length ? 1.2 : 200); ctx.fx.spawn('beam', { from: m, to: end.clone(), color: [7, 17, 24], width: 0.34, life: 0.28, hit: false }); ctx.fx.spawn('beam', { from: m, to: end.clone(), color: [2.4, 6, 9], width: 1.1, life: 0.5, hit: false });
    ctx.cameraRig.shake(0.7); ctx.cameraRig.kick(0.9, 0.06, 0.1); ctx.game.hitstop?.(45); ctx.render?.pulse?.({ flash: 0.35, chroma: 0.5, time: 0.35 }); ctx.convoy.jolt('gundeck', { roll: -0.1, heave: -0.4 }); ctx.fx.spawn('shockwave', { pos: m, normal: dir, scale: 0.8 }); ctx.fx.spawn('steam_burst', { pos: this.node('pitch').localToWorld(new Vector3(0, 0.3, 0.9)), dir: new Vector3(0, 1, 0), scale: 1, platform: 'gundeck' });
  }
  pose() { const u = this.coilMat?.userData.u; if (u) { u.uCharge.value = this.charge; u.uFlash.value = this.flash * this.flash; } const s = this.node('slide'); if (s) s.position.z = (s.userData.z0 ??= s.position.z) + this.kick.z * 1.6; }
}
