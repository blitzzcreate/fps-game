// The harpoon gun on the tender: a heavy arcing bolt on a steel cable. Once it bites, the trigger drives the winch.
import { Object3D, Vector3 } from 'three';
import { clamp01, damp } from '../core/math.js';
import { CableSet } from '../boss/cables.js';
import { Turret } from './turret.js';

const DEG = Math.PI / 180, _v = new Vector3(), _d = new Vector3(), _w = new Vector3();
export const HARPOON = { speed: 58, gravity: 14, reload: 2.4, reel: 5.8, slip: 0.05 };

export class Harpoon extends Turret {
  constructor(ctx) { super(ctx, { id: 'harpoon', platform: 'outrider_c', label: 'Man the harpoon', yaw0: Math.PI / 2, yawRange: 100 * DEG, pitch: [-18 * DEG, 62 * DEG], lag: 9, eye: [0, 0.66, 1.5], eyeTilt: 0.3, fov: 62, zoom: 40, rest: 0.12, body: [1.15, -0.88, 0.2], exit: [1.35, -0.88, 0.3], use: { h: 0.6, radius: 2.7 } }); this.cool = 0; /** The bolt is stuck in something and the cable holds. */ this.latched = false; /** Winch progress while latched, 0..1. */ this.progress = 0; this.tension = 0; this.shot = null; this.stuck = null; }
  build() { this.local.copy(this.P.marker('harpoon').pos); this.end = new Object3D(); this.end.name = 'harpoon_end'; this.ctx.scene.add(this.end); this.cables = this.ctx.headless ? null : new CableSet(this.ctx.scene, { max: 2, segs: 26, sides: 6, material: 'M_steel_dark', name: 'harpoon_cable' }); this.line = this.cables?.add({ a: this.node('cable') ?? this.node('muzzle'), b: this.end, r: 0.035, sag: () => this.slack, on: false }); this.slack = 0; this.bolt0 = this.node('bolt')?.position.clone(); }
  onReset() { this.cool = 0; this.latched = false; this.progress = this.tension = 0; this.shot = null; this.stuck = null; this.slack = 0; if (this.line) this.line.on = false; this.reelSound?.stop?.(0.1); this.reelSound = null; this.root.visible = true; const b = this.node('bolt'); if (b) b.scale.setScalar(1); }
  /** 0..1 for the HUD: reloading, or the winch while it is hooked. */ get reload() { return this.latched ? this.progress : 1 - clamp01(this.cool / HARPOON.reload); }

