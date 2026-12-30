// What it fixes: lengths of crystal a man's height along the edge of the boards, cover for both sides, a ring more each time; and a lump of it over the standpipes of its own pans.
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import { clamp01, ease } from '../core/math.js';
import { FLOOR } from './arena.js';

/** One length: long, high, thick; what it stands; seconds to grow; seconds until one that was shot away grows again. */ export const WALL = { l: 3, h: 1.6, t: 0.5, hp: 80, grow: 0.7, again: 10 };
/** The lump over a standpipe: radius, height of its middle, what it stands, seconds until it is back. */ export const GUARD = { r: 0.82, y: 2.25, hp: 80, again: 14, pipes: ['w_n4', 'w_n6'] };
/** The rings, from the machine outwards: [x, z, along z?]. They stand on the edge of the boards that is towards it, so that there is room to stand behind them, and leave the crossings open. */
export const RINGS = [[[-4.1, 7.75], [4.1, 7.75], [-4.1, -7.75], [4.1, -7.75]], [[-10, 7.75], [10, 7.75], [-10, -7.75], [10, -7.75], [-16.6, 7.75], [16.6, 7.75], [-16.6, -7.75], [16.6, -7.75]], [12.2, 18.2].flatMap((z) => [-1, 1].flatMap((s) => [-1, 1].map((q) => [s * 6.25, q * z, true])))];
const UP = new Vector3(0, 1, 0), _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3();
/** Plain numbers: files come with positions packed into 16 bits, which a matrix would clip. The material needs nothing but places. */
const loose = (o) => { const g = o.geometry, a = g.attributes.position, v = new Vector3(), pos = []; for (let i = 0; i < a.count; i++) pos.push(...v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).toArray()); const out = new BufferGeometry(); out.setAttribute('position', new Float32BufferAttribute(pos, 3)); if (g.index) out.setIndex([...g.index.array]); out.computeVertexNormals(); return out; };

