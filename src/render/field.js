// Field lines round a live coil (part twelve, section 24 of docs/ARCHITECTURE.md): ctx.render.field. Iron filings in the wet: faint lines from the face of a coil out into the air and back to its rim, lodestone blue-violet (#7a5cff). And its light: what is near a coil that is on is lit by it, through the lamps of machines (canal.js), no three.js light.
//   - attend(ctx, canal, camera, dt): the renderer calls it every tick. It reads ctx.physics.magnet and needs nothing from anybody; nobody else has to draw field lines.
//   - material() -> one shared material, for instanced geometry() with an attribute `uCoil` (vec4 per instance): x how much of it there is, 0..1 (a flicker in `warn`, 1 while it is on, falling), y seconds since it came on, z reach in metres, w seed. The instance matrix stands on the face, +Y out of it. For the FX layer only: it compares with the depth of the world.
// One draw for all coils. Built when train 12 first comes on stage or its part has arrived (build()), and visible from then on while she is there, with nothing in it: so its shader is drawn once before the picture is (render.prepare).
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector2, Vector3 } from 'three';
import { LAYERS } from '../core/layers.js'; import { RNG, clamp01, damp } from '../core/math.js'; import { ATMO_GLSL, atmoUniforms } from './atmosphere.js';
/** Lodestone. On nothing one can use. */ export const LODESTONE = new Color(0x7a5cff);
/** Coils that are drawn at once, lines of each, pieces of a line; coils whose light is lent at once. */ export const COILS = 8, LINES = 56, PIECES = 32, LIGHTS = 3;
/** Seconds the lines take to come out, and to fall back. */ const OUT = 0.45, IN = 0.22;

