// Things Dispatch puts into the arena: half-height containers that serve as cover, the two spans of overhead wire that sweep it, wrecked relays, and torn-off shutters.
import { BufferAttribute, BufferGeometry, Mesh, Object3D, Quaternion, Sphere, Vector3 } from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/math.js';
import { getMaterial } from '../render/materials.js';
import { FLOOR, VIOLET } from './arena.js';

/** Half extents of a container: low enough for the wire to pass over. */ export const BOX = { x: 1.5, y: 0.575, z: 1 };
const POOL = 6, KEEP = 4, _v = new Vector3(), _w = new Vector3();
/** Containers: carried by the grab, dropped, solid until a wagon or the next phase clears them away. */
export class Containers {
  constructor(b) { this.b = b; this.list = []; }
  init() { const P = this.b.arena.G, art = this.b.rig.spare?.CONTAINER; for (let i = 0; i < POOL; i++) { const node = art ? art.clone(true) : new Object3D(); node.name = `dispatch_container_${i}`; node.position.set(0, 0, 0); node.visible = false; P.object3D.add(node); const col = P.addCollider({ name: `dispatch_box_${i}`, kind: 'crate', c: [0, 0, 0], s: [BOX.x * 2, BOX.y * 2, BOX.z * 2], tags: ['dynamic'], enabled: false }); this.list.push({ node, col, state: 'free', t: 0, x: 0, z: 0 }); } this.b.arena.extra = () => this.solid(); }
  take() { let e = this.list.find((q) => q.state === 'free'); if (!e) { e = this.oldest(); this.crush(e); } e.state = 'held'; e.node.visible = true; return e; }
  oldest() { return this.list.filter((q) => q.state === 'down').sort((a, b) => b.t - a.t)[0]; }
  /** Put it at a place in the air (h of its underside). */
  hold(e, x, h, z, rx = 0, rz = 0) { e.node.position.set(x, FLOOR + h, z); e.node.rotation.set(rx, 0, rz); }
  land(e, x, z) { if (this.list.filter((q) => q.state === 'down').length >= KEEP) this.crush(this.oldest()); e.state = 'down'; e.t = 0; e.x = x; e.z = z; this.hold(e, x, 0, z); e.col.center.set(x, FLOOR + BOX.y, z); e.col.refresh(); e.col.enabled = true; this.b.arena.G.refreshBounds(); }
  crush(e) { if (!e || e.state === 'free') return; const p = this.b.arena.world(e.node.position.x, e.node.position.y - FLOOR + 0.5, e.node.position.z); if (e.state === 'down') { this.b.fx('debris_metal', { pos: p, scale: 1.8 }); this.b.fx('sparks', { pos: p, scale: 1.8 }); this.b.fx('dust_puff', { pos: p, scale: 2.6 }); this.b.sound('debris', { pos: p, volume: 0.8 }); } this.free(e); }
  free(e) { e.state = 'free'; e.node.visible = false; e.col.enabled = false; }
  solid() { return this.list.filter((e) => e.state === 'down').map((e) => ({ kind: 'box', x: e.x, z: e.z, hx: BOX.x, hz: BOX.z, top: BOX.y * 2 })); }
  /** A wagon goes straight through them. */
  update(dt) { const W = this.b.ctx.convoyArt?.wagons?.list; for (const e of this.list) { if (e.state !== 'down') continue; e.t += dt; if (!W?.length) continue; for (const w of W) { if (w.platform !== 'tower' || w.state !== 'rolling' || !w.pos) continue; const r = w.kind === 'flat' ? 2.6 : 3, ax = Math.abs(w.dir?.x ?? 1); if (Math.abs(w.pos.x - e.x) < BOX.x + lerp(1.4, r, ax) && Math.abs(w.pos.z - e.z) < BOX.z + lerp(r, 1.4, ax)) { this.crush(e); break; } } } }
  crushAll() { for (const e of this.list) if (e.state === 'down') this.crush(e); }
  clear() { for (const e of this.list) this.free(e); this.b.arena.G.refreshBounds(); }
}

