// Sights: a collimated holographic reticle (it stays on the point of impact wherever the eye is), glass, the round counter, and the rifle scope.
import { ShaderMaterial, Mesh, PlaneGeometry, AdditiveBlending, NormalBlending, Matrix3, Matrix4, Color, Vector2, Vector4, DoubleSide } from 'three';
import { clamp01, damp, smoothstep } from '../core/math.js';

const VIEW_VERT = /* glsl */`varying vec3 vP; varying vec2 vUv; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }`;
const _m = new Matrix4();

/** Reticle drawn from the angle between the line of sight and the axis of the gun, like a real collimated sight. */
export function reticleMaterial(style = 'ring', color = 0x6fe6ff) {
  return new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { uSight: { value: new Matrix3() }, uColor: { value: new Color(color) }, uGain: { value: 5 }, uSpread: { value: 0 } }, defines: { [style === 'ring' ? 'RING' : 'BEAD']: '' }, vertexShader: VIEW_VERT, fragmentShader: /* glsl */`
    varying vec3 vP; varying vec2 vUv; uniform mat3 uSight; uniform vec3 uColor; uniform float uGain, uSpread;
    float line(float d, float w) { float a = fwidth(d) * 0.75; return smoothstep(w + a, w - a, abs(d)); }
    void main() {
      vec3 d = uSight * normalize(vP); vec2 a = d.xy / max(-d.z, 0.01); float r = length(a), k = 0.0; if (d.z > -0.2) discard;
      #ifdef RING
        k = max(line(r - 0.0265, 0.00085), smoothstep(0.0028, 0.0014, r)); float t = 0.0; vec2 q = abs(a); t = max(line(a.x, 0.0008) * step(0.0265, a.y * -1.0) * step(-a.y, 0.036), line(a.y, 0.0008) * step(0.0265, q.x) * step(q.x, 0.036)); k = max(k, t);
      #else
        k = max(smoothstep(0.0036, 0.0018, r), line(r - 0.038, 0.0009) * step(0.35, abs(a.x) / max(r, 1e-4)));
      #endif
      float halo = exp(-r * r * 9000.0) * 0.10; gl_FragColor = vec4(uColor * uGain * (k + halo), k + halo);
    }` });
}

/** Seven-segment round counter, drawn in the shader so it costs no texture. */
export function counterMaterial() {
  return new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uValue: { value: 30 }, uLow: { value: 0 }, uTime: { value: 0 }, uColor: { value: new Color(0x7fe9ff) } }, vertexShader: VIEW_VERT, fragmentShader: /* glsl */`
    varying vec2 vUv; uniform float uValue, uLow, uTime; uniform vec3 uColor;
    float gW; float box(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return smoothstep(gW, -gW, max(d.x, d.y)); }
    float seg(vec2 p, float n) { // p in 0..1 cell
      int m = 0; int i = int(n + 0.5); if (i == 0) m = 63; else if (i == 1) m = 6; else if (i == 2) m = 91; else if (i == 3) m = 79; else if (i == 4) m = 102; else if (i == 5) m = 109; else if (i == 6) m = 125; else if (i == 7) m = 7; else if (i == 8) m = 127; else m = 111;
      p.x -= (p.y - 0.5) * 0.12; float t = 0.055, k = 0.0; vec2 H = vec2(0.20, t), V = vec2(t * 1.15, 0.155);
      if ((m & 1) != 0) k = max(k, box(p, vec2(0.5, 0.88), H)); if ((m & 2) != 0) k = max(k, box(p, vec2(0.74, 0.69), V)); if ((m & 4) != 0) k = max(k, box(p, vec2(0.74, 0.31), V)); if ((m & 8) != 0) k = max(k, box(p, vec2(0.5, 0.12), H)); if ((m & 16) != 0) k = max(k, box(p, vec2(0.26, 0.31), V)); if ((m & 32) != 0) k = max(k, box(p, vec2(0.26, 0.69), V)); if ((m & 64) != 0) k = max(k, box(p, vec2(0.5, 0.5), H)); return k; }
    void main() {
      vec2 u = vUv; gW = max(fwidth(u.y), 0.004); float x = u.x * 2.0; float d = x < 1.0 ? floor(uValue / 10.0) : mod(uValue, 10.0); vec2 c = vec2(fract(x) * 0.86 + 0.07, u.y * 1.16 - 0.08); float k = seg(c, d), ghost = seg(c, 8.0) * 0.035; vec3 col = mix(uColor, vec3(1.0, 0.32, 0.05), uLow); float blink = mix(1.0, 0.55 + 0.45 * step(0.5, fract(uTime * 3.0)), uLow);
      float scan = 0.92 + 0.08 * sin(u.y * 180.0); gl_FragColor = vec4(vec3(0.004, 0.006, 0.007) + col * (k * 2.6 * blink + ghost) * scan, 1.0); }` });
}

