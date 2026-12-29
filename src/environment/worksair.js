// The air over the ice works (part nine): sea smoke standing on the open leads, the plume of the engine house's stack, which is the only smoke there is this morning, and diamond dust, crystals that hang in the cold and flash where the sun is on them. One draw each.
import { AdditiveBlending, BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, ShaderMaterial, Vector3 } from 'three';
import { ATMO_GLSL, atmoUniforms } from '../render/atmosphere.js'; import { PCF, lightUniforms, shelterAt } from '../render/lighting.js'; import { LAYERS } from '../core/layers.js'; import { RNG, damp } from '../core/math.js'; import { WORKS } from '../world/layout.js';
import { cards } from './cut.js'; import { LEADS, STACK, leadAt } from './works.js';

const LIT = /* glsl */`uniform sampler2D tNoise; uniform vec3 uSunCol, uSkyE; uniform float uT, uAmount;
/** Fog in the sun: bright against it, blue-white away from it. */ vec3 smokeLit(vec3 V, float thick) { float mu = max(dot(V, uAtmo[2].xyz), 0.0); return 0.3183 * (uSunCol * (0.20 + 0.16 * thick + 1.1 * pow(mu, 5.0)) + uSkyE * (0.62 + 0.30 * thick)); }`;
/** Cards over the leads: x, z, half width, height, own number; those far out stand further apart and are bigger. */
export const PUFFS = LEADS.flatMap((L, k) => { const r = new RNG(90 + k), gap = 4.6 + L[5] * 2.2, out = []; for (let t = -L[4] * 0.86; t < L[4] * 0.86; t += gap * r.range(0.7, 1.3)) { const [x, z] = leadAt(L, t), s = r.range(0.7, 1.25); out.push([x, z, (4 + L[5] * 1.7) * s, (2.6 + L[5] * 0.95) * s * r.range(0.8, 1.3), r.next()]); } return out; });
export class SeaSmoke {
  constructor(group, light, noise) {
    const P = PUFFS.flatMap((p) => [p[0], p[1], p[2], p[3]]), S = PUFFS.map((p) => p[4]); this.u = { ...atmoUniforms, ...light, tNoise: { value: noise }, uT: { value: 0 }, uAmount: { value: 0 }, uWind: { value: new Vector3() } };
    this.mesh = new Mesh(cards({ iPos: [4, P], iSeed: [1, S] }, PUFFS.length), new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: DoubleSide, fog: false,
      vertexShader: /* glsl */`attribute vec4 iPos; attribute float iSeed; uniform vec3 uWind; uniform float uAmount; varying vec3 vRay, vQ; varying vec2 vUv;
void main() { float h = position.y * 0.5 + 0.5, high = iPos.w * (0.65 + 0.9 * uAmount); vec3 c = vec3(iPos.x, ${WORKS.sea.toFixed(2)}, iPos.y), r = c - cameraPosition; vec2 side = normalize(vec2(-r.z, r.x) + 1e-4); vec3 p = c + vec3(side.x, 0.0, side.y) * position.x * iPos.z + vec3(uWind.x, 0.0, uWind.z) * h * h * high * 0.35; p.y += h * high; vUv = vec2(position.x, h); vQ = vec3(position.x * iPos.z + iSeed * 97.0, h * high, iSeed); vRay = p - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */`${ATMO_GLSL} varying vec3 vRay, vQ; varying vec2 vUv; ${LIT}
void main() { float t = uT * (0.8 + 0.4 * vQ.z), n = texture2D(tNoise, vec2(vQ.x / 23.0, (vQ.y - t * 0.55) / 31.0)).r * 0.6 + texture2D(tNoise, vec2(vQ.x / 7.9 + 0.3, (vQ.y - t * 0.9) / 12.0)).a * 0.4, d = length(vRay), h = vUv.y;
  float a = uAmount * 0.62 * smoothstep(0.30 + 0.42 * h, 0.80 + 0.25 * h, n + 0.16) * smoothstep(1.0, 0.35, abs(vUv.x)) * smoothstep(1.0, 0.25, h) * smoothstep(0.0, 0.10, h) * smoothstep(4.0, 22.0, d); if (a < 0.004) discard; gl_FragColor = vec4(atmoApply(smokeLit(vRay / d, n), vRay), a); }` })); this.mesh.name = 'env_works_smoke'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 966; group.add(this.mesh);
  }
  update(t, amount, wind) { this.mesh.visible = amount > 0.005; if (!this.mesh.visible) return; this.u.uT.value = t % 3600; this.u.uAmount.value = amount; if (wind) this.u.uWind.value.copy(wind); }
}

/** Puffs of the stack at once, and how long one lives (s). */ const PLUME = 34, LIFE = 26;
export class Plume {
  constructor(group, light, noise) {
    const r = new RNG(61), D = Array.from({ length: PLUME }, (_, i) => [i / PLUME, r.next(), r.range(-1, 1), r.range(-1, 1)]).flat(); /** How hard the boilers are fired, 0..1: what is asked for, what there is. */ this.want = this.v = 1; this.t = 0; this.u = { ...atmoUniforms, ...light, tNoise: { value: noise }, uT: { value: 0 }, uAmount: { value: 0 }, uWind: { value: new Vector3() }, uAge: { value: 0 } };
    this.mesh = new Mesh(cards({ iPuff: [4, D] }, PLUME), new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: DoubleSide, fog: false,
      vertexShader: /* glsl */`attribute vec4 iPuff; uniform float uT; uniform vec3 uWind; varying vec2 vUv; varying vec3 vRay; varying vec3 vK;
void main() { float k = fract(iPuff.x + uT / ${LIFE.toFixed(1)}), s = k * ${LIFE.toFixed(1)}, size = 1.7 + 11.0 * pow(k, 0.75); vec3 c = vec3(${STACK[0].toFixed(2)}, ${(STACK[2] - 0.6).toFixed(2)}, ${STACK[1].toFixed(2)}) + vec3(0.0, 24.0 * (1.0 - exp(-s * 0.13)) + 0.35 * s, 0.0) + (uWind + vec3(0.45, 0.0, 0.25)) * s * smoothstep(0.0, 7.0, s) + vec3(iPuff.z, iPuff.w * 0.5, iPuff.w) * size * 0.22, r = c - cameraPosition;
  vec3 a = normalize(vec3(-r.z, 0.0, r.x) + 1e-4), b = normalize(cross(a, r)); float q = iPuff.y * 6.283 + s * 0.05 * iPuff.z; vec2 e = mat2(cos(q), sin(q), -sin(q), cos(q)) * position.xy; c += (a * e.x + b * e.y) * size; vUv = position.xy; vRay = c - cameraPosition; vK = vec3(k, iPuff.y, e.y); gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.0); }`,
      fragmentShader: /* glsl */`${ATMO_GLSL} varying vec2 vUv; varying vec3 vRay, vK; ${LIT}
void main() { float r = length(vUv); if (r > 1.0) discard; float n = texture2D(tNoise, vUv * 0.16 + vK.yy * vec2(3.1, 7.7)).r * 0.65 + texture2D(tNoise, vUv * 0.43 + vK.yy * 5.3).a * 0.35, a = uAmount * 0.72 * smoothstep(0.0, 0.03, vK.x) * pow(1.0 - vK.x, 1.4) * smoothstep(0.95, 0.10, r + (0.5 - n) * 1.1); if (a < 0.004) discard;
  vec3 V = normalize(vRay); float up = 0.5 + 0.5 * clamp(vK.z + (n - 0.5) * 1.4, -1.0, 1.0); vec3 c = smokeLit(V, up) * mix(0.55, 1.0, up) * mix(vec3(0.62, 0.58, 0.56), vec3(1.0), smoothstep(0.02, 0.35, vK.x)); gl_FragColor = vec4(atmoApply(c, vRay), a); }` })); this.mesh.name = 'env_works_plume'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 967; group.add(this.mesh);
  }
  reset() { this.want = this.v = 1; }
  update(dt, on, wind) { this.t = (this.t + Math.max(dt, 0)) % (LIFE * 100); this.v = damp(this.v, this.want, 0.16, Math.max(dt, 0)); this.mesh.visible = on > 0.01 && this.v > 0.02; if (!this.mesh.visible) return; this.u.uT.value = this.t; this.u.uAmount.value = on * Math.min(1, this.v * 1.1); if (wind) this.u.uWind.value.copy(wind); }
}

export const CRYSTALS = 1000; const ROOM = [34, 15, 34];
/** Like the motes of Head Office (motes.js): a room that wraps round the camera, every crystal looks itself up in the sun's shadow map. They tumble, and one flashes when a face of it happens to mirror the sun, most of them below it and towards it. */
export class DiamondDust {
  constructor(ctx, group) {
    this.ctx = ctx; const f = ctx.render?.fxUniforms, r = new RNG(909), g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: CRYSTALS * 4 }, () => r.next()), 4)); g.instanceCount = CRYSTALS; /** Share of them that is drawn, set by the quality level. */ this.density = 1;
    this.u = { ...lightUniforms, tSun: { value: null }, uSunMat: { value: new Matrix4() }, uSunCol: { value: new Vector3() }, uSunDir: { value: new Vector3(0, 1, 0) }, uTime: { value: 0 }, uPx: { value: 0.001 }, uAmount: { value: 0 }, tDepth: f?.tDepth ?? { value: null }, uResolution: f?.uResolution ?? { value: null }, uNearFar: f?.uNearFar ?? { value: null } };
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, fog: false,
      vertexShader: /* glsl */`precision highp sampler2DShadow; attribute vec4 seed; uniform sampler2DShadow tSun; uniform mat4 uSunMat; uniform vec3 uSunCol, uSunDir; uniform float uTime, uPx, uAmount; varying vec2 vUv; varying vec3 vCol; varying float vZ; ${PCF}
void main() { vec3 B = vec3(${ROOM.map((v) => v.toFixed(1)).join(', ')}), p = seed.xyz * B + vec3(0.16, -0.13, 0.10) * uTime * (0.6 + 0.8 * seed.w) + 0.3 * vec3(sin(uTime * 0.37 + seed.y * 40.0), 0.0, cos(uTime * 0.31 + seed.x * 45.0)); p = mod(p - cameraPosition + 0.5 * B, B) - 0.5 * B; float d = length(p); vec3 w = p + cameraPosition, V = p / max(d, 1e-3), e = abs(p) / (0.5 * B);
  float tw = pow(0.5 + 0.5 * sin(uTime * (2.2 + 4.5 * seed.w) + seed.x * 61.0), 26.0), mu = dot(V, uSunDir), lobe = 0.10 + 1.5 * pow(max(mu * 0.5 + 0.5, 0.0), 10.0) + 0.8 * exp(-pow((acos(clamp(mu, -1.0, 1.0)) - 0.384) / 0.05, 2.0)), fade = smoothstep(0.8, 2.2, d) * smoothstep(1.0, 0.72, max(e.x, max(e.y, e.z))), on = tw * fade * lobe; vCol = vec3(0.0); vUv = position.xy; vZ = 0.0; if (on * uAmount < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 c = (uSunMat * vec4(w, 1.0)).xyz; if (max(abs(c.x - 0.5), abs(c.y - 0.5)) < 0.49) on *= texture(tSun, vec3(c.x * 0.5, c.y, c.z - uHpLight[3].w)); float s = 0.0022 + 0.0022 * seed.y, r = max(s, d * uPx * 0.9); vCol = mix(vec3(1.0), 0.6 + 0.8 * vec3(seed.z, seed.w, seed.x), 0.35) * uSunCol * on * uAmount * 1.5 * min(1.0, (s * s) / (r * r) * 2.6 + 0.10); vec4 v = viewMatrix * vec4(w, 1.0); v.xy += position.xy * r * 1.6; vZ = -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */`uniform highp sampler2D tDepth; uniform vec2 uResolution, uNearFar; varying vec2 vUv; varying vec3 vCol; varying float vZ;
void main() { float d = texture2D(tDepth, gl_FragCoord.xy / uResolution).x; if (vZ > uNearFar.x * uNearFar.y / max(uNearFar.y - d * (uNearFar.y - uNearFar.x), 1e-6)) discard; float r = dot(vUv, vUv); if (r > 1.0) discard; gl_FragColor = vec4(vCol * (1.0 - r) * (1.0 - r), 1.0); }` })); this.mesh.name = 'env_works_dust'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.layers.set(LAYERS.FX); this.mesh.renderOrder = 42; group.add(this.mesh);
    this.mesh.onBeforeRender = () => { const s = this.ctx.environment?.sun?.shadow; if (s?.map) { this.u.tSun.value = s.map.depthTexture; this.u.uSunMat.value.copy(s.matrix); } };
  }
  update(amount, sun) { const c = this.ctx.camera, s = this.ctx.environment?.sun, on = amount > 0.01 && shelterAt(c.position) > 0.6 && !!s?.shadow?.isSunShadow && !!s.shadow.map; this.mesh.visible = on; if (!on) return; const u = this.u; this.mesh.geometry.instanceCount = Math.round(CRYSTALS * this.density); u.uAmount.value = amount; u.uSunCol.value.set(sun.r, sun.g, sun.b); u.uSunDir.value.copy(this.ctx.environment.sunDir); u.uTime.value = this.ctx.time.now % 3600; u.uPx.value = (Math.tan((c.fov * Math.PI) / 360) / Math.max(300, u.uResolution.value?.y ?? 720)) * 1.1; }
}
