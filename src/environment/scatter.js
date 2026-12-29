// Everything that proves the convoy is moving: heaps, stakes, pylons, wrecks and old rails streaming past; hazy ranges on the horizon that
// barely move; other haulers far out with their dust. All instanced, all recycled, nothing standing inside |x| < 31 where outriders drive.
import { BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, DstColorFactor, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, MinEquation, OneFactor, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, ZeroFactor } from 'three';
import { ATMO_GLSL, atmoUniforms } from '../render/atmosphere.js'; import { getMaterial } from '../render/materials.js'; import { RNG, clamp, lerp, smoothstep } from '../core/math.js';
import { WIRES, blades, columns, linePost, linePostLamp, vent, ventGlow, haulerSilhouette, locomotive, marker, mound, pylon, slab, sleeper, stake, tankWagon, truck } from './shapes.js';

const LOOP = 4200, AHEAD = -980, BEHIND = 460; // metres: length of the repeating strip, visible window
const _m = new Matrix4(), _p = new Vector3(), _q = new Quaternion(), _s = new Vector3(), UP = new Vector3(0, 1, 0);
const mod = (a, b) => ((a % b) + b) % b;

/** Flat shadow of an instanced prop on the salt: vertices pushed along the sunlight to the ground, drawn with MIN so overlaps never double. */
export const shadowMat = (u) => new ShaderMaterial({ uniforms: { ...atmoUniforms, ...u }, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: MinEquation, blendSrc: OneFactor, blendDst: OneFactor, fog: false,
  vertexShader: `${ATMO_GLSL} varying vec3 vRay; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vec3 L = uAtmo[2].xyz; w.xz -= L.xz / max(L.y, 0.06) * w.y; w.y = 0.02 + length(w.xyz - cameraPosition) * 0.0004; vRay = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${ATMO_GLSL} varying vec3 vRay; uniform vec3 uShade; void main() { gl_FragColor = vec4(atmoApply(uShade, vRay), 1.0); }` });

export class Scatter {
  constructor(ctx, group) {
    this.ctx = ctx; this.group = group; this.kinds = []; this.shade = { uShade: { value: new Color(0.2, 0.22, 0.27) } }; this.sm = shadowMat(this.shade); const r = new RNG(4711);
    const saltMat = new MeshStandardMaterial({ color: new Color(0.80, 0.785, 0.755), roughness: 0.95 }), paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), rust = getMaterial('M_rust'), steel = getMaterial('M_steel'); this.saltMat = saltMat;
    const side = () => (r.next() < 0.5 ? -1 : 1), K = (n, geo, mat, items) => this.add(n, geo, mat, items);