export class Crystal {
  constructor(b) {
    const G = b.arena.G; this.b = b; this.ring = 0; const mk = (id, name, box, hp, spot) => { const node = new Object3D(); node.name = name; node.position.set(spot[0], FLOOR, spot[1]); node.rotation.y = spot[2] ? Math.PI / 2 : 0; G.object3D.add(node); node.updateWorldMatrix(true, false); const w = { id, x: spot[0], z: spot[1], turned: !!spot[2], on: false, t: 0, hp: 0, max: hp, node, again: 0, lit: 0 }; w.target = { id: name, name: 'Crystal', team: 'neutral', alive: false, root: node, platform: G, radius: 2, hitboxes: [{ node, zone: 'body', mult: 1, surface: 'crystal', ...box }], onDamage: (d) => { const dealt = Math.min(d.amount, w.hp); w.hp -= dealt; if (w.hp <= 0) this.drop(w); return { dealt, killed: !w.on, blocked: false }; } }; return w; };
    this.list = RINGS.flatMap((R, ring) => R.map((s) => ({ ring, s }))).map(({ ring, s }, i) => { const w = mk(i + 1, `charge_wall_${i + 1}`, { type: 'box', c: [0, WALL.h / 2, 0], s: [WALL.l + 0.06, WALL.h + 0.03, WALL.t + 0.06] }, WALL.hp, s); w.ring = ring; w.collider = G.addCollider({ name: w.node.name, kind: 'crystalwall', surface: 'crystal', c: [s[0], FLOOR + WALL.h / 2, s[1]], s: s[2] ? [WALL.t, WALL.h, WALL.l] : [WALL.l, WALL.h, WALL.t], tags: ['dynamic'], enabled: false }); return w; });
    this.guards = GUARD.pipes.map((id, i) => { const w = mk(101 + i, `charge_guard_${id}`, { type: 'sphere', c: [0, GUARD.y - FLOOR, 0], r: GUARD.r }, GUARD.hp, G.def.pipes.find((p) => p.id === id).at); w.guard = id; return w; });
  }
  /** `mat`: the crystal of the renderer, a copy with a light of its own. */
  look(wall, guard, mat) {
    if (this.b.ctx.headless) return; const G = this.b.arena.G.object3D, a = wall ? loose(wall) : new BoxGeometry(WALL.l, WALL.h, WALL.t).translate(0, WALL.h / 2, 0), c = guard ? loose(guard) : new BoxGeometry(1.2, 1.4, 1.2).translate(0, GUARD.y - FLOOR, 0);
    this.mesh = new InstancedMesh(a, mat, this.list.length); this.mesh.name = 'charge_walls'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.visible = false; G.add(this.mesh); this.lumps = this.guards.map((w) => { const m = new Mesh(c, mat); m.name = w.node.name; m.castShadow = m.receiveShadow = true; m.visible = false; m.position.set(w.x, FLOOR, w.z); G.add(m); return m; });
  }
  get up() { return this.list.filter((w) => w.on); } /** Everything of it that stands. */ get all() { return [...this.list, ...this.guards].filter((w) => w.on); }
  raise(w) { if (!w || w.on) return false; Object.assign(w, { on: true, t: 0, hp: w.max, lit: 1 }); w.target.alive = true; this.b.ctx.combat.register(w.target); this._pose(w); if (w.collider) w.collider.enabled = true; this._tell(w, true); return true; }
  drop(w, quiet = false) { if (!w.on) return; w.on = w.target.alive = false; if (w.collider) w.collider.enabled = false; w.again = w.guard ? GUARD.again : WALL.again; this.b.ctx.combat.unregister(w.target); if (!quiet) this._tell(w, false); }
  clear(quiet = true) { for (const w of [...this.list, ...this.guards]) { this.drop(w, quiet); w.again = 0; } this.ring = 0; }
  _tell(w, on) { const { arena: A, ctx } = this.b, e = w.guard ? 0 : WALL.l / 2; ctx.events.emit('charge:wall', { id: w.id, on, pos: A.world(w.x, w.guard ? GUARD.y : FLOOR + (on ? 0 : 0.8), w.z), to: A.world(w.x + (w.turned ? 0 : e), w.guard ? GUARD.y : FLOOR, w.z + (w.turned ? e : 0)), ...(w.guard ? { guard: w.guard } : {}) }); }
  _pose(w) { if (!w.collider) return; const g = Math.max(0.04, ease.outCubic(clamp01(w.t / WALL.grow))), c = w.collider; c.center.y = FLOOR + (WALL.h * g) / 2; c.half.y = (WALL.h * g) / 2; c.refresh(); w.node.scale.y = g; w.node.updateWorldMatrix(true, false); }
  /** Is this pan shut off by it, so that its standpipe is guarded? */ guarded(pipe) { return this.guards.some((w) => w.guard === pipe && w.on); }
  tick(dt) {
    let any = false; for (const w of this.list) { if (!w.on) { if (w.again > 0) w.again -= dt; continue; } any = true; w.t += dt; if (w.t < WALL.grow + 0.1) { this._pose(w); this._aside(w); } } for (const w of this.guards) { if (w.on) w.t += dt; else if (w.again > 0) w.again -= dt; }
    if (!this.mesh) return; this.mesh.visible = any; if (any) { this.list.forEach((w, i) => { const g = w.on ? Math.max(0.04, ease.outBack(clamp01(w.t / WALL.grow))) : 0; _m.compose(_p.set(w.x, FLOOR - 0.02, w.z), _q.setFromAxisAngle(UP, w.turned ? Math.PI / 2 : 0), _s.set(w.on ? 1 : 0, g, w.on ? 1 : 0)); this.mesh.setMatrixAt(i, _m); }); this.mesh.instanceMatrix.needsUpdate = true; }
    this.guards.forEach((w, i) => { const m = this.lumps[i], g = w.on ? Math.max(0.05, ease.outBack(clamp01(w.t / 0.6))) : 0; m.visible = w.on; m.scale.setScalar(g || 1e-3); m.position.y = FLOOR + (GUARD.y - FLOOR) * (1 - g); });
  }
  /** Nobody is grown into one. */
  _aside(w) { const { arena: A } = this.b, l = A.player(), dx = l.x - w.x, dz = l.z - w.z, [u, v] = w.turned ? [dz, dx] : [dx, dz], r = A.P.body.radius + 0.05; if (Math.abs(u) > WALL.l / 2 + r || Math.abs(v) > WALL.t / 2 + r || l.y > FLOOR + WALL.h * 0.8) return; const m = (WALL.t / 2 + r + 0.01) * (v < 0 ? -1 : 1) - v; if (w.turned) A.P.body.pos.x += m; else A.P.body.pos.z += m; }
}
