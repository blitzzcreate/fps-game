// Draws the player's hands and weapon in ctx.viewScene: poses, springs, recoil, reloads, inverse kinematics for both arms.
import { Vector3, Quaternion, Matrix4, Euler, Group, Object3D, Mesh, BoxGeometry, CylinderGeometry, MeshStandardMaterial, Sphere } from 'three';
import { Spring, SpringV, clamp, clamp01, damp, ease, lerp, noise1, smoothstep, wrapPi, DEG } from '../core/math.js';
import { ALL, GRENADE } from './defs.js';
import { RIGS, COMMON } from './rigs.js';
import { Arm, POSES, mixPose } from './hands.js';
import { Optics } from './optics.js';
import { Legs } from './legs.js';
import { coilGlow, slagGlow } from './materials.js';
import { gunPalette, repaint, viewGun } from './fold.js';
import { toSkinned } from '../core/geometry.js';

const _e = new Euler(0, 0, 0, 'YXZ'), _q = new Quaternion(), _q2 = new Quaternion(), _m = new Matrix4(), _m2 = new Matrix4(), _v = new Vector3(), _w = new Vector3(), _own = new Vector3(), _s = new Vector3(1, 1, 1), ONE = new Vector3(1, 1, 1), ZERO3 = [0, 0, 0];
const EASE = { io: ease.inOutQuad, o: ease.outCubic, i: ease.inQuad, l: (t) => t, b: ease.outBack, s: () => 0 };
const ry = (d) => d * DEG;

/** Sample [time, p, r, ease] keys into out[6]. */
function sample(keys, t, out) {
  out.fill(0); if (!keys?.length) return out; let i = 0; while (i < keys.length && keys[i][0] <= t) i++; const a = keys[Math.max(0, i - 1)], b = keys[Math.min(keys.length - 1, i)], k = a === b ? 0 : EASE[b[3] ?? 'io'](clamp01((t - a[0]) / (b[0] - a[0]))), ap = a[1] ?? ZERO3, bp = b[1] ?? ZERO3, ar = a[2] ?? ZERO3, br = b[2] ?? ZERO3;
  for (let c = 0; c < 3; c++) { out[c] = lerp(ap[c], bp[c], k); out[c + 3] = lerp(ar[c], br[c], k); } return out;
}

/** One weapon model with its moving parts. */
class Gun {
  constructor(id, scene, rig) {
    this.id = id; this.rig = rig; this.root = new Group(); this.root.name = `view:${id}`; this.model = scene ? toSkinned(gunPalette(scene)).root : this._standIn(id); this.root.add(this.model); this.nodes = new Map(); this.rest = new Map(); this.model.traverse((o) => { if (o.name && !this.nodes.has(o.name)) this.nodes.set(o.name, o); if (o.isMesh) { o.frustumCulled = false; if (o.isSkinnedMesh) o.boundingSphere = new Sphere(new Vector3(0, 0, -0.4), 1.5); if (o.material.transparent) o.renderOrder = o.material.name === 'M_decal' ? 1 : 10; } });
    for (const [n, o] of this.nodes) this.rest.set(n, { p: o.position.clone(), q: o.quaternion.clone() }); this.root.updateMatrixWorld(true); this.sight = new Vector3(); this.nodes.get('sight')?.getWorldPosition(this.sight); this.root.visible = false; /** 0..1, kept while the gun is on the back */ this.heat = 0; this.finish(false);
  }
  /** Put the armourer's paint on or take it off. */ finish(on) { this.show('skin_on', on); this.show('skin_tank', on); if (on || this.painted) repaint(this.model, on ? this.rig.skin : null); this.painted = on; }
  node(n) { return this.nodes.get(n) ?? this.model; }
  /** Parts are joints of one skinned mesh, so they are hidden by shrinking them. */ show(n, on) { const o = this.nodes.get(n); if (o) { o.scale.setScalar(on ? 1 : 1e-5); o.visible = on; } }
  /** Offset a part from its rest pose. */
  part(n, x = 0, y = 0, z = 0, rx = 0, ryy = 0, rz = 0) { const o = this.nodes.get(n), r = this.rest.get(n); if (!o) return; o.position.set(r.p.x + x, r.p.y + y, r.p.z + z); if (rx || ryy || rz) o.quaternion.copy(r.q).multiply(_q.setFromEuler(_e.set(rx * DEG, ryy * DEG, rz * DEG))); else o.quaternion.copy(r.q); }
  /** Boxes with the same node names, for when a model is missing. */
  _standIn(id) { const g = new Group(), L = id === 'kestrel' ? 0.55 : id === 'anvil' ? 0.62 : 0.85, m = new MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.45, metalness: 0.7 }), b = (n, w, h, d, x, y, z, p = g) => { const o = new Mesh(new BoxGeometry(w, h, d), m); o.name = n; o.position.set(x, y, z); p.add(o); return o; }, e = (n, x, y, z, p = g) => { const o = new Object3D(); o.name = n; o.position.set(x, y, z); p.add(o); return o; }; b('body', 0.042, 0.06, 0.34, 0, 0, -0.06); const br = new Mesh(new CylinderGeometry(0.012, 0.012, L, 12).rotateX(Math.PI / 2), m); br.position.z = -L / 2; g.add(br); b('grip', 0.03, 0.1, 0.045, 0, -0.08, 0.055); b('bolt', 0.01, 0.015, 0.05, 0.02, 0.01, -0.03); b('trigger', 0.006, 0.02, 0.006, 0, -0.045, 0); b('mag', 0.024, 0.13, 0.07, 0, -0.11, -0.095); b('charge', 0.02, 0.01, 0.01, -0.03, 0.016, -0.14); b('pump', 0.05, 0.05, 0.14, 0, -0.035, -0.34); b('cell', 0.03, 0.09, 0.07, 0, -0.09, -0.11); e('muzzle', 0, 0, -L); e('eject', 0.024, 0.01, -0.03); e('sight', 0, 0.075, -0.03); e('grip_r', 0, -0.07, 0.052); e('grip_l', 0, -0.032, -0.3); e('port', 0, -0.035, -0.12); return g; }
}

