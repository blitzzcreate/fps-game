// Basin Nine after dark, seen from far off (part seven): street lamps with their pools of light, the windows of its fronts, and the lamp on top of Head Office. The windows of the far houses are drawn by the houses themselves (town.js, uLit).
// One draw for all lamps and one for the mast. The lamps come on one after another, from the square outwards; nothing here is a three.js light.
// LAMP_WARM and friends are for everybody who lights a window in this town (convoyArt.supper), so that near and far agree.
import { AdditiveBlending, BufferAttribute, Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, DoubleSide } from 'three';
import { ATMO_GLSL, atmoUniforms } from '../render/atmosphere.js'; import { RNG, clamp01, smoothstep } from '../core/math.js'; import { CARS4 } from '../world/layout.js';

/** Lamplight of Basin Nine, linear, brightest channel 1. */ export const LAMP_WARM = [1.0, 0.56, 0.22];
/** Radiance of a lit window, and of the bare flame of a street lamp, under the grades 'nightfall' and 'lamplight'. */ export const WINDOW_GLOW = 1.05, LAMP_GLOW = 6;
/** Share of all windows that are lit when everybody is at supper. */ export const LIT = 0.7;
const glsl = (v) => `vec3(${v.map((x) => x.toFixed(3)).join(', ')})`;
export const LAMP_GLSL = glsl(LAMP_WARM);

/** A value that goes to where it is sent in the seconds it is given. */
export class Tween {
  constructor(v) { this.rest = v; this.snap(v); }
  snap(v = this.rest) { this.v = this.a = this.b = v; this.t = 1; this.dur = 0; }
  to(v, seconds = 0) { if (!Number.isFinite(v)) return; if (!(seconds > 0)) return this.snap(v); this.a = this.v; this.b = v; this.t = 0; this.dur = seconds; }
  get moving() { return this.t < 1; }
  /** True while it changes. */
  update(dt) { if (this.t >= 1 || dt <= 0) return false; this.t = Math.min(1, this.t + dt / this.dur); this.v = this.t >= 1 ? this.b : this.a + (this.b - this.a) * this.t * this.t * (3 - 2 * this.t); return true; }
}

const VERT = /* glsl */`${ATMO_GLSL} attribute vec4 iPos, iLook; uniform float uLit, uPx; varying vec2 vUv; varying vec3 vRay; varying vec2 vK;
void main() { // iPos: place, kind (0 a flame, 1 its pool on the ground, 2 a window in a front)   iLook: size, strength, when it comes on, side a window looks to
  float on = iLook.y * smoothstep(0.0, 0.05, uLit * 1.05 - iLook.z), s = iLook.x; vec3 c = (modelMatrix * vec4(iPos.xyz, 1.0)).xyz, r = c - cameraPosition; float d = length(r); vUv = position.xy;
  if (iPos.w > 0.5 && iPos.w < 1.5) c += vec3(position.x, 0.0, position.y) * s;
  else { float need = d * uPx * 1.4, k = max(s, need); on *= pow(s / k, 0.9); vec3 a = normalize(vec3(-r.z, 0.0, r.x) + vec3(1e-4, 0.0, 0.0)), b = normalize(cross(a, r)); c += (a * position.x + b * position.y) * k; if (iPos.w > 1.5) on *= smoothstep(0.0, 0.25, dot(-r / d, modelMatrix[0].xyz) * iLook.w); }
  vK = vec2(on, iPos.w); vRay = c - cameraPosition; gl_Position = on > 0.002 ? projectionMatrix * viewMatrix * vec4(c, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`;