/** Pressure dial on the shotgun: the needle shows how many shells are left. */
export function gaugeMaterial() {
  return new ShaderMaterial({ transparent: true, uniforms: { uValue: { value: 1 } }, vertexShader: VIEW_VERT, fragmentShader: /* glsl */`
    varying vec2 vUv; uniform float uValue; float ln(float d, float w) { float a = fwidth(d); return smoothstep(w + a, w - a, abs(d)); }
    void main() {
      vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.x, p.y); if (r > 1.0) discard; float t = a / 2.2 * 0.5 + 0.5; vec3 c = vec3(0.50, 0.47, 0.40) * (1.0 - 0.35 * r * r); vec3 ink = vec3(0.015);
      float on = step(0.0, t) * step(t, 1.0); c = mix(c, vec3(0.55, 0.05, 0.02), on * step(t, 0.25) * step(0.66, r) * step(r, 0.84)); float s = fract(t * 8.0 + 0.5) - 0.5; c = mix(c, ink, on * step(0.62, r) * step(r, 0.86) * smoothstep(0.09, 0.04, abs(s))); c = mix(c, ink, ln(r - 0.90, 0.02) * on);
      float na = (uValue * 2.0 - 1.0) * 2.2; vec2 n = vec2(sin(na), cos(na)); float al = dot(p, n), ac = abs(p.x * n.y - p.y * n.x); c = mix(c, vec3(0.45, 0.06, 0.01), smoothstep(0.075, 0.035, ac + max(al, 0.0) * 0.045) * step(-0.22, al) * step(al, 0.78)); c = mix(c, ink, smoothstep(0.15, 0.11, r)); gl_FragColor = vec4(c * 0.55, 1.0); }` });
}

/** Rear lens of the scope seen from the side: black tube, and a small bright picture that slides out of view as the eye moves off axis. */
function eyepieceMaterial() {
  return new ShaderMaterial({ transparent: true, uniforms: { uSight: { value: new Matrix3() }, uSun: { value: 1 } }, vertexShader: VIEW_VERT, fragmentShader: /* glsl */`
    varying vec3 vP; varying vec2 vUv; uniform mat3 uSight; uniform float uSun;
    void main() {
      vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard; vec3 d = uSight * normalize(vP); vec2 a = d.xy / max(-d.z, 0.05); vec2 q = p - a * 1.35; float pupil = smoothstep(0.62, 0.30, length(q));
      vec3 sky = mix(vec3(0.62, 0.52, 0.40), vec3(0.34, 0.46, 0.66), smoothstep(-0.10, 0.12, q.y)); vec3 c = sky * pupil * (0.35 + 0.65 * uSun) * 1.3; c += vec3(0.05, 0.10, 0.09) * smoothstep(0.55, 1.0, r) * smoothstep(-0.3, 0.9, p.y) * 0.8; c += vec3(0.25, 0.30, 0.34) * smoothstep(0.05, 0.0, abs(length(p - vec2(-0.16, 0.20)) - 0.72)) * smoothstep(0.2, 0.9, p.y) * 0.25; gl_FragColor = vec4(c + 0.002, 1.0); }` });
}

/** What you see through the longbow's scope: tube, lens shadow that moves with the hands, etched reticle, charge ring. */
function scopeMaterial() {
  return new ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uK: { value: 0 }, uAspect: { value: 1.78 }, uShift: { value: new Vector2() }, uCharge: { value: 0 }, uReady: { value: 0 }, uTime: { value: 0 }, uMag: { value: new Vector2(5, 5) } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: /* glsl */`
    varying vec2 vUv; uniform float uK, uAspect, uCharge, uReady, uTime; uniform vec2 uShift, uMag;
    float ln(float d, float w) { float a = fwidth(d); return smoothstep(w + a, w - a, abs(d)); }
    void main() {
      vec2 p = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0); float R = mix(2.6, 0.86, uK); vec2 q = p - uShift * 0.35; float r = length(q);
      // Tube wall outside the lens, then the soft shadow that eats into the picture when the eye is off axis.
      float wall = smoothstep(R - 0.004, R + 0.004, r), sh = smoothstep(R * 0.98, R * 0.72, length(p + uShift * 1.9)); float dark = max(wall, (1.0 - sh) * 0.93); vec3 col = vec3(0.0);
      float rim = smoothstep(R + 0.075, R + 0.02, r) * wall; col += vec3(0.035, 0.036, 0.04) * rim * (0.5 + 0.8 * smoothstep(-0.2, 1.0, q.y / max(r, 0.01))); col += vec3(0.10, 0.16, 0.2) * ln(r - R - 0.006, 0.0035) * 0.35;
      // Etched reticle
      float ex = 0.0; vec2 a = abs(p); float gap = 0.035; ex = max(ex, ln(p.y, 0.0011) * step(gap, a.x) * step(a.x, 0.72)); ex = max(ex, ln(p.x, 0.0011) * step(gap, a.y) * step(a.y, 0.72)); ex = max(ex, ln(p.y, 0.0042) * step(0.42, a.x) * step(a.x, 0.72)); ex = max(ex, ln(p.x, 0.0042) * step(0.42, -p.y) * step(-p.y, 0.72));
      for (int i = 1; i < 5; i++) { float s = float(i) * 0.085 + gap; ex = max(ex, ln(p.y + s, 0.0011) * step(a.x, 0.030 - float(i) * 0.004)); ex = max(ex, ln(a.x - s, 0.0011) * step(a.y, 0.010)); }
      col = mix(col, vec3(0.0), ex * (1.0 - wall)); dark = max(dark, ex * 0.88 * (1.0 - wall)); float dotk = smoothstep(0.0062, 0.0032, length(p)); vec3 cy = vec3(0.35, 0.86, 1.0);
      float ang = atan(p.x, p.y) / 6.28318 + 0.5, arc = ln(length(p) - 0.115, 0.0032) * step(ang, uCharge); vec3 glow = cy * (dotk * 3.0 + arc * (1.3 + uReady * (1.2 + 0.6 * sin(uTime * 30.0)))); float g = clamp(dotk + arc, 0.0, 1.0) * (1.0 - wall);
      float al = max(dark, g) * smoothstep(0.0, 0.35, uK); vec3 outc = mix(col, col + glow, g); gl_FragColor = vec4(outc, al);
      if (gl_FragColor.a < 0.002) discard; }` });
}

