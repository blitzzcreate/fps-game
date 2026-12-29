// What Head Office looks down on. The tower stands at the end of the company line, outside Basin Nine: from its right-hand windows one sees the town with its works, the line running past it to the yard,
// and beyond that the two stalled trains and the Matins, where they were left; from the left-hand ones, towards the sun, goods sidings, brine pans and the old line going out over the salt.
// The town is TownScene, put down somewhere else (TOWN); here is what stands round the tower itself. World coordinates. Only ever seen through windows, so everything is cheap and nothing moves.
import { Box3, BufferAttribute, Color, CylinderGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector2, Vector3, Vector4, DoubleSide, Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { getMaterial, sharedTexture } from '../render/materials.js'; import { RNG } from '../core/math.js'; import { HALLS } from '../render/interior.js';
import { at, box, coloured, cyl, mound, pylon } from './shapes.js'; import { shadowMat } from './scatter.js'; import { OFFICE_ROADS, onRoad } from './sidings.js'; import { PITCH, flatFar, hopperFar, post, slabOf, tankFar, vanFar, waterTower } from './yard.js';

/** Where the town lies as seen from the tower (town.js, placement()): 280 m off on the right, the yard and the trains ahead of it on the right. */
export const TOWN = { turn: (135 * Math.PI) / 180, from: [285, -215], to: [0, -22] };
/** Where it then is in the world: the town with its works, and the yard with the trains. */
const NEAR = new Box3(new Vector3(30, 0, -400), new Vector3(760, 75, 460)), FAR = new Box3(new Vector3(560, 0, -1950), new Vector3(2250, 60, -380));
/** Can any of it be seen in this frustum? All of it lies on the right of the tower. */
export const inView = (f) => f.intersectsBox(NEAR) || f.intersectsBox(FAR);
const CONC = 0xa39c8e, CONC2 = 0x8a8478, IRON = 0x4a463f, DARK = 0x2c2a26, BRICK = 0x74503f, ROOF = 0x6a665c, PALE = 0xd8d2c4;
/** The building below the raised halls: what shows of it when one looks along the outside wall. Its top stays under the lowest floor slab. */
const mass = () => HALLS.slice(1).flatMap((h) => { const top = h.floor - (h.id === 'records' ? 0.5 : 2.5) /* room for the bays that sink and the shaft of the paternoster */, z = (h.z0 + h.z1) / 2, l = h.z1 - h.z0, P = [[box(h.half * 2 - 0.3, top, l - 0.02, 0, top / 2, z), CONC]]; for (let y = 6; y < top - 3; y += 8) for (const s of [-1, 1]) P.push([box(0.5, 0.5, l, s * h.half, y, z), CONC2]); return P; });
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
/** Room for the headframe of the pit (pithead.js): the roads run between its legs, and nothing is parked on them there. */
const underFrame = (x, z) => Math.abs(x + 37) < 11 && Math.abs(z - 77) < 36;
const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), UP = new Vector3(0, 1, 0);
export class OfficeScene {
  /** shade: shared uniform with the colour of shadows on the ground. */
  constructor(group, { shade = { uShade: { value: new Color() } } } = {}) {
    this.root = new Group(); this.root.name = 'env_office'; group.add(this.root); this.share = -1; this.meshes = []; const r = new RNG(1935), paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: DoubleSide }), sm = shadowMat(shade); this.materials = [paint, sm];
    for (const s of [-1, 1]) { const m = new Mesh(grounds(s), paint); m.name = `env_office_${s < 0 ? 'left' : 'right'}`; m.receiveShadow = true; this.root.add(m); this.meshes.push(m); }
    // Rakes on the sidings, each road a few wagons and a gap.
    const w = { van: [], tank: [], hopper: [], flat: [] }, kinds = ['van', 'van', 'hopper', 'tank', 'van', 'flat', 'hopper'], tint = [0x8f8a7e, 0x7d3a2a, 0x6b6e6a, 0xb5ab95, 0x4e5f63, 0x8a4a30]; OFFICE_ROADS.forEach((s, side) => { if (!s.full) return; for (let i = 0; i < s.n; i++) { let t = r.range(8, 40); while (t < s.len - 40) { const n = r.int(3, 8), k = r.pick(kinds), c = new Color(r.pick(tint)).multiplyScalar(r.range(0.8, 1.2)); for (let j = 0; j < n && t + j * PITCH < s.len - 8; j++) { const [x, z] = onRoad(s, i, t + j * PITCH), into = r.next() < 0.8 ? k : r.pick(kinds); if (!underFrame(x, z)) w[into].push({ x, z, ry: (-s.a * Math.PI) / 180, c, side: side === 1 ? 1 : -1 }); } t += (n * PITCH) / s.full * r.range(0.6, 1.4); } } });
    const geo = { van: [vanFar(), 3.8], tank: [tankFar(), 3.5], hopper: [hopperFar(), 3.4], flat: [flatFar(), 2.7] }; for (const k in w) for (const s of [-1, 1]) { const L = w[k].filter((o) => o.side === s); this.add(`${k}_${s}`, geo[k][0], paint, L); this.add(`${k}_shadow_${s}`, slabOf(geo[k][1]), sm, L, true); }
    const ps = [], py = []; for (const [b, ts] of [[1, 6], [2, 8]]) { const s = OFFICE_ROADS[b]; for (let i = 0; i < ts; i++) { const [x, z] = onRoad(s, 1, 24 + i * 52, 2.8); ps.push({ x, z, ry: (-s.a * Math.PI) / 180 }); } } const out = OFFICE_ROADS[3]; for (let i = 0; i < 6; i++) { const [x, z] = onRoad(out, 0, 60 + i * 130, 26); py.push({ x, z, ry: (-out.a * Math.PI) / 180 }); }
    this.add('post', post(), paint, ps); this.add('pylon', pylon(true), getMaterial('M_steel'), py); this.add('watertower', waterTower(), paint, [{ x: -112, z: -118, ry: 0 }, { x: 128, z: 26, ry: 1 }]);
    const S = mergeGeometries([[-92, 30, 17, 7.5, 98], [-40, -196, 10, 16, 13], [74, 48, 21, 8.5, 31], [-128, -30, 18, 8, 18], [-150, -8, 23, 10, 23], [-112, -118, 9, 27, 9], [128, 26, 9, 27, 9]].map(([x, z, a, h, b]) => box(a, h, b, x, h / 2, z))); this.add('shadow', S, sm, [{ x: 0, z: 0 }], true); this.show(0);
  }
  add(name, geo, mat, items, flat = false) { if (!items.length) return; const m = new InstancedMesh(geo, mat, items.length); m.name = `env_office_${name}`; m.castShadow = false; m.receiveShadow = !flat; if (flat) { m.renderOrder = 5; m.frustumCulled = false; } items.forEach((o, i) => { m.setMatrixAt(i, _m.compose(_p.set(o.x, 0, o.z), _q.setFromAxisAngle(UP, o.ry ?? 0), _s.set(1, 1, 1))); if (o.c && !flat) m.setColorAt(i, o.c); }); m.computeBoundingSphere(); this.root.add(m); this.meshes.push(m); }
  /** With the headframe in the picture (and the tower in front of them) the goods on the right, the pylons and the signal posts are left out. */
  fromBelow(k) { const off = k > 1; if (off === !!this.off) return; this.off = off; for (const m of this.meshes) if (/_1$|_pylon$|_post$/.test(m.name)) m.visible = !off; }
  dim(k) { this.materials[0].color.setScalar(k); }
  /** From the airship: no shadows on the ground, which nobody makes out from up there. */
  fromAbove(on) { if (on === !!this.high) return; this.high = on; for (const m of this.meshes) if (/shadow/.test(m.name)) m.visible = !on && !(this.off && /_1$/.test(m.name)); }
  /** Share of it, 0..1: it rises out of the ground. */
  show(share) { if (share === this.share) return; this.share = share; this.root.visible = share > 0.001; this.root.scale.y = Math.max(share, 1e-4); this.root.updateMatrixWorld(true); }
}

