// The hill of the minster (part eleven) and the still water of the ending. The sections stand where part ten's works stand, on a hill of trodden clay and salt behind Basin Nine: the flats, the town, the tower, the headframe and the airship all lie HILL metres lower (index.js puts them there), and the flats are going under. The works lie on the horizon in the west, against the slit of light.
// Outside the churchyard: the path down to the street, headstones and iron crosses that did not fit inside, tufts of dead grass. What is inside the footprint of a section, walls included, is the section's. World coordinates; the top of the hill is just under the floors.
// Built when part eleven is (index.js, part11()), never at the start. No models and no pictures of its own.
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { CARS11, KD, TD } from '../world/layout.js'; import { RNG, clamp01, lerp, smoothstep } from '../core/math.js'; import { crustUniforms } from '../render/crust.js'; import { rimeUniforms } from '../render/rime.js'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, coloured, cyl, pylon } from './shapes.js'; import { WRECK10 } from './flats.js';

/** How far below the floors the flats lie. */ export const HILL = 8;
/** World y of the water on the flats of the ending, a hand over the ground, and of what stands in the street. */ export const WATER = { flats: 0.13, street: TD + 0.06 };
/** The sections, world metres: [x0, z0, x1, z1], from the churchyard to the crossing. */
export const FOOT11 = CARS11.map((c) => [c.at[0] - c.size[0] / 2, c.at[2] - c.size[2] / 2, c.at[0] + c.size[0] / 2, c.at[2] + c.size[2] / 2]);
const FLOOR = KD, Z1 = Math.max(...FOOT11.map((q) => q[3])), Z0 = Math.min(...FOOT11.map((q) => q[1]));
/** Metres to the nearest section. */ export const toMinster = (x, z) => Math.min(...FOOT11.map(([x0, z0, x1, z1]) => Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0))));
const fr = (v) => v - Math.floor(v), hash = (x, z) => fr(Math.sin(x * 127.1 + z * 311.7) * 43758.5453), noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
/** The path from the lych gate down to the town: its middle at z. It bends, or one would see all the way down it. */ export const pathAt = (z) => { const t = clamp01((z - Z1) / 130); return 9 * Math.sin(t * 5.2) * smoothstep(0, 0.35, t) + 10 * t; };
/** World height of the hill at a place outside the sections. */
export function hillAt(x, z) {
  const d = toMinster(x, z), wide = 74 + 22 * noise(x / 60 + 9, z / 60), t = smoothstep(9, wide, d), road = z > Z1 ? smoothstep(6, 2, Math.abs(x - pathAt(z))) : 0; let y = lerp(FLOOR - 0.05, -HILL - 0.5, t); const lump = (noise(x / 9, z / 9) - 0.5) * 1.1 + (noise(x / 27 + 4, z / 27) - 0.5) * 2.2; y += lump * smoothstep(1.5, 16, d) * (1 - 0.8 * road) * (1 - smoothstep(0.9, 1, t)); return Math.min(y, FLOOR - 0.05 + 1.4 * smoothstep(3, 20, d)) - 0.10 * road;
}

