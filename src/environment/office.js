// What Head Office looks down on. The tower stands at the end of the company line, outside Basin Nine: from its right-hand windows one sees the town with its works, the line running past it to the yard,
// and beyond that the two stalled trains and the Matins, where they were left; from the left-hand ones, towards the sun, goods sidings, brine pans and the old line going out over the salt.
// The town is TownScene, put down somewhere else (TOWN); here is what stands round the tower itself. World coordinates. Only ever seen through windows, so everything is cheap and nothing moves.
import { Box3, Color, CylinderGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, DoubleSide, Group } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { getMaterial } from '../render/materials.js'; import { RNG } from '../core/math.js'; import { HALLS } from '../render/interior.js';
import { at, box, coloured, cyl, mound, pylon } from './shapes.js'; import { shadowMat } from './scatter.js'; import { OFFICE_ROADS, onRoad } from './sidings.js'; import { PITCH, flatFar, hopperFar, post, slabOf, tankFar, vanFar, waterTower } from './yard.js';

/** Where the town lies as seen from the tower (town.js, placement()): 280 m off on the right, the yard and the trains ahead of it on the right. */
export const TOWN = { turn: (135 * Math.PI) / 180, from: [285, -215], to: [0, -22] };
/** Where it then is in the world: the town with its works, and the yard with the trains. */
const NEAR = new Box3(new Vector3(30, 0, -400), new Vector3(760, 75, 460)), FAR = new Box3(new Vector3(560, 0, -1950), new Vector3(2250, 60, -380));
/** Can any of it be seen in this frustum? All of it lies on the right of the tower. */
export const inView = (f) => f.intersectsBox(NEAR) || f.intersectsBox(FAR);
const CONC = 0xa39c8e, CONC2 = 0x8a8478, IRON = 0x4a463f, DARK = 0x2c2a26, BRICK = 0x74503f, ROOF = 0x6a665c, PALE = 0xd8d2c4;
/** The building below the raised halls: what shows of it when one looks along the outside wall. Its top stays under the lowest floor slab. */
const mass = () => HALLS.slice(1).flatMap((h) => { const top = h.floor - (h.id === 'boardroom' ? 2.5 : 0.5), z = (h.z0 + h.z1) / 2, l = h.z1 - h.z0, P = [[box(h.half * 2 - 0.3, top, l - 0.02, 0, top / 2, z), CONC]]; for (let y = 6; y < top - 3; y += 8) for (const s of [-1, 1]) P.push([box(0.5, 0.5, l, s * h.half, y, z), CONC2]); return P; });
/** Goods sheds, a coal stage, sand and salt, the wall and its gate. side: -1 left, 1 right. */
function grounds(side) {
  const P = side > 0 ? mass() : [], put = (g, c) => P.push([g, c]);
  if (side < 0) {
    put(box(15, 7, 96, -92, 3.5, 30), BRICK); put(box(17, 0.5, 98, -92, 7.3, 30), ROOF); put(box(6, 1.8, 90, -92, 8.4, 30), 0x3a3f42); put(box(7, 0.3, 92, -92, 9.4, 30), ROOF); put(box(5, 1.2, 98, -82, 0.6, 30), CONC); for (let i = 0; i < 9; i++) put(box(0.2, 4.2, 5, -84.4, 3.4, -9 + i * 10), i % 3 ? 0x3f4a4a : DARK); // the goods shed
    put(box(9, 13, 12, -40, 9.5, -196), CONC); for (const x of [-43.6, -36.4]) for (const z of [-201, -191]) put(box(0.9, 4, 0.9, x, 2, z), CONC2); put(box(10, 0.5, 13, -40, 16.2, -196), ROOF); put(box(3, 2.4, 34, -40, 9, -218, 0.42), IRON); // coal stage over the sidings
    for (const [x, z, r, h] of [[-128, -30, 15, 9.5], [-150, -8, 19, 12.5], [-139, -58, 13, 8], [-170, -44, 16, 10]]) put(mound(3 + (r & 3)).scale(r, h, r).translate(x, 0, z), 0xe2ddd2); put(box(2, 2, 58, -112, 9.6, -22, -0.22, 1.05), IRON); for (const k of [0, 1, 2]) put(box(0.4, 9 - k * 2.4, 0.4, -98 - k * 16, 4.5 - k * 1.2, -14 - k * 9), IRON); // salt, and the belt that heaps it
    for (let i = 0; i < 7; i++) { const x = -330 - (i % 3) * 138, z = 250 - i * 105; put(at(new CylinderGeometry(0.12, 0.8, 11, 4, 1, true), x, 5.5, z), IRON); put(cyl(2.3, 0.12, 12, x + 0.7, 11.4, z, 0, 0, Math.PI / 2), PALE); put(box(2.4, 1.5, 0.08, x - 2, 11.4, z), 0x7d2a1c); put(box(3, 2.4, 3, x + 3, 1.2, z), 0xe2ddd2); } // wind pumps on the dykes of the pans
  } else {
    put(box(12, 0.9, 118, 0, 0.45, 0, 0, -0.941).translate(92, 0, -88), CONC); // a platform beside the line, its roof, and buffer stops
    { const g = [box(9, 0.3, 80, 0, 5.4, 0), box(1, 0.6, 80, 0, 5.0, 0)]; for (const q of g) put(q.rotateY(-0.941).translate(98, 0, -92), ROOF); for (let i = 0; i < 9; i++) put(box(0.35, 5, 0.35, 0, 2.7, -38 + i * 9.5).rotateY(-0.941).translate(98, 0, -92), IRON); }
    for (const r of OFFICE_ROADS.slice(0, 2)) for (let i = 0; i < r.n; i++) { const [x, z] = onRoad(r, i, 0.6); put(box(2.8, 1.3, 1.1, x, 0.9, z, 0, -(r.a * Math.PI) / 180), 0x9c2418); }
    put(box(20, 8, 30, 74, 4, 48), BRICK); put(box(21, 0.5, 31, 74, 8.2, 48), ROOF); put(box(8, 2, 22, 74, 9.4, 48), 0x3a3f42); put(cyl(1.1, 22, 10, 80, 11, 30), BRICK); // boiler house of the tower
  }
  const X = side * 60, wall = (z0, z1) => { put(box(0.4, 3, Math.abs(z1 - z0), X * 1.95, 1.5, (z0 + z1) / 2), CONC); put(box(0.7, 0.25, Math.abs(z1 - z0), X * 1.95, 3.1, (z0 + z1) / 2), CONC2); }; if (side < 0) { wall(210, 20); wall(8, -270); } else wall(98, 66);
  return coloured(P);
}
const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), UP = new Vector3(0, 1, 0);
export class OfficeScene {
  /** shade: shared uniform with the colour of shadows on the ground. */
  constructor(group, { shade = { uShade: { value: new Color() } } } = {}) {
    this.root = new Group(); this.root.name = 'env_office'; group.add(this.root); this.share = -1; this.meshes = []; const r = new RNG(1935), paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: DoubleSide }), sm = shadowMat(shade); this.materials = [paint, sm];
    for (const s of [-1, 1]) { const m = new Mesh(grounds(s), paint); m.name = `env_office_${s < 0 ? 'left' : 'right'}`; m.receiveShadow = true; this.root.add(m); this.meshes.push(m); }
    // Rakes on the sidings, each road a few wagons and a gap.
    const w = { van: [], tank: [], hopper: [], flat: [] }, kinds = ['van', 'van', 'hopper', 'tank', 'van', 'flat', 'hopper'], tint = [0x8f8a7e, 0x7d3a2a, 0x6b6e6a, 0xb5ab95, 0x4e5f63, 0x8a4a30]; OFFICE_ROADS.forEach((s, side) => { if (!s.full) return; for (let i = 0; i < s.n; i++) { let t = r.range(8, 40); while (t < s.len - 40) { const n = r.int(3, 8), k = r.pick(kinds), c = new Color(r.pick(tint)).multiplyScalar(r.range(0.8, 1.2)); for (let j = 0; j < n && t + j * PITCH < s.len - 8; j++) { const [x, z] = onRoad(s, i, t + j * PITCH); w[r.next() < 0.8 ? k : r.pick(kinds)].push({ x, z, ry: (-s.a * Math.PI) / 180, c, side: side === 1 ? 1 : -1 }); } t += (n * PITCH) / s.full * r.range(0.6, 1.4); } } });
    const geo = { van: [vanFar(), 3.8], tank: [tankFar(), 3.5], hopper: [hopperFar(), 3.4], flat: [flatFar(), 2.7] }; for (const k in w) for (const s of [-1, 1]) { const L = w[k].filter((o) => o.side === s); this.add(`${k}_${s}`, geo[k][0], paint, L); this.add(`${k}_shadow_${s}`, slabOf(geo[k][1]), sm, L, true); }
    const ps = [], py = []; for (const [b, ts] of [[1, 6], [2, 8]]) { const s = OFFICE_ROADS[b]; for (let i = 0; i < ts; i++) { const [x, z] = onRoad(s, 1, 24 + i * 52, 2.8); ps.push({ x, z, ry: (-s.a * Math.PI) / 180 }); } } const out = OFFICE_ROADS[3]; for (let i = 0; i < 6; i++) { const [x, z] = onRoad(out, 0, 60 + i * 130, 26); py.push({ x, z, ry: (-out.a * Math.PI) / 180 }); }
    this.add('post', post(), paint, ps); this.add('pylon', pylon(true), getMaterial('M_steel'), py); this.add('watertower', waterTower(), paint, [{ x: -112, z: -118, ry: 0 }, { x: 128, z: 26, ry: 1 }]);
    const S = mergeGeometries([[-92, 30, 17, 7.5, 98], [-40, -196, 10, 16, 13], [74, 48, 21, 8.5, 31], [-128, -30, 18, 8, 18], [-150, -8, 23, 10, 23], [-112, -118, 9, 27, 9], [128, 26, 9, 27, 9]].map(([x, z, a, h, b]) => box(a, h, b, x, h / 2, z))); this.add('shadow', S, sm, [{ x: 0, z: 0 }], true); this.show(0);
  }
  add(name, geo, mat, items, flat = false) { if (!items.length) return; const m = new InstancedMesh(geo, mat, items.length); m.name = `env_office_${name}`; m.castShadow = false; m.receiveShadow = !flat; if (flat) { m.renderOrder = 5; m.frustumCulled = false; } items.forEach((o, i) => { m.setMatrixAt(i, _m.compose(_p.set(o.x, 0, o.z), _q.setFromAxisAngle(UP, o.ry ?? 0), _s.set(1, 1, 1))); if (o.c && !flat) m.setColorAt(i, o.c); }); m.computeBoundingSphere(); this.root.add(m); this.meshes.push(m); }
  /** Share of it, 0..1: it rises out of the ground. */
  show(share) { if (share === this.share) return; this.share = share; this.root.visible = share > 0.001; this.root.scale.y = Math.max(share, 1e-4); this.root.updateMatrixWorld(true); }
}