  tick(dt) {
    const { ctx } = this, I = ctx.input, on = this.mounted && ctx.player.alive && !ctx.game.cinematic; if (on && !this.latched) this.aim(dt, 0.85); const fire = on && this.seatT >= 0.7 && I.down('fire');
    if (this.latched) this._winch(dt, fire); else {
      if (!this.shot && this.cool > 0) { this.cool -= dt; if (this.cool <= 0) ctx.audio.play?.('longbow_cycle', { node: this.root, volume: 0.8 }); } if (fire && this.active && this.cool <= 0 && !this.shot && !this.held) this._shoot(); this.held = fire;
      if (this.shot) { const p = this.shot; this.end.position.copy(p.pos); this.end.updateMatrixWorld(); this.slack = damp(this.slack, 0.6, 3, dt); if (!p.alive) { this.shot = null; if (!this.latched) { this.miss = 1; this.cool = HARPOON.reload; } } } else if (this.miss > 0) { this.miss -= dt / 1.1; this.end.position.lerp(this.muzzle('muzzle', _v), clamp01(dt * 5)); this.end.updateMatrixWorld(); if (this.miss <= 0 && this.line) this.line.on = false; }
    }
    const b = this.node('bolt'); if (b) b.scale.setScalar(!this.latched && !this.shot && this.cool < 0.5 && !(this.miss > 0) ? 1 : 1e-3); const turn = (this.shot ? -26 : this.latched ? this.spin ?? 0 : this.miss > 0 ? 18 : 0) * dt, D = this.node('drum'); if (D) D.rotation.x += turn;
    const big = turn && this.ctx.convoyArt?.node?.('outrider_c', 'DRUM_1'); if (big) big.rotation.x += turn * 0.35; // the tender's stern winch pays out and hauls in with it
  }
  _shoot() {
    const { ctx } = this, m = this.muzzle('muzzle', _v).clone(); this.converge(m, _d, 120); const t = this.range / HARPOON.speed; _d.multiplyScalar(HARPOON.speed); _d.y += 0.5 * HARPOON.gravity * t * 0.55; // half of the drop is compensated: far shots still need a little lift
    const p = (this.shot = ctx.combat.spawnProjectile({ kind: 'harpoon', pos: m, vel: _d, team: 'player', damage: 60, radius: 0.35, gravity: HARPOON.gravity, life: 3.2, source: 'harpoon', dmgType: 'bullet', impulse: 30, onHit: (h) => this._bite(h) })); this.end.position.copy(p.pos); this.slack = 0.1; if (this.line) this.line.on = true; this.kick.v += 9; this.miss = 0; ctx.events.emit('turret:fire', { id: this.id, muzzle: m, dir: _d.clone().normalize(), node: this.node('muzzle') }); ctx.cameraRig.shake(0.3); ctx.cameraRig.kick(0.4, 0, 0.05); ctx.convoy.jolt('outrider_c', { roll: -0.12 });
  }
  _bite(h) { if (!h?.target?.boss || h.zone !== 'core') return; const n = h.hitbox.node; this.latched = true; this.progress = 0; this.tension = 0; this.stuck = { node: n, local: n.worldToLocal(h.point.clone()) }; this.shot = null; this.miss = 0; this.held = true; this.ctx.cameraRig.shake(0.35); this.ctx.convoy.jolt('outrider_c', { roll: 0.5, heave: 0.6 }); this.ctx.events.emit('turret:latch', { id: this.id, on: true, pos: h.point.clone() }); }
  _winch(dt, pull) {
    const { ctx } = this, s = this.stuck; s.node.updateWorldMatrix(true, false); this.end.position.copy(s.local).applyMatrix4(s.node.matrixWorld); this.end.updateMatrixWorld(); if (pull) { this.progress = Math.min(1, this.progress + dt / HARPOON.reel); this.tension = damp(this.tension, 1, 4, dt); } else { this.progress = Math.max(0, this.progress - dt * HARPOON.slip); this.tension = damp(this.tension, 0.25, 2.5, dt); }
    this.slack = 1.1 * (1 - this.tension) ** 2; this.spin = pull ? 5 : -1.5; if (this.line) this.line.wave = 0.03 + 0.05 * this.tension;
    // The gun is dragged round to face its catch, and the seat with it.
    this.P.toLocal(this.end.position, _w).sub(this.local); _w.y -= this.node('pitch').position.y; this.yaw = Math.atan2(-_w.x, -_w.z); this.pitch = Math.atan2(_w.y, Math.hypot(_w.x, _w.z)); if (this.mounted) { ctx.cameraRig.setRumble(0.35 + 0.65 * this.tension * (pull ? 1 : 0.4)); }
    if (pull && !this.reelSound) this.reelSound = ctx.audio.play?.('harpoon_reel_loop', { node: this.root, loop: true, volume: 0.9 }); else if (!pull && this.reelSound) { this.reelSound.stop?.(0.25); this.reelSound = null; } this.reelSound?.set?.({ rate: 0.8 + 0.5 * this.progress }); ctx.events.emit('turret:winch', { id: this.id, progress: this.progress, pulling: pull });
    if (pull && Math.random() < dt * 14) ctx.fx.spawn('sparks', { pos: this.muzzle('muzzle', _v).clone(), dir: _d.subVectors(this.end.position, _v).normalize().clone(), scale: 0.5 });
  }
  /** The catch pulls back. */
  yank(k = 0.05) { this.progress = Math.max(0, this.progress - k); this.kick.v += 4; if (this.mounted) this.ctx.cameraRig.shake(0.3); }
  /** The bolt is ripped out again: the cable whips back, reload. */
  tearOut() { if (!this.latched) return; const pos = this.end.position.clone(); this.latched = false; this.progress = this.tension = 0; this.stuck = null; this.miss = 1; this.cool = HARPOON.reload; this.held = true; this.kick.v += 8; this.reelSound?.stop?.(0.1); this.reelSound = null; this.ctx.events.emit('turret:latch', { id: this.id, on: false, pos }); }
  /** The catch came apart; the cable stays on what broke off (node) and the gun is done. */
  finish(node) { this.latched = false; this.reelSound?.stop?.(0.2); this.reelSound = null; this.setActive(false); this.cool = 99; this.trailing = node ?? null; if (node) { this.stuck = { node, local: new Vector3() }; this.dragging = true; } }
  destroy() { this.dragging = false; if (this.line) this.line.on = false; this.root.visible = false; this.setActive(false); }
  update(dt) { super.update(dt); if (this.dragging && this.stuck) { this.end.position.setFromMatrixPosition(this.stuck.node.matrixWorld); this.end.updateMatrixWorld(); this.slack = damp(this.slack, 0.4, 2, dt); } this.cables?.show(!!this.line?.on && this.root.visible); if (this.line?.on) this.cables.update(this.t); }
  reset() { this.dragging = false; this.miss = 0; this.held = false; super.reset(); }
}