export class ViewModel {
  constructor(ctx, ar) {
    this.ctx = ctx; this.ar = ar; this.rig = new Group(); this.rig.name = 'view-weapons'; ctx.viewScene.add(this.rig); this.guns = {}; this.optics = new Optics(ctx, this.rig);
    this.out = new Float32Array(6); this.clipOff = new Float32Array(6); this.off = Array.from({ length: 6 }, (_, i) => new Spring(i < 3 ? 420 : 340, i < 3 ? 36 : 31)); this.parts = {};
    this.kickP = new SpringV(330, 24); this.kickR = new SpringV(260, 19); this.lag = new SpringV(150, 17); this.push = new SpringV(120, 15); this.shift = new SpringV(130, 15); this.land = new Spring(170, 14);
    this.w = { sprint: 0, slide: 0, low: 0, crouch: 0, mantle: 0, wall: 0, dry: 0 }; this.warm = ctx.headless ? 0 : 3; this.skins = {}; /** the slow half of a recoil: the arms give, then push back */ this.give = new SpringV(62, 9.5); this.giveR = new SpringV(48, 8.5); this.foot = new Spring(120, 11); this.emptyK = 0; this.cylA = 0; this.level = 1; this.armS = new Vector3(); this.armT = new Vector3(); this.prev = { yaw: 0, pitch: 0, q: new Quaternion() }; this.phase = 0; this.bobAmp = 0; this.t = 0; this.trig = 0; this.boltT = 9; this.shotT = 9; this.wasBolt = 0;
    this.handL = { pos: new Vector3(), q: new Quaternion(), dp: new Vector3(), dq: new Quaternion(), pose: Float32Array.from(POSES.wrap), dk: 0, key: '' }; this.handR = { pos: new Vector3(), q: new Quaternion(), dp: new Vector3(), dq: new Quaternion(), pose: Float32Array.from(POSES.pistol), dk: 0, key: '' };
    this.shoulderR = new Vector3(0.17, -0.27, 0.06); this.shoulderL = new Vector3(-0.17, -0.27, -0.02); this.poleR = new Vector3(0.55, -1, 0.15); this.poleL = new Vector3(-0.7, -1, 0.1); this.P = new Vector3(); this.Q = new Quaternion(); this.visible = true; this.fov = 56;
  }
  init() {
    const { ctx } = this, arms = ctx.assets.scene('weapons/arms'); for (const id of ALL) { const g = new Gun(id, ctx.assets.instance(`weapons/${id}`), RIGS[id]); this.guns[id] = g; this.rig.add(g.root); this.optics.fit(g); if (this.skins[id]) g.finish(true); }
    this.armR = new Arm(1, arms); this.armL = new Arm(-1, arms); this.legs = new Legs(ctx.assets.scene('weapons/legs')); this.rig.add(this.armR.root, this.armL.root, this.legs.root);
    const nade = ctx.assets.instance('weapons/grenade') ?? new Mesh(new CylinderGeometry(0.03, 0.03, 0.09, 14), new MeshStandardMaterial({ color: 0x3d4a35, roughness: 0.5 })); this.nade = nade; nade.visible = false; this.rig.add(nade); this.armL.hand.updateMatrixWorld();
    this._select(this.ar.id); this.ar.muzzle = (out) => this.muzzleWorld(out); const P = ctx.player, ev = ctx.events; this.ar.onShot = (D, ads, k) => this.shot(D, ads, k); ev.on('player:land', (e) => { const k = clamp(e.speed, 0, 13); this.land.kick(-k * 0.095); this.give.kick(0, -k * 0.012, 0); this.giveR.kick(-k * 5.5, 0, (Math.random() - 0.5) * k * 5); }); ev.on('player:jump', () => { this.giveR.kick(14, 0, 0); this.give.kick(0, -0.05, 0.03); }); ev.on('rivet:detonate', () => { this.kickR.kick(28, 0, 16); this.give.kick(0, 0.01, 0.05); }); ev.on('weapon:dry', () => this.kickR.kick(-9, 0, 7)); ev.on('player:damage', (e) => { const k = clamp(e.amount / 30, 0.2, 1.2); this.kickR.kick((Math.random() - 0.3) * 40 * k, (Math.random() - 0.5) * 60 * k, (Math.random() - 0.5) * 50 * k); }); /* the boots take hold: the arms sink and come back up; or they let go, and the gun floats for a moment */ ev.on('player:plate', (e) => { this.prev.yaw = P.yaw; this.prev.pitch = P.pitch; if (e.on) { this.land.kick(-0.55); this.give.kick(0, -0.1, 0.02); this.giveR.kick(-22, 0, 9); } else if (e.by === 'off' || e.by === 'knock') { this.land.kick(0.5); this.giveR.kick(20, 0, -12); } }); ev.on('player:dash', () => { this.push.kick(0, -0.35, 0.5); ctx.render?.pulse?.({ blur: 0.3, chroma: 0.12, time: 0.26 }); }); ev.on('player:step', (e) => { const k = clamp((e.speed ?? 5) / 8, 0.2, 1.1); this.land.kick(-0.085 * k * k - (e.speed > 6.5 ? 0.05 : 0)); this.foot.kick((e.foot === 'l' || e.foot === 0 || e.foot === -1 ? 1 : -1) * 11 * k); }); this.prev.yaw = P.yaw; this.prev.pitch = P.pitch;
  }
  setSkin(id, skin) { if (!RIGS[id]) return false; this.skins[id] = skin || null; this.guns[id]?.finish(!!skin); return true; }
  reset() { for (const g of Object.values(this.guns)) g.heat = 0; for (const s of [this.give, this.giveR, this.foot, this.kickP, this.kickR, this.lag, this.push, this.shift, this.land, ...this.off]) s.reset(); for (const k in this.w) this.w[k] = 0; this.w.low = 1; this.fallen = null; if (this.guns[this.ar.id]) this._select(this.ar.id); }
  get gun() { return this.guns[this.cur]; }
  _select(id) { this.cur = id; for (const k in this.guns) this.guns[k].root.visible = k === id; const g = this.guns[id]; this.ar.viewMuzzle = g.nodes.get('muzzle') ?? null; this.ar.viewEject = g.nodes.get('eject') ?? null; const r = g.rig.kick; const h = g.rig.hot; if (h) viewGun.hot.value.set(0, h[0], h[1], h[2]); this.emptyK = this.ar.slots[id].mag === 0 ? 1 : 0; this.level = this.ar.slots[id].mag / this.ar.slots[id].size; if (r) { this.kickP.k = r.k[0]; this.kickP.c = r.k[1]; this.kickR.k = r.kr[0]; this.kickR.c = r.kr[1]; } this.handL.key = this.handR.key = ''; this.fallen = null; }
  setVisible(on) { this.visible = on; }

