// Things painted on surfaces: bullet holes and scorch marks (lit, in the world layer) and attack telegraphs (glowing, in the FX layer).
import { AddEquation, BufferAttribute, Color, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, InstancedInterleavedBuffer, InstancedMesh, InterleavedBufferAttribute, Matrix4, Mesh, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { DEPTH, SLAG_RAMP } from './shaders.js';
import { perp, rnd } from './util.js'; import { FOAM_GLSL, WATER_MARKS } from './watergl.js'; import { ICE_HEAD, ICE_MARKS } from './icegl.js'; import { VOLT_HEAD, VOLT_MARKS } from './voltgl.js'; import { MELT_HEAD, MELT_MARKS } from './meltgl.js'; import { LODE_HEAD, LODE_MARKS } from './lodegl.js';

const _m = new Matrix4(), _x = new Vector3(), _y = new Vector3(), _z = new Vector3(), _p = new Vector3(), _s = new Vector3();
/** Atlas cells, 4 x 4. */
export const DECAL = { metal: 0, armor: 4, salt: 8, glass: 10, scorch: 12, soot: 14 };
const WHITE = [1, 1, 1];
/**
 * Bullet marks and burns. A mark is written once, in the space of what it is on (riders.js), and never touched again: the shader fades it
 * out over its last three seconds and lets a fresh one glow. The oldest make room for new ones.
 */
export class Decals {
  constructor({ cap = 320, map = null, nrm = null, riders, time }) {
    this.cap = cap; this.head = 0; this.used = 0; this.riders = riders; this.time = time; const g = new PlaneGeometry(1, 1), attr = (n, k) => { const a = new InstancedBufferAttribute(new Float32Array(cap * k), k); a.setUsage(DynamicDrawUsage); g.setAttribute(n, a); return a; }; /** atlas cell, opacity, heat */ this.uv = attr('iCell', 4); /** born, dies, glow colour is in the shader */ this.born = attr('iLife', 2); this.slotA = attr('aSlot', 1);
    const mat = (this.material = new MeshStandardMaterial({ name: 'fx_decals', color: 0xffffff, map, normalMap: nrm, roughness: 1, metalness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); mat.userData.noAO = true;
    mat.onBeforeCompile = (s) => {
      riders.patch(s); s.uniforms.uTime = time.uTime; s.uniforms.uHot = time.uHot;
      s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = uv * 0.25 + iCell.xy;\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv = uv * 0.25 + iCell.xy;\n#endif\nvFade = iCell.z * clamp((iLife.y - uTime) / 3.0, 0.0, 1.0); vHeat = iCell.w * exp(-3.4 * max(0.0, uTime - iLife.x)); vSpot = uv * 2.0 - 1.0;').replace('#include <project_vertex>', 'if (iLife.y <= uTime) transformed *= 0.0;\n#include <project_vertex>').replace('attribute float aSlot;', 'attribute float aSlot; attribute vec4 iCell; attribute vec2 iLife; uniform float uTime; varying float vFade, vHeat; varying vec2 vSpot;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHot; varying float vFade, vHeat; varying vec2 vSpot; vec4 dNR;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vFade; if (diffuseColor.a < 0.01) discard;\n#ifdef USE_NORMALMAP\ndNR = texture2D(normalMap, vNormalMapUv);\n#else\ndNR = vec4(0.5, 0.5, 0.6, 0.0);\n#endif')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = dNR.b;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = dNR.a;')
        .replace('#include <emissivemap_fragment>', '{ float r2 = dot(vSpot, vSpot); totalEmissiveRadiance += vec3(1.0, 0.27 + 0.3 * vHeat, 0.03 + 0.14 * vHeat * vHeat) * (vHeat * 9.0 * uHot * exp(-r2 * 13.0)); }');
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#ifdef USE_NORMALMAP\n{ vec3 mapN = vec3(dNR.xy * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN); }\n#endif');
    };
    this.mesh = new InstancedMesh(g, mat, cap); this.mesh.name = 'fx_decals'; this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.count = 0; this.mesh.visible = false; this.mesh.setColorAt(0, new Color(1, 1, 1)); this.mesh.instanceColor.setUsage(DynamicDrawUsage); this.mesh.instanceColor.array.fill(1);
    this.dies = new Float64Array(cap); this.from = 1e9; this.to = -1; this.last = 0; /** when the last mark is gone */ this.saltAt = 0;
  }
  clear() { this.used = this.head = 0; this.mesh.count = 0; this.mesh.visible = false; this.dies.fill(0); this.last = this.saltAt = 0; this.from = 1e9; this.to = -1; }
  /** Marks that can be seen now. */ get live() { const t = this.time.uTime.value; let n = 0; for (let i = 0; i < this.used; i++) if (this.dies[i] > t) n++; return n; }
  /** Stamp a mark. platform null means the ground, which scrolls away. heat 0..1: glows and cools within a second. */
  add(cell, cells, pos, normal, size, platform, { alpha = 1, life = 90, rot = rnd() * 6.2832, aspect = 1, heat = 0, tint = WHITE } = {}) {
    const R = this.riders, now = this.time.uTime.value, sl = R.slot(platform); if (sl < 0) return; if (!platform) { if (now > this.saltAt) R.rebase(); life = Math.min(life, 14); this.saltAt = Math.max(this.saltAt, now + life); }
    const i = this.head; this.head = (this.head + 1) % this.cap; this.used = Math.max(this.used, i + 1); _z.copy(normal); perp(_z, _x); _y.crossVectors(_z, _x); const c = Math.cos(rot), s = Math.sin(rot); _p.copy(_x); _x.multiplyScalar(c).addScaledVector(_y, s); _y.multiplyScalar(c).addScaledVector(_p, -s);
    _m.makeBasis(_x, _y, _z).scale(_s.set(size * aspect, size, 1)).setPosition(pos.x + normal.x * 0.006, pos.y + normal.y * 0.006, pos.z + normal.z * 0.006); R.toSlot(_m, platform).toArray(this.mesh.instanceMatrix.array, i * 16);
    const k = cell + ((rnd() * cells) | 0), u = this.uv.array, col = this.mesh.instanceColor.array; u[i * 4] = (k % 4) * 0.25; u[i * 4 + 1] = (3 - Math.floor(k / 4)) * 0.25; u[i * 4 + 2] = alpha; u[i * 4 + 3] = heat; this.born.array[i * 2] = now; this.born.array[i * 2 + 1] = now + life; this.slotA.array[i] = sl; col[i * 3] = tint[0]; col[i * 3 + 1] = tint[1]; col[i * 3 + 2] = tint[2]; this.dies[i] = now + life; if (now + life > this.last) this.last = now + life; if (i < this.from) this.from = i; if (i > this.to) this.to = i;
  }
  /** Take away every mark on a platform: a bucket that comes round again is another bucket. */
  forget(P, sl = this.riders.slot(P)) { if (sl <= 0) return; for (let i = 0; i < this.used; i++) if (this.slotA.array[i] === sl && this.dies[i] > 0) { this.dies[i] = 0; this.born.array[i * 2 + 1] = 0; if (i < this.from) this.from = i; if (i > this.to) this.to = i; } }
  /** Take away the marks at the places of a platform (local x, y, z) that go: ice that melts, a hole. */
  wipe(P, gone) { const sl = this.riders.slot(P), m = this.mesh.instanceMatrix.array; if (sl <= 0) return; for (let i = 0; i < this.used; i++) if (this.slotA.array[i] === sl && this.dies[i] > 0 && gone(m[i * 16 + 12], m[i * 16 + 13], m[i * 16 + 14])) { this.dies[i] = 0; this.born.array[i * 2 + 1] = 0; if (i < this.from) this.from = i; if (i > this.to) this.to = i; } }
  /** Costs nothing unless marks were added. */
  update() {
    const m = this.mesh; if (this.to >= 0) { const f = this.from, n = this.to - f + 1; for (const [a, k] of (this.attrs ??= [[m.instanceMatrix, 16], [this.uv, 4], [this.born, 2], [this.slotA, 1], [m.instanceColor, 3]])) { a.clearUpdateRanges(); a.addUpdateRange(f * k, n * k); a.needsUpdate = true; } this.from = 1e9; this.to = -1; }
    m.count = this.used; m.visible = this.used > 0 && this.last > this.time.uTime.value;
  }
}

const TVERT = /* glsl */`
attribute vec4 iA, iB, iC, iD; // centre,halfW | x axis,halfL | y axis,type | colour,progress
varying vec2 vP; varying float vZ; flat varying vec4 vC; flat varying vec3 vS; varying vec4 vHaze; varying vec3 vW;
void main() { vec3 w = iA.xyz + iB.xyz * (position.x * iA.w) + iC.xyz * (position.y * iB.w); vP = position.xy; vC = iD; vS = vec3(iA.w, iB.w, iC.w);
  if (iC.w > 3.5 && iC.w < 4.5) { // 4: a length of road from iA to iB with mitred ends. iB.w metres so far, iC: angle of the cross line at both ends, length of the whole road
    float u = position.y * 0.5 + 0.5, h = u < 0.5 ? iC.x : iC.y; vec3 d = iB.xyz - iA.xyz, m = vec3(cos(h), 0.0, sin(h)); float L = max(length(d), 1e-4), k = 1.0 / max(0.4, dot(m, normalize(vec3(-d.z, 0.0, d.x)))); w = iA.xyz + d * u + m * (position.x * iA.w * k); vP = vec2(position.x, iB.w + u * L); vS = vec3(iA.w, iC.z, 4.0); } vec4 mv = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mv; gl_Position.z -= 0.0006 * gl_Position.w * (1.0 / max(1.0, -mv.z * 0.2)); vZ = -mv.z; vHaze = fxHaze(w, cameraPosition); vW = w; }`;
const TFRAG = SLAG_RAMP + FOAM_GLSL + /* glsl */`uniform vec4 uLP[4]; uniform vec3 uLC[4];
uniform float uTime, uHot; uniform vec3 uSunDir, uSunCol, uAmbM; uniform sampler2D tNoise; varying vec3 vW; varying vec2 vP; varying float vZ; flat varying vec4 vC; flat varying vec3 vS; varying vec4 vHaze;
${ICE_HEAD}${VOLT_HEAD}${MELT_HEAD}${LODE_HEAD}float band(float x, float w, float aa) { return 1.0 - smoothstep(w - aa, w + aa, abs(x)); }
void main() {
  float t = clamp(vC.w, 0.0, 1.0), a = 0.0, e = 0.0; // a darkens the floor, e glows
${LODE_MARKS}${MELT_MARKS}${VOLT_MARKS}${ICE_MARKS}${WATER_MARKS}  if (vS.z > 9.5) { // sealing wax. 10: a puddle, 11: the stamp of the Underwriter, a ring with his scales in it. vC: opacity, seed, heat. It has a thickness and a gloss: that is what tells it from blood and from slag
    vec2 m = vP * vS.xy; float R = min(vS.x, vS.y), vis = uHasDepth > 0.5 ? smoothstep(-0.45, -0.25, sceneZ() - vZ) : 1.0, heat = vC.z, al, rim, H; vec4 n1 = texture2D(tNoise, m * 0.21 + vC.y * 3.1), n2 = texture2D(tNoise, m * 0.8 - vC.y * 5.3);
    if (vS.z < 10.5) { vec2 q = abs(m) - (vS.xy - R); float r = (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)) / R, rag = r + (n1.r - 0.5) * 0.55 + (n2.g - 0.5) * 0.12; al = 1.0 - smoothstep(0.72, 0.75, rag); rim = smoothstep(0.50, 0.72, rag); H = 0.10 * (1.0 - pow(clamp(rag / 0.75, 0.0, 1.0), 5.0)) + 0.030 * n1.g; }
    else {
      float r = length(vP), a = atan(vP.y, vP.x), rag = r + (n1.r - 0.5) * 0.13 + (n2.g - 0.5) * 0.05, aa = max(fwidth(r), 0.006); al = 1.0 - smoothstep(0.93, 0.955, rag); rim = smoothstep(0.80, 0.93, rag);
      float cut = band(r - 0.70, 0.022, aa) + band(r - 0.44, 0.014, aa) + smoothstep(0.50, 0.50 + aa, r) * smoothstep(0.64, 0.64 - aa, r) * step(0.34, fract(a * 30.0 / 6.28318 + vC.y)) * step(0.14, fract(a * 3.0 / 6.28318)); // the clause runs round it
      vec2 p = vP; cut += band(p.x, 0.018, aa) * step(abs(p.y + 0.02), 0.32) + band(p.y - 0.20, 0.018, aa) * step(abs(p.x), 0.27); p.x = abs(p.x) - 0.25; cut += band(length(p - vec2(0.0, -0.02)) - 0.11, 0.018, aa) * step(p.y, -0.02) + band(p.y + 0.02, 0.012, aa) * step(abs(p.x), 0.12); // his scales
      cut = clamp(cut, 0.0, 1.0); H = 0.14 * smoothstep(0.62, 0.84, rag) * (1.0 - pow(clamp(rag / 0.95, 0.0, 1.0), 9.0)) - 0.022 * cut + 0.012 * n1.g; heat *= 0.78 + 0.62 * cut; rim = max(rim, 0.0); }
    al *= vis * vC.x; if (al < 0.004) discard;
    vec3 N = vec3(0.0, 1.0, 0.0), dx = dFdx(vW), dy = dFdy(vW), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(H) * r1 + dFdy(H) * r2); N = normalize(max(abs(det), 1e-9) * N - g);
    vec3 V = normalize(cameraPosition - vW), Q = normalize(V + uSunDir); float crack = smoothstep(0.50, 0.85, n1.a * 0.5 + n2.a * 0.55), T = clamp(heat * 1.25 - (1.0 - min(heat, 1.0)) * 0.55 * (1.0 - crack) - 0.30 * rim, 0.0, 1.3), fr = 0.04 + 0.6 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
    vec3 c = vec3(0.034, 0.0010, 0.0052) * (uSunCol * max(dot(N, uSunDir), 0.0) + uAmbM) + uSunCol * pow(max(dot(N, Q), 0.0), 110.0) * 1.5 + uAmbM * fr * (0.6 + 1.2 * smoothstep(0.2, 1.0, N.y)); // it lies cold: dark red, wet
    c += mix(vec3(0.42, 0.008, 0.010), vec3(1.0, 0.012, 0.16), smoothstep(0.25, 0.85, T)) * T * T * (0.62 + 0.55 * n2.g) * mix(uHot, 1.0, 0.4); /* no brighter, or it burns out to pink */ c = mix(c, vHaze.rgb, vHaze.a * 0.4) * al; gl_FragColor = vec4(c, al);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  if (vS.z > 7.5) { // ink. 8: a pool that has run out over the floor, 9: the print of the company seal. vC: opacity, seed, how fresh (it glows while it is)
    vec2 m = vP * vS.xy; float R = min(vS.x, vS.y), vis = uHasDepth > 0.5 ? smoothstep(-0.45, -0.25, sceneZ() - vZ) : 1.0, al, rim, fresh = vC.z; vec4 n1 = texture2D(tNoise, m * 0.17 + vC.y * 3.1), n2 = texture2D(tNoise, m * 0.62 - vC.y * 5.3); vec3 c;
    if (vS.z < 8.5) {
      vec2 q = abs(m) - (vS.xy - R); float r = (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)) / R, rag = r + (n1.r - 0.5) * 0.75 + (n2.g - 0.5) * 0.34; float body = 1.0 - smoothstep(0.66, 0.70, rag), drops = smoothstep(0.66, 0.70, n2.a * 0.7 + n1.b * 0.35) * (1.0 - smoothstep(0.80, 0.98, r)); al = max(body, drops); rim = smoothstep(0.36, 0.68, rag) * body + 0.5 * drops;
    } else {
      float r = length(vP), a = atan(vP.y, vP.x), aa = max(fwidth(r), 0.004); float o = band(r - 0.90, 0.045, aa) + band(r - 0.80, 0.012, aa) + band(r - 0.53, 0.02, aa); float ch = fract(a * 34.0 / 6.28318 + vC.y), word = step(0.12, fract(a * 4.0 / 6.28318)); o += smoothstep(0.62, 0.62 + aa, r) * smoothstep(0.74, 0.74 - aa, r) * step(0.30, ch) * word; // the name of the company runs round it
      float sp = abs(fract(a * 8.0 / 6.28318) - 0.5) * r * 0.785; o += (1.0 - smoothstep(0.035, 0.035 + aa, abs(sp - 0.0))) * step(r, 0.42) * step(0.16, r) + band(r - 0.42, 0.028, aa) + (1.0 - smoothstep(0.12, 0.12 + aa, r)); // a wheel
      al = clamp(o, 0.0, 1.0) * (0.45 + 0.55 * smoothstep(0.30, 0.55, n1.r * 0.6 + n2.g * 0.5)) * step(r, 0.97); rim = al * 0.8; }
    al *= vis * vC.x; if (al < 0.004) discard; c = vec3(0.004, 0.011, 0.055) * 1.0 + vec3(0.02, 0.075, 0.62) * (rim * (vS.z < 8.5 ? 0.13 + 2.6 * fresh : 0.30 + 2.6 * fresh) + 0.9 * fresh); c = mix(c * al, vHaze.rgb * al, vHaze.a * 0.4); gl_FragColor = vec4(c, al * 0.94);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  if (vS.z > 5.5) { // 6: the shadow something in the air throws on sunlit ground (vC: strength, roundness, seed). 7: a ring running out over the paving (vC.x radius now, vC.y opacity)
    vec2 m = vP * vS.xy; float vis = uHasDepth > 0.5 ? smoothstep(-0.45, -0.25, sceneZ() - vZ) : 1.0, al; vec3 c = vec3(0.0);
    if (vS.z < 6.5) { vec4 n = texture2D(tNoise, m * 0.13 + vC.z * 7.0); float r = length(vP), e = mix(max(abs(vP.x), abs(vP.y) * 0.98), r, vC.y); al = vC.x * smoothstep(1.0, 0.45, e + (n.r - 0.5) * 0.45) * vis; }
    else { float d = length(m) - vC.x, ang = atan(vP.y, vP.x), n = texture2D(tNoise, vec2(ang * 1.9, uTime * 0.4)).r - 0.5; float line = exp(-pow((d + 0.10) * 5.5, 2.0)), wake = smoothstep(-3.4 + n * 1.6, 0.0, d) * smoothstep(0.12, -0.05, d); al = clamp(0.95 * line + 0.50 * wake, 0.0, 0.95) * vis * vC.y; c = vec3(0.035, 0.11, 1.0) * (line * 2.6 + wake * wake * 0.55) * vis * vC.y; }
    if (al < 0.004) discard; c = mix(c, vHaze.rgb * al, vHaze.a * 0.4); gl_FragColor = vec4(c, al);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  if (vS.z > 4.5) { // 5: live rail. Everything between the rails is charged: a thin sheen with veins that jump about
    vec2 m = vP * vS.xy, q = m * 0.42; float j = floor(uTime * 17.0); vec2 o = vec2(fract(j * 0.371), fract(j * 0.713)); float n1 = texture2D(tNoise, q + o).r - 0.5, n2 = texture2D(tNoise, q * 2.3 - o * 1.7).g - 0.5; float vein = pow(clamp(1.0 - abs(n1 * 0.7 + n2 * 0.5) * 9.0, 0.0, 1.0), 3.0), edge = smoothstep(1.0, 0.9, abs(vP.x)) * smoothstep(1.0, 0.97, abs(vP.y)), rail = exp(-pow((abs(vP.x) - 0.72) * vS.x * 7.0, 2.0));
    float vis = (uHasDepth > 0.5 ? smoothstep(-0.45, -0.25, sceneZ() - vZ) : 1.0) * edge * vC.z; float al = 0.30 * vis; vec3 c = (vec3(0.50, 0.34, 1.0) * (0.10 + 1.7 * vein + 1.5 * rail * (0.6 + 0.4 * sin(uTime * 61.0 + m.y * 3.0))) + vec3(0.9, 0.85, 1.0) * vein * vein * 1.6) * vis * uHot; c = mix(c, vHaze.rgb * al, vHaze.a * 0.5); if (al < 0.004) discard; gl_FragColor = vec4(c, al);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  if (vS.z > 1.5 && vS.z < 3.5) { // 2: molten pool, 3: burning floor. vC = heat, seed, opacity, age in seconds
    vec2 m = vP * vS.xy; float R = min(vS.x, vS.y); vec2 q = abs(m) - (vS.xy - R); float r = (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)) / R, h = vC.x; vec2 s = m + vC.y * 17.3;
    vec4 n1 = texture2D(tNoise, s * 0.19 + uTime * 0.006 * h), n2 = texture2D(tNoise, s * 0.61 - uTime * 0.012 * h); float rag = r + (n1.r - 0.5) * 0.42 + (n2.g - 0.5) * 0.20; float vz = smoothstep(-0.10 - 0.012 * vZ, -0.02, uHasDepth > 0.5 ? sceneZ() - vZ : 1.0); vec3 c; float al;
    if (vS.z < 2.5) { // skin forms in plates; the cracks between them stay bright longest
      al = 1.0 - smoothstep(0.86, 0.93, rag); float crack = smoothstep(0.55, 0.95, n1.a * 0.55 + n2.a * 0.55), cool = 1.0 - h; float T = h * 1.18 - 0.30 * rag * (0.4 + cool) - cool * 0.75 * (1.0 - crack) - 0.22 * (n2.g - 0.4) - 0.35 * smoothstep(0.70, 0.95, rag);
      c = slagRamp(max(T, 0.0)) * 4.2 * uHot + vec3(0.010, 0.009, 0.008); al *= vz * vC.z;
    } else { // soot with embers crawling through it, hotter towards the middle
      float edge = 1.0 - smoothstep(0.55, 1.0, rag); float vein = smoothstep(0.50, 0.92, n2.a * 0.7 + n1.a * 0.4) * (0.6 + 0.4 * sin(uTime * 5.0 + n1.g * 25.0)); float T = h * (0.30 + 0.75 * vein) * smoothstep(1.0, 0.25, rag); c = slagRamp(T) * 4.5 * uHot + vec3(1.0, 0.30, 0.05) * 0.16 * uHot * h * edge + vec3(0.006); al = edge * 0.72 * vz * vC.z; c *= edge; if (al > 0.0) c /= max(0.72, 0.01); }
    c *= al; c = mix(c, vHaze.rgb * al, vHaze.a * 0.5); if (al < 0.004) discard; gl_FragColor = vec4(c, al);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  float blink = 0.72 + 0.28 * sin(uTime * mix(9.0, 34.0, t * t));
  if (vS.z < 0.5) {
    float r = length(vP), R = vS.x, m = r * R, aa = max(fwidth(m), 0.004); if (r > 1.0) discard; float ang = atan(vP.y, vP.x);
    float rim = band(m - (R - 0.10), 0.085, aa), rim2 = band(m - (R - 0.34), 0.025, aa); float dash = step(0.42, fract(ang * 12.0 / 6.28318 + uTime * 0.25)) * band(m - (R - 0.52), 0.07, aa);
    float fill = 1.0 - smoothstep(t * R - 0.02, t * R + aa, m), edge = band(m - t * R, 0.05, aa); float hatch = smoothstep(0.45, 0.55, abs(fract((vP.x + vP.y) * R * 0.9 - uTime * 0.6) - 0.5) * 2.0);
    a = 0.42 + 0.22 * fill + 0.36 * max(rim, dash); e = rim * 1.0 + rim2 * 0.7 + dash * 0.85 + edge * 0.9 + fill * (0.10 + 0.12 * hatch) + 0.03 * hatch; float cross = max(band(vP.x * R, 0.03, aa), band(vP.y * R, 0.03, aa)) * smoothstep(0.32, 0.30, r) * step(0.10, r); e += cross * 0.9;
  } else if (vS.z > 3.5) { // a road: chevrons run the way the wagon will, a bright front fills it from the gate as the time runs out
    float x = vP.x * vS.x, s = vP.y, L = vS.y, aa = max(fwidth(x) + fwidth(s), 0.006), front = t * L; float side = band(abs(x) - (vS.x - 0.11), 0.09, aa), end = band(s - (L - 0.16), 0.13, aa); float c1 = fract((s - abs(x) * 0.95) / 2.4 - uTime * mix(1.7, 3.4, t)), w = aa / 2.4; float chev = smoothstep(0.0, w + 0.03, c1) * (1.0 - smoothstep(0.40, 0.42 + w, c1)) * smoothstep(vS.x, vS.x - 0.3, abs(x)); float fill = 1.0 - smoothstep(front - 0.05, front + 0.05 + aa, s), head = exp(-pow((s - front) * 0.9, 2.0));
    a = 0.58 + 0.16 * fill + 0.30 * max(side, end); e = max(side, end) * 1.05 + chev * (0.42 + 0.60 * fill) + fill * 0.12 + head * 0.55;
  } else {
    vec2 m = vP * vS.xy; float aa = max(fwidth(m.x) + fwidth(m.y), 0.005); float side = band(abs(m.x) - (vS.x - 0.08), 0.06, aa), ends = band(abs(m.y) - (vS.y - 0.08), 0.06, aa);
    float u = vP.y * 0.5 + 0.5; float ch = fract((m.y - abs(m.x) * 0.8) / 1.6 - uTime * mix(1.2, 3.2, t)); float chev = smoothstep(0.0, aa / 1.6 + 0.02, ch) * (1.0 - smoothstep(0.36, 0.38 + aa, ch)); float fill = 1.0 - smoothstep(t - 0.004, t + 0.004, u);
    a = 0.42 + 0.22 * fill + 0.36 * max(side, ends); e = max(side, ends) + chev * (0.20 + 0.62 * fill) + fill * 0.08 + band((u - t) * vS.y * 2.0, 0.06, aa) * 0.9;
  }
  float vis = uHasDepth > 0.5 ? smoothstep(-0.45, -0.25, sceneZ() - vZ) : 1.0; float in_ = smoothstep(0.0, 0.08, t + 0.02); a *= vis * in_; e *= vis * in_ * blink * mix(uHot, 1.0, 0.35);
  vec2 nu = vP * vS.xy; float grit = texture2D(tNoise, nu * 0.21).g * 0.6 + texture2D(tNoise, nu * 0.83).b * 0.4; e *= 0.62 + 0.62 * grit; // looks painted on by light, not printed
  float hot = smoothstep(0.55, 1.1, e) * (vS.z > 3.5 ? 0.25 : 1.0); float ink = smoothstep(0.34, 0.22, max(vC.r, vC.g) / max(vC.b, 1e-4)); float wax = step(vC.g, vC.r * 0.05) * step(vC.r * 0.08, vC.b) * (1.0 - ink); /* the Underwriter's crimson stays crimson where it is brightest */ float star = step(vC.r, vC.g * 0.06) * step(vC.g * 0.25, vC.b) * step(vC.b, vC.g * 0.6); /* starboard green too */ float pen = step(vC.g, vC.b * 0.13) * step(vC.b * 0.3, vC.r) * step(vC.r, vC.b * 0.6); /* and stamp purple */ float lode = step(vC.r, vC.b * 0.3) * step(vC.b * 0.14, vC.r) * step(vC.g, vC.b * 0.14); /* lodestone */ float crown = step(vC.b, vC.r * 0.04) * step(vC.r * 0.4, vC.g); /* sovereign gold has a pale yellow heart, plate amber an orange one */ vec3 c = (vC.rgb * e * 2.3 + mix(mix(mix(mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.86, 0.42), crown), mix(vec3(0.10, 0.24, 1.0), vec3(0.40, 0.30, 1.0), lode), ink), vec3(1.0, 0.10, 0.28), wax), vec3(0.06, 1.0, 0.46), star) * (1.0 - pen) * hot * e * 1.5 * max(vC.r, max(vC.g, vC.b))) + vC.rgb * vec3(0.04) * a; c *= mix(1.0, 0.4, max(star, pen)); a = max(a, max(max(pen, lode), crown) * clamp(e, 0.0, 0.9)); c = mix(c, vHaze.rgb * a, vHaze.a * 0.4); gl_FragColor = vec4(c, clamp(a, 0.0, 0.92));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
/** Ground warnings. One draw call for all of them. */
export class Telegraphs {
  constructor({ cap = 320, uniforms, haze }) {
    this.cap = cap; const g = (this.geometry = new InstancedBufferGeometry()); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.ib = new InstancedInterleavedBuffer(new Float32Array(cap * 16), 16); this.ib.setUsage(DynamicDrawUsage); ['iA', 'iB', 'iC', 'iD'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.ib, 4, i * 4))); g.instanceCount = 0; this.n = 0;
    this.material = new ShaderMaterial({ name: 'fx_telegraph', uniforms, vertexShader: haze + TVERT, fragmentShader: DEPTH + TFRAG, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }); this.mesh = new Mesh(g, this.material); this.mesh.name = 'fx_telegraph'; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  add(type, c, x, y, hw, hl, col, t) { if (this.n >= this.cap) return; const a = this.ib.array, o = this.n++ * 16; a[o] = c.x; a[o + 1] = c.y; a[o + 2] = c.z; a[o + 3] = hw; a[o + 4] = x.x; a[o + 5] = x.y; a[o + 6] = x.z; a[o + 7] = hl; a[o + 8] = y.x; a[o + 9] = y.y; a[o + 10] = y.z; a[o + 11] = type; a[o + 12] = col[0]; a[o + 13] = col[1]; a[o + 14] = col[2]; a[o + 15] = t; }
  /** One length of a road: a to b, half width, metres before a, angles of the cross lines at a and b, length of the whole road. */
  road(a, b, hw, s, ha, hb, total, col, t) { if (this.n >= this.cap) return; const d = this.ib.array, o = this.n++ * 16; d[o] = a.x; d[o + 1] = a.y; d[o + 2] = a.z; d[o + 3] = hw; d[o + 4] = b.x; d[o + 5] = b.y; d[o + 6] = b.z; d[o + 7] = s; d[o + 8] = ha; d[o + 9] = hb; d[o + 10] = total; d[o + 11] = 4; d[o + 12] = col[0]; d[o + 13] = col[1]; d[o + 14] = col[2]; d[o + 15] = t; }
  end() { this.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, this.n * 16); this.ib.needsUpdate = true; } }
}
