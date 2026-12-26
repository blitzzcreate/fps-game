// Falling ash and sparks on the wind: one instanced draw on the FX layer. Every flake lives in a box that wraps around the camera, so the same few
// thousand fill the air wherever the player stands; each is stretched along its path over the shutter time, which is what makes the wind visible.
import { AddEquation, BufferAttribute, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, Vector4 } from 'three';
import { ATMO_GLSL, atmoUniforms } from '../render/atmosphere.js'; import { LAYERS } from '../core/layers.js'; import { RNG } from '../core/math.js';

const N = 6300, BOX = [32, 17, 38]; // the last seventh are sparks
const VERT = /* glsl */`${ATMO_GLSL}
attribute vec4 seed; attribute float kind; uniform vec3 uOff, uVel, uEye, uAmb, uMoon, uFireCol; uniform vec4 uAmount; uniform float uTime, uShut, uPx; varying vec2 vUv; varying vec4 vCol; varying float vZ;
void main() {
  const vec3 B = vec3(${BOX.map((x) => x.toFixed(1)).join(', ')}); float spark = kind, amount = mix(uAmount.x, uAmount.y, spark); vUv = position.xy; vCol = vec4(0.0); vZ = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (seed.w > amount) return;
  float t = uTime * (0.7 + seed.x) + seed.y * 40.0; vec3 sway = vec3(sin(t * 1.3 + seed.z * 9.0), 0.45 * sin(t * 1.9), cos(t * 1.1)) * mix(0.30, 0.65, spark), home = seed.xyz * B + uOff * mix(1.0, (43.0 + floor(seed.y * 15.0)) / 50.0, spark); home.y += spark * uTime * (0.3 + 1.3 * seed.x); // sparks still rise
  vec3 p = mod(home + sway - cameraPosition, B) - 0.5 * B; float d = length(p); vec3 a = abs(p) / (0.5 * B); float edge = 1.0 - smoothstep(0.72, 1.0, max(a.x, max(a.y, a.z))); if (p.y + cameraPosition.y < 0.05) return;
  vec3 v = uVel + vec3(cos(t * 1.3), 0.6 * sin(t), 0.0) * 0.6, side; vec3 tail = (v - uEye) * uShut; float size = mix(0.010 + 0.022 * seed.z * seed.z, 0.007 + 0.011 * seed.z, spark), len = length(tail), need = d * uPx * mix(1.0, 1.15, spark), w = max(size, need); // never thinner than a pixel: fade instead
  vec3 V = p / max(d, 1e-3); tail -= V * dot(tail, V); len = length(tail); vec3 dir = len > 1e-4 ? tail / len : vec3(0.0, 1.0, 0.0); side = normalize(cross(dir, V)); vec3 q = p + side * position.x * w + dir * position.y * (w + 0.5 * len);
  float alpha = min(1.0, size * size / (w * w)) * w / (w + 0.16 * len) * edge * smoothstep(0.7, 2.2, d); vec3 ray = p; float T = atmoTransmittance(ray);
  float flick = 0.55 + 0.45 * sin(uTime * (9.0 + 14.0 * seed.x) + seed.y * 60.0); vec3 lit = uAmb * (0.15 + 0.85 * seed.y * seed.y) + uMoon * (0.25 + 0.75 * seed.x) + uFireCol * (0.15 + 0.85 * seed.x); vCol = spark > 0.5 ? vec4(mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.42, 0.09), seed.x) * uAmount.w * flick * alpha * T, 0.0) : vec4((lit * T + atmoInscatter(V) * (1.0 - T)) * alpha, alpha) * uAmount.z;
  vec4 c = viewMatrix * vec4(q + cameraPosition, 1.0); vZ = -c.z; gl_Position = projectionMatrix * c;
}`;
const FRAG = /* glsl */`uniform highp sampler2D tDepth; uniform float uHasDepth; uniform vec2 uResolution, uNearFar; varying vec2 vUv; varying vec4 vCol; varying float vZ;
void main() { if (uHasDepth > 0.5) { float d = texture2D(tDepth, gl_FragCoord.xy / uResolution).x, z = uNearFar.x * uNearFar.y / max(uNearFar.y - d * (uNearFar.y - uNearFar.x), 1e-6); if (vZ > z) discard; } float r = dot(vUv, vUv), a = smoothstep(1.0, 0.0, r); if (a <= 0.0) discard; gl_FragColor = vCol * a * 0.85; }`;

export class Ash {
  constructor(ctx, group) {
    this.ctx = ctx; const r = new RNG(77), g = new InstancedBufferGeometry(), s = new Float32Array(N * 4), k = new Float32Array(N); for (let i = 0; i < N; i++) { const spark = i % 7 === 6; s.set([r.next(), r.next(), r.next(), r.next()], i * 4); k[i] = spark ? 1 : 0; }
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new InstancedBufferAttribute(s, 4)); g.setAttribute('kind', new InstancedBufferAttribute(k, 1)); g.instanceCount = N; const f = ctx.render.fxUniforms;
    this.u = { ...atmoUniforms, tDepth: f.tDepth, uHasDepth: f.uHasDepth, uResolution: f.uResolution, uNearFar: f.uNearFar, uOff: { value: new Vector3() }, uVel: { value: new Vector3() }, uEye: { value: new Vector3() }, uAmb: { value: new Vector3() }, uMoon: { value: new Vector3() }, uFireCol: { value: new Vector3() }, uAmount: { value: new Vector4(0, 0, 1, 1) }, uTime: { value: 0 }, uShut: { value: 1 / 120 }, uPx: { value: 0.001 } };
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, side: DoubleSide, depthTest: false, depthWrite: false, fog: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })); this.mesh.frustumCulled = false; this.mesh.layers.set(LAYERS.FX); this.mesh.renderOrder = 40; this.mesh.visible = false; this.mesh.name = 'env_ash'; group.add(this.mesh); this.off = new Vector3(); this.vel = new Vector3(); this.prev = null; this.density = 1;
  }
  /** ash, embers 0..1; wind: Vector3; amb, moon, fire: light on the flakes (linear colours). */
  update(dt, { ash, embers, wind, amb, moon, fire }) {
    const on = ash > 0.004 || embers > 0.004; this.mesh.visible = on; const c = this.ctx.camera.position, u = this.u, e = u.uEye.value; if (dt > 0) { if (this.prev) { e.subVectors(c, this.prev).divideScalar(dt); if (e.lengthSq() > 900) e.set(0, 0, 0); } (this.prev ??= new Vector3()).copy(c); }
    if (!on) return; const v = this.vel.set(wind.x * 0.75, -1.5 - 0.8 * ash, wind.z * 0.85), o = this.off.addScaledVector(v, dt); for (let i = 0; i < 3; i++) { const P = BOX[i] * 50; const k = 'xyz'[i]; o[k] = ((o[k] % P) + P) % P; } // sparks run at n/50 of this, so nothing jumps at the wrap
    u.uOff.value.copy(o); u.uVel.value.copy(v); u.uAmb.value.set(amb.r, amb.g, amb.b).multiplyScalar(1.7 / Math.PI); u.uMoon.value.set(moon.r, moon.g, moon.b).multiplyScalar(0.34 / Math.PI); u.uFireCol.value.set(...fire).multiplyScalar(1.4); u.uAmount.value.set(ash * this.density, embers * this.density, 1, 24); u.uTime.value = this.ctx.time.now % 3600; u.uShut.value = this.ctx.time.scale / 75; u.uPx.value = Math.tan((this.ctx.camera.fov * Math.PI) / 360) / Math.max(300, u.uResolution.value.y) * 1.3;
  }
}