  /** World position that lies on screen exactly where the drawn muzzle is. */
  muzzleWorld(out) { const c = this.ctx.camera, vc = this.ctx.viewCamera, m = this.gun?.nodes.get('muzzle'); if (!m) return out.copy(this.ctx.player.eyePos); m.getWorldPosition(out); if (out.z > -0.15) out.z = -0.15; const k = Math.tan((c.fov * DEG) / 2) / Math.tan((vc.fov * DEG) / 2); out.x *= k; out.y *= k; return out.applyQuaternion(c.quaternion).add(c.position); }

  shot(D, ads, gun = 1) {
    const k = this.gun.rig.kick, a = (ads ? 0.62 : 1) * gun, r = Math.random; this.boltT = 0; this.shotT = 0; this.gun.heat = Math.min(1.25, this.gun.heat + (this.gun.rig.hot?.[3] ?? 0)); if (!D.stream) { const w = this.gun.rig.weight * (ads ? 0.3 : 1) * gun, h = clamp(k.up / 5, 0.25, 1.5); this.give.kick(0, -0.02 * h * w, 0.17 * h * w); this.giveR.kick(15 * h * w, (r() - 0.6) * 9 * h * w, (r() - 0.35) * 16 * h * w); }
    const up = Math.sqrt(k.kr[0]) * 1.9, bk = Math.sqrt(k.k[0]) * 1.9; this.kickP.kick((r() - 0.5) * 0.004 * bk, k.rise * bk * a, k.back * bk * (ads ? 0.8 : 1)); this.kickR.kick(k.up * up * a * (0.85 + r() * 0.3) * (ads ? 0.42 : 1), (r() - 0.5) * 2 * k.yaw * up * a * (ads ? 0.35 : 1), (r() - 0.5) * 2 * k.roll * up * a);
  }

