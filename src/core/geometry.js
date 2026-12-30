// Draw-call reduction and bullet collision for loaded models.
import { BufferGeometry, BufferAttribute, Mesh, SkinnedMesh, Skeleton, Matrix4, Vector3, Sphere, Group } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { ensureWearAttributes } from '../render/materials.js';

const SURFACE_OF = [[/tread|walkway/, 'grate'], [/salt/, 'salt'], [/rubber|fabric|plastic/, 'rubber'], [/glass|lens/, 'glass'], [/armor/, 'armor'], [/brick/, 'brick']];
export const surfaceOfMaterial = (name = '') => (SURFACE_OF.find(([re]) => re.test(name)) ?? [0, 'metal'])[1];

/** Collect meshes under root as [{mesh, matrix (relative to root)}], honouring a skip(node) test that prunes whole branches. */
function collect(root, skip) { root.updateMatrixWorld(true); const inv = new Matrix4().copy(root.matrixWorld).invert(), out = []; const walk = (o) => { if (o !== root && skip?.(o)) return; if (o.isMesh && !o.isSkinnedMesh) out.push({ mesh: o, matrix: new Matrix4().multiplyMatrices(inv, o.matrixWorld) }); for (const c of o.children) walk(c); }; walk(root); return out; }
/** What an attribute's numbers have to be divided by, 1 for floats and for integers that are not normalised. */
const RANGE = new Map([[Int8Array, 127], [Uint8Array, 255], [Uint8ClampedArray, 255], [Int16Array, 32767], [Uint16Array, 65535], [Int32Array, 2147483647], [Uint32Array, 4294967295]]);
/** An attribute as {a: array, s: stride, o: offset, k: factor}, so that long loops need no calls. */
const raw = (x) => { const d = x.isInterleavedBufferAttribute ? x.data : null, a = d ? d.array : x.array; return { a, s: d ? d.stride : x.itemSize, o: d ? x.offset : 0, k: x.normalized ? 1 / (RANGE.get(a.constructor) ?? 1) : 1 }; };
/** Bake one mesh into float arrays, transformed. Handles quantised attributes. Every vertex of every model goes through here while the game loads. */
function bake(mesh, matrix, extra) {
  const g = mesh.geometry, n = g.attributes.position.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), mk = new Float32Array(n * 4), e = matrix.elements, m = new Matrix4().copy(matrix).invert().transpose().elements, { normal: N, uv: U, masks: M } = g.attributes; const flip = matrix.determinant() < 0;
  { const { a, s, o, k } = raw(g.attributes.position); for (let i = 0, j = o, t = 0; i < n; i++, j += s, t += 3) { const x = Math.max(a[j] * k, k < 1 ? -1 : -Infinity), y = Math.max(a[j + 1] * k, k < 1 ? -1 : -Infinity), z = Math.max(a[j + 2] * k, k < 1 ? -1 : -Infinity), w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]); pos[t] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; pos[t + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; pos[t + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w; } }
  if (N) { const { a, s, o, k } = raw(N), low = k < 1 ? -1 : -Infinity; for (let i = 0, j = o, t = 0; i < n; i++, j += s, t += 3) { const x = Math.max(a[j] * k, low), y = Math.max(a[j + 1] * k, low), z = Math.max(a[j + 2] * k, low), X = m[0] * x + m[4] * y + m[8] * z, Y = m[1] * x + m[5] * y + m[9] * z, Z = m[2] * x + m[6] * y + m[10] * z, l = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1); nor[t] = X * l; nor[t + 1] = Y * l; nor[t + 2] = Z * l; } }
  if (U) { const { a, s, o, k } = raw(U), low = k < 1 ? -1 : -Infinity; for (let i = 0, j = o; i < n; i++, j += s) { uv[i * 2] = Math.max(a[j] * k, low); uv[i * 2 + 1] = Math.max(a[j + 1] * k, low); } }
  if (M) { const { a, s, o, k } = raw(M), four = M.itemSize > 3; for (let i = 0, j = o, t = 0; i < n; i++, j += s, t += 4) { mk[t] = a[j] * k; mk[t + 1] = a[j + 1] * k; mk[t + 2] = a[j + 2] * k; mk[t + 3] = four ? a[j + 3] * k : 1; } } else for (let t = 0; t < n * 4; t += 4) mk[t] = mk[t + 3] = 1;
  const src = g.index ? g.index.array : null, count = src ? src.length : n, idx = new Uint32Array(count); for (let i = 0; i < count; i += 3) { const a = src ? src[i] : i, b = src ? src[i + 1] : i + 1, c = src ? src[i + 2] : i + 2; idx[i] = a; idx[i + 1] = flip ? c : b; idx[i + 2] = flip ? b : c; } return { pos, nor, uv, mk, idx, n, extra };
}
function join(parts, skinned) {
  let nv = 0, ni = 0; for (const p of parts) { nv += p.n; ni += p.idx.length; } const pos = new Float32Array(nv * 3), nor = new Int16Array(nv * 3), uv = new Float32Array(nv * 2), mk = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), si = skinned ? new Uint16Array(nv * 4) : null, sw = skinned ? new Uint8Array(nv * 4) : null; let ov = 0, oi = 0;
  for (const p of parts) { pos.set(p.pos, ov * 3); uv.set(p.uv, ov * 2); for (let i = 0; i < p.n * 3; i++) nor[ov * 3 + i] = Math.round(p.nor[i] * 32767); for (let i = 0; i < p.n * 4; i++) mk[ov * 4 + i] = Math.round(Math.min(1, Math.max(0, p.mk[i])) * 255); if (skinned) for (let i = 0; i < p.n; i++) { si[(ov + i) * 4] = p.extra; sw[(ov + i) * 4] = 255; } for (let i = 0; i < p.idx.length; i++) idx[oi + i] = p.idx[i] + ov; ov += p.n; oi += p.idx.length; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3, true)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setAttribute('masks', new BufferAttribute(mk, 4, true)); g.setIndex(new BufferAttribute(idx, 1)); if (skinned) { g.setAttribute('skinIndex', new BufferAttribute(si, 4)); g.setAttribute('skinWeight', new BufferAttribute(sw, 4, true)); } g.computeBoundingSphere(); return g;
}
const byMaterial = (items) => { const m = new Map(); for (const it of items) { const k = it.mesh.material; if (!m.has(k)) m.set(k, []); m.get(k).push(it); } return m; };

