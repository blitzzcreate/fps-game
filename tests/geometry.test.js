import { describe, it, expect } from 'vitest';
import { Group, Mesh, BoxGeometry, MeshStandardMaterial, Vector3, Ray } from 'three';
import { toSkinned, cloneSkinned, mergeStatic, buildBulletMesh } from '../src/core/geometry.js'; import { Physics, Platform } from '../src/core/physics.js';
const mat = new MeshStandardMaterial(); mat.name = 'M_steel'; const box = (n, x, y, z) => { const g = new Group(); g.name = n; const m = new Mesh(new BoxGeometry(1, 1, 1), mat); m.name = n + '__mesh'; m.position.set(0.5, 0, 0); g.position.set(x, y, z); g.add(m); return g; };
const vert = (sm, i) => { const v = new Vector3().fromBufferAttribute(sm.geometry.attributes.position, i); sm.applyBoneTransform(i, v); return v.applyMatrix4(sm.matrixWorld); };
describe('toSkinned', () => {
  it('keeps joints working after merging and cloning', () => {
    const root = new Group(); const a = box('arm', 0, 2, 0), b = box('hand', 1, 0, 0); a.add(b); root.add(a); const rig = toSkinned(root); expect(rig.skinned.length).toBe(1); expect(rig.skeleton.bones.map((x) => x.name)).toEqual(['arm', 'hand']);
    const c = cloneSkinned(rig); c.root.position.set(10, 0, 0); c.nodes.get('hand').rotation.z = Math.PI / 2; c.root.updateMatrixWorld(true); c.skeleton.update();
    const ys = [], xs = []; for (let i = 24; i < 48; i++) { const v = vert(c.skinned[0], i); xs.push(v.x); ys.push(v.y); } expect(Math.max(...ys)).toBeCloseTo(3, 4); expect(Math.min(...ys)).toBeCloseTo(2, 4); expect(Math.max(...xs)).toBeCloseTo(11.5, 4);
    rig.root.updateMatrixWorld(true); expect(vert(rig.skinned[0], 24).x).toBeCloseTo(2, 3);
  });
});
describe('bullet mesh', () => {
  it('raycasts against merged visuals on a moved platform', () => {
    const P = new Platform({ id: 'p', colliders: [{ name: 'd', c: [0, 0, 0], s: [20, 0.2, 20] }] }); P.object3D.add(box('x', 0, 3, -4)); const { meshes } = mergeStatic(P.object3D); expect(meshes.length).toBe(1); P.setVisualMesh(buildBulletMesh(meshes, P.object3D)); P.teleport(5, 1, 0, 0); P.object3D.updateMatrixWorld(true); const ph = new Physics(); ph.addPlatform(P);
    const h = ph.raycast(new Vector3(5.5, 4, 10), new Vector3(0, 0, -1), 50, { visual: true }); expect(h.distance).toBeCloseTo(13.5, 3); expect(h.normal.z).toBeCloseTo(1, 3); expect(h.surface).toBe('metal'); expect(ph.raycast(new Vector3(5.5, 4, 10), new Vector3(0, 0, -1), 50)).toBe(null);
  });
});