  // ── per frame
  /** The first few frames draw every gun and sight behind the camera, so that shaders and buffers are ready before they are needed. */
  _warmUp() { this.warm--; const done = this.warm <= 0; this.rig.visible = true; this.rig.position.set(0, 0, done ? 0 : 6); for (const k in this.guns) this.guns[k].root.visible = !done || k === this.cur; this.nade.visible = this.legs.root.visible = !done; this.optics.warm(!done); if (done) this.rig.visible = false; }
  update(dt) {
    if (this.warm > 0) this._warmUp(); if (this.warm > 0) return;
    const { ctx, ar } = this, P = ctx.player, show = this.visible && !P.mounted && !ctx.game.cinematic && ctx.game.state !== 'menu' && ctx.game.state !== 'loading' && !P.tumbling; this.rig.visible = show; if (!show) { this.w.low = 1; this.optics.hide(); return; } if (dt <= 0 && this.ready) return; this.ready = true; if (this.cur !== ar.id) this._select(ar.id);
    const g = this.gun, R = g.rig, D = ar.def, a = ar.action, b = P.body, W = this.w, ads = ar.adsK, hip = 1 - ads; this.t += dt; this.boltT += dt; this.shotT += dt; for (const id in this.guns) { const q = this.guns[id]; if (q.heat > 0) q.heat = Math.max(0, q.heat - dt * (0.035 + 0.11 * q.heat)); } viewGun.hot.value.x = smoothstep(0.42, 1.1, g.heat); this.give.update(dt); this.giveR.update(dt); this.foot.update(dt);

    // Which pose are we in
    const lowT = !P.alive ? 1 : a?.kind === 'holster' ? ease.inQuad(clamp01(a.t / a.dur)) : a?.kind === 'draw' ? 1 - ease.outCubic(clamp01(a.t / a.dur)) : 0; W.low = a?.kind === 'holster' || a?.kind === 'draw' ? lowT : damp(W.low, lowT, 9, dt);
    const reload = a?.kind === 'reload' ? 0.35 : a && a.kind !== 'cycle' && a.kind !== 'draw' ? 0.2 : 1; W.sprint = damp(W.sprint, ar.sprintW * reload, 14, dt); W.slide = damp(W.slide, P.sliding ? (a?.kind === 'reload' ? 0.4 : 1) : 0, P.sliding ? 13 : 9, dt); W.crouch = damp(W.crouch, P.crouched ? 1 : 0, 9, dt); W.mantle = damp(W.mantle, P.mantling ? 1 : 0, P.mantling ? 22 : 9, dt);
    const p = this.P.set(R.hip.p[0], R.hip.p[1], R.hip.p[2]), r = _w.set(R.hip.r[0], R.hip.r[1], R.hip.r[2]); const mix = (o, k) => { if (k < 1e-4) return; p.x = lerp(p.x, o.p[0], k); p.y = lerp(p.y, o.p[1], k); p.z = lerp(p.z, o.p[2], k); r.x = lerp(r.x, o.r[0], k); r.y = lerp(r.y, o.r[1], k); r.z = lerp(r.z, o.r[2], k); };
    p.x += R.crouch.p[0] * W.crouch; p.y += R.crouch.p[1] * W.crouch; p.z += R.crouch.p[2] * W.crouch; r.x += R.crouch.r[0] * W.crouch; r.y += R.crouch.r[1] * W.crouch; r.z += R.crouch.r[2] * W.crouch; mix(R.sprint, W.sprint);
    // Close to a wall the gun is drawn in and tipped up.
    if ((this._wt = (this._wt ?? 0) - dt) <= 0) { this._wt = 0.05; const h = P.alive ? ctx.physics.raycast(P.eyePos, P.forward, 1.0, { salt: false }) : null; this._wd = h ? h.distance : 9; } W.wall = damp(W.wall, clamp01((0.95 - this._wd) / 0.55) * (1 - W.sprint), 10, dt); if (W.wall > 0.001) { p.z += 0.1 * W.wall; p.y -= 0.02 * W.wall; r.x += 13 * W.wall; r.z -= 6 * W.wall; } { const q = ar.slot, spent = q.mag === 0 && q.reserve === 0 && !a; W.dry = damp(W.dry, spent ? 1 : 0, 6, dt); if (W.dry > 0.001) { const k = W.dry * hip; p.y -= 0.022 * k; r.x -= 5 * k; r.z += 13 * k; r.y += 4 * k; } } /* nothing left at all: it hangs in the hands */ mix(R.slide, W.slide * hip); mix(R.mantle, W.mantle); mix(R.low, W.low);

    // Clip offset goes through a spring so that key poses turn into motion with weight.
    const clip = this._clip(a), t = a ? (a.phase ? a.p ?? 0 : a.t) : 0; sample(clip?.gun, t, this.clipOff); const o = this.off; for (let i = 0; i < 6; i++) { o[i].target = this.clipOff[i] * (i < 3 ? 1 : 1); o[i].update(dt); }
    p.x += o[0].x; p.y += o[1].x; p.z += o[2].x; r.x += o[3].x; r.y += o[4].x; r.z += o[5].x;

    // Aim: the sight sits exactly on the optical axis.
    if (ads > 0) { p.x = lerp(p.x, -g.sight.x, ads); p.y = lerp(p.y, -g.sight.y, ads); p.z = lerp(p.z, -R.relief - g.sight.z, ads); r.multiplyScalar(hip); }

    // Living motion: breathing, steps, lag behind the view and the body.
    const free = 1 - 0.86 * ads, own = P.plate ? P.into(_own.copy(b.vel)) : b.vel, sp = Math.hypot(own.x, own.z), mv = P.move, ph = mv ? mv.phase : (this.phase += sp * dt * 1.7), sy = Math.sin(P.yaw), cy = Math.cos(P.yaw), vr = own.x * cy - own.z * sy, vf = -own.x * sy - own.z * cy; this.bobAmp = damp(this.bobAmp, b.grounded && !P.sliding && !P.dashing ? clamp(sp / 5.4, 0, 1.5) : 0, 8, dt); const B = this.bobAmp * free, S = W.sprint;
    const inv = 1 / Math.max(dt, 1e-3); let dy = clamp(wrapPi(P.yaw - this.prev.yaw) * inv, -9, 9), dp = clamp((P.pitch - this.prev.pitch) * inv, -7, 7), dr = 0; const vq = ctx.cameraRig.base.quat; if (P.turning > 0) { /* the view swings round with the floor: the gun follows that like any other turn, and rolls after it */ _q.copy(this.prev.q).invert().multiply(vq); const s = _q.w < 0 ? -2 * inv : 2 * inv; dp = clamp(_q.x * s, -7, 7); dy = clamp(_q.y * s, -9, 9); dr = clamp(_q.z * s, -9, 9); } this.prev.q.copy(vq); this.prev.yaw = P.yaw; this.prev.pitch = P.pitch;
    this.lag.target.set(clamp(-dp * 0.75, -3.6, 3.6), clamp(-dy * 0.85, -4.6, 4.6), clamp(-dy * 0.9 - dr * 0.8, -7, 7)); this.lag.update(dt); this.push.target.set(clamp(-vr * 0.0016, -0.012, 0.012), clamp(-own.y * 0.0028, -0.02, 0.026), clamp(vf * 0.0014, -0.008, 0.012)); this.push.update(dt); this.land.update(dt); this.kickP.update(dt); this.kickR.update(dt);
    const br = this.t * 1.35, bx = Math.sin(ph) * 0.0062 * B * (1 + S * 1.7), by = (-Math.abs(Math.cos(ph)) + 0.5) * 0.0075 * B * (1 + S * 1.3);
    p.x += this.push.x.x * free + bx + noise1(this.t * 0.4, 21) * 0.0016 * free; p.y += this.push.x.y * free + by + Math.sin(br) * 0.0016 * free + this.land.x * 0.5 * free; p.z += this.push.x.z * free + this.kickP.x.z + this.give.x.z; p.y += this.give.x.y; p.x += this.kickP.x.x; p.y += this.kickP.x.y;
    const ax = this.lag.x.x * free + Math.sin(br + 0.7) * 0.28 * free + Math.cos(ph * 2) * 0.35 * B + this.kickR.x.x + this.giveR.x.x + this.land.x * 55 * free, ay = this.lag.x.y * free + Math.sin(ph) * 0.5 * B + noise1(this.t * 0.33, 22) * 0.3 * free + this.kickR.x.y + this.giveR.x.y, az = this.lag.x.z * free * 0.6 - vr * 0.32 * free + Math.sin(ph) * 0.7 * B * (1 + S * 2) + this.kickR.x.z + this.giveR.x.z + this.foot.x * free;
    this.Q.setFromEuler(_e.set(ry(r.x), ry(r.y), ry(r.z))); _q.setFromEuler(_e.set(ry(ax), ry(ay), ry(az))); _v.set(R.pivot[0], R.pivot[1], R.pivot[2]); p.add(_v.clone().applyQuaternion(this.Q)); this.Q.multiply(_q); p.sub(_v.applyQuaternion(this.Q));
    g.root.position.copy(p); g.root.quaternion.copy(this.Q);

    this._glows(dt, ar, clip, t); coilGlow.uFlash.value = ar.id === 'longbow' ? Math.max(0, 1 - this.shotT / 0.16) ** 2 : 0;
    this.legs.update(dt, P.sliding ? 1 : 0, clamp01(sp / 9)); this._lamps(dt); this._parts(g, a, clip, t, dt); g.root.updateMatrixWorld(true); this._hands(g, a, clip, t, dt); this.optics.update(dt, g, ads); this.armR.root.visible = this.armL.root.visible = !this.optics.scoped;
  }

