// Glare of every lamp on the convoy, in one draw. The lamps themselves are emissive geometry; there are no real lights.
import { AdditiveBlending, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, Mesh, ShaderMaterial, Vector3, Matrix4 } from 'three';
import { clamp, damp, noise1 } from '../core/math.js';

const COLORS = { white: 0xffe2b8, sodium: 0xff9a3c, amber: 0xffa030, orange: 0xff6a18, red: 0xff2410, green: 0x5cff7a, cyan: 0x6fdcff, /* Head Office's own light */ ink: 0x1a34ff }, _v = new Vector3(), _d = new Vector3(), _n = new Vector3(), _m = new Matrix4();
const VERT = /* glsl */`
attribute vec4 iPos; attribute vec4 iCol; varying vec2 vUv; varying vec3 vCol;
void main() {
  vUv = position.xy * 2.0; vCol = iCol.rgb; vec4 c = viewMatrix * vec4(iPos.xyz, 1.0); float dist = -c.z;
  if (iPos.w <= 0.0 || dist < 0.12) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  c.xyz += normalize(-c.xyz) * min(0.25, dist * 0.4); c.xy += position.xy * iPos.w * (1.0 + dist * 0.012); gl_Position = projectionMatrix * c;
}`;
const FRAG = /* glsl */`
varying vec2 vUv; varying vec3 vCol;
void main() {
  float r = length(vUv); if (r > 1.0) discard; float e = 1.0 - r, core = exp(-r * r * 90.0) * 1.6, glow = exp(-r * r * 9.0) * 0.16 + e * e * 0.05, streak = exp(-abs(vUv.y) * 60.0) * e * e * 0.10;
  gl_FragColor = vec4(vCol * (core + glow + streak) * e, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Lamps {
  constructor(ctx) { this.ctx = ctx; this.list = []; this.t = 0; }
  /** Row: {platform, node, moving, name, color, intensity, size, kind:'steady'|'beacon'|'blink'|'flicker'|'alarm', facing} */
  add(o) { const c = new Color(COLORS[o.color] ?? o.color ?? COLORS.white), l = { kind: 'steady', intensity: 1, size: 1.4, moving: false, ...o, col: c, level: 0, boost: 0, on: o.kind !== 'alarm', phase: Math.random() * 6.28, pos: new Vector3(), dir: null, local: new Vector3().setFromMatrixPosition(o.node.matrixWorld) }; if (o.facing) l.dir = new Vector3(0, 0, -1).transformDirection(o.node.matrixWorld); this.list.push(l); return l; }
  /** Lamps by name; Blender numbers duplicates (vent_1, vent_1001). */ find(name, platform = null) { const re = new RegExp(`^${name}(\\d{3})?$`); return this.list.filter((l) => re.test(l.name ?? '') && (!platform || l.platform === platform)); }
  /** Room for every lamp there is now. Called again when a later part has brought more. */
  build() {
    if (this.mesh) { if (this.list.length <= this.P.count) return void (this.g.instanceCount = this.list.length); this.mesh.removeFromParent(); this.g.dispose(); this.mat.dispose(); }
    const ctx = this.ctx, n = Math.max(1, this.list.length), g = (this.g = new InstancedBufferGeometry()); g.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iPos', (this.P = new InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(DynamicDrawUsage))); g.setAttribute('iCol', (this.C = new InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(DynamicDrawUsage))); g.instanceCount = this.list.length;
    this.mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending }); this.mesh = new Mesh(g, this.mat); this.mesh.name = 'lampGlare'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; ctx.scene.add(this.mesh);
  }
  update(dt) {
    const ctx = this.ctx, cam = ctx.camera.position; this.t += dt; const storm = clamp(ctx.environment?.storm ?? 0, 0, 1), day = 0.5 + 0.9 * storm; const P = this.P.array, C = this.C.array; let i = 0;
    for (const l of this.list) {
      const o = i * 4, vis = l.platform ? l.platform.object3D.visible : true; if (l.moving) l.pos.setFromMatrixPosition(l.node.matrixWorld).applyMatrix4(_m.copy(l.platform.object3D.matrixWorld).invert()); else l.pos.copy(l.local); l.pos.applyMatrix4(l.platform.matrix);
      let k = l.on ? 1 : l.idle ?? 0; const T = this.t + l.phase; if (l.kind === 'beacon' || l.kind === 'alarm') k *= 0.06 + 1.5 * Math.max(0, Math.cos(T * 6.5)) ** 10; else if (l.kind === 'blink') k *= (T * 0.9) % 1 < 0.12 ? 1.4 : 0.04; else if (l.kind === 'flicker') k *= clamp(0.75 + noise1(T * 9, 3) * 0.9, 0.05, 1);
      l.boost = damp(l.boost, 0, 6, dt); l.level = k * l.intensity + l.boost; let f = 1; if (l.dir) { _d.copy(l.dir); if (l.moving) _d.set(0, 0, -1).transformDirection(l.node.matrixWorld); else _d.transformDirection(l.platform.matrix); f = Math.max(0, _d.dot(_n.subVectors(cam, l.pos).normalize())); f = 0.04 + f * f; }
      const s = vis && l.level > 0.01 ? l.size * (0.75 + 0.6 * storm) : 0; P[o] = l.pos.x; P[o + 1] = l.pos.y; P[o + 2] = l.pos.z; P[o + 3] = s; const b = l.level * day * f * 1.5; C[o] = l.col.r * b; C[o + 1] = l.col.g * b; C[o + 2] = l.col.b * b; i++;
    }
    this.P.needsUpdate = this.C.needsUpdate = true;
  }
  reset() { for (const l of this.list) { l.on = l.kind !== 'alarm'; l.boost = 0; } }
}