    // Harvest fields: rows of heaps, some fields huge, some a few strays.
    const heaps = []; for (let f = 0; f < 17; f++) { const s = side(), x0 = r.range(34, 58), z0 = r.range(0, LOOP), rows = r.int(2, 6), cols = r.int(6, 22), gx = r.range(4.6, 6.5), gz = r.range(4.4, 6.5), sc = r.range(0.85, 1.35); for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { if (r.next() < 0.12) continue; heaps.push({ x: s * (x0 + i * gx + r.range(-0.6, 0.6)), z: z0 + j * gz + r.range(-0.7, 0.7), ry: r.range(0, 6.28), s: [sc * r.range(1.1, 1.5), sc * r.range(0.95, 1.35), sc * r.range(1.1, 1.5)] }); } }
    K('mound_a', mound(1), saltMat, heaps.filter((_, i) => i % 2)); K('mound_b', mound(8), saltMat, heaps.filter((_, i) => !(i % 2)));
    // Stakes keep a beat; markers count kilometres.
    const st = []; for (let z = 0; z < LOOP; z += 42) for (const s of [-1, 1]) if (r.next() < 0.9) st.push({ x: s * (32.5 + r.range(-0.4, 0.4)), z: z + r.range(-1.5, 1.5) + (s > 0 ? 21 : 0), ry: r.range(-0.5, 0.5), rz: r.range(-0.09, 0.09), s: [1, r.range(0.85, 1.05), 1] }); K('stake', stake(), paint, st);
    K('marker', marker(), paint, Array.from({ length: 9 }, (_, i) => ({ x: i % 2 ? 36 : -36, z: (i * LOOP) / 9 + 30, ry: i % 2 ? 0 : Math.PI, s: [1, 1, 1] })));
    // A dead power line on the right, 100 m spans, two towers missing.
    this.span = 100; const py = []; for (let i = 0; i < LOOP / this.span; i++) if (i !== 11 && i !== 27) py.push({ x: 92 + 5 * Math.sin(i * 0.15), z: i * this.span, ry: 0, rz: i === 12 || i === 26 ? 0.16 : 0, s: [1, 1, 1], i }); this.pylons = py; K('pylon', pylon(), steel, py); this._wires();
    // Wrecks, scattered; a graveyard once per loop.
    const w = { loco: [], tank: [], truck: [] }; const put = (k, x, z) => w[k].push({ x, z, ry: r.range(0, 6.28), rz: r.range(-0.12, 0.12), y: -r.range(0.05, 0.45), s: [1, 1, 1] }); for (let i = 0; i < 9; i++) put(r.pick(['tank', 'truck', 'truck', 'loco']), side() * r.range(38, 88), (i + r.range(0.1, 0.9)) * (LOOP / 9)); for (let i = 0; i < 10; i++) put(i % 3 ? 'tank' : 'loco', -(40 + (i % 2) * 7 + r.range(-1, 1)), 1900 + i * 12.5); w.loco.slice(-4).concat(w.tank.slice(-6)).forEach((o) => { o.ry = r.range(-0.18, 0.18); }); K('loco', locomotive(), rust, w.loco); K('tank', tankWagon(), rust, w.tank); K('truck', truck(), rust, w.truck);
    // Broken stretches of the old line beside the graveyard and elsewhere.
    const sl = []; for (const [x, z0, n] of [[-40, 1850, 190], [-47, 1870, 150], [44, 600, 130], [38, 3300, 110]]) for (let i = 0; i < n; i++) if (r.next() < 0.86) sl.push({ x: x + r.range(-0.12, 0.12), z: z0 + i * 0.95, ry: r.range(-0.06, 0.06), y: -r.range(0, 0.07), s: [1, 1, 1] }); K('sleeper', sleeper(), paint, sl);
    // Loose slabs of crust.
    const sb = []; for (let i = 0; i < 420; i++) { const f = r.next(); sb.push({ x: side() * lerp(31.5, 120, f * f), z: r.range(0, LOOP), ry: r.range(0, 6.28), s: Array(3).fill(r.range(0.3, 1.25)) }); } K('slab', slab(3), saltMat, sb);
    this._char(new RNG(8123)); this.count = 0; this.density = 1; /** Which side of the border an item stands on; set by the environment. */ this.biome = null;
  }
  /** The Char: stands of basalt columns, blades of glass, vents, rubble, and the lamps of the Vesper's line, which beat past at a steady pace. */
  _char(r) {
    const rock = new MeshStandardMaterial({ color: new Color(0.030, 0.029, 0.031), roughness: 0.62 }), glass = new MeshStandardMaterial({ color: new Color(0.012, 0.013, 0.016), roughness: 0.20 }), iron = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }); /* unlit, bright enough for the night's exposure */ this.fireMat = new MeshBasicMaterial({ color: new Color(3.4, 0.62, 0.075) }); this.lampMat = new MeshBasicMaterial({ color: new Color(9, 4.4, 1.5) });
    const side = () => (r.next() < 0.5 ? -1 : 1), K = (n, geo, mat, items, o) => this.add(n, geo, mat, items, { biome: 'char', ...o }), one = (x, z, s, o = {}) => ({ x, z, ry: r.range(0, 6.28), s: [s * r.range(0.85, 1.15), s * r.range(0.8, 1.25), s * r.range(0.85, 1.15)], ...o });
    const ca = [], cb = []; for (let f = 0; f < 34; f++) { const s = side(), x = r.range(41, 100), z = r.range(0, LOOP), n = r.int(1, 6); for (let i = 0; i < n; i++) (r.next() < 0.5 ? ca : cb).push(one(s * Math.max(39, x + r.range(-9, 9)), z + i * r.range(3, 8), r.range(0.45, 1.35), { big: true })); } K('columns_a', columns(1), rock, ca); K('columns_b', columns(6), rock, cb);
    const bl = []; for (let f = 0; f < 40; f++) { const s = side(), x = r.range(39, 90), z = r.range(0, LOOP), n = r.int(1, 4); for (let i = 0; i < n; i++) bl.push(one(s * (x + r.range(-3, 8)), z + i * r.range(2, 9), r.range(0.4, 1.25), { ry: r.range(-0.5, 0.5) + (s > 0 ? 0 : 0.4), big: true })); } K('blades', blades(2), glass, bl);
    const ve = []; for (let i = 0; i < 46; i++) ve.push(one(side() * r.range(38, 105), r.range(0, LOOP), r.range(0.6, 1.7), { big: true })); K('vent', vent(5), rock, ve); K('vent_fire', ventGlow(5), this.fireMat, ve.map((o) => ({ ...o, s: o.s.slice() })), { flat: false });
    const po = []; for (let z = 0; z < LOOP; z += 42) for (const s of [-1, 1]) po.push({ x: s * 32.6, z: z + (s > 0 ? 21 : 0), ry: r.range(-0.1, 0.1), rz: r.range(-0.05, 0.05), s: [1, 1, 1], big: true, lit: r.next() < 0.62 }); K('line_post', linePost(), iron, po); K('line_lamp', linePostLamp(), this.lampMat, po.filter((o) => o.lit).map((o) => ({ ...o })), { flat: false });
    const ru = []; for (let i = 0; i < 520; i++) { const f = r.next(), k = r.range(0.3, 1.7); ru.push({ x: side() * lerp(31.5, 110, f * f), z: r.range(0, LOOP), ry: r.range(0, 6.28), s: [k, k * r.range(0.9, 1.9), k] }); } K('rubble', slab(11), glass, ru);
  }
  add(name, geo, mat, items, { biome = 'salt', flat: shade = true } = {}) { const n = Math.min(items.length, 900), mk = (m) => { const x = new InstancedMesh(geo, m, n); x.frustumCulled = false; x.castShadow = false; x.name = `env_${name}`; x.count = 0; this.group.add(x); return x; }; const mesh = mk(mat), flat = mk(this.sm); mesh.receiveShadow = true; flat.name += '_shadow'; flat.renderOrder = 5; flat.instanceMatrix = mesh.instanceMatrix; for (const o of items) { o.z = mod(o.z, LOOP); o.q = new Quaternion().setFromAxisAngle(UP, o.ry ?? 0); if (o.rz) o.q.multiply(_q.setFromAxisAngle(_p.set(0, 0, 1), o.rz)); } items.sort((a, b) => a.z - b.z); if (!shade) this.group.remove(flat); this.kinds.push({ name, mesh, flat, items, n, biome }); }
  /** Sagging wires between neighbouring pylons: camera-facing ribbons never thinner than a pixel, fading instead. */
  _wires() {
    const seg = 14, P = [], S = [], I = []; for (let w = 0; w < WIRES.length; w++) for (let k = 0; k <= seg; k++) for (const e of [-1, 1]) { const t = k / seg, sag = 4.2 * 4 * t * (1 - t); P.push(WIRES[w][0], WIRES[w][1] - sag, t * this.span); S.push(e); } for (let w = 0; w < WIRES.length; w++) for (let k = 0; k < seg; k++) { const a = (w * (seg + 1) + k) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('side', new BufferAttribute(new Float32Array(S), 1)); g.setIndex(I); this.wireU = { uPx: { value: 0.001 } };
    const m = new ShaderMaterial({ uniforms: { ...atmoUniforms, ...this.wireU }, transparent: true, depthWrite: false, side: DoubleSide, fog: false, vertexShader: `${ATMO_GLSL} attribute float side; uniform float uPx; varying vec3 vRay; varying float vA; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vec3 r = w.xyz - cameraPosition; float d = length(r), rad = 0.035, need = d * uPx * 0.7; vec3 s = normalize(cross(vec3(0.0, 0.0, 1.0), r)); w.xyz += s * side * max(rad, need); vA = min(1.0, rad / need); vRay = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `${ATMO_GLSL} varying vec3 vRay; varying float vA; void main() { gl_FragColor = vec4(atmoApply(vec3(0.035, 0.034, 0.033), vRay), vA); }` });
    this.wires = new InstancedMesh(g, m, 18); this.wires.frustumCulled = false; this.wires.name = 'env_wires'; this.group.add(this.wires);
  }
  update(dist, cam, height) {
    let total = 0; const d = mod(dist, LOOP), B = this.biome, one = B && !B.crossing ? B.front : null, gone = B ? B.still : 0; for (const k of this.kinds) {
      if (gone >= 1 || (one ? k.biome !== one : !B && k.biome !== 'salt')) { k.mesh.count = 0; k.mesh.visible = k.flat.visible = false; continue; }
      let i = 0; const cap = this.density < 1 && /slab|sleeper|rubble/.test(k.name) ? Math.floor(k.n * this.density) : k.n;
      for (const o of k.items) { const z = mod(o.z + d - AHEAD, LOOP) + AHEAD; if (z > BEHIND || i >= cap) continue; if (B && !one && (z < B.edge ? B.front : B.behind) !== k.biome) continue; const up = gone > 0 ? 1 - smoothstep(0, 0.3, gone * 1.3 - (Math.abs(o.x * 7.31 + o.z * 3.17) % 1)) : 1; if (up < 0.01) continue; const small = o.s[1] < 1.4 && k.name !== 'pylon' && !o.big; if (small && Math.abs(z - cam.z) > 620) continue; _p.set(o.x, o.y ?? 0, z); _s.set(o.s[0], o.s[1] * up, o.s[2]); k.mesh.setMatrixAt(i++, _m.compose(_p, o.q, _s)); }
      k.mesh.count = k.flat.count = i; k.mesh.visible = k.flat.visible = i > 0; if (i) k.mesh.instanceMatrix.needsUpdate = true; total += i;
    }
    let w = 0; for (let j = 0; j < this.pylons.length; j++) { const a = this.pylons[j], b = this.pylons[(j + 1) % this.pylons.length]; if (mod(b.i - a.i, LOOP / this.span) !== 1) continue; const z = mod(a.z + d - AHEAD, LOOP) + AHEAD; if (z > BEHIND || w >= 18 || gone > 0 || B && B.groundAt(z) !== 'salt') continue; const dx = b.x - a.x; _m.set(1, 0, dx / this.span, a.x, 0, 1, 0, 0, 0, 0, 1, z, 0, 0, 0, 1); this.wires.setMatrixAt(w++, _m); } this.wires.count = w; this.wires.instanceMatrix.needsUpdate = true; this.wireU.uPx.value = (2 * Math.tan((this.ctx.camera.fov * Math.PI) / 360)) / Math.max(height, 200); this.count = total;
  }
}

// ── Fresh wheel ruts behind the vehicles that drive beside the convoy. They stay where they were pressed, so a swerve leaves a bend.
const RUT_N = 26, RUT_STEP = 5;
export class Ruts {
  constructor(ctx, group, noise) {
    this.ctx = ctx; this.sources = []; this.cap = 16; const V = this.cap * RUT_N * 2; this.pos = new Float32Array(V * 3); this.k = new Float32Array(V * 3); const ix = []; for (let l = 0; l < this.cap; l++) for (let i = 0; i < RUT_N - 1; i++) { const a = (l * RUT_N + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = (this.geo = new BufferGeometry()); g.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage)); g.setAttribute('k', new BufferAttribute(this.k, 3).setUsage(DynamicDrawUsage)); g.setIndex(ix);
    const m = new ShaderMaterial({ uniforms: { ...atmoUniforms, tNoise: { value: noise } }, transparent: true, depthWrite: false, side: DoubleSide, fog: false, blending: CustomBlending, blendSrc: DstColorFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
      vertexShader: `${ATMO_GLSL} attribute vec3 k; varying vec3 vK, vRay; void main() { vK = k; vec4 w = vec4(position, 1.0); vRay = w.xyz - cameraPosition; w.y += 0.015 + length(vRay) * 0.0006; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${ATMO_GLSL} varying vec3 vK, vRay; uniform sampler2D tNoise; void main() { float n = texture2D(tNoise, vec2(vK.x * 0.11 + 0.3, vK.y / 7.0)).a, e = abs(vK.x), rut = smoothstep(0.86, 0.62, e + (n - 0.5) * 0.3), lip = smoothstep(0.70, 0.86, e) * smoothstep(1.0, 0.90, e); float f = 1.0 - rut * (0.26 + 0.26 * n) + lip * 0.07; gl_FragColor = vec4(vec3(mix(1.0, f, vK.z * atmoTransmittance(vRay))) * mix(vec3(1.0), vec3(1.0, 0.985, 0.965), rut * vK.z), 1.0); }` }); this.mesh = new Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.name = 'env_ruts'; group.add(this.mesh);
    for (const id of ['outrider_a', 'outrider_b', 'outrider_c']) { const v = ctx.convoy.vehicle(id); this.add({ on: () => !v.hidden, at: (o) => o.set(v.platform.position.x, 0, v.platform.position.z + 5), gauge: 2.62, half: 0.52 }); }
  }
  /** source: {on() -> bool, at(out Vector3) -> contact point behind the last axle, gauge: half distance between the ruts, half: half width}. Returns remove(). Two ruts each, eight sources at most. */
  add(source) { const s = { ...source, h: [], last: -1e9 }; this.sources.push(s); return () => { this.sources = this.sources.filter((x) => x !== s); }; }
  update(dist) {
    const P = this.pos, K = this.k; let l = 0; for (const s of this.sources) {
      if (l + 2 > this.cap) break; if (!s.on()) { s.h.length = 0; continue; } s.at(_p); const gz = _p.z - dist; if (s.h.length && (Math.abs(s.h[0][1] - gz) > 60 || Math.abs(s.h[0][0] - _p.x) > 12)) s.h.length = 0; if (!s.h.length || Math.abs(gz - s.h[0][1]) >= RUT_STEP) { s.h.unshift([_p.x, gz]); if (s.h.length > RUT_N - 1) s.h.pop(); }
      for (const side of [-1, 1]) { for (let i = 0; i < RUT_N; i++) { const h = i === 0 ? [_p.x, gz] : s.h[Math.min(i - 1, s.h.length - 1)], z = h[1] + dist, a = (l * RUT_N + i) * 2, fade = i >= s.h.length ? 0 : smoothstep(RUT_N - 2, RUT_N * 0.45, i); for (const e of [0, 1]) { const j = (a + e) * 3; P[j] = h[0] + side * s.gauge + (e ? 1 : -1) * s.half * 1.25; P[j + 1] = 0; P[j + 2] = z; K[j] = e ? 1 : -1; K[j + 1] = mod(h[1], 7000); K[j + 2] = fade; } } l++; }
    }
    this.mesh.visible = l > 0; this.geo.setDrawRange(0, l * (RUT_N - 1) * 6); this.geo.attributes.position.needsUpdate = this.geo.attributes.k.needsUpdate = true;
  }
  clear() { for (const s of this.sources) s.h.length = 0; }
}

// ── Ranges on the horizon.
const RANGE_VERT = /* glsl */`${ATMO_GLSL} attribute vec4 iPos; attribute vec4 iDim; uniform float uTravel, uShow, uTall, uBase; varying vec3 vRay, vN; varying float vH; varying vec2 vQ;
void main() { float L = 5600.0, tall = iDim.y * uTall, z = mod(iPos.y + uTravel * iPos.w + L, 2.0 * L) - L; vec3 p = vec3(iPos.x + position.x * iDim.x * iPos.z, position.y * tall * min(1.0, uShow * 1.6) - 14.0 + uBase, z + position.z * iDim.z); vH = position.y * tall; vN = normalize(vec3(normal.x * iPos.z / iDim.x, normal.y / tall, normal.z / iDim.z)); vQ = vec2(position.z * iDim.z, position.x * iDim.x * iPos.z); vRay = p + vec3(cameraPosition.x, 0.0, cameraPosition.z) - cameraPosition; float edge = smoothstep(L, L * 0.86, abs(z)); vRay.y -= (1.0 - edge) * 500.0; gl_Position = projectionMatrix * viewMatrix * vec4(vRay + cameraPosition, 1.0); }`;
const RANGE_FRAG = /* glsl */`${ATMO_GLSL} varying vec3 vRay, vN; varying float vH; varying vec2 vQ; uniform vec3 uSunCol, uSkyE, uRock, uFire; uniform float uFar, uShow, uTime; uniform sampler2D tNoise;
/** Gullies: they run down the slope, so the noise is stretched across the range. q in metres: along, across. */
float gully(vec2 q) { return texture2D(tNoise, q * vec2(0.00100, 0.00034)).r * 0.62 + texture2D(tNoise, q * vec2(0.0042, 0.0015) + 0.37).r * 0.26 + texture2D(tNoise, q * vec2(0.013, 0.0052) + 0.11).a * 0.12; }
void main() { float g0 = gully(vQ), rough = smoothstep(0.0, 60.0, vH); vec2 gd = vec2(gully(vQ + vec2(9.0, 0.0)) - g0, gully(vQ + vec2(0.0, 22.0)) - g0) / vec2(9.0, 22.0);
  vec3 N = normalize(normalize(vN) - vec3(gd.y, 0.0, gd.x) * 260.0 * rough), alb = mix(vec3(0.20, 0.155, 0.12), vec3(0.30, 0.255, 0.215), smoothstep(0.55, 0.95, N.y)) * (0.86 + 0.28 * smoothstep(0.3, 0.7, g0)); vec3 c = alb * 0.3183 * (uSunCol * max(dot(N, uAtmo[2].xyz), 0.0) + uSkyE * (0.55 + 0.45 * N.y) * mix(1.0, 0.55 + 0.9 * g0, rough));
  #ifdef CHAR
  c = uRock * (0.6 + 0.8 * g0) * 0.3183 * (uSunCol * max(dot(N, uAtmo[2].xyz), 0.0) + uSkyE * (0.55 + 0.45 * N.y)); // and rivers of fire running down the gullies
  { float v = texture2D(tNoise, vQ * vec2(0.0011, 0.00042) + 0.21).r + (g0 - 0.5) * 0.10, w = texture2D(tNoise, vQ * 0.00023 + 0.6).g, ln = smoothstep(0.020, 0.004, abs(v - 0.5)), low = smoothstep(230.0, 20.0, vH); c += uFire * ln * smoothstep(0.56, 0.72, w) * low * (0.8 + 0.2 * sin(uTime * 0.7 + vQ.x * 0.01)) * mix(vec3(1.0, 0.07, 0.008), vec3(1.0, 0.24, 0.04), ln * low) * 1.5; }
  #endif
  float t = uShow * pow(atmoTransmittance(vRay), uFar) * smoothstep(-10.0, 150.0, vH); vec3 V = normalize(vRay); gl_FragColor = vec4(mix(atmoInscatter(V), c, t) + atmoFlash(V, t), 1.0); }`;
export class Ranges {
  /** kind 'salt': eroded tablelands. 'char': low basalt ridges with spires standing on them. show(k), 0..1: sinks and fades into the haze while the convoy passes from one biome to the other. */
  constructor(group, light, kind = 'salt') {
    const char = kind === 'char', nx = 14, nz = char ? 150 : 72, r = new RNG(99), pos = [], idx = []; const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = (i / nx) * 2 - 1, z = (j / nz) * 2 - 1; const body = 0.45 * vn(z * 1.6 + 9, 2.2) + 0.38 * vn(z * 3.7 + 1, x * 1.3 + 4) + 0.17 * vn(z * 8.1, x * 2.7); let cut = 0, a = 0.5, f = 2.2; for (let o = 0; o < 5; o++) { cut += a * Math.abs(vn(x * f * 0.9 + 31 * o, z * f * 2.6 + 7 * o + x * 1.5) * 2 - 1); a *= 0.52; f *= 2.05; } let h = body * 1.25 * (0.72 + 0.42 * cut); if (char) { const step = Math.floor(vn(z * 9.2 + 3, 1.7) * 5) / 5, tooth = Math.max(0, vn(z * 24 + 5, 8.3) - 0.48) / 0.52, tall = Math.max(0, vn(z * 6.3 + 40, 3.1) - 0.30) / 0.70; h = 0.08 + 0.12 * body + 0.26 * step * vn(z * 40, 5.5) + 1.25 * tooth ** 1.3 * tall * Math.max(0, 1 - Math.abs(x) * 2.2); } const env = Math.max(0, 1 - x * x) ** (char ? 0.5 : 0.8) * Math.max(0, 1 - Math.abs(z) ** 2.6) ;  pos.push(x, Math.max(0, h * env - 0.02), z); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + 1, c = a + nz + 1, d = c + 1; idx.push(a, b, c, b, d, c); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); /* every second row and column, for ranges low in the mist */ const few = []; for (let i = 0; i < nx; i += 2) for (let j = 0; j < nz; j += 2) { const a = i * (nz + 1) + j, b = a + 2, c = a + 2 * (nz + 1), d = c + 2; few.push(a, b, c, b, d, c); } this.full = g.index; this.few = new BufferAttribute(new Uint16Array(few), 1);
    const N = 30, A = new Float32Array(N * 4), D = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const far = i < 16, s = i & 1 ? 1 : -1, n = far ? 8 : 7, k = (i >> 1) % n; A.set([s * (far ? r.range(4300, 5000) : r.range(2700, 3500)), -5600 + ((k + r.range(0.1, 0.9)) / n) * 11200, r.sign(), far ? 0.10 : 0.16], i * 4); D.set([far ? 800 : 480, char ? (far ? r.range(420, 820) : r.range(130, 270)) : far ? r.range(330, 660) : r.range(90, 230), far ? r.range(1100, 1700) : r.range(600, 1300), 0], i * 4); }
    this.u = { ...light, uTravel: { value: 0 }, uFar: { value: 1.8 }, uShow: { value: char ? 0 : 1 }, uTall: { value: 1 }, /** World height of the ground they stand on. */ uBase: { value: 0 }, uRock: { value: new Color(0.045, 0.042, 0.043) }, uFire: { value: new Color(1, 1, 1) }, uTime: { value: 0 } }; const m = new ShaderMaterial({ uniforms: { ...atmoUniforms, ...this.u }, vertexShader: RANGE_VERT, fragmentShader: RANGE_FRAG, defines: char ? { CHAR: 1 } : {}, side: DoubleSide, fog: false }); this.mesh = new InstancedMesh(g, m, N); this.mesh.frustumCulled = false; this.mesh.renderOrder = 950; this.mesh.name = char ? 'env_ranges_char' : 'env_ranges'; this.mesh.visible = !char; g.setAttribute('iPos', new InstancedBufferAttribute(A, 4)); g.setAttribute('iDim', new InstancedBufferAttribute(D, 4)); group.add(this.mesh);
  }
  update(dist, t = 0) { this.u.uTravel.value = dist % 112000; this.u.uTime.value = t % 3600; }
  show(k, tall = 1) { this.u.uShow.value = k; this.u.uTall.value = tall; const ix = tall < 0.5 ? this.few : this.full; if (this.mesh.geometry.index !== ix) this.mesh.geometry.setIndex(ix); this.mesh.visible = k > 0.002; }
}


// ── Other trains, far out.
const TRAIL_VERT = /* glsl */`${ATMO_GLSL} varying vec2 vUv; varying vec3 vRay; uniform vec3 uSize; void main() { vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float t = uv.x; float hgt = uSize.y * (0.25 + 0.75 * pow(t, 0.6)); vec3 w = c + vec3(0.0, uv.y * hgt - 1.0, t * uSize.x); vUv = uv; vRay = w - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
const TRAIL_FRAG = /* glsl */`${ATMO_GLSL} varying vec2 vUv; varying vec3 vRay; uniform sampler2D tDust; uniform float uT, uSeed; uniform vec3 uSunCol, uSkyE, uSize;
void main() {
  float t = clamp(vUv.x, 0.0, 1.0), y = clamp(vUv.y, 0.0, 1.0), tall = uSize.y * (0.25 + 0.75 * pow(t, 0.6)); vec2 p = vec2(t * uSize.x / 240.0 - uT * 0.10, y * tall / 130.0 - uT * 0.02 + uSeed); vec4 D = texture2D(tDust, p); vec2 n = D.gb * 2.0 - 1.0; vec3 V = normalize(vRay), S = normalize(vec3(-V.z, 0.0, V.x)), N = normalize(S * n.x + vec3(0.0, n.y + 0.25, 0.0) - V * 0.7); float H = D.r, ao = smoothstep(0.1, 0.8, H), sun = max(dot(N, uAtmo[2].xyz) * 0.7 + 0.3, 0.0), fwd = pow(max(dot(V, uAtmo[2].xyz), 0.0), 5.0);
  float a = smoothstep(0.0, 0.34, 1.0 - y + (H - 0.62) * 0.75) * smoothstep(0.0, 0.03, t) * pow(1.0 - t, 1.2) * smoothstep(-0.05, 0.5, H + 0.45 * (1.0 - y)); vec3 c = vec3(0.60, 0.51, 0.42) * 0.3183 * (uSunCol * (sun * ao * 0.85 + 1.1 * fwd) + uSkyE * (0.30 + 0.45 * ao)); gl_FragColor = vec4(atmoApply(c, vRay), a * 0.94);
}`;
export class FarHaulers {
  constructor(ctx, group, dust, light) {
    this.ctx = ctx; this.list = []; const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), geo = haulerSilhouette(), quad = new PlaneGeometry(1, 1, 24, 1); this.u = { ...light, tDust: { value: dust } };
    for (const [x, z, v, s] of [[-760, -420, 1.1, 1], [980, -900, -0.7, 1.15], [-1500, 300, 0.6, 1.1]]) { const g = new Mesh(geo, mat); g.name = 'env_hauler'; g.scale.setScalar(s); const u = { ...atmoUniforms, ...this.u, uT: { value: 0 }, uSeed: { value: x * 0.013 }, uSize: { value: new Vector3(700, 46 * s, 0) } }; const t = new Mesh(quad, new ShaderMaterial({ uniforms: u, vertexShader: TRAIL_VERT, fragmentShader: TRAIL_FRAG, transparent: true, depthWrite: false, side: DoubleSide, fog: false })); t.frustumCulled = false; t.renderOrder = 960; g.position.set(x, 0, z); t.position.set(x + 4, 0, z + 60); group.add(g, t); this.list.push({ g, t, u, x, z0: z, v, ph: x }); }
  }
  /** Use the delivered model once it exists. */
  useModel(scene) { if (!scene) return; for (const h of this.list) { h.g.geometry = new BufferGeometry(); const m = scene.clone(true); m.traverse((o) => { if (o.isMesh) o.castShadow = false; }); h.g.add(m); } }
  /** biome: the haulers belong to the salt and stay behind on it. */
  update(t, dist, biome = null) { for (const h of this.list) { const z = clamp(h.z0 + Math.sin(t * 0.011 * h.v + h.ph) * 260, -1800, 900); h.g.position.set(h.x, Math.sin(t * 1.3 + h.ph) * 0.05, z); h.t.position.set(h.x + 3, 0, z + 70); h.u.uT.value = t; const sunk = biome?.still ?? 0; h.g.position.y -= 60 * sunk; h.t.position.y = -80 * sunk; h.g.visible = h.t.visible = sunk < 1 && (!biome || (z < biome.edge ? biome.front : biome.behind) === 'salt'); } }
}