  /** Coils and slag: what the gun holds, and what it is doing. */
  _glows(dt, ar, clip, t) {
    const S = ar.slot, on = ar.streaming, beam = ar.id === 'splicer', sp = clip?.spark, spark = sp && t > sp[0] && t < sp[1] ? 0.35 + 0.65 * Math.max(0, noise1(this.t * 17, 4)) : 0, want = ar.id === 'longbow' ? ar.charge : beam ? (on ? 0.45 + 0.55 * ar.special.power + noise1(this.t * 40, 6) * 0.1 : spark) : 0;
    coilGlow.uCharge.value = damp(coilGlow.uCharge.value, want, ar.charging || on || spark ? 30 : 7, dt); coilGlow.uIdle.value = damp(coilGlow.uIdle.value, S.mag > 0 ? 1 : 0.04, 9, dt); slagGlow.uClock.value += dt * (on ? 5 : 1); slagGlow.uPour.value = damp(slagGlow.uPour.value, on ? 1 : 0, on ? 14 : 2.2, dt);
  }

  /** Health lamps on the left forearm: one per segment, amber and blinking on the last one. */
  _lamps(dt) { const L = this.armL; if (!L.setLamp) return; const P = this.ctx.player, seg = (P.maxHealth ?? 100) / 4, low = P.health <= seg; (this._lv ??= [-1, -1, -1, -1]); for (let i = 0; i < 4; i++) { const f = clamp01((P.health - i * seg) / seg), v = damp(Math.max(0, this._lv[i]), (f > 0.02 ? 0.25 + 0.75 * f : 0) * (low ? 0.55 + 0.45 * Math.sin(this.t * 9) : 1), 14, dt); if (Math.abs(v - this._lv[i]) < 0.004 && low === this._low) continue; this._lv[i] = v; if (low) L.setLamp(i, 3.4 * v + 0.02, 0.62 * v + 0.012, 0.03 * v + 0.01); else L.setLamp(i, 0.36 * v + 0.012, 2.5 * v + 0.02, 0.72 * v + 0.014); } this._low = low; }