// ── The tower itself from outside: convoy/office_tower.glb, made by tools/blender/office/tower.py from the layout of the halls. `near` for whoever stands before it (src/mission/facade.js), `far` for the horizon
// of Basin Nine (town.js). One mesh, one material: masks.a says what a face is made of, masks.r is ambient occlusion, masks.g where the rain runs down, masks.b a tint for every casting.
const TOWER = 'convoy/office_tower';
/** What a face can be made of, in the order of FIN in tower.py: colour, roughness, metalness, glow, how much of a wall it is (board marks, stains). */
export const TOWER_FINISH = [
  [0x7a746a, 0.92, 0, 0, 1], [0x928b7e, 0.9, 0, 0, 0.75], [0x4c473f, 0.94, 0, 0, 0.6], [0x10181d, 0.1, 0, 0, 0], [0x3a2c1f, 0.45, 0.7, 0, 0], [0xb0823c, 0.36, 1, 0, 0], [0xe0ae52, 0.3, 1, 0, 0], [0x33312e, 0.6, 0.5, 0, 0], [0x87898a, 0.55, 0.5, 0, 0], [0x7d2a1c, 0.75, 0, 0, 0],
  [0xe6dfca, 0.6, 0, 0, 0], [0x121110, 0.6, 0, 0, 0], [0x1a35ff, 0.3, 0, 5, 0], [0x121110, 0.6, 0, 0, 0], [0x121110, 0.6, 0, 0, 0], [0x6b655b, 0.96, 0, 0, 0.4], [0x4f3c2b, 0.9, 0, 0, 0], [0xd2cbbb, 0.7, 0, 0, 0], [0x8f8778, 0.93, 0, 0, 0.6], [0x6b4722, 0.35, 0, 0.35, 0], [0x6d7473, 0.6, 0.3, 0, 0],
];
const HOUR = 13, MINUTE = 14, BUCKET = 20;
/** Middle of the four clocks (y, z), and how fast the buckets go and how far one is from the next (m/s, m): tower.py. */ const CLOCKS = [77.5, -84], ROPE = [3, 12];
const swap = (s, a, b) => { if (!s.includes(a)) console.warn('[office] three.js changed:', a); return s.replace(a, b); };
function towerMaterial() {
  const m = new MeshStandardMaterial(), c = new Color(), u = (m.uniforms_ = { uFin: { value: TOWER_FINISH.map(([k, r]) => { c.set(k); return new Vector4(c.r, c.g, c.b, r); }) }, uFin2: { value: TOWER_FINISH.map(([, , a, g, b]) => new Vector3(a, g, b)) }, /** Angles of the hands, clockwise from twelve. */ uHands: { value: new Vector2() }, uT: { value: 0 }, /** Less light than on whoever looks at it: from the airship. */ uDim: { value: 1 }, tBoard: { value: sharedTexture('../models/convoy/office_board_a', true) }, tBoardN: { value: sharedTexture('../models/convoy/office_board_nr') } });
  m.name = 'office_tower'; m.customProgramCacheKey = () => 'office_tower'; const n = TOWER_FINISH.length; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 masks; uniform vec2 uHands; uniform float uT; varying vec3 vMask, vAt, vFace; flat varying int vFin;'), '#include <begin_vertex>', /* glsl */`#include <begin_vertex>
	vFin = int(masks.a * 255.0 + 0.5); vMask = masks.rgb; vFace = normal;
	if (vFin == ${HOUR} || vFin == ${MINUTE}) { vec3 q = transformed - vec3(0.0, ${CLOCKS[0].toFixed(1)}, ${CLOCKS[1].toFixed(1)}), n = abs(q.x) > abs(q.z) ? vec3(sign(q.x), 0.0, 0.0) : vec3(0.0, 0.0, sign(q.z)), r = vec3(n.z, 0.0, -n.x); float a = vFin == ${HOUR} ? uHands.x : uHands.y, w = dot(q, r), h = q.y; transformed = vec3(0.0, ${CLOCKS[0].toFixed(1)}, ${CLOCKS[1].toFixed(1)}) + n * dot(q, n) + (vec3(0.0, 1.0, 0.0) * cos(a) + r * sin(a)) * h + (r * cos(a) - vec3(0.0, 1.0, 0.0) * sin(a)) * w; }
	if (vFin == ${BUCKET}) transformed.x += mod(uT * ${ROPE[0].toFixed(1)}, ${ROPE[1].toFixed(1)});
	vAt = transformed;`);
    s.fragmentShader = swap(swap(swap(swap(swap(swap(swap(s.fragmentShader, '#include <common>', `#include <common>\nuniform vec4 uFin[${n}]; uniform vec3 uFin2[${n}]; uniform float uDim; uniform sampler2D tBoard, tBoardN; uniform mat3 normalMatrix; varying vec3 vMask, vAt, vFace; flat varying int vFin; vec2 wallN = vec2(0.0); vec3 wallA; float fWall = 0.0, fRough = 1.0;`), '#include <map_fragment>', /* glsl */`{
	vec4 F = uFin[vFin]; fWall = uFin2[vFin].z; fRough = F.a; vec3 A = abs(vFace), c = F.rgb * mix(0.9, 1.1, vMask.b); wallA = A;
	if (fWall > 0.0) {
		vec2 q = A.y > 0.7 ? vAt.xz : A.x > A.z ? vAt.zy : vAt.xy; vec3 fine = texture2D(tBoard, q / 3.2).rgb, big = texture2D(tBoard, q.yx / vec2(61.0, 47.0) + 0.37).rgb; vec4 N = texture2D(tBoardN, q / 3.2); wallN = (N.xy * 2.0 - 1.0) * fWall;
		c *= mix(vec3(1.0), fine * fine * 7.6, 0.6 * fWall) * mix(vec3(1.0), big * big * 7.6, 0.5 * fWall);
		if (A.y < 0.7) { // poured three metres at a time, and every pour came out a little different; rain has been running down it from every ledge since
			float lift = q.y / 3.0, i = floor(lift + 0.5), w = fwidth(lift) + 0.012, run = texture2D(tBoard, vec2(q.x / 5.3, q.y / 90.0)).g, run2 = texture2D(tBoard, vec2(q.x / 1.7 + 0.4, q.y / 40.0)).g; c *= 1.0 + 0.10 * (fract(sin(floor(lift) * 91.7) * 437.5) - 0.5); c *= 1.0 - 0.35 * fWall * smoothstep(w, 0.0, abs(lift - i)) * min(1.0, 0.03 / w);
			float s = vMask.g * smoothstep(0.32, 0.12, run * run2) + 0.5 * (1.0 - vMask.r) * fWall; c *= mix(vec3(1.0), vec3(0.52, 0.49, 0.45), clamp(s, 0.0, 1.0) * fWall); c *= mix(0.86, 1.0, smoothstep(0.0, 7.0, vAt.y)); }
	}
	diffuseColor.rgb = c * uDim; }`), '#include <roughnessmap_fragment>', 'float roughnessFactor = fRough;'), '#include <metalnessmap_fragment>', 'float metalnessFactor = uFin2[vFin].x;'), '#include <normal_fragment_maps>', /* glsl */`{
	vec3 T = wallA.x > wallA.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), B = wallA.y > 0.7 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0); vec2 k = wallN * 0.8;
	if (vFin == 3) k = (fract(vMask.b * vec2(7.13, 3.71)) - 0.5) * vec2(0.035, 0.05); // old panes, each in its own plane
	normal = normalize(normal + normalMatrix * (T * k.x + B * k.y)); }`), '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uFin[vFin].rgb * uFin2[vFin].y;'), '#include <aomap_fragment>', /* glsl */`{ float o = mix(1.0, vMask.r, 0.92); reflectedLight.indirectDiffuse *= o; reflectedLight.indirectSpecular *= o; }`); }; return m;
}
let loading = null, parts = null;
/** Fetch the model, once for everybody. Resolves to null if it is not there. reader: name -> ArrayBuffer, for tests. */
export function loadTower(reader = null) {
  if (loading) return loading; const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); return (loading = (reader ? reader(`models/${TOWER}.glb`).then((b) => loader.parseAsync(b, '')) : loader.loadAsync(`assets/models/${TOWER}.glb`)).then((g) => {
    parts = {}; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (!o.isMesh) return; const q = o.geometry, k = /^(near|far)/.exec(o.name)?.[1]; if (!k) return; const p = q.attributes.position, a = new Float32Array(p.count * 3); /* in metres: the shader reads them */ for (let i = 0; i < p.count; i++) _p.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(a, i * 3); q.setAttribute('position', new BufferAttribute(a, 3)); q.setAttribute('masks', q.attributes.color); q.deleteAttribute('color'); q.computeBoundingBox(); q.computeBoundingSphere(); parts[k] = q; }); return parts;
  }).catch((e) => { console.warn('[office] no tower:', e.message ?? e); return null; }));
}
/** The tower as a mesh in the metres of its halls, or null before loadTower() is through. kind: 'near' | 'far'. set(minutes, seconds): the time on its clocks (after midnight), and of its buckets. */
export function towerMesh(kind) {
  if (!parts?.[kind]) return null; const mat = towerMaterial(), u = mat.uniforms_, m = new Mesh(parts[kind], mat); m.name = `env_office_tower_${kind}`; m.receiveShadow = true; m.castShadow = kind === 'near';
  m.set = (minutes, seconds = 0) => { u.uHands.value.set((minutes / 720) * Math.PI * 2, (minutes / 60) * Math.PI * 2); u.uT.value = seconds % 7200; }; return m;
}
