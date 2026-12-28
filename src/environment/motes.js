// Motes of dust hanging in the halls of Head Office: one instanced draw on the FX layer. They live in a box that wraps round the camera, drift slowly and are only seen where the sun is on them:
// each one looks itself up in the sun's shadow map, in the vertex shader. The beams themselves are render/beams.js.
import { AdditiveBlending, BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, ShaderMaterial, Vector3 } from 'three';
import { LAYERS } from '../core/layers.js'; import { RNG } from '../core/math.js'; import { PCF, lightUniforms } from '../render/lighting.js'; import { hallAt } from '../render/interior.js';

export const MOTES = 2600; const BOX = [13, 8, 13];
const VERT = /* glsl */`precision highp sampler2DShadow; attribute vec4 seed; uniform sampler2DShadow tSun; uniform mat4 uSunMat; uniform vec3 uSunCol, uSunDir; uniform float uTime, uPx, uAmount; varying vec2 vUv; varying vec3 vCol; varying float vZ; ${PCF}
void main() {
  vec3 B = vec3(${BOX.map((v) => v.toFixed(1)).join(', ')}), p = seed.xyz * B + vec3(0.05, -0.02, 0.035) * uTime * (0.5 + seed.w) + 0.22 * vec3(sin(uTime * 0.31 + seed.y * 40.0), sin(uTime * 0.23 + seed.z * 50.0), cos(uTime * 0.27 + seed.x * 45.0)); p = mod(p - cameraPosition + 0.5 * B, B) - 0.5 * B; float d = length(p); vec3 w = p + cameraPosition;
  vec3 c = (uSunMat * vec4(w, 1.0)).xyz, e = abs(p) / (0.5 * B); int k = hpHall(w); float on = k < 0 || max(abs(c.x - 0.5), abs(c.y - 0.5)) > 0.49 ? 0.0 : texture(tSun, vec3(c.x * 0.5, c.y, c.z - uHpLight[3].w)) * hpBlinds(w, k);
  float s = 0.0014 + 0.0020 * seed.w * seed.w, r = max(s, d * uPx), fade = smoothstep(0.35, 0.9, d) * smoothstep(1.0, 0.7, max(e.x, max(e.y, e.z))), mu = dot(p / max(d, 1e-3), uSunDir), hg = 0.45 + 1.6 * pow(max(mu * 0.5 + 0.5, 0.0), 6.0), tw = 0.6 + 0.4 * sin(uTime * (0.7 + seed.x * 1.9) + seed.y * 60.0);
  vCol = uSunCol * on * fade * hg * tw * uAmount * 0.8 * (s * s) / (r * r); vUv = position.xy; vec4 v = viewMatrix * vec4(w, 1.0); v.xy += position.xy * r * 1.7; vZ = -v.z; gl_Position = on > 0.0 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAG = /* glsl */`uniform highp sampler2D tDepth; uniform vec2 uResolution, uNearFar; varying vec2 vUv; varying vec3 vCol; varying float vZ;
void main() { float d = texture2D(tDepth, gl_FragCoord.xy / uResolution).x; if (vZ > uNearFar.x * uNearFar.y / max(uNearFar.y - d * (uNearFar.y - uNearFar.x), 1e-6)) discard; float r = dot(vUv, vUv); if (r > 1.0) discard; gl_FragColor = vec4(vCol * (1.0 - r) * (1.0 - r) * 1.6, 1.0); }`;
export class Motes {
  constructor(ctx, group) {
    this.ctx = ctx; const f = ctx.render?.fxUniforms, r = new RNG(505), g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: MOTES * 4 }, () => r.next()), 4)); g.instanceCount = MOTES; /** Share of them that is drawn, set by the quality level. */ this.density = 1;
    this.u = { ...lightUniforms, tSun: { value: null }, uSunMat: { value: new Matrix4() }, uSunCol: { value: new Vector3() }, uSunDir: { value: new Vector3(0, 1, 0) }, uTime: { value: 0 }, uPx: { value: 0.001 }, uAmount: { value: 0 }, tDepth: f?.tDepth ?? { value: null }, uResolution: f?.uResolution ?? { value: null }, uNearFar: f?.uNearFar ?? { value: null } };
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, fog: false })); this.mesh.name = 'env_motes'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.layers.set(LAYERS.FX); this.mesh.renderOrder = 41; group.add(this.mesh);
    this.mesh.onBeforeRender = () => { const s = this.ctx.environment?.sun?.shadow; if (s?.map) { this.u.tSun.value = s.map.depthTexture; this.u.uSunMat.value.copy(s.matrix); } };
  }
  /** amount 0..1; sun: Color, light of the sun. */
  update(dt, { amount, sun }) {
    const c = this.ctx.camera, s = this.ctx.environment?.sun, on = amount > 0.01 && !!hallAt(c.position) && !!s?.shadow?.isSunShadow && !!s.shadow.map; this.mesh.visible = on; if (!on) return; const u = this.u; this.mesh.geometry.instanceCount = Math.round(MOTES * this.density); u.uAmount.value = amount; u.uSunCol.value.set(sun.r, sun.g, sun.b); u.uSunDir.value.copy(this.ctx.environment.sunDir); u.uTime.value = this.ctx.time.now % 3600; u.uPx.value = (Math.tan((c.fov * Math.PI) / 360) / Math.max(300, u.uResolution.value.y)) * 1.1;
  }
}
