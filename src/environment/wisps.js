// Thin cloud under the airship (part seven): a few wide flat veils between her belly and the town, streaming past towards +Z. Seen from above they are what says how high one is and that she is under way.
// They never come near the camera and are gone when looked at along their edge, so no card shows. One draw.
import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import { ATMO_GLSL, atmoUniforms } from '../render/atmosphere.js'; import { RNG } from '../core/math.js';

/** How many, over what length they come round, lowest and highest (metres over the town). */ export const WISPS = { n: 16, loop: 2600, low: 235, high: 362 };
const VERT = /* glsl */`${ATMO_GLSL} attribute vec4 iPos, iDim; uniform float uRun, uBase, uAmount; varying vec2 vUv, vP; varying vec3 vRay; varying float vA;
void main() { float L = ${WISPS.loop.toFixed(1)}, z = mod(iPos.z + uRun * iDim.z + L * 0.5, L) - L * 0.5; vec3 c = vec3(iPos.x + position.x * iDim.x, iPos.y + uBase + position.x * position.x * 6.0, z + position.y * iDim.y); vUv = position.xy; vP = vec2(position.x * iDim.x, position.y * iDim.y) + iDim.w * vec2(713.0, 391.0); vRay = c - cameraPosition; vA = uAmount * iPos.w * smoothstep(L * 0.5, L * 0.36, abs(z)); gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.0); }`;
const FRAG = /* glsl */`${ATMO_GLSL} varying vec2 vUv, vP; varying vec3 vRay; varying float vA; uniform sampler2D tNoise; uniform vec3 uSunCol, uSkyE; uniform float uRun;
void main() { float e = 1.0 - smoothstep(0.15, 1.0, length(vUv)); if (e <= 0.0) discard; float d = length(vRay); vec3 V = vRay / d; vec2 q = vP * vec2(1.0, 0.62) / 420.0;
  float big = texture2D(tNoise, q, 1.5).r, mid = texture2D(tNoise, q * 2.7 + vec2(0.31, uRun * 0.00022), 2.0).r, fine = texture2D(tNoise, q * 6.1 + 0.17, 2.5).a, h = big * 0.52 + mid * 0.32 + fine * 0.16, a = vA * e * smoothstep(0.46, 0.86, h + 0.20 * e) * smoothstep(0.05, 0.30, abs(V.y)) * smoothstep(18.0, 70.0, d); if (a < 0.004) discard;
  float mu = dot(V, uAtmo[2].xyz), fwd = pow(max(mu, 0.0), 5.0); vec3 c = 0.3183 * (uSunCol * (0.12 + 0.30 * h + 0.9 * fwd) + uSkyE * 1.1); gl_FragColor = vec4(atmoApply(c, vRay), a * 0.62); }`;
export class Wisps {
  constructor(group, light, noise) {
    const r = new RNG(404), P = [], D = [], { n, loop, low, high } = WISPS; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; P.push(r.range(-1, 1) * 520, low + (high - low) * ((i * 0.618) % 1), k * loop - loop / 2 + r.range(-50, 50), r.range(0.55, 1)); D.push(r.range(110, 260), r.range(170, 390), r.range(0.92, 1.08), r.next()); }
    const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 0, -1, 0, 1, -1, 0, -1, 1, 0, 0, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4]); g.setAttribute('iPos', new InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('iDim', new InstancedBufferAttribute(new Float32Array(D), 4)); g.instanceCount = n;
    this.u = { ...atmoUniforms, ...light, tNoise: { value: noise }, uRun: { value: 0 }, uBase: { value: 0 }, uAmount: { value: 0 } }; this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: DoubleSide, fog: false })); this.mesh.name = 'env_wisps'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 968; this.mesh.visible = false; group.add(this.mesh); this.run = 0;
  }
  /** amount 0..1, speed: m/s they stream aft, base: world height of the ground. */
  update(dt, amount, speed, base) { this.mesh.visible = amount > 0.005; if (!this.mesh.visible) return; this.run = (this.run + dt * speed) % (WISPS.loop * 100); this.u.uRun.value = this.run; this.u.uBase.value = base; this.u.uAmount.value = amount; }
}