/** Clay and crust, with the rain on them. A plain standard material; the pattern is worked out from world metres. */
function soil() {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }); m.name = 'env_minster_soil'; m.customProgramCacheKey = () => 'minster_soil'; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tFrost: rimeUniforms.tFrost, uRain: crustUniforms.uRain }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSoil;').replace('#include <project_vertex>', '#include <project_vertex>\nvSoil = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSoil; uniform sampler2D tFrost; uniform float uRain;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 p = vSoil.xz; float px = length(fwidth(p)), a = texture2D(tFrost, mat2(0.8, 0.6, -0.6, 0.8) * p / 47.0).g, b = texture2D(tFrost, mat2(0.28, 0.96, -0.96, 0.28) * p / 13.3 + 0.3).g, c = texture2D(tFrost, p / 0.74 + 0.6).g, near = 1.0 - smoothstep(0.02, 0.12, px), n = a * 0.52 + b * 0.36 + mix(0.5, c, near) * 0.12; vec2 g = vec2(texture2D(tFrost, p / 0.74 + 0.6 + vec2(0.015, 0.0)).g - c, texture2D(tFrost, p / 0.74 + 0.6 + vec2(0.0, 0.015)).g - c) * near;
        float crust = smoothstep(0.55, 0.98, n + diffuseColor.r * 0.45 - 0.08); diffuseColor.rgb = mix(diffuseColor.rgb * (0.70 + 0.35 * b + 0.25 * c), vec3(0.60, 0.585, 0.55) * (0.8 + 0.3 * c), crust * 0.62);
        float up = smoothstep(0.80, 0.98, inverseTransformDirection(normal, viewMatrix).y), pool = uRain * up * smoothstep(0.40, 0.26, a * 0.5 + b * 0.35 + 0.12); diffuseColor.rgb *= 1.0 - uRain * (0.36 + 0.30 * pool); roughnessFactor = mix(roughnessFactor, mix(0.50, 0.08, pool), uRain); normal = normalize(normal - (viewMatrix * vec4(g.x, 0.0, g.y, 0.0)).xyz * 1.5 * (1.0 - pool)); }`);
  }; return m;
}
/** The hill as one sheet, its lines laid along the walls of the sections so that it meets them exactly; nothing under their floors, where the crypt is. */
export function hill() {
  const lines = (edges, lo, hi) => { const out = [...new Set(edges)].sort((a, b) => a - b), a = out[0], b = out.at(-1), all = []; for (let i = 0; i + 1 < out.length; i++) { const n = Math.max(1, Math.round((out[i + 1] - out[i]) / 5)); for (let k = 0; k < n; k++) all.push(lerp(out[i], out[i + 1], k / n)); } all.push(b); for (let d = 1.6, v = b + 1.6; v < hi + 6; d = Math.min(d * 1.16, 6.5), v += d) all.push(v); for (let d = 1.6, v = a - 1.6; v > lo - 6; d = Math.min(d * 1.16, 6.5), v -= d) all.unshift(v); return all; };
  const X = lines(FOOT11.flatMap((q) => [q[0], q[2]]), -140, 140), Z = lines(FOOT11.flatMap((q) => [q[1], q[3]]), Z0 - 112, Z1 + 112), P = [], C = [], I = [], clay = new Color(0x695d50), pale = new Color(0x9c9485), grass = new Color(0x57553f), k = new Color();
  for (const z of Z) for (const x of X) { const y = hillAt(x, z), road = z > Z1 ? smoothstep(3.4, 1.6, Math.abs(x - pathAt(z))) : 0, n = noise(x / 13 + 2, z / 13); P.push(x, y, z); k.copy(clay).lerp(grass, smoothstep(0.45, 0.75, n)).lerp(pale, Math.max(road, 0.5 * smoothstep(-HILL + 1.5, -HILL, y))); C.push(k.r, k.g, k.b); }
  const w = X.length, inside = (x, z) => FOOT11.some(([a, b, c, d]) => x > a && x < c && z > b && z < d); for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i + 1 < w; i++) { if (inside((X[i] + X[i + 1]) / 2, (Z[j] + Z[j + 1]) / 2)) continue; const a = j * w + i, b = a + 1, c = a + w, d = c + 1; I.push(a, c, b, b, c, d); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(C), 3)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

const IRON = 0x23211f, RUST = 0x4a2c1d, OAK = 0x3a3026, GRANITE = 0x35373a;
/** A headstone: a slab with a round head, on a foot. Unit: metres. */
export const headstone = () => { const h = new CylinderGeometry(0.34, 0.34, 0.16, 14, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI).translate(0, 0.74, 0); h.rotateY(0); const g = mergeGeometries([box(0.68, 0.76, 0.16, 0, 0.38, 0), h.rotateY(Math.PI)].map((q) => { const x = q.index ? q.toNonIndexed() : q; x.deleteAttribute('uv'); return x; })); g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
const cross = () => coloured([[box(0.07, 1.35, 0.05, 0, 0.62, 0), IRON], [box(0.62, 0.07, 0.05, 0, 0.98, 0), IRON], [cyl(0.17, 0.045, 10, 0, 0.98, 0, Math.PI / 2), RUST], [box(0.42, 0.14, 0.30, 0, 0.05, 0), GRANITE]]);
const tuft = () => { const P = [], r = new RNG(5); for (let i = 0; i < 9; i++) { const a = r.range(0, 6.283), h = r.range(0.25, 0.62), l = r.range(0.08, 0.30), x = Math.cos(a) * 0.08, z = Math.sin(a) * 0.08, nx = -Math.sin(a) * 0.022, nz = Math.cos(a) * 0.022; P.push(x - nx, 0, z - nz, x + nx, 0, z + nz, x + Math.cos(a) * l, h, z + Math.sin(a) * l); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); g.computeBoundingSphere(); return coloured([[g, 0x6b6440]]); };
/** The electric works as they stand against the west, from the hill: sawtooth roof, switch wall, stacks, pylons going off. Only the outline matters. */
export const farWorks = () => { const D = 0x2c2d30, P = [[box(64, 9, 30, 0, 4.5, 0), D], [box(26, 7, 44, 48, 3.5, 6), D], [box(18, 13, 14, -44, 6.5, -4), D], [box(120, 2.4, 1, 10, 1.2, 28), 0x3a3834], [cyl(1.5, 34, 8, -58, 17, 6), D], [cyl(1.2, 27, 8, -52, 13.5, 10), D]]; for (let i = 0; i < 6; i++) P.push([box(0.6, 5.2, 30, -27 + i * 11, 10.4, 0, 0, 0, 0.62), D]); return coloured(P); };
const farLine = () => { const p = pylon(true), keep = new BufferGeometry(); keep.setAttribute('position', p.attributes.position); keep.setAttribute('normal', p.attributes.normal); if (p.index) keep.setIndex(p.index); return coloured(Array.from({ length: 7 }, (_, i) => [keep.clone().translate(60 + i * 26, 0, -40 - i * 74), 0x2b2b2d])); };
/** Where they stand: in the west, a little ahead. */ export const WORKS11 = { x: -780, z: -470, yaw: 0.5 };
/** The lych path has a lamp at every bend. */ const LAMPS = [14, 46, 84];

/** What stands about on the hill: [{x, y, z, ry, tilt, s}] by kind, off the path. */
export function graves() {
  const r = new RNG(1111), out = { stone: [], cross: [], tuft: [] }, ok = (x, z, m) => toMinster(x, z) > m && !(z > Z1 && Math.abs(x - pathAt(z)) < 3.2);
  for (const s of [-1, 1]) for (let row = 0; row < 7; row++) for (let i = 0; i < 12; i++) { const x = s * (31 + row * 4.4) + r.range(-0.7, 0.7), z = Z1 + 12 - i * 5.6 + r.range(-0.9, 0.9); if (r.next() < 0.22 + row * 0.07 || !ok(x, z, 3)) continue; const o = { x, z, y: hillAt(x, z) - 0.08, ry: Math.PI / 2 + r.range(-0.25, 0.25), tilt: r.range(-0.16, 0.16), s: r.range(0.85, 1.35), n: r.next() }; out[r.next() < 0.62 ? 'stone' : 'cross'].push(o); }
  for (let i = 0; i < 900; i++) { const a = r.range(0, 6.283), d = r.range(2, 66), x = Math.cos(a) * (28 + d), z = lerp(Z0, Z1, r.next()) + Math.sin(a) * d * 1.6; if (ok(x, z, 1.2) && noise(x / 13 + 2, z / 13) > 0.42) out.tuft.push({ x, z, y: hillAt(x, z) - 0.03, ry: a, tilt: 0, s: r.range(0.7, 1.7) }); } return out;
}

const _m = new Matrix4(), _q = new Quaternion(), _r = new Quaternion(), _p = new Vector3(), _s = new Vector3(), UP = new Vector3(0, 1, 0), FWD = new Vector3(0, 0, 1);
export class MinsterScene {
  /** render: ctx.render, for stone and water. */
  constructor(group, { render, plain }) {
    this.root = new Group(); this.root.name = 'env_minster'; this.root.visible = false; group.add(this.root); this.share = -1; this.lamps = [];
    const add = (n, g, m, shadow = true) => { const q = new Mesh(g, m); q.name = `env_minster_${n}`; q.receiveShadow = shadow; q.castShadow = false; this.root.add(q); return q; }, many = (n, g, m, L) => { const q = new InstancedMesh(g, m, L.length); q.name = `env_minster_${n}`; q.receiveShadow = q.castShadow = true; L.forEach((o, i) => q.setMatrixAt(i, _m.compose(_p.set(o.x, o.y, o.z), _q.setFromAxisAngle(UP, o.ry).multiply(_r.setFromAxisAngle(FWD, o.tilt)), _s.setScalar(o.s)))); q.computeBoundingSphere(); this.root.add(q); return q; };
    {
      this.hill = add('hill', hill(), soil()); this.hill.castShadow = true; const G = graves(), stone = render.saltstone.material(); this.stones = many('headstones', headstone(), stone, G.stone); this.stones.geometry.setAttribute('melt', new InstancedBufferAttribute(new Float32Array(G.stone.flatMap((o) => [0.18 + 0.40 * o.n, 0.25, 0, o.n])), 4)); this.stones.geometry.setAttribute('masks', new BufferAttribute(new Float32Array(this.stones.geometry.attributes.position.count * 4).map((_, i) => [1, 0.15, 0.55, 0][i % 4]), 4));
      many('crosses', cross(), plain, G.cross); this.tufts = many('tufts', tuft(), plain, G.tuft); this.tufts.castShadow = false;
      const posts = [], z0 = Z1; for (const d of LAMPS) { const z = z0 + d, x = pathAt(z) + 2.3, y = hillAt(x, z); posts.push([box(0.16, 3.0, 0.16, x, y + 1.5, z), OAK], [box(0.7, 0.10, 0.10, x - 0.3, y + 2.9, z), OAK], [box(0.40, 0.06, 0.40, x - 0.55, y + 2.80, z), IRON]); this.lamps.push({ pos: new Vector3(x - 0.55, y + 2.55, z), color: new Color(1, 0.76, 0.47), power: 1 }); } add('posts', coloured(posts), plain).castShadow = true;
      this.glass = add('lamps', mergeGeometries(this.lamps.map((l) => box(0.20, 0.30, 0.20, l.pos.x, l.pos.y, l.pos.z))), new MeshStandardMaterial({ color: 0x080605, emissive: new Color(1, 0.62, 0.28), emissiveIntensity: 6 }), false);
    }
    const far = add('works', mergeGeometries([farWorks(), farLine()]), plain, false); far.position.set(WORKS11.x, -HILL, WORKS11.z); far.rotation.y = WORKS11.yaw;
    /** The airship, WRECK10 lower. */ this.wreck = null;
  }
  /** Scene of convoy/ship_far.glb, a copy of its own. */
  use(scene) { const s = scene?.getObjectByName('settled'); if (!s || this.wreck) return; const g = new Group(); g.name = 'env_minster_wreck'; g.add(s); s.traverse((o) => { o.visible = !/decal/.test(o.material?.name ?? ''); if (o.isMesh) { o.castShadow = false; o.frustumCulled = true; } }); g.position.set(WRECK10.x, -HILL - 0.4, WRECK10.z); g.rotation.y = WRECK10.yaw; this.wreck = g; this.root.add(g); g.updateMatrixWorld(true); }
  show(share) { if (share === this.share) return; this.share = share; this.root.visible = share > 0.001; }
}

/** Water to the horizon round whoever looks: finer close by, in one draw. */
export class Flood {
  constructor(group, render) {
    const seg = 48, R = [3, 9, 24, 60, 150, 400, 1100, 3000, 5900], P = [0, 0, 0], I = []; for (const r of R) for (let i = 0; i < seg; i++) P.push(Math.cos((i / seg) * 2 * Math.PI) * r, 0, Math.sin((i / seg) * 2 * Math.PI) * r); for (let i = 0; i < seg; i++) I.push(0, 1 + ((i + 1) % seg), 1 + i); for (let k = 0; k + 1 < R.length; k++) for (let i = 0; i < seg; i++) { const a = 1 + k * seg + i, b = 1 + k * seg + ((i + 1) % seg); I.push(a, b, a + seg, b, b + seg, a + seg); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); this.mesh = new Mesh(g, render.mirror.material({ kind: 'sheet', own: true })); this.mesh.name = 'env_flood'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 898; /* before the ground, which it covers */ group.add(this.mesh);
  }
  /** amount 0..1 of the flats, y: its level. */
  update(eye, amount, y) { this.mesh.visible = amount > 0.004; if (!this.mesh.visible) return; this.mesh.material.userData.flood.value = amount; this.mesh.position.set(eye.x, y, eye.z); }
}
