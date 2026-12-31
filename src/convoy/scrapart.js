// Scrap and heaps (train 12): crates, chain, hatch plates and anchors where they lie, on their way, on the face of a coil, in a heap at its foot and on the winch home. One material, six shapes, one InstancedMesh each for the whole ship. It only looks at convoyArt.scrap.list ({state, at (on its platform), def}) and convoyArt.coils.list; it owns no collider.
// Model: convoy/scrap.glb (tools/blender/scrap/scrap.py): every node fills the box of its collider, its middle at the origin. What light a piece gets is lent from the plates round it: the masks of the section's model where it lies and at the foot of its coil.
import { BufferAttribute, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { defineMaterial, getMaterial } from '../render/materials.js'; import { clamp01, damp } from '../core/math.js'; import { SteelMaterial } from './lodestarmat.js';
const TRAIN = 12, MODEL = 'convoy/scrap', /** Metres from the face at which a piece begins to turn to its place on it. */ NEAR = 3, /** So near a place the light of its plates counts. */ LIGHT = 2.2, UP = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), _m = new Matrix4(), _p = new Vector3(), _s = new Vector3(), _q = new Quaternion(), _t = new Quaternion(), _e = new Euler(), _n = new Vector3(), _v = new Vector3(), hash = (n) => { const s = Math.sin(n * 91.7 + 3.1) * 43758.5453; return s - Math.floor(s); };
/** Where the pieces of one coil sit on its face, and where in the heap: along, up it, out; turn. */
const FACE = [[-0.62, 0.42, 0.3], [0.66, 0.28, -0.4], [0.02, -0.72, 0.15], [0.1, 0.8, 1.2]], PILE = [[-0.62, 0.02, 0.18, 0.5, 0.35], [0.66, 0.06, -0.22, 2.1, -0.3], [0.05, 0.3, 0.3, 1.2, 0.5], [0.1, 0.2, -0.4, 0.2, -0.4]];

