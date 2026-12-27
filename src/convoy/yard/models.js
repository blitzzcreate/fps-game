// Small helpers for the models of the yard: folding a loaded model into few draws, and lenses that light up without a material each.
import { BoxGeometry, Color, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, SphereGeometry, Vector3 } from 'three';
import { mergeStatic, toSkinned } from '../../core/geometry.js'; import { palettize } from '../palette.js';
/** A model as one group of a few meshes, or null. Named nodes in `keep` stay movable. */
export function solid(ctx, name, keep = [], dress = null) {
  const s = ctx.assets.instance(name); if (!s) return null; const g = new Group(); g.add(s); dress?.(g); palettize(g); const kept = keep.map((n) => g.getObjectByName(n)).filter(Boolean);
  mergeStatic(g, { skip: (o) => kept.includes(o) }); for (const k of kept) if (k.children.length) mergeStatic(k); return g;
}
export function skinned(ctx, name, radius) { const s = ctx.assets.instance(name); if (!s) return null; const g = new Group(); g.add(s); palettize(g); return toSkinned(g, { radius }); }
export function plainBox(w, h, d, color, name = 'yard_plain') { const m = new Mesh(new BoxGeometry(w, h, d), new MeshStandardMaterial({ color, roughness: 0.7, name })); m.castShadow = m.receiveShadow = true; return m; }
/** Many lenses of one shape on one platform, in one draw. Colours may be brighter than white. */
export class Lenses {
  constructor(platform, max, geometry = new SphereGeometry(1, 14, 8)) { this.mesh = new InstancedMesh(geometry, new MeshBasicMaterial({ color: 0xffffff, name: 'yard_lens' }), Math.max(1, max)); this.mesh.count = 0; this.mesh.name = 'yard_lenses'; platform.object3D.add(this.mesh); }
  /** Returns the index of the new lens. */
  add(pos, scale, ry = 0) { const o = new Object3D(); o.position.copy(pos); o.scale.copy(scale); o.rotation.y = ry; o.updateMatrix(); const i = this.mesh.count++; this.mesh.setMatrixAt(i, o.matrix); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.setColorAt(i, DARK); this.mesh.computeBoundingSphere(); return i; }
  set(i, color) { this.mesh.setColorAt(i, color); this.mesh.instanceColor.needsUpdate = true; }
}
export const DARK = new Color(0.02, 0.012, 0.01), RED = new Color(9, 0.55, 0.18), AMBER = new Color(7, 2.5, 0.3), YELLOW = new Color(7, 4.2, 0.5);
/** A fixed glare in the shared lamp batch, at a place in platform space. Off until switched on. */
export function glare(lamps, platform, pos, o) { if (!lamps) return null; const node = new Object3D(); node.matrixWorld.makeTranslation(pos.x, pos.y, pos.z); /* the batch reads platform space from it */ const l = lamps.add({ platform, node, ...o }); l.on = false; return l; }
export const v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
