// Mesh simplification on plain arrays, shared by the worker and the main thread.
import { MeshoptSimplifier as S } from 'meshoptimizer/simplifier';
/** Permissive: hard edges and seams may collapse when the attribute error allows it, which removes most bevels. */
const FLAGS = ['ErrorAbsolute', 'Prune', 'Permissive'], u32 = (a) => (a instanceof Uint32Array ? a : new Uint32Array(a)), pack = (a, n) => (n > 65535 ? a : new Uint16Array(a));
export const ready = S.ready;
/**
 * Fewer triangles over the same vertices. m: {pos, uv, masks (0..255 bytes), joints?, index}. error in metres. Texture coordinates (metres),
 * baked masks, paint index and joint weigh in, so plates keep their mapping and colours do not bleed: uv 0.1 lets the texture slide by at most error / 0.1.
 * ao keeps the inner loops that hold baked shade to the edges of a plate; without it whole plates go dark at a distance.
 */
export function coarse(m, error, { uv = 0.1, ao = 0.1, masks = 0.03, index = m.index } = {}) {
  const n = m.pos.length / 3, U = m.uv, M = m.masks, J = m.joints; if (!m.at) { const at = (m.at = new Float32Array(n * 7)); for (let i = 0; i < n; i++) { const o = i * 7; at[o] = U[i * 2]; at[o + 1] = U[i * 2 + 1]; at[o + 2] = M[i * 4] / 255; at[o + 3] = M[i * 4 + 1] / 255; at[o + 4] = M[i * 4 + 2] / 255; at[o + 5] = M[i * 4 + 3]; at[o + 6] = J ? J[i * 4] : 0; } }
  return pack(S.simplifyWithAttributes(u32(index), m.pos, 3, m.at, 7, [uv, uv, ao, masks, masks, 2, 2], null, 0, error, FLAGS)[0], n);
}
/** Weld the positions of many meshes (all in one space) into one simplified, position-only mesh. Triangles that lie wholly below `floor` are left out: what is flat on the ground throws no shadow worth drawing. */
export function fuse(list, error, floor = -Infinity, flags = FLAGS) {
  if (floor > -Infinity) list = list.map((g) => { const out = [], P = g.pos, I = g.index; for (let i = 0; i < I.length; i += 3) if (Math.max(P[I[i] * 3 + 1], P[I[i + 1] * 3 + 1], P[I[i + 2] * 3 + 1]) > floor) out.push(I[i], I[i + 1], I[i + 2]); return { ...g, index: out }; });
  let nv = 0, ni = 0; for (const g of list) { nv += g.pos.length / 3; ni += g.index.length; } const pos = new Float32Array(nv * 3), idx = new Uint32Array(ni); let v = 0, i = 0; for (const g of list) { pos.set(g.pos, v * 3); for (let k = 0; k < g.index.length; k++) idx[i + k] = g.index[k] + v; v += g.pos.length / 3; i += g.index.length; }
  const map = S.generatePositionRemap(pos, 3); for (let k = 0; k < ni; k++) idx[k] = map[idx[k]]; const [low] = S.simplify(idx, pos, 3, 0, error, flags), [remap, unique] = S.compactMesh(low), p = new Float32Array(unique * 3); for (let k = 0; k < nv; k++) if (remap[k] !== 0xffffffff) p.set(pos.subarray(k * 3, k * 3 + 3), remap[k] * 3); return { pos: p, index: pack(low, unique) };
}
/** Everything one vehicle needs: mid and far index buffers per mesh, the fused shadow mesh, a bare track link. */
export function process({ meshes, link, shadowError = 0.03, farError = 0.07, floor, /** for casters that a lamp shines on from close by: hard edges stay, or a doorway may be spanned by one long triangle */ strict = false, /** how much baked light in the masks weighs, where it matters */ light = 0 }) { const levels = meshes.map((m) => { if (m.skip || m.index.length < 900) return null; const mid = coarse(m, 0.02, light ? { ao: light, masks: light } : {}); return [mid, coarse(m, farError, { uv: 0.2, ao: light || 0.16, masks: light || 0.05, index: mid })]; }), cast = meshes.filter((m) => m.cast); return { levels, shadow: cast.length ? fuse(cast, shadowError, floor, strict ? ['ErrorAbsolute'] : FLAGS) : null, link: link ? coarse(link, 0.07) : null }; }
