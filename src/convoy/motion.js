// Things that move in the vertex shader: crawler links running round their loop, and hoses or cables hung between two points.
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, MeshDepthMaterial, Sphere, Vector3 } from 'three';
import { PaletteMaterial, palettize, paletteSlot } from './palette.js';
import { getMaterial } from '../render/materials.js'; import { shadowCaster } from './lod.js';

/** Palette material plus vertex code. pars go to the top, normal/position run after the stock chunks, uv after the wear varyings are set. */
class MotionMaterial extends PaletteMaterial {
  constructor(kind, code, uniforms) { super('M_pal_metal'); this.kind = kind; this.code = code; this.motion = uniforms; }
  onBeforeCompile(s) { super.onBeforeCompile(s); inject(s, this.code, this.motion, true); }
  customProgramCacheKey() { return 'wearPal' + this.kind; }
}
function inject(s, code, uniforms, full) {
  Object.assign(s.uniforms, uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + code.pars).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + code.normal).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + code.position);
  if (full && code.uv) s.vertexShader = s.vertexShader.replace('vWearUv = uv;', 'vWearUv = uv; ' + code.uv);
}
const depthMaterial = (kind, code, uniforms) => { const m = new MeshDepthMaterial(); m.onBeforeCompile = (s) => inject(s, code, uniforms, false); m.customProgramCacheKey = () => 'motionDepth' + kind; return m; };

