// The air over the Cut (part eight): a glow round every working lamp, mist lying on the pounds, and the bank of fog that stands out at sea in the small hours. One draw each; lamps and mist on the FX layer, so that they end softly against stone.
import { AdditiveBlending, DoubleSide, DynamicDrawUsage, Mesh, ShaderMaterial } from 'three';
import { ATMO_GLSL, atmoUniforms } from '../render/atmosphere.js'; import { PIT_GLSL, pitUniforms } from '../render/pit.js'; import { CANAL_GLSL, canalUniforms } from '../render/canal.js'; import { LAYERS } from '../core/layers.js'; import { CARS8, CUT } from '../world/layout.js'; import { RNG } from '../core/math.js'; import { cards } from './cut.js';

const DEPTH = /* glsl */`uniform highp sampler2D tDepth; uniform vec2 uResolution, uNearFar; uniform float uHasDepth; float sceneZ() { float d = texture2D(tDepth, gl_FragCoord.xy / uResolution).x; return uHasDepth > 0.5 ? uNearFar.x * uNearFar.y / max(uNearFar.y - d * (uNearFar.y - uNearFar.x), 1e-6) : 1e4; }`;
const depthOf = (fx) => ({ tDepth: fx?.tDepth ?? { value: null }, uHasDepth: fx?.uHasDepth ?? { value: 0 }, uResolution: fx?.uResolution ?? { value: null }, uNearFar: fx?.uNearFar ?? { value: null } });
/** Most lamps that get a glow. */ const MOST = 128;
/** Glow round the lamps of ctx.render.water (and so round whatever setLamps() was given): it goes out with them. */
export class LampGlow {
  constructor(group, fx) {
    const g = cards({ iAt: [4, new Float32Array(MOST * 4)], iCol: [3, new Float32Array(MOST * 3)] }, 0); this.at = g.attributes.iAt.setUsage(DynamicDrawUsage); this.col = g.attributes.iCol.setUsage(DynamicDrawUsage); this.u = { ...atmoUniforms, ...depthOf(fx), uHalo: { value: 0 }, uPx: { value: 0.001 } };
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, fog: false,
      vertexShader: /* glsl */`${ATMO_GLSL} attribute vec4 iAt; attribute vec3 iCol; uniform float uHalo, uPx; varying vec2 vUv; varying vec3 vCol; varying vec2 vK;
void main() { vec3 r = iAt.xyz - cameraPosition; float d = length(r), size = 0.55 + 1.5 * uHalo, k = max(size, d * uPx * 5.0); vec4 v = viewMatrix * vec4(iAt.xyz, 1.0); v.xyz -= normalize(v.xyz) * min(0.3, d * 0.5); v.xy += position.xy * k; vUv = position.xy * k; vK = vec2(-v.z, size); vCol = iCol * iAt.w * atmoTransmittance(r) * smoothstep(0.4, 2.0, d) * pow(size / k, 0.8); gl_Position = iAt.w > 0.002 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: /* glsl */`varying vec2 vUv; varying vec3 vCol; varying vec2 vK; uniform float uHalo; ${DEPTH}
void main() { float r = length(vUv), k = 1.0 - r / vK.y; float far = max(fwidth(vUv.x) * 1.2, 0.075), core = exp(-r * r / (far * far)) * min(1.0, 0.0085 / (far * far)); if (k <= 0.0 && core < 0.003) discard; k = max(k, 0.0); gl_FragColor = vec4(vCol * clamp((sceneZ() - vK.x) / 0.5 + 0.5, 0.0, 1.0) * (core * 7.0 + (0.05 + 0.17 * uHalo) * k * k * k + 0.05 * uHalo * exp(-r * 2.6) * k), 1.0); }` }));
    this.mesh.name = 'env_cut_glow'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.layers.set(LAYERS.FX); group.add(this.mesh);
  }
  /** lists: of {pos, color, power}. */
  update(on, halo, px, a = [], b = []) { this.mesh.visible = on; if (!on) return; this.u.uHalo.value = halo; this.u.uPx.value = px; let n = 0; const A = this.at.array, C = this.col.array; for (const L of [a, b]) for (const l of L) { if (n >= MOST || !(l.power > 0.002)) continue; A[n * 4] = l.pos.x; A[n * 4 + 1] = l.pos.y; A[n * 4 + 2] = l.pos.z; A[n * 4 + 3] = l.power; const c = l.color; C[n * 3] = c.r ?? c[0]; C[n * 3 + 1] = c.g ?? c[1]; C[n * 3 + 2] = c.b ?? c[2]; n++; } this.mesh.geometry.instanceCount = n; this.at.needsUpdate = this.col.needsUpdate = true; }
}

/** Every pound with a sky over it: which one, world x0, z0, x1, z1. */
export const MISTY = CARS8.flatMap((c) => (c.roofed ? [] : c.pounds.map((p) => ({ platform: c.id, id: p.id, def: p, y: c.at[1], rect: [p.box[0], p.box[1] + c.at[2], p.box[2], p.box[3] + c.at[2]] }))));
const LAYERS_OF = [0.22, 0.55, 1.0];
export class Mist {
  constructor(group, fx, light, noise) {
    const P = [], D = []; for (const m of MISTY) for (const h of LAYERS_OF) { const [a, b, c, d] = m.rect; P.push((a + c) / 2, 0, (b + d) / 2, h); D.push((c - a) / 2, (d - b) / 2); } const n = P.length / 4, g = cards({ iPos: [4, P], iDim: [2, D] }, n); this.pos = g.attributes.iPos.setUsage(DynamicDrawUsage); this.u = { ...atmoUniforms, ...pitUniforms, ...canalUniforms, ...light, ...depthOf(fx), tNoise: { value: noise }, uT: { value: 0 }, uAmount: { value: 0 } };
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, fog: false,
      vertexShader: /* glsl */`attribute vec4 iPos; attribute vec2 iDim; varying vec3 vAt; varying float vH, vZ; void main() { vAt = vec3(iPos.x + position.x * iDim.x, iPos.y + iPos.w, iPos.z + position.y * iDim.y); vH = iPos.w; vec4 v = viewMatrix * vec4(vAt, 1.0); vZ = -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */`${ATMO_GLSL} ${PIT_GLSL} ${CANAL_GLSL} ${DEPTH} varying vec3 vAt; varying float vH, vZ; uniform sampler2D tNoise; uniform vec3 uSunCol, uSkyE; uniform float uT, uAmount;
void main() { vec3 ray = vAt - cameraPosition; float d = length(ray); vec3 V = ray / d; vec2 p = vAt.xz + vec2(0.0, vH * 7.0); float n = texture2D(tNoise, p / 46.0 + vec2(uT * 0.0016, uT * 0.0007)).r * 0.55 + texture2D(tNoise, p.yx / 17.0 + vec2(-uT * 0.0021, uT * 0.0030)).a * 0.45;
  float a = uAmount * smoothstep(0.24, 0.92, n + 0.10 - vH * 0.10) * (0.62 - 0.30 * vH) * clamp((sceneZ() - vZ) / 1.6, 0.0, 1.0) * smoothstep(1.5, 9.0, d) * mix(0.75, 0.24, smoothstep(0.05, 0.6, abs(V.y))); if (a < 0.003) discard;
  float fwd = pow(max(dot(V, uAtmo[2].xyz), 0.0), 4.0); vec3 c = 0.3183 * (uSunCol * (0.16 + 0.8 * fwd) + uSkyE * 0.9) + uHpCut[2].rgb * uHpCut[0].w * hpCutField(vAt + vec3(0.0, 0.6, 0.0)).w * 0.085; gl_FragColor = vec4(atmoApply(c, ray), a); }` })); this.mesh.name = 'env_cut_mist'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.layers.set(LAYERS.FX); this.mesh.renderOrder = -80; group.add(this.mesh);
  }
  /** pounds: convoyArt.pounds, whose levels it follows. */
  update(t, amount, pounds) { this.mesh.visible = amount > 0.005; if (!this.mesh.visible) return; this.u.uT.value = t % 3600; this.u.uAmount.value = amount; const A = this.pos.array; let i = 0; for (const m of MISTY) { const y = m.y + (pounds?.get?.(m.platform, m.id)?.level ?? m.def[m.def.rest]); for (let k = 0; k < LAYERS_OF.length; k++) A[i++ * 4 + 1] = y; } this.pos.needsUpdate = true; }
}