  _clip(a) {
    if (!a) return null; const C = this.gun.rig.clips; switch (a.kind) {
      case 'reload': return a.phase ? C[a.phase] : a.empty ? C.empty ?? C.tac : C.tac; case 'cycle': return C.cycle ?? null; case 'inspect': return C.inspect; case 'melee': return (this._melee ??= { gun: COMMON.melee }); case 'grenade': return (this._nade ??= { gun: COMMON.grenade, lh: COMMON.grenadeHand }); default: return null; }
  }

  /** Bolt, trigger, magazine, pump and so on. */
  _parts(g, a, clip, t, dt) {
    const ar = this.ar, R = g.rig, S = ar.slots[g.id], out = this.out; for (const n in this.parts) g.part(n); this.parts = {}; const use = (n, x, y, z, rx, ryy, rz) => { this.parts[n] = 1; g.part(n, x, y, z, rx, ryy, rz); };
    if (R.ram) { const c = R.ram, q = this.shotT, k = q < c.out ? ease.outQuad(q / c.out) : q < c.back ? 1 - ease.inOutQuad((q - c.out) / (c.back - c.out)) : 0; if (k > 0) use(c.node, 0, 0, c.travel * k); } if (R.revolver) this._revolver(g, a, clip, t, dt, use); if (R.tells) for (let i = 1, n = ar.special.planted; i <= R.tells; i++) g.show('tell_' + i, i <= n);
    if (R.trigger) { this.trig = damp(this.trig, ar.trigger && !a ? 1 : 0, 40, dt); use(R.trigger.node, 0, 0, 0, R.trigger.r[0] * this.trig, 0, 0); }
    if (R.bolt) { const c = R.bolt, k = this.boltT < c.time ? Math.sin((this.boltT / c.time) * Math.PI) : 0, open = S.open && ar.def.mode === 'auto' && S.mag === 0 && !clip?.parts?.[c.node] ? 1 : S.open && a?.kind === 'reload' ? 1 : 0; this.boltK = Math.max(k, open); if (clip?.parts?.charge && t > clip.parts.charge[0][0]) { sample(clip.parts.charge, t, out); this.boltK = Math.max(this.boltK * (t < clip.parts.charge.at(-2)[0] ? 1 : 0), clamp01(out[2] / 0.07)); } use(c.node, c.travel[0] * this.boltK, c.travel[1] * this.boltK, c.travel[2] * this.boltK); }
    // A gun that has run dry stays open until the reload closes it.
    if (R.empty) { const dry = S.mag === 0 || (a?.kind === 'reload' && a.empty); this.emptyK = damp(this.emptyK, dry ? 1 : 0, 26, dt); if (this.emptyK > 0.01) for (const n in R.empty) use(n, 0, 0, R.empty[n] * this.emptyK); }
    if (clip?.parts) for (const n in clip.parts) { sample(clip.parts[n], t, out); use(n, out[0], out[1], out[2], out[3], out[4], out[5]); }
    const mag = R.mag ?? 'mag', node = g.nodes.get(mag); if (node && a?.kind === 'reload' && clip?.mag) {
      if (clip.drop && t >= clip.drop && t < clip.mag[0][0]) { const f = t - clip.drop; use(mag, -0.03 * f, -4.6 * f * f - 0.25 * f, 0.05 * f, -90 * f, 0, 40 * f); } else if (t >= clip.mag[0][0] || !clip.drop) { sample(clip.mag, t, out); use(mag, out[0], out[1], out[2], out[3], out[4], out[5]); }
    }
    const lv = g.nodes.get('level'); if (lv) { const full = a?.kind === 'reload' && t > (clip?.fresh ?? 9) ? 1 : S.mag / S.size; this.level = damp(this.level, full, full > this.level ? 30 : 8, dt); lv.scale.set(1, Math.max(0.02, this.level), 1); }
    g.show(`${mag}_rounds`, a?.kind === 'reload' && clip?.fresh ? t > clip.fresh || S.mag > 0 : S.mag > 0);
  }