class ScrapMaterial extends SteelMaterial {
  constructor() { super('M_lodestar_steelscrap'); this.args = []; }
  clone() { return new ScrapMaterial(); }
  dress(s) { super.dress(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 lent;').replace('vMasks = masks;', 'vMasks = masks; vMasks.r = lent.x * (0.45 + 0.55 * masks.r); vMasks.b = lent.y * (0.4 + 0.6 * masks.r);'); }
}
defineMaterial('M_lodestar_steelscrap', () => new ScrapMaterial());

/** What lies unturned is as wide as the model; what the layout has turned is as deep. */ export const turned = (def) => (def.kind === 'chain' || def.kind === 'plate' || def.kind === 'anchor') && def.size[2] > def.size[0];
export const shapeOf = (def, i = 0) => (def.kind === 'crate' ? `crate_${1 + (Math.floor(hash(i + 1) * 97) % 2)}` : def.kind);
/** The light of the plates near some places of a section: [sky, lamps], as the masks have it. */
export function lightAt(art, places) {
  const sum = places.map(() => [0, 0, 0]); for (const p of art?.parts ?? []) for (const m of p.meshes) { const A = m.geometry.attributes, { position: P, normal: N, masks: K } = A; if (!P || !N || !K || !/lodestar_(steel|teak)$/.test(m.material.name)) continue; for (let i = 0; i < P.count; i++) { if (N.getY(i) < 0.7) continue; const x = P.getX(i), y = P.getY(i), z = P.getZ(i); for (let k = 0; k < places.length; k++) { const q = places[k], dx = x - q[0], dz = z - q[2]; if (Math.abs(dx) > LIGHT || Math.abs(dz) > LIGHT || y > q[1] + 0.3 || y < q[1] - 1.4) continue; const w = 1 / (0.3 + dx * dx + dz * dz); sum[k][0] += K.getX(i) * w; sum[k][1] += K.getZ(i) * w; sum[k][2] += w; } } } return sum.map(([a, b, w]) => (w > 0 ? [a / w, b / w] : [0.8, 0.1]));
}

/** The file is packed in whole numbers, and those cannot be moved. */ const plain = (geometry) => { const g = geometry.clone(); for (const k of ['position', 'normal']) { const a = g.attributes[k], f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) for (let c = 0; c < 3; c++) f[i * 3 + c] = a.getComponent(i, c); g.setAttribute(k, new BufferAttribute(f, 3)); } return g; };

export class ScrapArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, api) { this.ctx = ctx; this.arts = new Map(arts.map((a) => [a.platform.id, a])); this.convoyArt = api; this.root = null; this.items = []; this.t = 0; /** drawsScrap: nobody else need draw it. */ this.api = { drawsScrap: true }; ctx.assets?.loadModel?.(MODEL); }
  build() {
    const { ctx } = this, A = this.convoyArt(), model = ctx.assets?.instance?.(MODEL) ?? null, list = A?.scrap?.list; if (!model || !list || this.root) return; model.updateMatrixWorld(true); this.root = new Group(); this.root.name = 'scrap'; this.root.visible = false; ctx.scene?.add(this.root); const mat = getMaterial('M_lodestar_steelscrap'), need = {}, coils = A.coils.list, per = new Map();
    this.items = list.map((s, i) => { const c = coils.find((k) => k.platform === s.platform && k.id === s.coil), key = `${s.platform}/${s.coil}`, n = per.get(key) ?? 0; per.set(key, n + 1); const shape = shapeOf(s.def, i); need[shape] = (need[shape] ?? 0) + 1; return { s, c, n: n % FACE.length, shape, seed: hash(i + 7), ry: turned(s.def) ? Math.PI / 2 : (Math.floor(hash(i + 3) * 4) * Math.PI) / (s.def.kind === 'crate' ? 2 : 1), q: new Quaternion(), p: new Vector3(), grip: 0, set: 0, fresh: true }; }); this.piles = coils.map((c) => ({ c, P: c.P ?? ctx.convoy.get(c.platform), on: 0, items: this.items.filter((v) => v.c === c) })).filter((q) => q.items.length); need.heap = this.piles.length;
    this.meshes = new Map(); for (const [name, n] of Object.entries(need)) { const node = model.getObjectByName(name), src = node?.isMesh ? node : node?.getObjectByProperty('isMesh', true); if (!src) { console.warn('[scrap] no shape', name); continue; } const g = plain(src.geometry).applyMatrix4(_m.copy(node.matrixWorld).invert().multiply(src.matrixWorld)), lent = new InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(DynamicDrawUsage); g.setAttribute('lent', lent); const mesh = new InstancedMesh(g, mat, n); mesh.name = `scrap_${name}`; mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.count = 0; mesh.visible = false; this.root.add(mesh); this.meshes.set(name, { mesh, lent, n: 0 }); }
    for (const [id, art] of this.arts) { const L = this.items.filter((v) => v.s.platform === id), C = this.piles.filter((q) => q.P.id === id); if (!L.length && !C.length) continue; const l = lightAt(art, [...L.map((v) => [v.s.def.at[0], v.s.def.at[1] - v.s.def.size[1] / 2 + 0.1, v.s.def.at[2]]), ...C.map((q) => [q.c.def.foot[0], q.c.def.foot[1] + 0.1, q.c.def.foot[2]])]); L.forEach((v, i) => { v.home = l[i]; }); C.forEach((q, i) => { q.lit = l[L.length + i]; for (const v of q.items) v.away = q.lit; }); }
  }
  _put(name, P, light) { const M = this.meshes.get(name); if (!M) return; const i = M.n++; _m.compose(_p, _q, _s).premultiply(P.object3D.matrixWorld).toArray(M.mesh.instanceMatrix.array, i * 16); M.lent.setXY(i, light[0], light[1]); }
  /** Which way a piece lies on the face of its coil: flat against it. */
  _onFace(v, out) { const [nx, ny, nz] = v.c.def.face; out.setFromUnitVectors(Z, _n.set(nx, ny, nz)); return out.multiply(_t.setFromAxisAngle(Z, FACE[v.n][2] + v.seed)); }
  update(dt) {
    if (!this.root) return; const { ctx } = this, on = ctx.convoy.train === TRAIN; if (this.root.visible !== on) { this.root.visible = on; this.reset(); } if (!on) return; this.t += dt; for (const M of this.meshes.values()) M.n = 0; const seen = (id) => { const a = this.arts.get(id); return !a || (a.full !== false && a.root?.visible !== false); };
    for (const v of this.items) { const { s, c } = v, P = s.P ?? ctx.convoy.get(s.platform); this._pose(v, dt); if (!seen(s.platform)) continue; _p.copy(v.p); _q.copy(v.q); _s.setScalar(s.state === 'heap' ? 0.86 : 1); const k = clamp01(_v.fromArray(s.def.at).distanceTo(v.p) / Math.max(1, _n.fromArray(c.def.foot).distanceTo(_v))), h = v.home ?? [0.8, 0.1], a = v.away ?? h; this._put(v.shape, P, [h[0] + (a[0] - h[0]) * k, h[1] + (a[1] - h[1]) * k]); }
    for (const q of this.piles) { const full = q.items.some((v) => v.s.state === 'heap'); q.on = full ? Math.min(1, q.on + (dt > 0 ? dt * 7 : 1)) : Math.max(0, q.on - (dt > 0 ? dt * 3 : 1)); if (q.on <= 0 || !seen(q.P.id)) continue; const [x, y, z] = q.c.def.foot, k = q.on * q.on * (3 - 2 * q.on); _p.set(x, y + 0.55 * k, z); _q.setFromAxisAngle(UP, 0); _s.set(0.7 + 0.3 * k, k, 0.7 + 0.3 * k); this._put('heap', q.P, q.lit ?? [0.8, 0.1]); }
    for (const M of this.meshes.values()) { const { mesh } = M; mesh.count = M.n; mesh.visible = M.n > 0; if (!M.n) continue; mesh.instanceMatrix.needsUpdate = M.lent.needsUpdate = true; mesh.computeBoundingSphere(); }
  }
  /** Where a piece is drawn, and how it is turned: it lies square, shivers when its coil wakes, tumbles on its way, claps flat on the face, lies askew in the heap. */
  _pose(v, dt) {
    const { s, c } = v, jump = v.fresh || dt <= 0; v.fresh = false; const state = s.state, face = state === 'flying' || state === 'held', d = _v.fromArray(c.def.at).distanceTo(s.at), [fx, fy, fz] = c.def.foot; v.grip = face ? clamp01(1 - d / NEAR) : jump ? 0 : damp(v.grip, 0, 7, dt); v.set = state === 'heap' ? (jump ? 1 : Math.min(1, v.set + dt * 6)) : jump ? 0 : Math.max(0, v.set - dt * 1.2);
    v.p.copy(s.at); _q.setFromAxisAngle(UP, v.ry); if (state === 'warn') { const k = 0.012; v.p.x += k * Math.sin(this.t * 71 + v.seed * 20); v.p.z += k * Math.sin(this.t * 63 + v.seed * 31); _q.multiply(_t.setFromEuler(_e.set(0.012 * Math.sin(this.t * 57), 0, 0.012 * Math.sin(this.t * 49 + 1)))); }
    if (state === 'flying') { const k = Math.min(1, s.from ? s.from.distanceTo(s.at) / 2 : 1); _q.multiply(_t.setFromEuler(_e.set(k * 1.1 * Math.sin(this.t * 4.1 + v.seed * 9), this.t * 2.2 * k, k * 0.9 * Math.sin(this.t * 3.3 + v.seed * 5)))); }
    if (state === 'back') _q.multiply(_t.setFromEuler(_e.set(0.06 * Math.sin(this.t * 1.9 + v.seed * 6), 0.1 * Math.sin(this.t * 1.1), 0.05 * Math.sin(this.t * 2.3))));
    if (v.grip > 0) { const [nx, ny, nz] = c.def.face, [a, b] = FACE[v.n], thick = (s.def.kind === 'plate' ? 0.35 : s.def.kind === 'chain' ? 0.7 : s.def.kind === 'anchor' ? 0.8 : 1.4) / 2; _t.setFromUnitVectors(Z, _n.set(nx, ny, nz)); v.p.addScaledVector(_v.set(a * 1.15, b * 1.05, 0).applyQuaternion(_t), v.grip).addScaledVector(_n.set(nx, ny, nz), thick * v.grip); _q.slerp(this._onFace(v, _qf), v.grip); }
    if (v.set > 0) { const [a, b, e, ry, rx] = PILE[v.n], k = v.set; if (state === 'heap') v.p.set(s.at.x + (fx + a - s.at.x) * k, s.at.y + (fy + 0.5 + b - s.at.y) * k, s.at.z + (fz + e - s.at.z) * k); _q.slerp(_qf.setFromEuler(_e.set(rx, ry, rx * 0.6)), k); }
    if (jump) v.q.copy(_q); else v.q.slerp(_q, 1 - Math.exp(-(state === 'flying' || state === 'held' ? 16 : 11) * dt));
  }
  /** Draws that all of it costs now, without shadows. */ get draws() { let n = 0; if (this.root?.visible) for (const M of this.meshes.values()) if (M.mesh.visible) n++; return n; }
  reset() { for (const v of this.items) { v.fresh = true; v.grip = v.set = 0; } for (const q of this.piles ?? []) q.on = 0; }
}
const _qf = new Quaternion();
