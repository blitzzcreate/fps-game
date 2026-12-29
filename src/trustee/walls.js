// Rime it throws up: lengths of wall a man's height, cover for both sides. In the first phase it lays them behind it as it goes; in the second they stand round it in two rings with gaps, and turn.
import { BoxGeometry, Float32BufferAttribute, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { clamp01, ease } from '../core/math.js';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';
import { ICE_Y } from './arena.js';

/** One length: long, high, thick; what it stands; how long it lasts where nobody keeps it up; seconds to grow. */ export const WALL = { l: 3.1, h: 1.6, t: 0.9, hp: 80, seconds: 20, grow: 0.7 };
/** The rings: radius, places, so many filled and then so many left out, radians a second. */ export const KEEP = [{ r: 8.7, n: 18, on: 4, off: 2, w: 0.05 }, { r: 12.1, n: 24, on: 4, off: 2, w: -0.036 }];
const UP = new Vector3(0, 1, 0), _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), COUNT = 32;

/** A copy with plain numbers in it: files come with positions packed into 16 bits, which a matrix would clip. */ const loose = (g) => { const o = g.clone(), v = new Vector3(); for (const k of ['position', 'normal']) { const a = g.attributes[k], out = []; for (let i = 0; i < a.count; i++) out.push(...v.fromBufferAttribute(a, i).toArray()); o.setAttribute(k, new Float32BufferAttribute(out, 3)); } return o; };

