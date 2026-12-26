// Hanging cables and hoses between moving points: one draw call for the whole set, rebuilt every tick.
import { BufferAttribute, BufferGeometry, Mesh, Sphere, Vector3 } from 'three';
import { getMaterial } from '../render/materials.js';

const _a = new Vector3(), _b = new Vector3(), _p = new Vector3(), _t = new Vector3(), _n = new Vector3(), _u = new Vector3(), _l = new Vector3();

export class CableSet {
  /** opts: {max: number of cables, segs: segments per cable, sides, material} */
  constructor(scene, { max = 16, segs = 14, sides = 6, material = 'M_rubber', name = 'cables' } = {}) {
    this.list = []; this.max = max; this.segs = segs; this.sides = sides; const n = max * (segs + 1) * sides; this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); const uv = new Float32Array(n * 2), mk = new Float32Array(n * 4).fill(1), idx = new Uint32Array(max * segs * sides * 6); let q = 0;
    for (let i = 0; i < n; i++) { mk[i * 4 + 1] = 0; mk[i * 4 + 2] = 0.3; uv[i * 2] = (i % sides) / sides; uv[i * 2 + 1] = Math.floor(i / sides) * 0.35; }
    for (let c = 0; c < max; c++) for (let s = 0; s < segs; s++) for (let k = 0; k < sides; k++) { const o = (c * (segs + 1) + s) * sides, a = o + k, b = o + ((k + 1) % sides); idx[q++] = a; idx[q++] = b; idx[q++] = a + sides; idx[q++] = b; idx[q++] = b + sides; idx[q++] = a + sides; }
    const g = (this.geo = new BufferGeometry()); g.setAttribute('position', new BufferAttribute(this.pos, 3)); g.setAttribute('normal', new BufferAttribute(this.nor, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setAttribute('masks', new BufferAttribute(mk, 4)); g.setIndex(new BufferAttribute(idx, 1)); g.boundingSphere = new Sphere(new Vector3(), 1e6);
    this.mesh = new Mesh(g, getMaterial(material)); this.mesh.name = name; this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true; scene.add(this.mesh); g.setDrawRange(0, 0);
  }
  /** a, b: Object3D or function(out) -> Vector3. sag: metres at the middle (number or function). wave: extra slack movement. */
  add(c) { const e = { r: 0.05, sag: 0.4, on: true, wave: 0, seed: this.list.length * 7.3, ...c }; this.list.push(e); return e; }
  clear() { this.list.length = 0; }
  show(on) { this.mesh.visible = on; }
  update(t) {
    const { segs, sides, pos, nor } = this; let c = 0;
    for (const e of this.list) {
      if (!e.on || c >= this.max) continue; if (typeof e.a === 'function') e.a(_a); else _a.setFromMatrixPosition(e.a.matrixWorld); if (typeof e.b === 'function') e.b(_b); else _b.setFromMatrixPosition(e.b.matrixWorld); const sag = typeof e.sag === 'function' ? e.sag() : e.sag; _l.copy(_a);
      for (let s = 0; s <= segs; s++) {
        const u = s / segs; _p.lerpVectors(_a, _b, u); const k = 4 * u * (1 - u); _p.y -= sag * k; if (e.wave) { _p.x += Math.sin(t * 5 + e.seed + u * 9) * e.wave * k; _p.y += Math.sin(t * 6.3 + e.seed * 2 + u * 7) * e.wave * k * 0.6; _p.z += Math.cos(t * 4.4 + e.seed + u * 8) * e.wave * k; }
        const u2 = Math.min(1, u + 0.5 / segs), k2 = 4 * u2 * (1 - u2); if (s === 0) { _t.lerpVectors(_a, _b, u2); _t.y -= sag * k2; _t.sub(_p); } else _t.subVectors(_p, _l); _t.normalize(); _n.set(0, 1, 0).addScaledVector(_t, -_t.y); if (_n.lengthSq() < 1e-4) _n.set(1, 0, 0).addScaledVector(_t, -_t.x); _n.normalize(); _u.crossVectors(_t, _n); _l.copy(_p);
        for (let j = 0; j < sides; j++) { const an = (j / sides) * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an), o = ((c * (segs + 1) + s) * sides + j) * 3, nx = _n.x * cs + _u.x * sn, ny = _n.y * cs + _u.y * sn, nz = _n.z * cs + _u.z * sn; pos[o] = _p.x + nx * e.r; pos[o + 1] = _p.y + ny * e.r; pos[o + 2] = _p.z + nz * e.r; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; }
      }
      c++;
    }
    this.geo.setDrawRange(0, c * segs * sides * 6); this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true;
  }
}
