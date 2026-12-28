// The cap lamp's beam in the dust of the pit: one full-screen pass that adds up, along each line of sight, what the salt dust in the air throws back out of the cone. The lamp sits a hand's breadth from the eye, so the sum is
// smooth and a few steps do. Beams of other lamps are drawn by effects (`lamp_beam`).
import { AddEquation, CustomBlending, OneFactor, Vector2, Vector3 } from 'three';
import { Pass } from './fullscreen.js'; import { PIT_GLSL, pitUniforms } from './pit.js';

const FRAG = /* glsl */`
varying vec2 vUv; uniform highp sampler2D tDepth; uniform sampler2D tNoise; uniform vec2 uNearFar; uniform vec3 uEye, uRight, uUp, uFwd; uniform float uTime, uStrength; ${PIT_GLSL}
void main() {
  float d = texture2D(tDepth, vUv).r, z = uNearFar.x * uNearFar.y / max(uNearFar.y - d * (uNearFar.y - uNearFar.x), 1e-6); vec2 q = vUv * 2.0 - 1.0; vec3 ray = uFwd + uRight * q.x + uUp * q.y, dir = normalize(ray), l, s = vec3(0.0); float far = min(z * length(ray), 26.0), t0 = 0.35; if (far < t0) discard;
  for (int i = 1; i <= STEPS; i++) { float k = float(i) / float(STEPS), t1 = mix(0.35, far, k * k), t = 0.5 * (t0 + t1); vec3 p = uEye + dir * t; float n = texture2D(tNoise, vec2(p.x + p.y * 0.7, p.z - p.y * 0.5) * 0.021 + uTime * vec2(0.0045, -0.003)).r * 0.6 + texture2D(tNoise, vec2(p.z + p.x * 0.4, p.y * 1.3) * 0.057 - uTime * vec2(0.005, 0.008)).b * 0.4;
    s += hpCapLight(p, l) * (0.45 + 0.9 * smoothstep(0.25, 0.75, n)) * (t1 - t0) * smoothstep(0.5, 6.0, t); t0 = t1; }
  gl_FragColor = vec4(s * uStrength, 0.0);
}`;
export class LampDust {
  constructor() {
    /** Light thrown back per metre; a tiling noise picture. Set by the environment. */
    this.strength = 0; this.noise = null; const V = () => ({ value: new Vector3() });
    this.pass = new Pass(FRAG, { ...pitUniforms, tDepth: null, tNoise: null, uNearFar: { value: new Vector2() }, uEye: V(), uRight: V(), uUp: V(), uFwd: V(), uTime: 0, uStrength: 0 }, { defines: { STEPS: 9 }, transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor });
  }
  render(r, depth, camera, cap, time, out) {
    if (!(this.strength > 0) || !this.noise || cap <= 0.01) return false; const u = this.pass.u, e = camera.matrixWorld.elements, f = Math.tan((camera.fov * Math.PI) / 360); u.uNearFar.value.set(camera.near, camera.far); u.tDepth.value = depth; u.tNoise.value = this.noise;
    u.uEye.value.copy(camera.position); u.uRight.value.set(e[0], e[1], e[2]).multiplyScalar(f * camera.aspect); u.uUp.value.set(e[4], e[5], e[6]).multiplyScalar(f); u.uFwd.value.set(-e[8], -e[9], -e[10]); u.uTime.value = time % 3600; u.uStrength.value = this.strength; this.pass.render(r, out); return true;
  }
}