export class Optics {
  constructor(ctx, rig) { this.ctx = ctx; this.rig = rig; this.sights = {}; this.scope = null; this.t = 0; }
  /** Add reticle, counter and scope to a loaded gun by its locators. */
  fit(g) {
    if (this.ctx.headless) return; const o = {}; this.sights[g.id] = o; const add = (mesh, at) => { mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; at.add(mesh); return mesh; };
    const R = g.rig, s = g.nodes.get('sight'); if (s && R.sight !== 'scope' && R.sight !== 'iron') { const [w, h] = R.window ?? [0.0352, 0.0286]; o.reticle = add(new Mesh(new PlaneGeometry(w, h), reticleMaterial(R.sight ?? 'ring', R.reticle ?? 0x6fe6ff)), s); o.reticle.position.z = R.glassZ ?? 0.0015; o.reticle.renderOrder = 20; }
    const c = g.nodes.get('screen'); if (c) { const [w, h] = R.screen ?? [0.0205, 0.0112]; o.counter = add(new Mesh(new PlaneGeometry(w, h), counterMaterial()), c); o.counter.renderOrder = 5; }
    const d = g.nodes.get('gauge'); if (d) { o.gauge = add(new Mesh(new PlaneGeometry(0.0198, 0.0198), gaugeMaterial()), d); o.gauge.renderOrder = 5; }
    if (s && R.sight === 'scope') { o.eye = add(new Mesh(new PlaneGeometry(0.0385, 0.0385), eyepieceMaterial()), s); o.eye.position.z = -0.0045; o.eye.renderOrder = 4; }
    if (R.sight === 'scope' && !this.scope) { this.scope = add(new Mesh(new PlaneGeometry(2, 2), scopeMaterial()), this.rig); this.scope.renderOrder = 999; this.scope.visible = false; }
  }
  hide() { if (this.scope) this.scope.visible = false; }
  /** Show the scope picture off screen for a moment so that its shader gets compiled. */ warm(on) { if (this.scope) { this.scope.visible = on; this.scope.material.uniforms.uK.value = 0; } }
  update(dt, g, ads) {
    this.t += dt; const o = this.sights[g.id]; if (!o) return; const ar = this.ctx.weapons?.arsenal ?? this.ar, S = ar?.slots[g.id];
    if (o.reticle) { const u = o.reticle.material.uniforms; u.uSight.value.setFromMatrix4(_m.copy(g.root.matrixWorld).invert()); u.uGain.value = damp(u.uGain.value, 3.2 + 2.6 * ads, 12, dt); }
    if (o.eye) { o.eye.material.uniforms.uSight.value.setFromMatrix4(_m.copy(g.root.matrixWorld).invert()); o.eye.material.uniforms.uSun.value = this.ctx.render?.sunVisibility ?? 1; }
    if (o.counter && S) { const u = o.counter.material.uniforms; u.uValue.value = Math.min(99, S.mag); u.uLow.value = S.mag <= S.def.magSize * 0.25 ? 1 : 0; u.uTime.value = this.t; }
    if (o.gauge && S) { const u = o.gauge.material.uniforms; u.uValue.value = damp(u.uValue.value, S.mag / S.def.magSize, 9, dt); }
    if (this.scope) { const on = g.rig.sight === 'scope' && ads > 0.62; this.scope.visible = on; this.scoped = on && ads > 0.88; g.model.visible = !this.scoped; if (on) { const u = this.scope.material.uniforms; u.uK.value = smoothstep(0.62, 1, ads); u.uAspect.value = this.ctx.viewCamera.aspect; u.uTime.value = this.t; u.uCharge.value = ar.charge; u.uReady.value = ar.charge >= 1 ? 1 : 0; const p = g.root.position; u.uShift.value.set((p.x + g.sight.x) * 9, (p.y + g.sight.y) * 9); } }
  }
}