/** A span of overhead wire across the arena, hung from runners on the two contact wires. At rest it hangs high at its end of the yard. */
const N = 72, SIDES = 5, HOME_H = 8.8, EDGE = 17.5;
export class Span {
  constructor(b, name, home) { this.b = b; this.name = name; this.home = home; this.y = new Float32Array(N + 1); }
  init() {
    if (!this.b.ctx.headless) {
      const n = (N + 1) * SIDES, idx = []; this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); for (let s = 0; s < N; s++) for (let k = 0; k < SIDES; k++) { const a = s * SIDES + k, c = s * SIDES + ((k + 1) % SIDES); idx.push(a, c, a + SIDES, c, c + SIDES, a + SIDES); }
      const g = (this.geo = new BufferGeometry()); g.setAttribute('position', new BufferAttribute(this.pos, 3)); g.setAttribute('normal', new BufferAttribute(this.nor, 3)); g.setIndex(idx); g.boundingSphere = new Sphere(new Vector3(), 1e4); this.mesh = new Mesh(g, getMaterial(`M_disp_wire_${this.name}`)); this.mesh.name = `dispatch_span_${this.name}`; this.mesh.frustumCulled = false; this.b.arena.G.object3D.add(this.mesh);
    } this.reset();
  }
  reset() { this.z = this.home; this.h = this.goal = HOME_H; this.live = 0; this.on = false; this.cut = false; this.shape(0); }
  /** Height above the floor at x. The ends climb to the runners. */
  heightAt(x) { const u = clamp((x + EDGE) / (2 * EDGE), 0, 1) * N, i = Math.min(N - 1, Math.floor(u)); return lerp(this.y[i], this.y[i + 1], u - i); }
  /** Low spans drag over whatever lies in their way. dt 0: at once. */
  shape(dt) {
    const A = this.b.arena, t = this.b.rig?.t ?? 0; for (let i = 0; i <= N; i++) { const x = -EDGE + (2 * EDGE * i) / N, e = smoothstep(EDGE - 1.6, EDGE, Math.abs(x)), base = this.h < 4 ? Math.max(this.h, A.over(x, this.z)) : this.h - 0.5 * (1 - (x / EDGE) ** 2), y = lerp(base, HOME_H, e) + (this.live > 0.05 ? Math.sin(x * 2.1 + t * 31) * 0.02 * this.live : 0); this.y[i] = dt > 0 ? damp(this.y[i], y, y > this.y[i] ? 60 : 18, dt) : y; }
    if (!this.geo) return; const r = 0.032 + 0.018 * this.live, { pos, nor } = this; for (let i = 0; i <= N; i++) { const x = -EDGE + (2 * EDGE * i) / N; for (let k = 0; k < SIDES; k++) { const a = (k / SIDES) * 6.2832, o = (i * SIDES + k) * 3, c = Math.cos(a), s = Math.sin(a); pos[o] = x; pos[o + 1] = FLOOR + this.y[i] + c * r; pos[o + 2] = this.z + s * r; nor[o] = 0; nor[o + 1] = c; nor[o + 2] = s; } } this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
  update(dt) { this.h = this.h + clamp(this.goal - this.h, -11 * dt, 11 * dt); this.live = damp(this.live, this.on ? 1 : 0, 8, dt); if (!this.on && this.h > 8 && this.z !== this.home) this.z += clamp(this.home - this.z, -16 * dt, 16 * dt); /* back along its runners */ if (this.mesh) this.mesh.visible = !this.cut; this.shape(dt); }
  /** Does it touch the player, having come from z0? Between masts and wall the runners arc over to the concrete: nobody stands beside it. */
  touches(z0) { const A = this.b.arena, l = A.player(), b = A.P.body, lo = Math.min(z0, this.z) - 0.3, hi = Math.max(z0, this.z) + 0.3; if (l.z < lo || l.z > hi || Math.abs(l.x) > 20) return false; const feet = l.y - FLOOR, H = Math.abs(l.x) > EDGE - 1.7 ? Math.max(this.h, A.over(l.x, l.z)) : this.heightAt(l.x); return feet < H + 0.04 && feet + b.height > H - 0.06; }
}

