// Glow around eyes and lamps at night. A lens a few centimetres wide covers less than a pixel twenty metres away, so in the dark every
// robot's eye, the menders' green lamps and the stokers' pilot flames get a soft halo that never shrinks below a few pixels. One draw
// call for all of them, on the FX layer, and nothing at all in daylight.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, Points, ShaderMaterial, Vector2, Vector3 } from 'three';
import { LAYERS } from '../core/layers.js';

const MAX = 48, EYE = [1, 0.035, 0.006], GREEN = [0.06, 1, 0.05], FIRE = [1, 0.3, 0.03], /** Sealing wax. */ WAX = [0.9, 0.01, 0.14], /** A working lamp. */ WARM = [1, 0.66, 0.3], _p = new Vector3(), _d = new Vector3();
const VERT = /* glsl */`
attribute vec4 glow; uniform vec2 uResolution; varying vec3 vC; varying float vZ;
void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; vZ = -v.z; vC = glow.rgb; float px = glow.a * projectionMatrix[1][1] * uResolution.y / max(vZ, 0.1), low = uResolution.y * 0.014; gl_PointSize = clamp(px, low, uResolution.y * 0.12); }`;
const FRAG = /* glsl */`
uniform highp sampler2D tDepth; uniform float uHasDepth; uniform vec2 uResolution, uNearFar; varying vec3 vC; varying float vZ;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = exp(-r * r * 5.0) * 0.55 + exp(-r * r * 38.0) * 1.6; a *= 1.0 - r * r;
  if (uHasDepth > 0.5) { float d = texture2D(tDepth, gl_FragCoord.xy / uResolution).x, z = uNearFar.x * uNearFar.y / max(uNearFar.y - d * (uNearFar.y - uNearFar.x), 1e-6); a *= smoothstep(-0.45, -0.2, z - vZ); }
  gl_FragColor = vec4(vC * a, 1.0);
}`;

export class Halos {
  constructor(ctx) {
    this.ctx = ctx; const g = (this.geo = new BufferGeometry()); this.pos = new BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(DynamicDrawUsage); this.glow = new BufferAttribute(new Float32Array(MAX * 4), 4).setUsage(DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('glow', this.glow); g.setDrawRange(0, 0);
    const u = ctx.render?.fxUniforms ?? { tDepth: { value: null }, uHasDepth: { value: 0 }, uResolution: { value: new Vector2(1280, 720) }, uNearFar: { value: new Vector2(0.05, 6000) } }; const m = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { tDepth: u.tDepth, uHasDepth: u.uHasDepth, uResolution: u.uResolution, uNearFar: u.uNearFar }, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
    this.mesh = new Points(g, m); this.mesh.name = 'robot_halos'; this.mesh.frustumCulled = false; this.mesh.layers.set(LAYERS.FX); this.mesh.renderOrder = 5; this.mesh.visible = false; ctx.scene.add(this.mesh); this.n = 0;
  }
  _put(node, c, k, size, front) {
    if (!node || this.n >= MAX || k < 0.02) return; const e = node.matrixWorld; _p.setFromMatrixPosition(e); if (front) { _d.subVectors(this.ctx.camera.position, _p).normalize(); const f = -(e.elements[8] * _d.x + e.elements[9] * _d.y + e.elements[10] * _d.z); k *= Math.max(0, Math.min(1, (f + 0.1) * 1.6)); if (k < 0.02) return; } // eyes are seen from the front
    this.pos.setXYZ(this.n, _p.x, _p.y, _p.z); this.glow.setXYZW(this.n++, c[0] * k, c[1] * k, c[2] * k, size);
  }
  /** The lamp on its brow, seen from the front. From under water it comes up as a glow on the surface, over the place where it is; and the light on its float. */
  _diver(r, dark) {
    const n = r.rig.node('lamp'), k = n && !n.userData.loose ? Math.min(1, (r.rig.look?.lamp ?? 0) / 2) : 0; if (r.sunk > 0.25) { const at = r.glowAt(_p, this.ctx.camera.position); if (at && this.n < MAX && k > 0.02) { const s = dark * k * 3.4 * Math.exp(-r.sunk * 0.22); this.pos.setXYZ(this.n, at.x, at.y, at.z); this.glow.setXYZW(this.n++, WARM[0] * s, WARM[1] * s, WARM[2] * s, 0.9 + 0.35 * r.sunk); } } else if (k > 0.02) this._put(n, WARM, dark * k * 1.8, 0.34, true);
    if (r.air === 'on') this._put(r.rig.node('float'), WARM, dark * 0.55, 0.16, false);
  }
  /** warm: draw nothing, but have the shader compiled. */
  update(robots, warm = false, charges = null) {
    const dark = this.ctx.environment?.dark ?? 0; this.n = 0; if (dark > 0.02) for (const r of robots) {
      const L = r.rig.look; if (!L || !r.root.parent) continue; this._put(r.rig.node('eye'), EYE, dark * Math.min(2, L.eye * 0.12) * (r.type === 'mender' ? 0.6 : 1), (r.def.mass > 500 ? 0.15 : 0.12), true);
      if (r.type === 'mender') this._put(r.rig.node('core'), GREEN, dark * Math.min(2.4, r.glowK * 0.32), 0.34, false); else if (r.type === 'stoker' && !r.lost.r) this._put(r.rig.node('muzzle'), FIRE, dark * Math.min(2.4, r.pilot * 0.12), 0.24, false); else if (r.type === 'rigger' && r.line === 'on') this._put(r.rig.node('clip'), WAX, dark * 1.1, 0.2, false); else if (r.type === 'diver') this._diver(r, dark); else if (r.type === 'legger') this._put(r.rig.node('eye'), EYE, dark * 0.5, 0.2, false);
    }
    if (dark > 0.02 && charges) for (const { p, P } of charges.list) if (this.n < MAX && !charges.blink(p)) { P.toWorld(_p.set(p.pos.x, p.pos.y + 0.17, p.pos.z), _p); const k = dark * (1.5 + 0.4 * Math.sin(charges.t * 3.2)); this.pos.setXYZ(this.n, _p.x, _p.y, _p.z); this.glow.setXYZW(this.n++, GREEN[0] * k, GREEN[1] * k, GREEN[2] * k, 0.42); }
    this.mesh.visible = this.n > 0 || warm; this.geo.setDrawRange(0, this.n); if (!this.n) return; this.pos.needsUpdate = this.glow.needsUpdate = true;
  }
}