/**
 * Merge every static mesh under root into one mesh per material. Nodes for which skip(node) is true are left alone, with their children.
 * The originals are removed. Returns {meshes, triangles}; meshes are added to root.
 */
export function mergeStatic(root, { skip } = {}) {
  const items = collect(root, skip), meshes = []; let triangles = 0;
  for (const [mat, list] of byMaterial(items)) { const g = join(list.map((it) => bake(it.mesh, it.matrix))); const m = new Mesh(g, mat); m.name = `static_${mat.name}`; m.castShadow = !mat.transparent && list.some((l) => l.mesh.castShadow); m.receiveShadow = true; meshes.push(m); triangles += g.index.count / 3; }
  for (const { mesh } of items) mesh.removeFromParent(); root.add(...meshes); return { meshes, triangles };
}
/** One invisible mesh with a BVH over the given meshes, for physics.raycast({visual:true}). Pass the result to platform.setVisualMesh(). */
export const buildBulletMesh = (meshes, relativeTo) => bulletMeshLater(meshes, relativeTo)();
/** The same, put off: notes what the meshes are now and returns a function that builds it. */
export function bulletMeshLater(meshes, relativeTo) {
  const items = []; relativeTo.updateMatrixWorld(true); const inv = new Matrix4().copy(relativeTo.matrixWorld).invert(); for (const m of meshes) { if (m.material?.transparent && !/glass/i.test(m.material.name)) continue; m.updateMatrixWorld(true); items.push({ mesh: { geometry: m.geometry, material: m.material }, matrix: new Matrix4().multiplyMatrices(inv, m.matrixWorld) }); }
  return () => {
  const parts = items.map((it) => bake(it.mesh, it.matrix)), ends = []; let t = 0; for (let i = 0; i < parts.length; i++) { t += parts[i].idx.length / 3; ends.push([t, surfaceOfMaterial(items[i].mesh.material.name)]); }
  const full = join(parts), g = new BufferGeometry(); g.setAttribute('position', full.attributes.position); g.setIndex(full.index); g.boundsTree = new MeshBVH(g, { indirect: true }); const mesh = new Mesh(g); mesh.matrixAutoUpdate = false; mesh.userData.surfaceAt = (hit) => (ends.find((e) => hit.faceIndex < e[0]) ?? [0, 'metal'])[1]; return mesh;
  };
}
/**
 * Turn a model made of rigid named nodes into one SkinnedMesh per material. The nodes stay in place and keep working as joints:
 * rotate them exactly as before. Hitboxes, muzzles and other lookups by name are unaffected. Returns {root, skinned:[SkinnedMesh], nodes:Map(name -> Object3D)}.
 */