// ── crawler tracks
const TRACK = {
  pars: `attribute vec4 aSlotA, aSlotB; attribute vec2 aLink; uniform float uTrack, uShift;
    vec3 linkRot(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }`,
  normal: 'objectNormal = linkRot(objectNormal, mix(aSlotA.w, aSlotB.w, uTrack));',
  position: '{ vec4 sl = mix(aSlotA, aSlotB, uTrack); transformed = linkRot(transformed, sl.w) + sl.xyz; }',
  uv: '{ float id = mod(aLink.x - uShift, aLink.y); vWearUv += fract(vec2(id * 0.731, id * 0.417)) * 3.0; }',
};
/** Resample a closed loop [[y,z],...] (listed in the direction the links travel) into n evenly spaced {y,z,a}. */
export function loopSlots(loop, n) {
  const P = loop.length, seg = [], out = []; let L = 0; for (let i = 0; i < P; i++) { const a = loop[i], b = loop[(i + 1) % P], l = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push(l); L += l; }
  const at = (s) => { s = ((s % L) + L) % L; let i = 0; while (i < P - 1 && s > seg[i]) s -= seg[i++]; const a = loop[i], b = loop[(i + 1) % P], t = seg[i] ? s / seg[i] : 0; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  // Link angle: the chord from pin to pin, so links never overlap round the sprockets.
  const pitch = L / n; for (let i = 0; i < n; i++) { const a = at((i - 0.5) * pitch), b = at((i + 0.5) * pitch); out.push({ y: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, a: Math.atan2(b[0] - a[0], -(b[1] - a[1])) }); } return { slots: out, pitch, length: L };
}
/**
 * One draw for all tracks of a vehicle. defs: [{matrix (of the TRACK node relative to root), loop, links}], link: mesh with +Y away from the loop, -Z along travel.
 * Returns {mesh, pitch, advance(metres)}.
 */
export function buildTracks(link, defs) {
  link.updateWorldMatrix(true, true); const meshes = []; link.traverse((o) => o.isMesh && meshes.push(o)); if (!meshes.length || !defs.length) return null; palettize(link);
  const inv = new Matrix4().copy(link.matrixWorld).invert(), A = [], B = [], K = [], v = new Vector3(); let pitch = 0.5;
  for (const d of defs) {
    const loop = []; for (let i = 0; i < d.loop.length; i += 2) loop.push([d.loop[i], d.loop[i + 1]]); const r = loopSlots(loop, d.links); pitch = r.pitch; v.setFromMatrixPosition(d.matrix); const n = r.slots.length;
    r.slots.forEach((s, i) => { const t = r.slots[(i + 1) % n]; let a = t.a; while (a - s.a > Math.PI) a -= Math.PI * 2; while (a - s.a < -Math.PI) a += Math.PI * 2; A.push(v.x, v.y + s.y, v.z + s.z, s.a); B.push(v.x, v.y + t.y, v.z + t.z, a); K.push(i, n); });
  }
  const g = new InstancedBufferGeometry(), src = mergeLink(meshes, inv); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.instanceCount = A.length / 4;
  g.setAttribute('aSlotA', new InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('aSlotB', new InstancedBufferAttribute(new Float32Array(B), 4)); g.setAttribute('aLink', new InstancedBufferAttribute(new Float32Array(K), 2));
  const lo = new Vector3(Infinity, Infinity, Infinity), hi = new Vector3(-Infinity, -Infinity, -Infinity); for (let i = 0; i < A.length; i += 4) { v.set(A[i], A[i + 1], A[i + 2]); lo.min(v); hi.max(v); } g.boundingSphere = new Sphere(lo.clone().add(hi).multiplyScalar(0.5), lo.distanceTo(hi) / 2 + 1.6);
  const uniforms = { uTrack: { value: 0 }, uShift: { value: 0 } }, mat = new MotionMaterial('Track', TRACK, uniforms), mesh = new Mesh(g, mat); mesh.name = 'tracks'; mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = depthMaterial('Track', TRACK, uniforms); let travelled = 0;
  let far = null, isFar = false; return { mesh, pitch, count: g.instanceCount, link: { pos: src.attributes.position.array, uv: src.attributes.uv.array, masks: src.attributes.masks.array, joints: null, index: src.index.array },
    /** Simplified link (index buffer) for distance and for shadows. */
    setFarLink(index) { const make = (keys) => { const f = new InstancedBufferGeometry(); for (const k of keys) f.setAttribute(k, g.attributes[k]); f.setIndex(new BufferAttribute(index, 1)); f.instanceCount = g.instanceCount; f.boundingSphere = g.boundingSphere; return f; }; far = make(Object.keys(g.attributes)); const sh = shadowCaster(make(['position', 'aSlotA', 'aSlotB', 'aLink'])); sh.customDepthMaterial = mesh.customDepthMaterial; mesh.castShadow = false; mesh.add(sh); }, setFar(on) { if (on === isFar || !far) return; isFar = on; mesh.geometry = on ? far : g; }, advance(m) { travelled += m; const k = travelled / pitch, n = Math.floor(k); uniforms.uTrack.value = k - n; uniforms.uShift.value = ((n % 5040) + 5040) % 5040; } };
}
/** Bake the link's meshes into one geometry in the link node's own space. */
function mergeLink(meshes, inv) {
  let nv = 0, ni = 0; for (const m of meshes) { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; } const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), mk = new Uint8Array(nv * 4), idx = new Uint16Array(ni), v = new Vector3(), M = new Matrix4(), N = new Matrix4(); let o = 0, oi = 0;
  for (const m of meshes) { const g = m.geometry, a = g.attributes; M.multiplyMatrices(inv, m.matrixWorld); N.copy(M).invert().transpose(); for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(M).toArray(pos, (o + i) * 3); v.fromBufferAttribute(a.normal, i).transformDirection(N).toArray(nor, (o + i) * 3); uv[(o + i) * 2] = a.uv.getX(i); uv[(o + i) * 2 + 1] = a.uv.getY(i); for (let c = 0; c < 4; c++) mk[(o + i) * 4 + c] = Math.round(a.masks.getComponent(i, c) * 255); } for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.getX(i) + o; o += a.position.count; oi += g.index.count; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setAttribute('masks', new BufferAttribute(mk, 4, true)); g.setIndex(new BufferAttribute(idx, 1)); return g;
}

// ── hoses and cables
const CABLE = {
  pars: `attribute vec4 cA; attribute vec4 cB; attribute vec4 cS; uniform vec3 uSway;
    vec3 cabSag() { return cS.xyz + uSway * cS.w; }
    vec3 cabDir(float t) { return normalize(cB.xyz - cA.xyz + cabSag() * 4.0 * (1.0 - 2.0 * t) + vec3(1e-5)); }
    vec3 cabOut(vec3 p) { vec3 T = cabDir(p.z), R = abs(T.y) > 0.94 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), N = normalize(cross(R, T)); return N * p.x + cross(T, N) * p.y; }`,
  normal: 'objectNormal = cabOut(position);',
  position: 'transformed = mix(cA.xyz, cB.xyz, position.z) + cabSag() * 4.0 * position.z * (1.0 - position.z) + cabOut(position) * cA.w;',
  uv: 'vWearUv = vec2(uv.x * cA.w * 6.283, uv.y * distance(cA.xyz, cB.xyz)); vPal = int(cB.w * 255.0 + 0.5);',
};
const tubes = new Map(); function tube(sides, segs) {
  const k = sides * 100 + segs; let g = tubes.get(k); if (g) return g; g = new BufferGeometry(); const p = [], uv = [], ix = []; for (let j = 0; j <= segs; j++) for (let i = 0; i <= sides; i++) { const a = (i / sides) * Math.PI * 2; p.push(Math.cos(a), Math.sin(a), j / segs); uv.push(i / sides, j / segs); }
  for (let j = 0; j < segs; j++) for (let i = 0; i < sides; i++) { const a = j * (sides + 1) + i, b = a + 1, c = a + sides + 1, d = c + 1; ix.push(a, b, c, b, d, c); } const n = p.length / 3, mk = new Uint8Array(n * 4); for (let i = 0; i < n; i++) mk.set([225, 0, 70, 0], i * 4);
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('masks', new BufferAttribute(mk, 4, true)); g.setIndex(ix); tubes.set(k, g); return g;
}
/** A batch of cables in one draw. Endpoints are in the space of the parent. Rows: {a, b, r, sag (metres down) or sagV, sway 0..1, mat} */
export class CableSet {
  constructor(parent, list, { sides = 7, segs = 12, dynamic = false, max = list.length } = {}) {
    const src = tube(sides, segs), g = (this.g = new InstancedBufferGeometry()); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); this.n = max; const mk = (n) => { const a = new InstancedBufferAttribute(new Float32Array(max * n), n); if (dynamic) a.setUsage(DynamicDrawUsage); return a; };
    g.setAttribute('cA', (this.A = mk(4))); g.setAttribute('cB', (this.B = mk(4))); g.setAttribute('cS', (this.S = mk(4))); g.instanceCount = list.length; this.sway = new Vector3(); this.uniforms = { uSway: { value: this.sway } }; this.mesh = new Mesh(g, new MotionMaterial('Cable', CABLE, this.uniforms)); this.mesh.name = 'cables'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.customDepthMaterial = depthMaterial('Cable', CABLE, this.uniforms);
    const lo = new Vector3(Infinity, Infinity, Infinity), hi = new Vector3(-Infinity, -Infinity, -Infinity); list.forEach((c, i) => { this.set(i, c.a, c.b, c); lo.min(c.a).min(c.b); hi.max(c.a).max(c.b); }); if (dynamic) this.mesh.frustumCulled = false; else g.boundingSphere = new Sphere(lo.clone().add(hi).multiplyScalar(0.5), lo.distanceTo(hi) / 2 + 2); parent.add(this.mesh);
  }
  set(i, a, b, { r, sag, sagV, sway, mat } = {}) {
    const A = this.A.array, B = this.B.array, S = this.S.array, k = i * 4; A[k] = a.x; A[k + 1] = a.y; A[k + 2] = a.z; if (r !== undefined) A[k + 3] = r; B[k] = b.x; B[k + 1] = b.y; B[k + 2] = b.z; if (mat !== undefined || r !== undefined) B[k + 3] = paletteSlot(getMaterial(mat ?? 'M_rubber'));
    if (sagV) { S[k] = sagV.x; S[k + 1] = sagV.y; S[k + 2] = sagV.z; } else if (sag !== undefined) { S[k] = 0; S[k + 1] = -sag; S[k + 2] = 0; } if (sway !== undefined || r !== undefined) S[k + 3] = sway ?? (sag ?? 0.3); this.A.needsUpdate = this.B.needsUpdate = this.S.needsUpdate = true;
  }
  /** Collapse a cable to nothing. */
  hide(i) { this.A.array[i * 4 + 3] = 0; this.A.needsUpdate = true; }
}