/** Ribbons: position (x: which side of the line, y: how far along it 0..1, z unused) and `line` (round the axis 0..1, how big a loop 0..1, seed). */
export function geometry() {
  const r = new RNG(77), P = [], K = [], I = []; for (let n = 0; n < LINES; n++) { const o = P.length / 3, a = (n * 0.61803) % 1, l = ((n + 0.5) / LINES) ** 1.5, s = r.next(); for (let i = 0; i <= PIECES; i++) for (const e of [-1, 1]) { P.push(e, i / PIECES, 0); K.push(a, l, s); } for (let i = 0; i < PIECES; i++) { const q = o + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('line', new BufferAttribute(new Float32Array(K), 3)); g.setIndex(I); return g;
}

const VERT = /* glsl */`
attribute vec3 line; attribute vec4 uCoil; uniform float uFTime; uniform vec2 uPixel; varying vec4 vK; varying vec3 vRay; varying float vW, vD;
/** A loop of a dipole, a little frayed. t 0..1 from the face round to the back of it, or as far as the wall. */
vec3 loop(float t, float big, float a) { float th = mix(0.10, 2.35, t), r = big * sin(th) * sin(th), w = 0.05 * big * sin(th * 5.0 + line.z * 40.0 + uFTime * 0.7) * t * (1.0 - t); return vec3(cos(a) * (r * sin(th) + w + 0.32 * (1.0 - t)), r * cos(th) + 0.04, sin(a) * (r * sin(th) + w + 0.32 * (1.0 - t))); }
void main() {
  float out_ = clamp(uCoil.x, 0.0, 1.0), grow = mix(0.22, 1.0, out_ * out_), big = mix(1.1, uCoil.z * 0.62, line.y) * grow, a = line.x * 6.28318 + uCoil.w * 5.0 + 0.05 * sin(uFTime * 0.9 + line.z * 20.0), t = position.y; mat4 M = modelMatrix * instanceMatrix;
  vec3 p = (M * vec4(loop(t, big, a), 1.0)).xyz, n = (M * vec4(loop(min(t + 0.02, 1.02), big, a), 1.0)).xyz; vec4 c = projectionMatrix * viewMatrix * vec4(p, 1.0), d = projectionMatrix * viewMatrix * vec4(n, 1.0); vec2 s = d.xy / max(d.w, 0.01) - c.xy / max(c.w, 0.01); s.x *= uPixel.x / uPixel.y; s = normalize(s + 1e-6);
  float px = 2.0 / uPixel.y, want = 0.007 * projectionMatrix[1][1] / max(c.w, 0.05), w = max(want, px * 1.15); c.xy += vec2(-s.y * uPixel.y / uPixel.x, s.x) * position.x * w * c.w; vRay = p - cameraPosition; vD = c.w; vW = position.x;
  vK = vec4(t, line.z, big, out_ * min(want / w * 1.6 + 0.35, 1.0) * mix(1.0, 0.55, line.y) * smoothstep(0.35, 1.6, c.w)); gl_Position = c;
}`;
const FRAG = /* glsl */`
${ATMO_GLSL} varying vec4 vK; varying vec3 vRay; varying float vW, vD; uniform float uFTime, uHasDepth; uniform sampler2D tDepth; uniform vec2 uResolution, uNearFar; uniform vec3 uTint;
float h1(float p) { p = fract(p * 0.1031); p *= p + 33.33; return fract(p * (p + p)); }
void main() {
  float soft = 1.0; if (uHasDepth > 0.5) { float z = texture2D(tDepth, gl_FragCoord.xy / uResolution).r, n = uNearFar.x, e = uNearFar.y, w = n * e / (e - z * (e - n)); soft = clamp((w - vD) / 0.25 + 0.15, 0.0, 1.0); if (soft <= 0.0) discard; }
  // Filings: short dashes that creep outwards, some of them bright where the wet catches the light.
  float s = vK.x * vK.z * 5.5 - uFTime * 1.1 + vK.y * 90.0, i = floor(s), f = fract(s), r = h1(i + floor(vK.y * 977.0)), dash = smoothstep(0.0, 0.18, f) * smoothstep(0.95, 0.55, f) * step(0.22, r), spark = pow(h1(i * 3.7 + floor(uFTime * 9.0) + vK.y * 51.0), 24.0) * 4.0;
  float pulse = 0.72 + 0.28 * sin(vK.x * 9.0 - uFTime * 5.0 + vK.y * 6.0), ends = smoothstep(0.0, 0.03, vK.x) * smoothstep(1.0, 0.80, vK.x) * mix(1.9, 1.0, smoothstep(0.0, 0.25, vK.x)), a = vK.w * ends * (dash * (0.80 + spark) + 0.16) * pulse * (1.0 - 0.6 * vW * vW) * soft; if (a < 0.002) discard;
  gl_FragColor = vec4(uTint * a * atmoTransmittance(vRay), 1.0);
}`;

const UP = new Vector3(0, 1, 0), ONE = new Vector3(1, 1, 1), _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3();
/** fxU: fxUniforms of the renderer, for the depth of the world; without them it is not compared. */
export function createField(fxU = null) {
  let mat = null, mesh = null, now = 0; /** By record of the magnet: {rec, k: how much of it there is, t: seconds on, seed}. */ const live = new Map(), lamps = [], list = [];
  const u = { ...atmoUniforms, uFTime: { value: 0 }, uTint: { value: LODESTONE.clone().multiplyScalar(1.15) }, uPixel: fxU?.uResolution ?? { value: new Vector2(1280, 720) }, tDepth: fxU?.tDepth ?? { value: null }, uHasDepth: fxU?.uHasDepth ?? { value: 0 }, uResolution: fxU?.uResolution ?? { value: new Vector2(1280, 720) }, uNearFar: fxU?.uNearFar ?? { value: new Vector2(0.05, 6000) } };
  const api = {
    /** How much the eye is in the light of one, 0..1: the grade leans to violet with it. */ near: 0, get mesh() { return mesh; },
    material: () => (mat ??= new ShaderMaterial({ name: 'M_field', vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthWrite: false, depthTest: true, blending: AdditiveBlending, side: DoubleSide, fog: false })), geometry,
    /** The lines, in the scene. Once; later calls do nothing. */
    build(scene) { if (mesh || !scene) return; const g = geometry(); mesh = new InstancedMesh(g, api.material(), COILS); g.setAttribute('uCoil', new InstancedBufferAttribute(new Float32Array(COILS * 4), 4)); mesh.count = 0; mesh.name = 'field_lines'; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; mesh.layers.set(LAYERS.FX); mesh.renderOrder = 40; mesh.userData.once = true; scene.add(mesh); },
    /** Once a tick: which coils are on, how far their lines are out, whose light is lent. on: is she on stage? */
    attend(magnet, canal, eye, dt, on = true) {
      if (mesh) mesh.visible = on; if (!on || !magnet) { if (live.size) api.reset(); api.near = 0; return; }
      for (const S of magnet.sections) for (const c of S.coils) if (c.state === 'on' || c.state === 'warn') { if (!live.has(c)) live.set(c, { rec: c, k: 0, t: 0, seed: (c.pos.x * 0.37 + c.pos.z * 0.11) % 1 }); }
      let near = 0; list.length = 0; for (const [c, o] of live) { const lit = c.state === 'on', to = lit ? 1 : c.state === 'warn' ? 0.16 + 0.12 * Math.sin(now * 41) : 0; o.t = lit ? o.t + dt : 0; o.k = to > o.k ? Math.min(to, o.k + dt / OUT) : Math.max(to, o.k - dt / IN); if (o.k <= 0.001 && !to) { live.delete(c); continue; } o.d = c.pos.distanceTo(eye); near = Math.max(near, o.k * clamp01(1.25 - o.d / c.reach)); list.push(o); }
      now += dt; api.near = damp(api.near, near, 7, dt); list.sort((a, b) => a.d - b.d); if (list.length > COILS) list.length = COILS;
      if (mesh) { mesh.count = list.length; const a = mesh.geometry.attributes.uCoil; list.forEach((o, i) => { mesh.setMatrixAt(i, _m.compose(o.rec.pos, _q.setFromUnitVectors(UP, o.rec.face), ONE)); a.setXYZW(i, o.k, o.t, o.rec.reach, Math.abs(o.seed)); }); if (list.length) { a.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true; } }
      if (canal?.add && canal.reset) for (let i = 0; i < LIGHTS; i++) { const o = list[i]; let h = lamps[i]; if (!o) { if (h) h.level = 0; continue; } h ??= lamps[i] = canal.add({ pos: new Vector3(), dir: new Vector3(), length: 17, angle: 300, color: [LODESTONE.r * 0.9, LODESTONE.g * 0.9, LODESTONE.b * 0.9], power: 9, level: 0 }); h.pos.copy(o.rec.pos).addScaledVector(o.rec.face, 0.7); h.dir.copy(o.rec.face); h.level = o.k * (0.88 + 0.12 * Math.sin(now * 13 + i)); }
    },
    update(time = 0) { u.uFTime.value = time % 600; },
    reset() { live.clear(); list.length = 0; api.near = 0; if (mesh) mesh.count = 0; for (const h of lamps) h.level = 0; },
  }; return api;
}