export function toSkinned(root, { castShadow = true, radius = null, skip } = {}) {
  const items = collect(root, skip), joints = [], jointOf = new Map(); const nodes = new Map(); root.traverse((o) => { if (o.name && !nodes.has(o.name)) nodes.set(o.name, o); });
  // The joint of a mesh is the nearest ancestor-or-self that is not an anonymous mesh holder.
  const joint = (m) => { let o = m; while (o.parent && o !== root && (o.isMesh || /__mesh/.test(o.name))) o = o.parent; return o; };
  for (const it of items) { const j = joint(it.mesh); if (!jointOf.has(j)) { jointOf.set(j, joints.length); joints.push(j); } it.joint = jointOf.get(j); }
  const inv = joints.map((j) => new Matrix4().copy(j.matrixWorld).invert().multiply(root.matrixWorld)), skeleton = new Skeleton(joints, inv), skinned = []; const ident = new Matrix4();
  for (const [mat, list] of byMaterial(items)) { const g = join(list.map((it) => bake(it.mesh, it.matrix, it.joint)), true); const m = new SkinnedMesh(g, mat); m.name = `skin_${mat.name}`; m.bind(skeleton, ident); m.castShadow = castShadow && !mat.transparent; m.receiveShadow = true; if (radius) { m.boundingSphere = new Sphere(new Vector3(0, radius * 0.6, 0), radius); m.computeBoundingSphere = () => {}; } else m.frustumCulled = false; skinned.push(m); }
  for (const { mesh } of items) mesh.removeFromParent(); root.add(...skinned); return { root, skinned, nodes, skeleton };
}
/** Clone something made by toSkinned: joints are cloned, geometry and materials shared. */
export function cloneSkinned(rig) {
  const map = new Map(); const copy = (o) => { if (o.isSkinnedMesh) return null; const c = o.isMesh ? new Mesh(o.geometry, o.material) : new Group(); c.name = o.name; c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); c.userData = { ...o.userData }; c.castShadow = o.castShadow; c.receiveShadow = o.receiveShadow; c.visible = o.visible; map.set(o, c); for (const k of o.children) { const x = copy(k); if (x) c.add(x); } return c; };
  const root = copy(rig.root), skeleton = new Skeleton(rig.skeleton.bones.map((b) => map.get(b)), rig.skeleton.boneInverses), nodes = new Map(); for (const [n, o] of rig.nodes) if (map.has(o)) nodes.set(n, map.get(o));
  const skinned = rig.skinned.map((s) => { const m = new SkinnedMesh(s.geometry, s.material); m.name = s.name; m.bind(skeleton, s.bindMatrix); m.castShadow = s.castShadow; m.receiveShadow = s.receiveShadow; m.frustumCulled = s.frustumCulled; if (s.boundingSphere) { m.boundingSphere = s.boundingSphere.clone(); m.computeBoundingSphere = () => {}; } root.add(m); return m; }); return { root, skinned, nodes, skeleton };
}
export { ensureWearAttributes };
