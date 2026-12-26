// Cheaper versions of merged vehicle meshes, made at load time with meshoptimizer: a coarse index buffer for distant cars
// (it shares the full mesh's vertices), and one bare shadow caster per vehicle so shadow passes do not repeat every material.
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, DoubleSide } from 'three'; import { MeshoptSimplifier as S } from 'meshoptimizer/simplifier';
/** Permissive: hard edges and seams may collapse when the attribute error allows it, which removes most bevels. */
const FLAGS = ['ErrorAbsolute', 'Prune', 'Permissive'];
export const lodReady = () => S.ready;
const u32 = (a) => (a instanceof Uint32Array ? a : new Uint32Array(a)); const index = (a, n) => new BufferAttribute(n > 65535 ? a : new Uint16Array(a), 1);
/**
 * Same vertices, fewer triangles. error in metres. Texture coordinates (metres), baked masks, paint index and joint weigh in, so plates
 * keep their mapping and colours do not bleed into each other: uv 0.1 lets the texture slide by at most error / 0.1.
 */
export function coarse(g, error, { uv = 0.1, masks = 0.03, from = null } = {}) {
  const A = g.attributes, n = A.position.count, U = A.uv.array, M = A.masks.array, J = A.skinIndex?.array, at = new Float32Array(n * 7), m = M instanceof Uint8Array ? 1 / 255 : 1;
  for (let i = 0; i < n; i++) { const o = i * 7; at[o] = U[i * 2]; at[o + 1] = U[i * 2 + 1]; at[o + 2] = M[i * 4] * m; at[o + 3] = M[i * 4 + 1] * m; at[o + 4] = M[i * 4 + 2] * m; at[o + 5] = M[i * 4 + 3] * m * 255; at[o + 6] = J ? J[i * 4] : 0; }
  const [idx] = S.simplifyWithAttributes(u32((from ?? g).index.array), A.position.array, 3, at, 7, [uv, uv, masks, masks, masks, 2, 2], null, 0, error, FLAGS), o = new BufferGeometry(); for (const k in A) o.setAttribute(k, A[k]); o.setIndex(index(idx, n)); o.boundingSphere = g.boundingSphere; return o;
}
/** Weld the positions of many geometries (all in one space) into one simplified, position-only geometry. */
export function fuse(list, error) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; } const pos = new Float32Array(nv * 3), idx = new Uint32Array(ni); let v = 0, i = 0; for (const g of list) { pos.set(g.attributes.position.array, v * 3); const a = g.index.array; for (let k = 0; k < a.length; k++) idx[i + k] = a[k] + v; v += g.attributes.position.count; i += a.length; }
  const map = S.generatePositionRemap(pos, 3); for (let k = 0; k < ni; k++) idx[k] = map[idx[k]]; const [low] = S.simplify(idx, pos, 3, 0, error, FLAGS), [remap, unique] = S.compactMesh(low), p = new Float32Array(unique * 3); for (let k = 0; k < nv; k++) if (remap[k] !== 0xffffffff) p.set(pos.subarray(k * 3, k * 3 + 3), remap[k] * 3); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3)); g.setIndex(index(low, unique)); g.computeBoundingSphere(); return g;
}
/** A mesh that only exists in shadow maps: it draws nothing in the colour pass. */
export function shadowCaster(geometry) {
  const m = new Mesh(geometry, SHADOW); m.name = 'shadowCaster'; m.castShadow = true; m.receiveShadow = false; m.onBeforeShadow = (r, o, c, sc, g, depth) => { depth.side = DoubleSide; g.setDrawRange(0, Infinity); }; m.onBeforeRender = (r, s, c, g) => g.setDrawRange(0, 0); return m;
}
const SHADOW = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }); SHADOW.name = 'M_shadow_only';
