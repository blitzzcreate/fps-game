// Few draws from many materials. Plain paints and metals are folded into one palette material (src/convoy/palette.js);
// geometries are then joined with whatever extra vertex data the caller needs.
import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Matrix4, Mesh, Vector3, Vector4 } from 'three';
import { PaletteMaterial, palettize } from '../convoy/palette.js';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';
import { viewDust } from './materials.js';

/** The palette material for things held in front of the camera: same shader, but storm dust hardly settles on it. */
export const viewSolid = new PaletteMaterial('M_view_solid'); viewSolid.uniforms_.uDustBoost = viewDust;
export function viewPalette(root) { palettize(root); root.traverse((o) => { if (o.isMesh && o.material.isPalette) o.material = viewSolid; }); return root; }

/** The same for a gun, with a barrel that can glow. uHot: how hot (0..1), z from, z to, radius around the bore, all in the gun's own space. */
class HotMaterial extends PaletteMaterial {
  constructor() { super('M_view_gun'); this.uniforms_.uDustBoost = viewDust; this.hot = { value: new Vector4(0, -0.3, -0.5, 0.02) }; }
  onBeforeCompile(s) {
    super.onBeforeCompile(s); s.uniforms.uHot = this.hot; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGun = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGun; uniform vec4 uHot;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (uHot.x > 0.001) { float at = smoothstep(uHot.y, uHot.z, vGun.z) * smoothstep(uHot.w * 1.12, uHot.w, length(vGun.xy)), h = clamp(uHot.x * (0.25 + 0.95 * at) * at, 0.0, 1.0); totalEmissiveRadiance += mix(vec3(0.55, 0.018, 0.0), vec3(1.0, 0.26, 0.035), h) * h * h * 5.5; }`);
  }
  customProgramCacheKey() { return 'wearPalHot'; }
}
export const viewGun = new HotMaterial();
export function gunPalette(root) { viewPalette(root); root.traverse((o) => { if (o.isMesh && o.material === viewSolid) o.material = viewGun; }); return root; }
/** Palette bytes of a material: [first colour, second colour]. */
function slotsOf(name) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(6), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(6), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(4), 2)); g.setAttribute('masks', new BufferAttribute(new Float32Array([1, 0, 0, 1, 1, 0, 0, 0]), 4)); const m = new Mesh(g, getMaterial(name)); palettize(m); const a = m.geometry.attributes.masks.array; return [a[3], a[7]]; }
/** Repaint a gun made with gunPalette: swap is {material: other material}, null puts the old paint back. */
export function repaint(root, swap) {
  const map = new Map(); for (const [a, b] of Object.entries(swap ?? {})) { const x = slotsOf(a), y = slotsOf(b); map.set(x[0], y[0]); if (x[1] !== x[0]) map.set(x[1], y[1]); }
  root.traverse((o) => { if (!o.isMesh || o.material !== viewGun) return; const A = o.geometry.attributes.masks, was = (o.userData.paint ??= A.array.slice()); for (let i = 3; i < was.length; i += 4) A.array[i] = map.get(was[i]) ?? was[i]; A.needsUpdate = true; });
}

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
