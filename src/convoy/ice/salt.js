// Rock salt as one sees it: the load falling out of a hopper, the grains that lie where it was gritted, the film of it on glaze (on a sheet the ice's own shader has it: attribute `ice`.z), and heaps on plain ground. It only looks.
import { CircleGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, Vector2, Vector3 } from 'three'; import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, clamp01, smoothstep } from '../../core/math.js'; import { HOPPER } from '../../world/layout.js';
export const GRAINS = 230 /* a patch */, LUMPS = 420 /* a load */; const MAX = 3600, AIR = 0.42 /* s a lump falls */, POUR = 0.2 /* s until the hopper is empty */, STAY = 0.8, MOUNDS = 2;
const hash = (n) => { const s = Math.sin(n * 91.17 + 12.9) * 43758.5453; return s - Math.floor(s); };
const TINT = [0xc9a093, 0xb98a7c, 0xa8776a, 0xd6bcb0, 0x94675b].map((c) => new Color(c));
/** A lump: a ball of ice crystals knocked out of shape. */
const lump = (r, detail, rough, sy = 1) => { const g = new IcosahedronGeometry(r, detail), p = g.attributes.position, v = new Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + rough * (hash(Math.round(v.x * 91 / r) + Math.round(v.y * 57 / r) * 3 + Math.round(v.z * 73 / r) * 7) - 0.5); p.setXYZ(i, v.x * k, v.y * k * sy, v.z * k); } g.computeVertexNormals(); return g; };

/** A heap 1.1 m high as the collider has it, slumped at the foot. */ const mound = () => { let g = new IcosahedronGeometry(1, 5); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, v = new Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 0.5 * Math.sin(v.x * 7 + v.z * 5) * Math.sin(v.z * 8 - v.x * 3) + 0.5 * hash(i), r = Math.hypot(v.x, v.z), h = Math.max(0, v.y); p.setXYZ(i, v.x * (1.42 + 0.05 * n), h > 0 ? 1.1 * (1 - r) ** 0.85 + 0.06 * n * (1 - r) : -0.1, v.z * (1.42 + 0.05 * n)); } g.computeVertexNormals(); return g; };

export class Salt {
  constructor(ctx, ice) {
    this.ctx = ctx; this.ice = ice; this.loads = []; this.key = null; this.was = new Map(ice.hoppers.list.map((h) => [h, h.state])); this.root = new Object3D(); this.root.name = 'ice_salt'; ctx.scene.add(this.root);
    const mat = (this.mat = new MeshStandardMaterial({ name: 'M_rocksalt', color: 0xffffff, roughness: 0.9, flatShading: true })), m = (this.mesh = new InstancedMesh(lump(1, 0, 0.5), mat, MAX)); m.instanceMatrix.setUsage(DynamicDrawUsage); m.instanceColor = new InstancedBufferAttribute(new Float32Array(MAX * 3), 3); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.name = 'salt_grains'; this.root.add(m);
    /* sixty-four ways for a lump to lie */ const o = new Object3D(); this.poses = Array.from({ length: 64 }, (_, i) => { o.rotation.set(hash(i) * TAU, hash(i + 70) * TAU, hash(i + 140) * TAU); o.scale.set(1, 0.65 + 0.35 * hash(i + 210), 0.75 + 0.25 * hash(i + 280)); o.updateMatrix(); return new Matrix4().copy(o.matrix).elements; });
    const heap = new MeshStandardMaterial({ name: 'M_salt_heap', color: 0xbd9486, roughness: 0.95 }); /* what pours, between the lumps */ this.bodies = Array.from({ length: 4 }, () => { const b = new Mesh(POUR_SHAPE, pourMaterial()); b.visible = false; b.castShadow = false; this.root.add(b); return b; });
    this.films = Array.from({ length: 8 }, () => { const f = new Mesh(FILM, filmMaterial()); f.rotation.x = -Math.PI / 2; f.visible = false; f.receiveShadow = true; this.root.add(f); return f; });
    const g = mound(); this.mounds = Array.from({ length: MOUNDS }, () => { const d = new Mesh(g, heap); d.visible = false; d.castShadow = d.receiveShadow = true; this.root.add(d); return d; });
  }
  /** One lump at a point of the world. */
  _one(n, x, y, z, size, seed) { if (n >= MAX || size <= 0.001) return n; const A = this.mesh.instanceMatrix.array, e = this.poses[seed & 63], o = n * 16, c = TINT[seed % 5]; for (let i = 0; i < 12; i++) A[o + i] = e[i] * size; A[o + 12] = x; A[o + 13] = y; A[o + 14] = z; A[o + 15] = 1; this.mesh.instanceColor.setXYZ(n, c.r, c.g, c.b); return n + 1; }