/** What a routed wagon leaves of a relay cabinet. */
export class Wrecks {
  constructor(b) { this.b = b; this.list = {}; }
  init() { const P = this.b.arena.G, art = this.b.rig.spare?.RELAY_WRECK; for (const i of [1, 2, 3]) { const node = art ? art.clone(true) : new Object3D(), c = P.collider(`relay_${i}`); node.name = `dispatch_relay_wreck_${i}`; node.position.set(c.center.x, FLOOR, c.center.z); node.rotation.y = i === 2 ? Math.PI : i === 3 ? 0.06 : 0; node.visible = false; P.object3D.add(node); this.list[i] = node; } }
  /** The cabinet itself belongs to the art of the yard. */
  set(i, on) { this.list[i].visible = on; const o = this.b.ctx.convoyArt?.node?.('tower', `relay_${i}`); if (o) o.visible = !on; }
  clear() { for (const i in this.list) this.set(i, false); }
}

/** Broken-off plates. They fly, bounce on the ballast, fall flat and stay there. face: the normal of the plate in its own space. */
const _q = new Quaternion(), _n = new Vector3(), UP = new Vector3(0, 1, 0);
export class Scrap {
  constructor(b, group) { this.b = b; this.group = group; this.items = []; }
  add(node, { vel, spin = 2, r = 0.4, axis = null, face = new Vector3(0, 0, 1) } = {}) { this.items.push({ node, face, flat: 0, vel: vel.clone(), spin, r, t: 0, axis: axis?.clone().normalize() ?? new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), smoke: this.b.ctx.fx.spawn('smoke_trail', { node, scale: 0.9 }) }); }
  update(dt) {
    if (dt <= 0) return; for (let i = this.items.length - 1; i >= 0; i--) { const it = this.items[i], n = it.node; it.t += dt; if (it.flat) { it.flat += dt; _n.copy(it.face).applyQuaternion(n.quaternion); if (_n.y < 0) _n.negate(); _q.setFromUnitVectors(_n, UP); n.quaternion.premultiply(new Quaternion().slerp(_q, Math.min(1, dt * 7 + (it.flat > 0.8 ? 1 : 0)))); n.position.y = FLOOR + it.r; n.updateMatrixWorld(true); if (it.flat > 0.8) this.items.splice(i, 1); continue; } it.vel.y -= 14 * dt; n.position.addScaledVector(it.vel, dt); n.quaternion.premultiply(_q.setFromAxisAngle(it.axis, it.spin * dt)); const l = this.b.arena.G.toLocal(n.position, _v); if (Math.abs(l.x) > 19 && l.x * it.vel.x > 0) it.vel.x *= -0.3; if (l.z < -36.8 && it.vel.z < 0) it.vel.z *= -0.3;
      const y = FLOOR + it.r; if (n.position.y < y) { n.position.y = y; if (it.vel.y < -3) { _w.copy(n.position).setY(FLOOR + 0.05); this.b.fx('gravel_puff', { pos: _w, scale: 1.6 }); this.b.fx('dust_land', { pos: _w, scale: 1.4 }); this.b.sound('debris', { pos: _w, volume: 0.8 }); } it.vel.set(it.vel.x * 0.45, -it.vel.y * 0.28, it.vel.z * 0.45); it.spin *= 0.4; if (it.vel.length() < 1.2) { it.smoke?.stop?.(); it.flat = 1e-3; } } n.updateMatrixWorld(true); }
  }
  clear() { for (const it of this.items) it.smoke?.stop?.(); this.items.length = 0; }
}
export { VIOLET };