/** Fog standing out at sea: three ragged walls one behind the other, which come in slowly. */
export class Bank {
  constructor(group, light, noise) {
    const r = new RNG(77), P = [], D = []; for (const [z, h] of [[-980, 74], [-660, 52], [-430, 30]]) { P.push(0, CUT.sea.low, z, h); D.push(3400, r.next()); } this.u = { ...atmoUniforms, ...light, tNoise: { value: noise }, uT: { value: 0 }, uAmount: { value: 0 } };
    this.mesh = new Mesh(cards({ iPos: [4, P], iDim: [2, D] }, 3), new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: DoubleSide, fog: false,
      vertexShader: /* glsl */`attribute vec4 iPos; attribute vec2 iDim; varying vec3 vRay; varying vec3 vQ; void main() { float h = position.y * 0.5 + 0.5; vec3 p = vec3(iPos.x + position.x * iDim.x, iPos.y + h * iPos.w, iPos.z); vQ = vec3(p.x, h, iDim.y); vRay = p - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */`${ATMO_GLSL} varying vec3 vRay, vQ; uniform sampler2D tNoise; uniform vec3 uSunCol, uSkyE; uniform float uT, uAmount;
void main() { float x = vQ.x + vQ.z * 900.0 + uT * (1.0 + vQ.z), n = texture2D(tNoise, vec2(x / 900.0, vQ.y * 0.10 + vQ.z)).r * 0.6 + texture2D(tNoise, vec2(x / 260.0, vQ.y * 0.22 + vQ.z * 3.0 - uT * 0.0006)).a * 0.4; float a = uAmount * 0.86 * smoothstep(0.0, 0.5, 1.0 - vQ.y + (n - 0.56) * 1.5) * smoothstep(1.0, 0.72, vQ.y) * smoothstep(3300.0, 1500.0, abs(vQ.x)); if (a < 0.004) discard;
  vec3 V = normalize(vRay); float fwd = pow(max(dot(V, uAtmo[2].xyz), 0.0), 3.0); vec3 c = 0.3183 * (uSunCol * (0.18 + 0.6 * fwd) + uSkyE * (0.75 + 0.5 * n)); gl_FragColor = vec4(mix(atmoInscatter(V), c, 0.6), a); }` })); this.mesh.name = 'env_cut_bank'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 967; group.add(this.mesh);
  }
  update(t, amount) { this.mesh.visible = amount > 0.005; this.u.uT.value = t % 3600; this.u.uAmount.value = amount; }
}
