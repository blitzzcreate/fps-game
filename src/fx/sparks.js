// Hot sparks and embers: simulated entirely in the vertex shader from their spawn state (drag, wind, gravity, deck bounces).
import { AddEquation, BufferAttribute, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';
import { DEPTH, SPARK_VERT, SPARK_FRAG } from './shaders.js';
import { pick } from './util.js';

export class Sparks {
  constructor({ cap = 3072, uniforms }) {
    this.cap = cap; this.head = 0; const g = (this.geometry = new InstancedBufferGeometry()); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.ib = new InstancedInterleavedBuffer(new Float32Array(cap * 16), 16); this.ib.setUsage(DynamicDrawUsage); ['iA', 'iB', 'iC', 'iD'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.ib, 4, i * 4))); g.instanceCount = cap; this.uniforms = uniforms;
    this.material = new ShaderMaterial({ name: 'fx_sparks', uniforms, vertexShader: SPARK_VERT, fragmentShader: DEPTH + SPARK_FRAG, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    this.mesh = new Mesh(g, this.material); this.mesh.name = 'fx_sparks'; this.mesh.frustumCulled = false; this.mesh.visible = false; this.from = 1e9; this.to = -1; this.dieAt = 0; this.ends = new Float32Array(cap); this.live = 0;
  }
  clear() { this.ib.array.fill(0); this.ends.fill(0); this.ib.clearUpdateRanges(); this.ib.needsUpdate = true; this.dieAt = 0; this.mesh.visible = false; this.head = 0; this.from = 1e9; this.to = -1; }
  /** T: {life, color:[r,g,b] HDR, width, drag, gravity, bounce}. */
  emit(T, x, y, z, vx, vy, vz, e, k = 1) {
    const i = this.head, a = this.ib.array, o = i * 16, now = this.uniforms.uTime.value, life = pick(T.life) * e.slow, c = T.color; this.head = (i + 1) % this.cap;
    a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = now + (T.delay ? pick(T.delay) : 0); a[o + 4] = vx + e.vel.x; a[o + 5] = vy + e.vel.y; a[o + 6] = vz + e.vel.z; a[o + 7] = life; const q = T.power ? pick(T.power) : 1;
    a[o + 8] = c[0] * q * e.tint[0]; a[o + 9] = c[1] * q * e.tint[1]; a[o + 10] = c[2] * q * e.tint[2]; a[o + 11] = pick(T.width) * k; a[o + 12] = e.floor; a[o + 13] = T.bounce ?? 0.45; a[o + 14] = T.drag ?? 0.8; a[o + 15] = T.gravity ?? 16; this.ends[i] = a[o + 3] + life; if (this.ends[i] > this.dieAt) this.dieAt = this.ends[i];
    if (i < this.from) this.from = i; if (i > this.to) this.to = i;
  }
  flush() {
    if (this.to >= 0) { this.ib.addUpdateRange(this.from * 16, (this.to - this.from + 1) * 16); this.ib.needsUpdate = true; this.from = 1e9; this.to = -1; } this.mesh.visible = this.dieAt > this.uniforms.uTime.value;
  }
  count() { const t = this.uniforms.uTime.value; let n = 0; for (let i = 0; i < this.cap; i++) if (this.ends[i] > t) n++; return n; }
}
