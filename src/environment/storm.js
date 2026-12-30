// The dust storm: a front that towers on the horizon and rolls over the convoy, sheets of dust racing through the air, dry lightning.
import { AddEquation, AdditiveBlending, BufferAttribute, BufferGeometry, Color, CustomBlending, DirectionalLight, DoubleSide, DynamicDrawUsage, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3, Vector4 } from 'three';
import { ATMO_GLSL, atmoUniforms, atmosphere } from '../render/atmosphere.js'; import { LAYERS } from '../core/layers.js'; import { clamp01, lerp, smoothstep } from '../core/math.js';

// ── The front: one tall sheet pushed into cauliflower billows by a baked height and normal map and shaded like a solid.
// It is never close enough for long to need a real volume; the air layer and the haze take over when it arrives.
const WALL_FN = /* glsl */`
uniform sampler2D tDust; uniform vec4 uWall, uFlow; // side, distance, height, alpha | scroll z, rise, time
vec2 puff(float z, float y) { return vec2(z - uFlow.x, y - uFlow.y) / 900.0; }`;
const WALL_VERT = /* glsl */`${ATMO_GLSL} ${WALL_FN} varying vec3 vP; varying vec3 vTV;
void main() {
  float z = cameraPosition.z + position.x * abs(position.x) * 4300.0, v = position.y, top = uWall.z * (0.66 + 0.62 * textureLod(tDust, vec2((z - uFlow.x) / 5200.0, 0.31), 3.0).r), y = v * top - 8.0, H = textureLod(tDust, puff(z, y), 2.0).r;
  float lean = 0.42 * top * max(v - 0.22, 0.0) * max(v - 0.22, 0.0) + 0.16 * top * exp(-v * 11.0), d = uWall.y + lean - (H - 0.35) * 210.0 * smoothstep(0.0, 0.16, v) + (z - cameraPosition.z) * (z - cameraPosition.z) * 0.00006; // the foot trails the bulging nose
  vP = vec3(cameraPosition.x + uWall.x * d, y, z); vTV = vec3(top, v, position.x); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;
const WALL_FRAG = /* glsl */`${ATMO_GLSL} ${WALL_FN} varying vec3 vP; varying vec3 vTV; uniform vec3 uSunCol, uSkyE, uDust;
void main() {
  vec2 p = puff(vP.z, vP.y); vec4 A = texture2D(tDust, p), B = texture2D(tDust, p * 3.3 + vec2(0.0, -uFlow.y / 1500.0) + 0.4); vec2 n = (A.gb * 2.0 - 1.0) * 1.05 + (B.gb * 2.0 - 1.0) * 0.55; vec3 N = normalize(vec3(-uWall.x * 0.75, n.y, n.x)), L = uAtmo[2].xyz; float H = A.r + (B.r - 0.5) * 0.22, v = vTV.y;
  vec3 ray = vP - cameraPosition, V = normalize(ray); float ao = smoothstep(0.12, 0.78, H), sun = max(dot(N, L) * 0.85 + 0.12, 0.0), fwd = pow(max(dot(V, L), 0.0), 5.0), rim = smoothstep(0.62, 1.0, v + (H - 0.5) * 0.30);
  vec3 c = uDust * 0.3183 * (uSunCol * (sun * ao * ao * 1.15 + rim * (0.12 + 1.6 * fwd)) + uSkyE * (0.10 + 0.55 * (0.5 + 0.5 * N.y)) * (0.10 + 0.90 * ao) * (0.30 + 0.60 * v));
  float t = pow(atmoTransmittance(ray), 0.42), foot = smoothstep(0.0, 0.20, v + (H - 0.55) * 0.22); vec3 haze = atmoInscatter(V); c = c * t + haze * (1.0 - t); c = mix(haze * 0.82, c, foot * 0.92 + 0.08) + atmoFlash(V, t * 0.4) * (0.4 + 0.8 * ao);
  float a = smoothstep(0.0, 0.085, 1.0 - v + (H - 0.55) * 0.20 - A.a * 0.05) * uWall.w * smoothstep(1.0, 0.72, abs(vTV.z) + (H - 0.5) * 0.12) * smoothstep(-0.01, 0.05, v + (H - 0.6) * 0.08); if (a < 0.012) discard; gl_FragColor = vec4(c, a);
}`;
class Wall {
  constructor(noise, light) {
    const nx = 220, ny = 44, p = [], ix = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) p.push((i / nx) * 2 - 1, j / ny, 0); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; ix.push(a, b, c, b, d, c); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix);
    this.u = { ...atmoUniforms, ...light, tDust: { value: noise.dust }, uWall: { value: new Vector4(-1, 4000, 520, 0) }, uFlow: { value: new Vector4() }, uDust: { value: new Color(0.54, 0.35, 0.20) } }; this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.u, vertexShader: WALL_VERT, fragmentShader: WALL_FRAG, transparent: true, depthWrite: true, side: DoubleSide, fog: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 970; this.mesh.visible = false; this.mesh.name = 'env_dustwall';
  }
}

// ── Air: torn veils of dust on a few shells around the camera, each sampled in world space so they stream past with real parallax.
// Drawn first on the FX layer with scene depth. Shell spacing and noise scale grow with distance, so every veil is about as detailed on screen.
const AIR_VERT = /* glsl */`varying vec3 vRay; void main() { vec3 r = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0); vRay = (vec4(r, 0.0) * viewMatrix).xyz; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const AIR_FRAG = /* glsl */`${ATMO_GLSL} varying vec3 vRay; uniform highp sampler2D tDepth; uniform sampler2D tNoise; uniform float uHasDepth; uniform vec2 uResolution, uNearFar; uniform vec4 uAir, uDrift; uniform vec3 uTint; // uAir: amount, low layer, gust; uDrift: wind offset x z, slow churn
float sceneZ() { float d = texture2D(tDepth, gl_FragCoord.xy / uResolution).x; return uHasDepth > 0.5 ? uNearFar.x * uNearFar.y / max(uNearFar.y - d * (uNearFar.y - uNearFar.x), 1e-6) : 1e4; }
void main() {
  float len = length(vRay), Z = sceneZ() * len, A = 0.0, R = 2.2; vec3 dir = vRay / len, hz = atmoInscatter(dir), C = vec3(0.0);
  for (int i = 0; i < STEPS; i++) {
    float open = clamp((Z - R) / (R * 0.30 + 0.2), 0.0, 1.0); if (open <= 0.0 || A > 0.96) break;
    vec3 p = cameraPosition + dir * R; float f = 1.0 / (3.0 + R * 0.55), fi = float(i); vec2 q = p.xz - uDrift.xy; // long along the wind (z), short across it and in height
    float a = textureLod(tNoise, vec2(q.y * f * 0.15 + fi * 0.37, (p.y * 0.85 + q.x * 0.35) * f * 0.50 + uDrift.w), 2.6).a, b = textureLod(tNoise, vec2(q.y * f * 0.055 - fi * 0.21, (q.x * 0.5 + p.y * 0.7) * f * 0.17 + uDrift.z), 0.0).r, n = a * 0.36 + b * 0.74;
    float low = exp(-max(p.y, 0.0) / 3.0), d = uAir.x * smoothstep(0.46, 0.94, n) * (1.0 + 0.7 * uAir.z) + uAir.y * low * smoothstep(0.34, 0.86, n), w = (1.0 - exp(-d * R)) * open, t = atmoTransmittance(dir * R);
    C += (1.0 - A) * w * t * hz * uTint * (0.62 + 0.80 * n); A += (1.0 - A) * w * t; R *= 1.86;
  }
  if (A < 0.002) discard; gl_FragColor = vec4(C, A);
}`;
class Air {
  constructor(ctx, noise) {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const f = ctx.render.fxUniforms; this.u = { ...atmoUniforms, tDepth: f.tDepth, uHasDepth: f.uHasDepth, uResolution: f.uResolution, uNearFar: f.uNearFar, tNoise: { value: noise.macro }, uAir: { value: new Vector4() }, uDrift: { value: new Vector4() }, uTint: { value: new Color(1, 1, 1) } };
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.u, defines: { STEPS: 7 }, vertexShader: AIR_VERT, fragmentShader: AIR_FRAG, transparent: true, depthTest: false, depthWrite: false, fog: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })); this.mesh.frustumCulled = false; this.mesh.layers.set(LAYERS.FX); this.mesh.renderOrder = -100; this.mesh.visible = false; this.mesh.name = 'env_air'; this.off = [0, 0, 0, 0]; this.gust = 0;
  }
  steps(n) { const d = this.mesh.material.defines; if (d.STEPS !== n) { d.STEPS = n; this.mesh.material.needsUpdate = true; } }
}