const FRAG = /* glsl */`${ATMO_GLSL} varying vec2 vUv; varying vec3 vRay; varying vec2 vK;
void main() { float r = dot(vUv, vUv); if (r > 1.0) discard; float f = 1.0 - r, a = vK.y > 0.5 && vK.y < 1.5 ? f * f * f : exp(-r * 5.0) * f; gl_FragColor = vec4(${LAMP_GLSL} * a * vK.x * atmoTransmittance(vRay), 1.0); }`;
const quads = (list) => {
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = list.length; ['iPos', 'iLook'].forEach((k, j) => g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(list.flatMap((o) => o[j])), 4))); return g;
};
/** Where the lamps stand, in the town's own metres: [place and kind, look]. first: those outside the sections, which the real sections have no lamps for. street: x of the first street, from one to the next; free: is a place empty. */
export function lampList({ first, pitch, free }) {
  const r = new RNG(1847), out = [], core = []; const order = (x, z) => clamp01(Math.hypot(x / 260, (z + 60) / 380) * 0.8 + r.range(0, 0.2)), lamp = (L, x, z, h = 4.6, power = 1) => { const o = order(x, z); L.push([[x, h, z, 0], [0.55, LAMP_GLOW * power, o, 0]], [[x, 0.3, z, 1], [12, 0.42 * power, o, 0]]); };
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) for (let z = 250 - (k & 1) * 13; z > -365; z -= 27) { const x = s * (first + k * pitch), e = Math.hypot(x / 236, (z + 48) / 300); if (e < 1 - 0.1 * r.next() && free(x, z, 1.2, 1.2)) lamp(out, x + s * r.range(-1.5, 1.5), z + r.range(-4, 4), 4.6, r.range(0.75, 1.1)); }
  for (let z = 300; z < 1160; z += 110) lamp(out, 24, z, 5, 0.8); // the road to the yard
  for (let x = -154; x < 156; x += 22) lamp(out, x + r.range(-5, 5), -388 + 26 * (x / 150) ** 2, 4.6, 0.9); // the last street, which is what one sees from the flats
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) lamp(out, s * 83, 1380 - i * 100, 26.5, 1.6); for (const [x, z] of [[24, -100], [24, -40], [70, -98], [-44, -90], [-24, -34], [90, -128], [-46, -61]]) lamp(out, x, z, 7, 1.2); // yard and works
  for (const c of CARS4) { // what stands in for the sections has blank walls: their fronts are lit from here
    const z0 = c.at[2] - c.size[2] / 2, z1 = c.at[2] + c.size[2] / 2, w = c.size[0] / 2; for (let z = z1 - 8; z > z0; z -= 18) lamp(core, (Math.round(z / 18) & 1 ? 1 : -1) * Math.min(w - 4, 7), z, 4.6, 0.95);
    for (const s of [-1, 1]) for (let z = z1 - 3; z > z0 + 1; z -= 3.1) for (const y of [2.0, 5.3]) if (r.next() < LIT * 0.8) core.push([[s * (w - 0.15), y, z + r.range(-0.6, 0.6), 2], [0.75, WINDOW_GLOW * 1.6, order(s * w, z), -s]]); }
  return { out, core };
}
export class TownLights {
  /** group: the town's own; where: see lampList(). */
  constructor(group, where) { const { out, core } = lampList(where); this.outside = out.length; this.all = out.length + core.length; this.u = { ...atmoUniforms, uLit: { value: 0 }, uPx: { value: 0.001 } }; this.mesh = new Mesh(quads([...out, ...core]), new ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false })); this.mesh.name = 'env_town_lamps'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 964; this.mesh.visible = false; group.add(this.mesh); }
  /** lit: 0..1, bare: plain shapes stand in for the sections, so their lamps are wanted too. */
  update(lit, px, bare) { this.u.uLit.value = lit; this.u.uPx.value = px; this.mesh.visible = lit > 0.001; this.mesh.geometry.instanceCount = bare ? this.all : this.outside; }
}
/** The lamp on Head Office's tower: white, one slow beat in six seconds, never quite out while it burns. */
export const beat = (t) => 0.12 + 0.88 * smoothstep(0.15, 0.95, 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 6)) ** 2;
export class Mast {
  constructor(group) { this.u = { ...atmoUniforms, uOn: { value: 0 }, uPx: { value: 0.001 }, uCol: { value: new Color(1.0, 0.95, 0.86) } }; const g = quads([[[0, 0, 0, 0], [0, 0, 0, 0]]]);
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false,
      vertexShader: `${ATMO_GLSL} uniform float uPx; varying vec2 vUv; varying vec3 vRay; void main() { vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, r = c - cameraPosition, a = normalize(vec3(-r.z, 0.0, r.x) + vec3(1e-4, 0.0, 0.0)), b = normalize(cross(a, r)); float k = max(7.0, length(r) * uPx * 14.0); c += (a * position.x + b * position.y) * k; vUv = position.xy; vRay = c - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(c, 1.0); }`,
      fragmentShader: `${ATMO_GLSL} varying vec2 vUv; varying vec3 vRay; uniform float uOn; uniform vec3 uCol; void main() { float r = length(vUv); if (r > 1.0) discard; gl_FragColor = vec4(uCol * uOn * (24.0 * exp(-r * r * 160.0) + 0.9 * exp(-r * 6.0) * (1.0 - r)) * atmoTransmittance(vRay), 1.0); }` })); this.mesh.name = 'env_mast'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 965; this.mesh.visible = false; group.add(this.mesh); }
  update(on, t, px, shown) { this.mesh.visible = shown && on > 0.001; this.u.uOn.value = on * beat(t); this.u.uPx.value = px; }
}