// ── tarpaulins and flags: cloth held along its top edge, flapping in the head wind
const CLOTH = {
  pars: `uniform vec4 uCloth; uniform vec2 uWave;
    float clothW(vec3 p) { float h = clamp((uCloth.x - p.y) / uCloth.y, 0.0, 1.0); return h * h * uCloth.z; }
    vec2 clothD(vec3 p) { float a = p.z * 3.3 + p.y * 1.7 - uWave.x * 8.0, b = p.z * 7.9 - p.y * 3.1 - uWave.x * 15.0, g = 0.65 + 0.35 * sin(uWave.x * 1.7 + p.z * 0.6); return vec2(0.6 * sin(a) + 0.28 * sin(b) + 0.5, 0.6 * 3.3 * cos(a) + 0.28 * 7.9 * cos(b)) * g * uWave.y; }`,
  normal: 'objectNormal = normalize(objectNormal - vec3(0.0, 0.0, 1.0) * clothD(position).y * clothW(position));',
  position: 'transformed += normal * clothD(position).x * clothW(position);',
};
/** extras: top (y of the held edge), len (how far below it moves freely), amp (metres at the free edge). */
export function buildCloth(node, { top, len = 1.5, amp = 0.12 }, inv) {
  const meshes = []; node.updateWorldMatrix(true, true); node.traverse((o) => o.isMesh && meshes.push(o)); if (!meshes.length) return null; const g = mergeLink(meshes, inv); g.computeBoundingSphere(); g.boundingSphere.radius += amp * 2;
  const uniforms = { uCloth: { value: { x: top, y: len, z: amp, w: 0 } }, uWave: { value: { x: Math.random() * 20, y: 1 } } }, mat = new MotionMaterial('Cloth', CLOTH, uniforms), mesh = new Mesh(g, mat); mat.side = DoubleSide; mesh.name = 'cloth'; mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = depthMaterial('Cloth', CLOTH, uniforms);
  return { mesh, update(dt, wind) { uniforms.uWave.value.x += dt * (0.55 + 0.45 * wind); uniforms.uWave.value.y = wind; } };
}