// ── Lightning: a jagged ribbon with branches, rebuilt for every strike, and a flash that lights the dust from inside.
const BOLT_N = 420;
class Bolt {
  constructor() {
    this.pos = new Float32Array(BOLT_N * 12); this.k = new Float32Array(BOLT_N * 8); const ix = []; for (let i = 0; i < BOLT_N; i++) { const a = i * 4; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = (this.geo = new BufferGeometry()); g.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage)); g.setAttribute('k', new BufferAttribute(this.k, 2).setUsage(DynamicDrawUsage)); g.setIndex(ix);
    this.u = { ...atmoUniforms, uI: { value: 0 }, uCol: { value: new Color(1.0, 0.80, 0.66) } }; this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: DoubleSide, fog: false, blending: AdditiveBlending, vertexShader: `${ATMO_GLSL} attribute vec2 k; varying vec2 vK; varying float vT; void main() { vK = k; vec4 w = modelMatrix * vec4(position, 1.0); vT = pow(atmoTransmittance(w.xyz - cameraPosition), 0.28); gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: 'varying vec2 vK; varying float vT; uniform float uI; uniform vec3 uCol; void main() { float d = abs(vK.x), core = exp(-d * d * 60.0), halo = exp(-d * d * 5.0) * 0.16; gl_FragColor = vec4(uCol * (core * 60.0 + halo * 9.0) * vK.y * uI * vT, 1.0); }' })); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 980; this.mesh.name = 'env_bolt';
  }
  /** wide: how many times bigger than life beside the train everything is, for strikes kilometres away. */
  strike(cam, at, height, wide = 1) {
    let n = 0; const P = this.pos, K = this.k, seg = (a, b, w, i) => { if (n >= BOLT_N) return; const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], vx = a[0] - cam.x, vy = a[1] - cam.y, vz = a[2] - cam.z; let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx; const l = Math.hypot(sx, sy, sz) || 1; sx *= w / l; sy *= w / l; sz *= w / l; P.set([a[0] - sx, a[1] - sy, a[2] - sz, a[0] + sx, a[1] + sy, a[2] + sz, b[0] - sx, b[1] - sy, b[2] - sz, b[0] + sx, b[1] + sy, b[2] + sz], n * 12); K.set([-1, i, 1, i, -1, i, 1, i], n * 8); n++; };
    const walk = (p, dir, len, w, i, depth) => { let left = len; while (left > 0 && n < BOLT_N) { const s = Math.min(left, (3 + Math.random() * 9) * wide); const q = [p[0] + (dir[0] + (Math.random() - 0.5) * 1.3) * s, p[1] + (dir[1] + (Math.random() - 0.5) * 0.5) * s, p[2] + (dir[2] + (Math.random() - 0.5) * 1.3) * s]; seg(p, q, w, i); p = q; left -= s; if (depth < 3 && Math.random() < 0.10) walk(p, [dir[0] + (Math.random() - 0.5) * 2.2, dir[1] * 0.6, dir[2] + (Math.random() - 0.5) * 2.2], left * (0.25 + Math.random() * 0.35), w * 0.5, i * 0.45, depth + 1); if (p[1] < 0 && !depth) break; } };
    walk([at.x, height, at.z], [(Math.random() - 0.5) * 0.5, -1, (Math.random() - 0.5) * 0.5], height * 1.25, 2.1 * Math.min(wide, 2.4), 1, 0); this.geo.setDrawRange(0, n * 6); this.geo.attributes.position.needsUpdate = this.geo.attributes.k.needsUpdate = true;
  }
}
const FLICKER = [[0, 1], [0.05, 0.25], [0.09, 0.95], [0.16, 0.12], [0.24, 0.7], [0.3, 0.18], [0.42, 0.34], [0.62, 0]];
const flick = (t) => { for (let i = 1; i < FLICKER.length; i++) if (t < FLICKER[i][0]) { const [a, x] = FLICKER[i - 1], [b, y] = FLICKER[i]; return lerp(x, y, (t - a) / (b - a)); } return 0; };

export class Storm {
  constructor(ctx, group, noise, light) {
    this.ctx = ctx; this.wall = new Wall(noise, light); this.air = new Air(ctx, noise); this.bolt = new Bolt(); this.flash = new DirectionalLight(new Color(1.0, 0.86, 0.76), 0); this.flash.layers.enable(LAYERS.FX); group.add(this.wall.mesh, this.air.mesh, this.bolt.mesh, this.flash, this.flash.target);
    this.side = -1; this.dist = 5000; this.mode = 'none'; this.t = 0; this.next = 6; this.strikeT = 9; this.power = 0; this.dir = new Vector3(-1, 0.3, 0); this.onHit = null;
  }
  /** Show the front far out; it creeps closer as k goes 0..1 and waits. */
  loom(k) { if (this.mode === 'run' || this.mode === 'past') return; this.mode = 'loom'; this.dist = lerp(3900, 1500, k); }
  /** Bring it down on the convoy. Resolves the swallow through onHit(k): 0 before, 1 once inside. */
  run(from, seconds) { this.side = from === 'right' || from === 1 ? 1 : -1; this.d0 = this.mode === 'loom' ? this.dist : 2600; this.mode = 'run'; this.t = 0; this.dur = Math.max(seconds ?? 14, 1.5); }
  clear() { this.mode = 'none'; this.dist = 5000; this.wall.mesh.visible = false; this.power = 0; this.strikeT = 9; this.flash.intensity = 0; this.bolt.mesh.visible = false; atmosphere.flash.setRGB(0, 0, 0); }
  /** Shade thrown on the convoy by the approaching front, 0..1. */
  get shade() { return this.mode === 'run' || this.mode === 'loom' ? smoothstep(900, 420, this.dist) : 0; }
  /** Returns the bearing it struck on, radians: (sin, 0, cos) is the way there. */
  strike({ near = false, dir = null } = {}) {
    const c = this.ctx.camera.position, a = dir ? Math.atan2(dir.x, dir.z) : Math.random() * 6.283, r = near ? 90 : 130 + Math.random() * 190, at = new Vector3(c.x + Math.sin(a) * r, 0, c.z + Math.cos(a) * r); this.white = false; this.bolt.strike(c, at, 190 + Math.random() * 70); this.strikeT = 0; this.power = near ? 1.3 : 0.7 + Math.random() * 0.5; this.dir.set(at.x - c.x, 90, at.z - c.z).normalize(); /* audio adds travel time only to sounds marked `late`; thunder is not, so it is passed here */ this.ctx.audio?.play?.('thunder', { pos: at, volume: near ? 1 : 0.75, delay: r / 343 }); this.ctx.events.emit('lightning', { pos: at, strength: this.power }); this._warm(true); return a;
  }
  /** The dry lightning of the dust is orange, that of the thunderhead white. */
  _warm(on) { if (this.warm === on) return; this.warm = on; this.bolt.u.uCol.value.setRGB(...(on ? [1.0, 0.80, 0.66] : [0.80, 0.90, 1.0])); }
  /**
   * Out of the thunderhead (thunder.js): white, at `at` on the ground, from the base of the cloud at `height`. sheet: inside the cloud, no bolt to be seen. The thunder is the audio module's, on the event; the light on things is render.flash()'s. strength: as always, less from far off; `far` metres and `bearing` go with the event.
   */
  cloudburst({ at, height = 420, power = 1, sheet = false, bearing = 0 }) {
    const c = this.ctx.camera.position, far = Math.hypot(at.x - c.x, at.z - c.z); this._warm(false); this.sheet = sheet; if (!sheet) this.bolt.strike(c, at, height, Math.max(1, height / 230)); this.strikeT = 0; this.power = power; this.white = true; this.dir.set(at.x - c.x, Math.max(far * 0.22, 60), at.z - c.z).normalize(); this.ctx.events.emit('lightning', { pos: at.clone(), strength: power, bearing, far, sheet, cloud: true }); return bearing;
  }
  update(dt, realDt, { storm, wind, dist, auto = true, dustTint, air, low, bolts = 0, dark = 0, speed = 1 }) {
    if (this.mode === 'run') { this.t += dt; const k = clamp01(this.t / this.dur); this.dist = lerp(this.d0, -260, k * k * 0.55 + k * 0.45); if (k >= 1) { this.mode = 'past'; } this.onHit?.(smoothstep(230, -30, this.dist)); }
    const w = this.wall, f = w.u.uFlow.value, W = w.u.uWall.value; w.mesh.visible = this.mode === 'loom' || (this.mode === 'run' && this.dist > -120); if (w.mesh.visible) { W.set(this.side, this.dist, 640, smoothstep(4300, 3300, this.dist) * smoothstep(-110, 60, this.dist)); f.x = dist % 93000; f.y = (this.ctx.time.now * 11) % 90000; }
    // Dust in the air.
    const a = this.air, o = a.off, P = 4700; o[0] = (o[0] + wind.x * dt) % P; o[1] = (o[1] + (wind.z + 12 * Math.min(1, speed)) * dt) % P; o[2] = (o[2] + dt * 0.006) % 1; o[3] = (o[3] + dt * 0.009) % 1; a.gust = Math.max(0, a.gust - realDt * 0.35); a.mesh.visible = air > 0.0005 || low > 0.0005 || a.gust > 0.01; a.u.uDrift.value.set(o[0], o[1], o[2], o[3]); a.u.uAir.value.set(air * (1 + a.gust * 2.4), low, a.gust, 0); a.u.uTint.value.setRGB(...dustTint);
    // Lightning.
    if (auto && (storm > 0.7 || bolts > 0.3)) { this.next -= dt * (storm > 0.7 ? 1 : bolts); if (this.next <= 0) { this.next = 7 + Math.random() * 13; this.strike(); } }
    if (this.strikeT < 1) { this.strikeT += dt > 0 ? realDt : 0; const i = flick(this.strikeT) * this.power; let s = 0.35 + 0.65 * Math.max(storm, bolts); s *= 1 - 0.72 * dark; /* the eye is wide open at night */ this.bolt.mesh.visible = i > 0.02 && !(this.white && this.sheet); this.bolt.u.uI.value = i; this.flash.intensity = this.white ? 0 : i * 4.5 * s; const c = this.ctx.camera.position; this.flash.target.position.copy(c); this.flash.position.copy(c).addScaledVector(this.dir, 50); this.flash.updateMatrixWorld(); this.flash.target.updateMatrixWorld(); atmosphere.flashDir.copy(this.dir); if (this.white) atmosphere.flash.setRGB(0.80, 0.91, 1.0).multiplyScalar(i * 0.85); else atmosphere.flash.setRGB(1.0, 0.78, 0.60).multiplyScalar(i * 1.5 * s); atmosphere.commit(); if (this.strikeT >= 1) { atmosphere.flash.setRGB(0, 0, 0); atmosphere.commit(); this.flash.intensity = 0; this.bolt.mesh.visible = false; } }
  }
}