export class Walls {
  constructor(b) {
    const G = b.arena.G; this.b = b; this.list = Array.from({ length: COUNT }, (_, i) => {
      const node = new Object3D(); node.name = `trustee_wall_${i + 1}`; G.object3D.add(node); const w = { id: i + 1, x: 0, z: 0, yaw: 0, on: false, t: 0, left: 0, hp: 0, ring: -1, a: 0, node };
      w.collider = G.addCollider({ name: node.name, kind: 'rimewall', surface: 'rime', c: [0, ICE_Y + 0.8, 0], s: [WALL.l, WALL.h, WALL.t], enabled: false }); w.collider.rotated = true;
      /* a hand's breadth proud of the collider: what is shot is the target */ w.target = { id: node.name, name: 'Rime', team: 'neutral', alive: false, root: node, platform: G, radius: 2, hitboxes: [{ node, type: 'box', c: [0, WALL.h / 2, 0], s: [WALL.l + 0.06, WALL.h + 0.03, WALL.t + 0.06], zone: 'body', mult: 1, surface: 'rime' }], onDamage: (d) => { const dealt = Math.min(d.amount, w.hp); w.hp -= dealt; if (w.hp <= 0) this.drop(w); return { dealt, killed: !w.on, blocked: false }; } }; return w;
    });
    this.turn = [0, 0];
  }
  look(art) { if (this.b.ctx.headless) return; const g = art ? loose(art.geometry).applyMatrix4(art.matrixWorld) : ensureWearAttributes(new BoxGeometry(WALL.l, WALL.h, WALL.t).translate(0, WALL.h / 2, 0)); this.mesh = new InstancedMesh(g, art?.material ?? getMaterial('M_tr_rime'), COUNT); this.mesh.name = 'trustee_walls'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false; this.b.arena.G.object3D.add(this.mesh); }
  get up() { return this.list.filter((w) => w.on); }
  /** One length goes up at a place, its long side along yaw + 90 degrees. seconds: how long it stands, 0: until it is broken. */
  raise(x, z, yaw, seconds = WALL.seconds, ring = -1, a = 0) { const w = this.list.find((q) => !q.on); if (!w) return null; Object.assign(w, { x, z, yaw, on: true, t: 0, left: seconds || Infinity, hp: WALL.hp, ring, a }); w.target.alive = true; this.b.ctx.combat.register(w.target); this._pose(w); w.collider.enabled = true; this.b.ctx.events.emit('trustee:wall', { id: w.id, on: true, pos: w.node.getWorldPosition(new Vector3()), to: this.b.arena.world(x + Math.cos(yaw) * WALL.l * 0.5, ICE_Y, z - Math.sin(yaw) * WALL.l * 0.5) }); return w; }
  drop(w, quiet = false) { if (!w.on) return; w.on = w.target.alive = w.collider.enabled = false; this.b.ctx.combat.unregister(w.target); if (!quiet) this.b.ctx.events.emit('trustee:wall', { id: w.id, on: false, pos: w.node.getWorldPosition(new Vector3()).setY(w.node.matrixWorld.elements[13] + 0.8) }); }
  clear(quiet = true) { for (const w of this.list) this.drop(w, quiet); }
  /** The keep, a place at a time from both ends; what has been shot out of it grows again. */
  ring(i, k) { const R = KEEP[i], a = this.turn[i] + (k / R.n) * Math.PI * 2; if (this.list.some((w) => w.on && w.ring === i && w.k === k)) return null; const w = this.raise(Math.sin(a) * R.r, Math.cos(a) * R.r, a, 0, i, a); if (w) w.k = k; return w; }
  /** Every place of the keep that has a wall in it. */ static places() { return KEEP.flatMap((R, i) => Array.from({ length: R.n }, (_, k) => [i, k]).filter(([, k]) => k % (R.on + R.off) < R.on)); }
  _pose(w) {
    const g = Math.max(0.04, ease.outCubic(clamp01(w.t / WALL.grow))), c = w.collider; w.node.position.set(w.x, ICE_Y, w.z); w.node.rotation.y = w.yaw; w.node.scale.set(1, g, 1); w.node.updateWorldMatrix(true, false); c.center.set(w.x, ICE_Y + (WALL.h * g) / 2, w.z); c.half.set(WALL.l / 2, (WALL.h * g) / 2, WALL.t / 2); c.quat.setFromAxisAngle(UP, w.yaw); c.refresh();
  }
  tick(dt) {
    const P = this.b.ctx.player?.body, ride = P?.groundCollider; for (let i = 0; i < 2; i++) this.turn[i] += KEEP[i].w * dt; let any = 0;
    for (const w of this.list) {
      if (!w.on) continue; w.t += dt; if ((w.left -= dt) <= 0) { this.drop(w); continue; } any++;
      if (w.ring >= 0) { const R = KEEP[w.ring]; w.a = this.turn[w.ring] + (w.k / R.n) * Math.PI * 2; const x = Math.sin(w.a) * R.r, z = Math.cos(w.a) * R.r; if (ride === w.collider && P.grounded) { /* whoever stands on top goes round with it */ P.pos.x += x - w.x; P.pos.z += z - w.z; } w.x = x; w.z = z; w.yaw = w.a; }
      if (w.ring >= 0 || w.t < WALL.grow + 0.1) this._pose(w); if (w.t < WALL.grow + 0.1) this.b.arena && this._aside(w);
    }
    if (this.mesh) { this.mesh.visible = any > 0; if (any) { this.list.forEach((w, i) => { const g = w.on ? Math.max(0.04, ease.outBack(clamp01(w.t / WALL.grow))) : 0; _m.compose(_p.set(w.x, ICE_Y - 0.02, w.z), _q.setFromAxisAngle(UP, w.yaw), _s.set(w.on ? 1 : 0, g, w.on ? 1 : 0)); this.mesh.setMatrixAt(i, _m); }); this.mesh.instanceMatrix.needsUpdate = true; } }
  }
  /** Nobody is grown into one. */
  _aside(w) { const { arena: A } = this.b, l = A.player(), c = Math.cos(w.yaw), s = Math.sin(w.yaw), dx = l.x - w.x, dz = l.z - w.z, u = dx * c - dz * s, v = dx * s + dz * c, r = A.P.body.radius + 0.05; if (Math.abs(u) > WALL.l / 2 + r || Math.abs(v) > WALL.t / 2 + r || l.y > ICE_Y + WALL.h * 0.8 || l.y < ICE_Y - 0.6) return; const to = (WALL.t / 2 + r + 0.01) * (v < 0 ? -1 : 1), m = to - v; A.P.body.pos.x += s * m; A.P.body.pos.z += c * m; }
}
