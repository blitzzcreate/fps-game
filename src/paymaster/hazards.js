// Things the Paymaster lets go of: buckets it throws, plates and housings that are torn off, coin slugs, and in the end its scrip.
import { InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { clamp, clamp01, ease } from '../core/math.js';
import { FLOOR, INK } from './arena.js';

const _v = new Vector3(), _q = new Quaternion(), _n = new Vector3(), _m = new Matrix4(), _s = new Vector3(), UP = new Vector3(0, 1, 0);

/** A slug from a coin gun or from the pay drum. */
export function slug(b, from, to, { speed = 46, damage = 7, scale = 1 } = {}) { const vel = to.clone().sub(from).normalize().multiplyScalar(speed); return b.ctx.combat.spawnProjectile({ kind: 'coin_slug', pos: from, vel, team: 'enemy', damage: b.ctx.game.cinematic ? 0 : damage, radius: 0.09 * scale, life: 3, source: 'paymaster', impulse: 0.6, data: { color: INK } }); }

/** The bucket in its fist. One is enough: it throws them one at a time. */
export class Tub {
  constructor(b) { this.b = b; }
  init() { const art = this.b.rig.spare.TUB; this.node = art ?? new Object3D(); this.node.name = 'paymaster_tub'; this.node.position.set(0, 0, 0); this.b.arena.G.object3D.add(this.node); this.free(); }
  hold(p, tilt = 0) { this.node.visible = true; this.node.position.copy(p); this.node.rotation.set(tilt, this.b.rig.yaw, tilt * 0.4); }
  free() { this.node.visible = false; }
}

/** Broken-off plates. They fly, bounce on the paving, fall flat and stay there. face: the normal of the plate in its own space. */
export class Scrap {
  constructor(b, group) { this.b = b; this.group = group; this.items = []; }
  add(node, { vel, spin = 2.4, r = 0.2, axis, face = new Vector3(0, 0, 1) }) { this.items.push({ node, face, flat: 0, vel: vel.clone(), spin, r, floor: FLOOR, axis: axis.clone().normalize(), smoke: this.b.ctx.fx.spawn('smoke_trail', { node, scale: 0.9 }) }); }
  update(dt) {
    const { G } = this.b.arena, phys = this.b.ctx.physics; for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i], n = it.node; if (it.flat) { it.flat += dt; _n.copy(it.face).applyQuaternion(n.quaternion); if (_n.y < 0) _n.negate(); _q.setFromUnitVectors(_n, UP); n.quaternion.premultiply(new Quaternion().slerp(_q, Math.min(1, dt * 7 + (it.flat > 0.8 ? 1 : 0)))); n.updateMatrixWorld(true); if (it.flat > 0.8) this.items.splice(i, 1); continue; }
      it.vel.y -= 14 * dt; const h = phys.groundBelow(_v.copy(n.position).setY(n.position.y + 0.3), 20, { salt: false, platforms: [G] }); it.floor = h ? h.point.y : FLOOR; n.position.addScaledVector(it.vel, dt); n.quaternion.premultiply(_q.setFromAxisAngle(it.axis, it.spin * dt)); const l = G.toLocal(n.position, _v); if (Math.abs(l.x) > 21 && l.x * it.vel.x > 0) it.vel.x *= -0.3; if (Math.abs(l.z) > 36 && l.z * it.vel.z > 0) it.vel.z *= -0.3;
      const y = it.floor + it.r; if (n.position.y < y) { n.position.y = y; if (it.vel.y < -3) { _s.copy(n.position).setY(it.floor + 0.05); this.b.fx('dust_land', { pos: _s, scale: 1.4 }); this.b.fx('sparks', { pos: _s, scale: 1.4 }); this.b.sound('debris', { pos: _s, volume: 0.8 }); } it.vel.set(it.vel.x * 0.45, -it.vel.y * 0.28, it.vel.z * 0.45); it.spin *= 0.4; if (it.vel.length() < 1.3) { it.smoke?.stop?.(); it.flat = 1e-3; } } n.updateMatrixWorld(true);
    }
  }
  clear() { for (const it of this.items) it.smoke?.stop?.(); this.items.length = 0; }
}

