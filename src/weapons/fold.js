// Few draws from many materials. Plain paints and metals are folded into one palette material (src/convoy/palette.js);
// geometries are then joined with whatever extra vertex data the caller needs.
import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Matrix4, Vector3 } from 'three';
import { PaletteMaterial, palettize } from '../convoy/palette.js';
import { ensureWearAttributes } from '../render/materials.js';
import { viewDust } from './materials.js';

/** The palette material for things held in front of the camera: same shader, but storm dust hardly settles on it. */
export const viewSolid = new PaletteMaterial('M_view_solid'); viewSolid.uniforms_.uDustBoost = viewDust;
export function viewPalette(root) { palettize(root); root.traverse((o) => { if (o.isMesh && o.material.isPalette) o.material = viewSolid; }); return root; }

/** Plain float copy of a geometry with a matrix applied, optionally mirrored in X. */
export function bake(g, m, mirror = false) {
  const n = g.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = new Vector3(), nm = new Matrix4().copy(m).invert().transpose(), o = new BufferGeometry(), s = mirror ? -1 : 1;
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m); P[i * 3] = v.x * s; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; v.fromBufferAttribute(g.attributes.normal, i).transformDirection(nm); N[i * 3] = v.x * s; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z; }
  o.setAttribute('position', new BufferAttribute(P, 3)); o.setAttribute('normal', new BufferAttribute(N, 3)); for (const k of ['uv', 'masks']) if (g.attributes[k]) { const a = g.attributes[k], f = new Float32Array(n * a.itemSize); for (let i = 0; i < n; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c); o.setAttribute(k, new BufferAttribute(f, a.itemSize)); }
  const src = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i); if (mirror) for (let i = 0; i < src.length; i += 3) { const t = src[i + 1]; src[i + 1] = src[i + 2]; src[i + 2] = t; } o.setIndex(src); return o;
}

/**
 * Join geometries into one. parts: [{g, ...}], extras: [{name, size, get(part, vertex, out)}] adds float attributes.
 * filter(part, a) may drop triangles by their first vertex.
 */
export function joinParts(parts, extras = [], filter = null) {
  let nv = 0, ni = 0; for (const p of parts) { ensureWearAttributes(p.g); nv += p.g.attributes.position.count; ni += p.g.index ? p.g.index.count : p.g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), mk = new Uint8Array(nv * 4), idx = []; const ex = extras.map((e) => new Float32Array(nv * e.size)), tmp = []; let v = 0;
  for (const p of parts) {
    const A = p.g.attributes, n = A.position.count, base = v;
    for (let k = 0; k < n; k++, v++) { pos[v * 3] = A.position.getX(k); pos[v * 3 + 1] = A.position.getY(k); pos[v * 3 + 2] = A.position.getZ(k); nor[v * 3] = A.normal.getX(k); nor[v * 3 + 1] = A.normal.getY(k); nor[v * 3 + 2] = A.normal.getZ(k); uv[v * 2] = A.uv.getX(k); uv[v * 2 + 1] = A.uv.getY(k); for (let c = 0; c < 4; c++) mk[v * 4 + c] = Math.round(Math.min(1, Math.max(0, A.masks.getComponent(k, c))) * 255); for (let e = 0; e < extras.length; e++) { extras[e].get(p, k, tmp); for (let c = 0; c < extras[e].size; c++) ex[e][v * extras[e].size + c] = tmp[c]; } }
    const I = p.g.index, m = I ? I.count : n; for (let i = 0; i < m; i += 3) { const a = I ? I.getX(i) : i; if (filter && !filter(p, a)) continue; idx.push(a + base, (I ? I.getX(i + 1) : i + 1) + base, (I ? I.getX(i + 2) : i + 2) + base); }
  }
  const o = new BufferGeometry(); o.setAttribute('position', new BufferAttribute(pos, 3)); o.setAttribute('normal', new BufferAttribute(nor, 3)); o.setAttribute('uv', new BufferAttribute(uv, 2)); o.setAttribute('masks', new BufferAttribute(mk, 4, true)); extras.forEach((e, i) => o.setAttribute(e.name, new Float32BufferAttribute(ex[i], e.size))); o.setIndex(new BufferAttribute(nv > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1)); o.computeBoundingSphere(); return o;
}
