// The player's legs. Only seen while sliding: the left one kicks out ahead, the right one folds underneath.
import { BufferAttribute, Euler, Group, Matrix4, Mesh, Object3D, Quaternion, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three';
import { Spring, clamp01, ease, noise1 } from '../core/math.js';
import { getMaterial } from '../render/materials.js';
import { bake, joinParts, viewPalette } from './fold.js';

const THIGH = 0.43, SHIN = 0.385;
/** Joint positions in view space. hip, knee, ankle, which way the toes point. */
const OUT = { l: { hip: [-0.13, -0.52, -0.05], knee: [-0.215, -0.345, -0.45], ankle: [-0.31, -0.365, -0.85], toe: [-0.3, 1, 0.26] }, r: { hip: [0.12, -0.55, -0.05], knee: [0.02, -0.33, -0.44], ankle: [-0.13, -0.5, -0.74], toe: [0.2, 0.9, -0.2] } };
const IN = { l: { hip: [-0.1, -0.95, 0.12], knee: [-0.12, -0.9, -0.3], ankle: [-0.13, -1.25, -0.4], toe: [0, 0.4, -1] }, r: { hip: [0.13, -0.95, 0.12], knee: [0.16, -0.9, -0.28], ankle: [0.12, -1.25, -0.2], toe: [0, 0.4, -1] } };
const _x = new Vector3(), _y = new Vector3(), _z = new Vector3(), _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _t = new Vector3(), _m = new Matrix4();

export class Legs {
  constructor(scene) {
    this.root = new Group(); this.root.name = 'legs'; this.root.visible = false; this.k = new Spring(150, 17); this.t = 0; this.bones = {}; if (!scene) return; scene.updateMatrixWorld(true); const list = [], holder = new Group(), poly = getMaterial('M_vm_poly');
    for (const s of ['l', 'r']) for (const n of ['thigh', 'shin', 'foot']) { const b = new Object3D(); b.name = n + '_' + s; this.root.add(b); this.bones[n + s] = b; const i = list.push(b) - 1, node = scene.getObjectByName(n), inv = new Matrix4().copy(node.matrixWorld).invert(); node.traverse((o) => { if (!o.isMesh) return; const m = new Mesh(bake(o.geometry, new Matrix4().multiplyMatrices(inv, o.matrixWorld), s === 'r'), o.material.name === 'M_vm_strap' ? poly : o.material); m.userData.bone = i; holder.add(m); }); }
    viewPalette(holder); this.root.updateMatrixWorld(true); const skeleton = new Skeleton(list), by = new Map(); for (const o of holder.children) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push({ g: o.geometry, bone: o.userData.bone }); }
    for (const [mat, parts] of by) { const g = joinParts(parts, [{ name: 'skinIndex', size: 4, get: (p, k, o) => { o[0] = p.bone; o[1] = o[2] = o[3] = 0; } }, { name: 'skinWeight', size: 4, get: (p, k, o) => { o[0] = 1; o[1] = o[2] = o[3] = 0; } }]); g.setAttribute('skinIndex', new BufferAttribute(Uint16Array.from(g.attributes.skinIndex.array), 4)); const m = new SkinnedMesh(g, mat); m.name = 'legs:' + mat.name; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.boundingSphere = new Sphere(new Vector3(0, 0, -0.5), 2); this.root.add(m); m.updateMatrixWorld(true); m.bind(skeleton, m.matrixWorld); }
  }
  /** Aim a bone so that its -Z runs from a to b and its +Y (front of the leg) leans towards up. */
  _aim(bone, a, b, up) { _z.subVectors(a, b).normalize(); _y.copy(up).addScaledVector(_z, -up.dot(_z)).normalize(); _x.crossVectors(_y, _z); bone.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); bone.position.copy(a); }
  /** w: 0..1 how far into the slide, rough: 0..1 shake from the deck. */
  update(dt, w, rough = 1) {
    this.t += dt; this.k.target = w > 0.5 ? 1 : 0; this.k.update(dt); const k = this.k.x; this.root.visible = k > 0.02 && !!this.bones.footl; if (!this.root.visible) return;
    for (const s of ['l', 'r']) {
      const A = IN[s], B = OUT[s], j = noise1(this.t * 21, s === 'l' ? 3 : 5) * 0.006 * rough * clamp01(k), mix = (n, o) => o.set(A[n][0] + (B[n][0] - A[n][0]) * k, A[n][1] + (B[n][1] - A[n][1]) * k + j, A[n][2] + (B[n][2] - A[n][2]) * k); mix('hip', _a); mix('knee', _b); mix('ankle', _c); mix('toe', _t).normalize();
      _b.sub(_a).setLength(THIGH).add(_a); _c.sub(_b).setLength(SHIN).add(_b); _x.set(0, 1, 0.15); this._aim(this.bones['thigh' + s], _a, _b, _t.clone().lerp(_x, 0.7)); this._aim(this.bones['shin' + s], _b, _c, _t); _a.copy(_c).addScaledVector(_z.subVectors(_c, _b).normalize(), 0.1); const f = this.bones['foot' + s]; this._aim(f, _c, _a, _t); f.position.copy(_c);
    }
  }
}