/** The end: the vault lets go of its coin, a slow slide of scrip tokens across the paving. */
const N = 420;
export class Scrip {
  constructor(b) { this.b = b; this.t = -1; }
  init() {
    const { spare } = this.b.rig, G = this.b.arena.G.object3D; this.pile = spare.SCRIP ?? new Object3D(); this.pile.name = 'paymaster_scrip'; this.pile.position.set(0, 0, 0); this.pile.visible = false; G.add(this.pile);
    let src = null; spare.TOKEN?.traverse((o) => { if (o.isMesh) src ??= o; }); if (src && !this.b.ctx.headless) { /* the packed model keeps its scale on the node */ spare.TOKEN.updateMatrixWorld(true); this.local = new Matrix4().copy(spare.TOKEN.matrixWorld).invert().multiply(src.matrixWorld); this.coins = new InstancedMesh(src.geometry, src.material, N); this.coins.frustumCulled = false; this.coins.castShadow = this.coins.receiveShadow = true; this.coins.visible = false; this.coins.name = 'paymaster_tokens'; G.add(this.coins); }
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; this.seeds = Array.from({ length: N }, () => { const d = Math.pow(r(), 0.7); return { a: (r() - 0.5) * (1.9 - d * 0.5), d: 1 + d * 7.2, t0: d * 0.7 + r() * 0.5, T: 1.4 + d * 1.8, rx: (r() - 0.5) * 0.5, rz: (r() - 0.5) * 0.5, spin: r() * 9, up: r() }; });
  }
  /** now: at once, for the wreck. */
  spill(now = false) { this.t = now ? 60 : 0; const { rig } = this.b, f = rig.facing(); this.at = { x: rig.pos.x + f.x * 2.3, z: rig.pos.z + f.z * 2.3, yaw: rig.yaw }; this.pile.position.set(this.at.x, FLOOR, this.at.z); this.pile.rotation.y = rig.yaw; this.pile.visible = true; if (this.coins) this.coins.visible = true; if (!now) this.b.loopFor(3.6, 'coin_spill', { pos: this.b.arena.world(this.at.x, FLOOR + 0.6, this.at.z), dir: new Vector3(f.x, 0.1, f.z), scale: 1, platform: this.b.arena.G }); this.update(1e-3); }
  update(dt) {
    if (this.t < 0 || this.done) return; this.t += dt; const { t } = this, k = ease.outCubic(clamp01(t / 3.6)); this.pile.scale.set(0.35 + 0.65 * k, 0.15 + 0.85 * k, 0.2 + 0.8 * k); if (t > 6) this.done = true; if (!this.coins) return;
    for (let i = 0; i < N; i++) { const c = this.seeds[i], u = clamp((t - c.t0) / c.T, 0, 1), e = ease.outCubic(u), a = this.at.yaw + c.a, d = c.d * e, h = FLOOR + 0.02 + Math.max(0, 1 - d / 3) * 0.42 * k * (0.5 + c.up * 0.5) + Math.sin(Math.PI * u) * 0.22 * c.up; _v.set(this.at.x - Math.sin(a) * d, h, this.at.z - Math.cos(a) * d); _q.setFromAxisAngle(_n.set(c.rx, 1, c.rz).normalize(), c.spin * (0.3 + e)); _s.setScalar(t > c.t0 ? 1 : 1e-4); this.coins.setMatrixAt(i, _m.compose(_v, _q, _s).multiply(this.local)); } this.coins.instanceMatrix.needsUpdate = true;
  }
  clear() { this.t = -1; this.done = false; this.pile.visible = false; if (this.coins) this.coins.visible = false; }
}