  /** Cylinder, hammer and what is in the chambers. Chamber 1 is on top when full; every shot brings up the next. */
  _revolver(g, a, clip, t, dt, use) {
    const ar = this.ar, S = ar.slots.notice, aimed = ar.adsK > 0.5, fired = clamp(6 - S.mag, 0, 6), out = S.out, gap = aimed ? 0.42 : 0.15, up = this.shotT > 3 ? 1 : smoothstep(gap * 0.4, gap * 0.85, this.shotT), spin = clip?.spin; use('hammer', 0, 0, 0, (S.mag > 0 && a?.kind !== 'reload' ? up : 0) * 34, 0, 0);
    const turn = 60 * (out ? 0 : fired - (up < 0.5 && this.shotT < 1 ? 1 : 0)); this.cylA = Math.abs(turn - this.cylA) > 200 ? turn : damp(this.cylA, turn, 32, dt); use('cylinder', 0, 0, 0, 0, 0, this.cylA + (spin && t > spin[0] && t < spin[1] ? 360 * spin[2] * ease.outCubic((t - spin[0]) / (spin[1] - spin[0])) : 0));
    for (let i = 0; i < 6; i++) { g.show(`round_${i + 1}`, !out); g.show(`slug_${i + 1}`, !out && (6 - i) % 6 >= fired); }
  }

