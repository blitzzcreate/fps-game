// Morning sun in the transfer shed: dust lit by the light that falls through the rooflights and the glazed band. A few soft sheets per opening, one draw.
// The sheets start at the openings (measures as in shed() of tools/blender/convoy/yard.py) and the vertex shader runs them along the sun to the floor.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three'; import { YD } from '../world/layout.js'; import { sharedTexture } from '../render/materials.js'; import { clamp } from '../core/math.js';
const VERT = /* glsl */`
attribute vec3 aSpan; attribute vec3 aUv; uniform vec3 uSun; varying vec3 vUv; varying vec3 vW; varying vec3 vN; varying float vDist;
void main() { float L = min((position.y - ${YD.toFixed(2)}) / max(uSun.y, 0.05), 38.0); vec3 p = position - uSun * L * aUv.y; vUv = vec3(aUv.x, aUv.y, aUv.z); vN = normalize(cross(aSpan, uSun)); vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vec4 v = viewMatrix * w; vDist = -v.z; gl_Position = projectionMatrix * v; }`;
const FRAG = /* glsl */`
uniform sampler2D tNoise; uniform vec3 uColor; uniform float uTime; varying vec3 vUv; varying vec3 vW; varying vec3 vN; varying float vDist;
void main() {
  float e = smoothstep(0.0, 0.22, vUv.x) * smoothstep(0.0, 0.22, 1.0 - vUv.x), along = smoothstep(0.0, 0.03, vUv.y) * (1.0 - 0.72 * vUv.y) * smoothstep(1.0, 0.9, vUv.y), face = abs(dot(normalize(cameraPosition - vW), vN));
  vec2 q = vec2(dot(vW, vec3(0.071, 0.021, 0.013)), dot(vW, vec3(0.011, 0.083, 0.059))); float n = texture2D(tNoise, q + vec2(uTime * 0.004, -uTime * 0.0027)).b * 0.6 + texture2D(tNoise, q * 2.7 - vec2(uTime * 0.006, uTime * 0.002)).r * 0.4;
  gl_FragColor = vec4(uColor * vUv.z * e * along * smoothstep(0.02, 0.5, face) * (0.35 + 0.95 * n) * smoothstep(0.6, 5.0, vDist), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export class Shafts {
  constructor(ctx, art) { this.ctx = ctx; this.art = art; this.t = 0; }
  build() {
    if (!this.art || this.ctx.headless || !this.art.complete) return; const pos = [], span = [], uv = [], idx = [], H = 15, top = (x) => YD + 8.55 + 0.5 + 3 * (1 - Math.abs(x) / H);
    const sheet = (a, b, k) => { const o = pos.length / 3, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; for (const t of [0, 1]) for (const [p, u] of [[a, 0], [b, 1]]) { pos.push(...p); span.push(...d); uv.push(u, t, k); } idx.push(o, o + 1, o + 3, o, o + 3, o + 2); };
    const n = 8, bay = 52 / n; for (let i = 0; i < n; i++) { const g0 = -26 + bay * i + 1.35, g1 = g0 + bay - 2.7; for (const [x0, x1, k] of [[-9.3, -3.3, 1], [6.3, 9.3, 0.7]]) { for (const f of [0.2, 0.5, 0.8]) { const z = g0 + (g1 - g0) * f; sheet([x0, top(x0), z], [x1, top(x1), z], k * 0.5); } for (const f of [0.25, 0.75]) { const x = x0 + (x1 - x0) * f; sheet([x, top(x), g0], [x, top(x), g1], k * 0.6); } } }
    for (let i = 0; i < n; i++) { const g0 = -26 + bay * i + 0.2, g1 = g0 + bay - 0.4; for (const y of [6.1, 7.4, 8.6]) sheet([-14.8, y, g0], [-14.8, y, g1], 0.42); for (const f of [0.3, 0.7]) sheet([-14.8, 5.7, g0 + (g1 - g0) * f], [-14.8, 9, g0 + (g1 - g0) * f], 0.4); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aSpan', new BufferAttribute(new Float32Array(span), 3)); g.setAttribute('aUv', new BufferAttribute(new Float32Array(uv), 3)); g.setIndex(idx);
    this.u = { uSun: { value: new Vector3(-0.475, 0.309, 0.823) }, uColor: { value: new Color() }, uTime: { value: 0 }, tNoise: { value: sharedTexture('wear_detail') } }; this.mesh = new Mesh(g, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending })); this.mesh.name = 'sunShafts'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.userData.noPhysics = true; this.art.root.add(this.mesh);
  }
  update(dt) {
    if (!this.mesh) return; const { ctx, u } = this, env = ctx.environment, P = this.art.platform, l = P.toLocal(ctx.camera.position, _l); this.mesh.visible = Math.abs(l.z) < 60 && Math.abs(l.x) < 24; if (!this.mesh.visible) return; this.t += dt; u.uTime.value = this.t;
    const s = env?.sunDir; if (s && s.y > 0.05) u.uSun.value.copy(s); const inside = clamp((27 - Math.abs(l.z)) / 6, 0, 1) * 0.75 + 0.25, sun = env?.sun; if (sun?.isLight) u.uColor.value.copy(sun.color).multiplyScalar(sun.intensity * 0.011 * inside); else u.uColor.value.setRGB(0.09, 0.07, 0.05).multiplyScalar(inside);
  }
}
const _l = new Vector3();