  update(dt) {
    const { ice } = this; for (const h of ice.hoppers.list) { const was = this.was.get(h); this.was.set(h, h.state); if (h.state === 'falling' && was !== 'falling') this.loads.push({ P: h.P, x: h.fall[0], z: h.fall[1], r: h.fall[2], top: h.def.y, y: h.y, t: HOPPER.fall - h.t, seed: Math.round(hash(h.s + this.loads.length + h.def.y) * 999) }); }
    for (let i = this.loads.length - 1; i >= 0; i--) { const l = this.loads[i]; l.t += dt; if (l.t > AIR + POUR + STAY + 0.5) this.loads.splice(i, 1); }
    let key = this.loads.length ? null : 0; for (const g of ice.sheets.patches) key = key === null || g.span - g.t < 0.5 || g.t < 2 ? null : (key * 31 + Math.round((g.x * 7 + g.z) * 100) + 9000) % 1e9; if (key === null || key !== this.key) { this.key = key; this._write(); }
    this._heaps();
  }
  _write() {
    let n = 0, f = 0; for (const b of this.bodies) b.visible = false; this.loads.forEach((l, i) => { n = this._load(l, n, this.bodies[i]); });
    for (const g of this.ice.sheets.patches) {
      const P = this.ctx.convoy.get(g.platform), on = smoothstep(0, 0.35, g.span - g.t) * smoothstep(0, 2, g.t), [X, Y, Z] = P.toWorld(_p.set(g.x, g.y, g.z)).toArray(), s0 = Math.round(Math.abs(g.x * 13 + g.z * 29)); for (let i = 0; i < GRAINS; i++) { const u = hash(s0 + i), a = hash(s0 + i + 400) * TAU, r = g.r * u ** 0.62 * 1.04, size = (0.012 + 0.03 * hash(s0 + i + 800) ** 3) * on; n = this._one(n, X + Math.cos(a) * r, Y + size * 0.4, Z + Math.sin(a) * r, size, s0 + i); }
      if (g.sheet) continue; const m = this.films[f++]; if (!m) continue; m.visible = true; m.position.set(X, Y + 0.008, Z); m.scale.setScalar(g.r * 1.15); m.material.opacity = on;
    }
    for (; f < this.films.length; f++) this.films[f].visible = false; const m = this.mesh; m.count = n; m.visible = n > 0; if (n) for (const a of [m.instanceMatrix, m.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
  /** It leaves the door in a fifth of a second, hits, hops outwards, lies, and is gone into whatever it has made. */
  _load(l, n, body) {
    const [X, , Z] = l.P.toWorld(_p.set(l.x, 0, l.z)).toArray(), base = l.P.position.y, top = base + l.top, floor = base + l.y, H = top - floor;
    for (let i = 0; i < LUMPS; i++) {
      const s = l.seed + i * 3, d = POUR * hash(s), u = (l.t - d) / AIR; if (u <= 0) continue; const a = hash(s + 1) * TAU, r0 = 0.42 * Math.sqrt(hash(s + 2)), r1 = l.r * (0.15 + 0.85 * hash(s + 3) ** 0.7), big = 0.022 + 0.075 * hash(s + 4) ** 4; let r = r0 * (1 + 0.5 * Math.min(1, u)), y = top - H * u * u, size = big;
      if (u >= 1) { const q = clamp01((l.t - d - AIR) / 0.28); r = r + (r1 - r) * (1 - (1 - q) ** 2); y = floor + big * 0.4 + 0.5 * hash(s + 5) * 4 * q * (1 - q); size *= 1 - smoothstep(STAY, STAY + 0.3, l.t - d - AIR); } n = this._one(n, X + Math.cos(a) * r, y, Z + Math.sin(a) * r, size, s);
    }
    if (body) { /* from the door to the head of the fall; then its tail follows it down */ const y = (t) => top - H * clamp01(t / AIR) ** 2, head = y(l.t), tail = Math.min(top, y(l.t - POUR) + 0.1); body.visible = tail - head > 0.05; body.position.set(X, head, Z); body.scale.set(1 + 0.35 * clamp01(l.t / AIR), Math.max(0.05, tail - head), 1 + 0.35 * clamp01(l.t / AIR)); body.rotation.y = l.seed; body.material.uniforms_.uPour.value.set(l.t, tail - head); }
    return n;
  }
  _heaps() { const L = this.ice.hoppers.heaps.list; this.mounds.forEach((d, i) => { const h = L[i]; d.visible = !!h; if (h) h.P.toWorld(d.position.copy(h.collider.center)).y -= h.collider.half.y; }); }
  hide() { this.reset(); }
  reset() { this.loads.length = 0; this.key = null; for (const h of this.ice.hoppers.list) this.was.set(h, h.state); this.mesh.count = 0; this.mesh.visible = false; for (const m of [...this.bodies, ...this.films, ...this.mounds]) m.visible = false; }
}
const _p = new Vector3(), FILM = new CircleGeometry(1, 32);
/** Crushed salt trodden into glaze: thick in the middle, ragged at the hem. */
function filmMaterial() {
  const m = new MeshStandardMaterial({ name: 'M_grit_film', color: 0xa57c70, roughness: 0.95, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGrit; varying vec2 vGritW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrit = position.xy; vGritW = (modelMatrix * vec4(position, 1.0)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vGrit; varying vec2 vGritW; float gh(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `float gg = 0.45 * gn(vGritW * 3.0) + 0.3 * gn(vGritW * 11.0) + 0.25 * gn(vGritW * 47.0), hem = 1.0 - smoothstep(0.55, 1.0, length(vGrit) + (gn(vGritW * 2.3) - 0.5) * 0.3); diffuseColor.rgb *= 0.7 + 0.6 * gn(vGritW * 61.0); diffuseColor.a *= smoothstep(0.34, 0.6, gg * 0.75 + hem * 0.42) * smoothstep(0.0, 0.2, hem);`);
  }; m.customProgramCacheKey = () => 'iceGrit'; return m;
}

const POUR_SHAPE = mergeGeometries([0.46, 0.3, 0.14].map((r) => new CylinderGeometry(r, r * 0.9, 1, 14, 6, true).translate(0, 0.5, 0)));
/** Loose salt in the air: three sleeves of grains, streaked by the fall, thinner at the head and the tail. */
function pourMaterial() {
  const m = new MeshStandardMaterial({ name: 'M_pour', color: 0xc9a598, roughness: 0.95, side: DoubleSide }); m.uniforms_ = { uPour: { value: new Vector2(0, 1) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.uniforms_); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPour;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPour = vec3(atan(position.z, position.x) * length(position.xz), position.y, length(position.xz));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec2 uPour; varying vec3 vPour; float ph(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float pn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ph(i), ph(i + vec2(1, 0)), f.x), mix(ph(i + vec2(0, 1)), ph(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q = vec2(vPour.x + vPour.z * 7.0, vPour.y * uPour.y); float g = 0.35 * pn(q * vec2(9.0, 1.6) + 40.0) + 0.35 * pn(q * vec2(34.0, 9.0) + 90.0) + 0.3 * pn(q * vec2(90.0, 40.0) + 7.0), full = smoothstep(0.0, 0.3, vPour.y) * smoothstep(1.0, 0.75, vPour.y); if (g > full * mix(0.74, 0.5, smoothstep(0.14, 0.46, vPour.z))) discard; diffuseColor.rgb *= 0.62 + 0.7 * pn(q * vec2(120.0, 60.0)); }`);
  }; m.customProgramCacheKey = () => 'icePour'; return m;
}