  /** Matrix of a hand key in view space. */
  _key(g, side, key, pos, q, pose) {
    const H = g.rig.hands[side]; let an = key[1], p = key[2], r = key[3], f = key[4]; if (an === 'hold') { an = H.a; p ??= H.p; r ??= H.r; f ??= H.pose; } p ??= ZERO3; r ??= ZERO3; _q2.setFromEuler(_e.set(r[0] * DEG, r[1] * DEG, r[2] * DEG)); pos.set(p[0], p[1], p[2]); q.copy(_q2);
    if (an !== 'view') { const n = g.node(an); n.matrixWorld.decompose(_v, _q, _s); pos.applyQuaternion(_q).add(_v); q.premultiply(_q); } const src = POSES[f] ?? POSES.relaxed; for (let i = 0; i < 21; i++) pose[i] = src[i];
  }
  _hand(g, side, keys, t, h, arm, shoulder, pole, dt, tag) {
    const A = (this._ka ??= { p: new Vector3(), q: new Quaternion(), f: new Float32Array(21) }), B = (this._kb ??= { p: new Vector3(), q: new Quaternion(), f: new Float32Array(21) }); let i = 0; while (i < keys.length && keys[i][0] <= t) i++; const ka = keys[Math.max(0, i - 1)], kb = keys[Math.min(keys.length - 1, i)]; this._key(g, side, ka, A.p, A.q, A.f);
    if (ka !== kb) { this._key(g, side, kb, B.p, B.q, B.f); const u = clamp01((t - ka[0]) / (kb[0] - ka[0])), k = EASE[kb[5] ?? 'io'](u); A.p.lerp(B.p, k); A.q.slerp(B.q, k); if (kb[6]) { const s = Math.sin(u * Math.PI); A.p.x += kb[6][0] * s; A.p.y += kb[6][1] * s; A.p.z += kb[6][2] * s; } mixPose(A.f, B.f, smoothstep(0.1, 0.9, u), A.f); }
    // When the animation changes abruptly (a cancel), carry the difference over and let it fade.
    if (h.key !== tag) { if (h.key) { h.dp.subVectors(h.pos, A.p); h.dq.copy(h.q).multiply(_q.copy(A.q).invert()); h.dk = 1; for (let n = 0; n < 21; n++) (h.df ??= new Float32Array(21))[n] = h.pose[n] - A.f[n]; } h.key = tag; }
    if (h.dk > 0) { h.dk = Math.max(0, h.dk - dt / 0.16); const k = ease.inOutQuad(h.dk); A.p.addScaledVector(h.dp, k); A.q.premultiply(_q.identity().slerp(h.dq, k)); for (let n = 0; n < 21; n++) A.f[n] += h.df[n] * k; }
    h.pos.copy(A.p); h.q.copy(A.q); h.pose.set(A.f); arm.applyPose(A.f); arm.solve(A.p, A.q, shoulder, pole, side === 'l' ? 0.42 : 0.5);
  }
  _hands(g, a, clip, t, dt) {
    const { ar, ctx } = this, hold = (this._holdKeys ??= [[0, 'hold']]), tag = a ? (a.kind + (a.empty ? 'e' : '')) : ''; let lk = clip?.lh ?? hold, rk = clip?.rh ?? hold, lt = t, ltag = clip?.lh ? tag : 'hold', rtag = clip?.rh ? tag : 'hold';
    const fan = g.rig.fan; if (fan && !a && ar.adsK < 0.4 && ar.shots > 0 && (ar.trigger || this.shotT < 0.2)) { lk = fan; lt = Math.min(this.shotT, 0.16); ltag = 'fan'; }
    if (ctx.player.mantling && !clip?.lh) { lk = this._mantleKeys(); lt = 0; ltag = 'mantle'; }
    if (rk === hold) { const f = this.w.sprint > 0.5 || !ar.enabled ? 'straight' : this.trig > 0.3 ? 'trigger' : null; (this._rk ??= [[0, 'hold', null, null, null]])[0][4] = f; rk = this._rk; }
    // The shoulders give with the gun, so that the whole arm takes the blow and not only the wrist.
    this.armS.copy(this.shoulderR).addScaledVector(this.give.x, 0.8).addScaledVector(this.kickP.x, 0.5); this.armT.copy(this.shoulderL).addScaledVector(this.give.x, 0.8).addScaledVector(this.kickP.x, 0.5);
    this._hand(g, 'r', rk, t, this.handR, this.armR, this.armS, this.poleR, dt, rtag); this._hand(g, 'l', lk, lt, this.handL, this.armL, this.armT, this.poleL, dt, ltag);
    // Something loose in the fingers: a shell, a speedloader.
    const cn = g.rig.carry ?? 'shell', sh = g.nodes.get(cn); if (sh) { const c = clip?.carry, on = !!c && t >= c.from && t < c.to; g.show(cn, on); if (on) { _m.compose(this.handL.pos, this.handL.q, ONE); _m2.compose(_v.set(c.p[0], c.p[1], c.p[2]), _q.setFromEuler(_e.set(c.r[0] * DEG, c.r[1] * DEG, c.r[2] * DEG)), ONE); _m.multiply(_m2).premultiply(_m2.copy(sh.parent.matrixWorld).invert()); _m.decompose(sh.position, sh.quaternion, _s); sh.updateMatrixWorld(true); } }
    const n = this.nade; n.visible = a?.kind === 'grenade' && a.t > 0.09 && a.t < GRENADE.release; if (n.visible) { n.quaternion.copy(this.handL.q).multiply(_q.setFromEuler(_e.set(0, 0, 90 * DEG))); n.position.set(0.004, -0.046, -0.082).applyQuaternion(this.handL.q).add(this.handL.pos); }
  }
  /** Left hand planted on the ledge while the body climbs over it. */
  _mantleKeys() { const c = this.ctx.camera, k = (this._mk ??= [[0, 'view', [0, 0, 0], [0, 0, 0], 'flat']]), P = this.ctx.player; if (P.mantlePoint?.(_v)) { _v.sub(c.position).applyQuaternion(_q.copy(c.quaternion).invert()); const f = Math.tan((this.ctx.viewCamera.fov * DEG) / 2) / Math.tan((c.fov * DEG) / 2); const z = Math.min(_v.z, -0.24); k[0][2][0] = clamp(_v.x * f - 0.13, -0.26, -0.08); k[0][2][1] = clamp(_v.y * f + 0.035, -0.2, 0.06); k[0][2][2] = clamp(z * 0.8 + 0.1, -0.44, -0.3); k[0][3][0] = 26; k[0][3][1] = -14; k[0][3][2] = 8; } return k; }
}
