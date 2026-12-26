// Common ground for mounted guns: model on a vehicle, the "use" prompt, the seat camera, aiming with a little weight, lamps.
import { Euler, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from 'three';
import { toSkinned } from '../core/geometry.js';
import { clamp, damp, lerp, wrapPi } from '../core/math.js';
import { buildStandIn } from './standin.js';

const _e = new Euler(0, 0, 0, 'YXZ'), _q2 = new Quaternion(), _v = new Vector3(), _w = new Vector3(), _d = new Vector3();

export class Turret {
  /** o: {id, platform, model, label, yaw0, yawRange, pitch:[min,max], lag, fov, zoom, use:{h, radius}} */
  constructor(ctx, o) {
    this.ctx = ctx; this.o = o; this.id = o.id; this.P = ctx.convoy.get(o.platform); /** Usable right now. */ this.active = false; this.mounted = false; this.heat = 0; this.charge = 0; this.local = new Vector3();
    /** Where the player points it, and where the gun is by now. */ this.yaw = o.yaw0; this.pitch = 0; this.gunYaw = o.yaw0; this.gunPitch = 0; this.kick = { z: 0, v: 0 }; this.frame = -1; this.seatT = 0; this.lamp = 0; this.zoom = 0; this.t = 0;
    const self = this; this.mount = { id: o.id, platform: this.P, turret: this, camera: (out) => self._camera(out), update: (dt) => self._drive(dt), seat: (out) => self.seat(out), exitPos: (out = new Vector3()) => self.exit(out), canExit: true, velocity: () => 0 }; ctx.assets.loadModel(`turrets/${o.model ?? o.id}`);
    ctx.events.on('player:mount', ({ mount }) => { if (mount === this.mount) { this.mounted = true; this.seatT = 0; this.onMount?.(); ctx.events.emit('turret:mount', { id: this.id }); } }); ctx.events.on('player:dismount', ({ mount }) => { if (mount === this.mount) { this.mounted = false; this.zoom = 0; this.onLeave?.(); ctx.events.emit('turret:dismount', { id: this.id }); } });
  }
  init() {
    const { ctx, o } = this; this.root = new Object3D(); this.root.name = `turret:${o.id}`; const scene = ctx.assets.scene(`turrets/${o.model ?? o.id}`); if (scene) for (const c of [...scene.children]) this.root.add(c); else buildStandIn(this.root, o.id, ctx.headless); this.root.updateMatrixWorld(true);
    // Each gun gets its own lamp material so that only the usable one is lit.
    this.lampMat = null; this.root.traverse((m) => { if (m.isMesh && m.material?.name === 'M_turret_lamp') { this.lampMat ??= Object.assign(m.material.clone(), { name: 'M_turret_lamp' }); m.material = this.lampMat; } }); this.lampMat ??= new MeshStandardMaterial(); this.root.traverse((m) => { if (m.isMesh && m.material?.name === 'M_lance_coil' && !this.coilMat) this.coilMat = m.material; });
    if (!ctx.headless) toSkinned(this.root, { radius: { battery: 6, lance: 8, harpoon: 5 }[o.id] ?? 8 }); /* a bounding radius, so guns out of view cost nothing */ this.nodes = new Map(); this.root.traverse((n) => { if (n.name && !this.nodes.has(n.name)) this.nodes.set(n.name, n); }); for (const k of ['yaw', 'pitch']) if (!this.nodes.has(k)) { const n = new Object3D(); n.name = k; (this.nodes.get('yaw') ?? this.root).add(n); this.nodes.set(k, n); }
    this.P.object3D.add(this.root); this.root.updateMatrixWorld(true); ctx.interact.add({ label: o.label, radius: o.use?.radius ?? 2.6, dot: 0.2, pos: (out) => { this.P.toWorld(_v.copy(this.local).setY(this.local.y + (o.use?.h ?? 1.2)), out); const p = ctx.player, e = p.eyePos; if (e.y - out.y > 1.1 && Math.hypot(e.x - out.x, e.z - out.z) < 1.5) out.copy(e).addScaledVector(p.forward, 0.8); /* standing on the gun: offer it wherever they look */ return out; }, enabled: () => this.active && !this.mounted && ctx.player.alive && (this.usable?.() ?? true), onUse: () => this.use() }); this.build?.(); this.reset();
  }
  node(name) { return this.nodes.get(name); }
  /** Sit the player down. Returns false if the gun cannot be used right now. */
  use() { if (!this.active || this.mounted || !this.ctx.player.alive) return false; this.ctx.player.mount(this.mount); return true; }
  leave() { if (this.mounted) this.ctx.player.dismount(); }
  setActive(on) { on = !!on; if (on && this.gone) return; if (on === this.active) return; this.active = on; if (!on) this.leave(); this.ctx.events.emit('turret:active', { id: this.id, on }); }
  reset() { this.active = false; this.mounted = false; this.heat = 0; this.charge = 0; this.yaw = this.gunYaw = this.o.yaw0; this.pitch = this.gunPitch = this.o.rest ?? -0.06; this.kick.z = this.kick.v = 0; this.lamp = 0; this.zoom = 0; this.gone = false; this.onReset?.(); this._pose(0); }

  // ── aiming
  /** Read the mouse. slow: 0..1 multiplier while the gun is busy. */
  aim(dt, slow = 1) { const I = this.ctx.input, o = this.o, k = slow * (1 - 0.45 * this.zoom); this.yaw = o.yawRange ? o.yaw0 + clamp(wrapPi(this.yaw - o.yaw0) + I.look.x * k, -o.yawRange, o.yawRange) : wrapPi(this.yaw + I.look.x * k); this.pitch = clamp(this.pitch + I.look.y * k, o.pitch[0], o.pitch[1]); this.zoom = damp(this.zoom, I.down('ads') ? 1 : 0, 11, dt); }
  _drive(dt) { if (this.frame === this.ctx.time.frame) return; this.frame = this.ctx.time.frame; this._tick(dt); }
  update(dt) { this._drive(dt); if (this.mounted && this.ctx.player.mounted === this.mount && this.ctx.input.pressed('interact') && this.mount.canExit !== false && !this.ctx.game.cinematic) { this.ctx.input.consume('interact'); this.leave(); } }
  _tick(dt) {
    if (dt > 0) {
      this.t += dt; if (this.mounted) this.seatT = Math.min(1, this.seatT + dt / 0.4); this.tick(dt); const L = this.o.lag ?? 16; this.gunYaw += wrapPi(this.yaw - this.gunYaw) * (1 - Math.exp(-L * dt)); this.gunPitch = damp(this.gunPitch, this.pitch, L, dt);
      this.kick.v += (-this.kick.z * 260 - this.kick.v * 24) * dt; this.kick.z += this.kick.v * dt; const on = this.active && !this.mounted; this.lamp = damp(this.lamp, on ? 0.65 + 0.35 * Math.sin(this.t * 5) : this.mounted ? 0.35 : 0, 8, dt); if (this.lampMat?.emissive) this.lampMat.emissiveIntensity = 0.05 + this.lamp * 7;
    } this._pose(dt);
  }
  _pose(dt) { this.P.object3D.updateWorldMatrix(true, false); this.root.position.copy(this.local); this.node('yaw').rotation.y = this.gunYaw; this.node('pitch').rotation.x = this.gunPitch; this.pose?.(dt); this.root.updateMatrixWorld(true); }

  // ── the seat
  /** Eye position in the frame of the pitching gun, metres: [x, y, z]. */
  _camera(out) {
    const y = this.node('yaw').position, p = this.node('pitch').position, e = this.o.eye; _e.set(0, this.yaw, 0); _d.copy(p).applyEuler(_e).add(y).add(this.local); _e.set(this.pitch * (this.o.eyeTilt ?? 1), this.yaw, 0); _d.add(_w.set(e[0], e[1], e[2] + this.kick.z * 0.5).applyEuler(_e)); _e.set(this.pitch, this.yaw, 0); _q2.setFromEuler(_e);
    this.P.toWorld(_d, out.pos); out.quat.setFromRotationMatrix(this.P.matrix).multiply(_q2); out.fov = lerp(this.o.fov ?? 62, this.o.zoom ?? 40, this.zoom); return out;
  }
  seat(out) { _v.set(...(this.o.body ?? [0, 0, 0])); if (this.o.bodyTurns) _v.applyAxisAngle(_up, this.yaw); return this.P.toWorld(_w.copy(this.local).add(_v), out); }
  exit(out) { return this.P.toWorld(_w.copy(this.local).add(_v.set(...(this.o.exit ?? [1.9, 0, 0]))), out); }

  // ── shooting
  /** World position of a locator node. */
  muzzle(name, out = new Vector3()) { const n = this.node(name) ?? this.node('pitch'); n.updateWorldMatrix(true, false); return out.setFromMatrixPosition(n.matrixWorld); }
  /** Camera ray in the world: writes origin and direction. */
  sight(o, d) { const c = _cam; c.fov = 60; this._camera(c); o.copy(c.pos); d.set(0, 0, -1).applyQuaternion(c.quat); return d; }
  /** Direction from a muzzle to whatever is under the crosshair. */
  converge(from, out = new Vector3(), far = 220) { const o = _o, d = _d2; this.sight(o, d); const w = this.ctx.physics.raycast(o, d, far, { visual: false }), t = this.ctx.combat.raycastTargets(o, d, w ? w.distance : far, { team: 'player' }); const L = Math.max(9, t ? t.distance : w ? w.distance : far); this.range = L; return out.copy(o).addScaledVector(d, L).sub(from).normalize(); }
}
const _up = new Vector3(0, 1, 0), _cam = { pos: new Vector3(), quat: new Quaternion(), fov: 60 }, _o = new Vector3(), _d2 = new Vector3();
