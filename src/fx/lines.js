// Everything long and thin: tracers, bolts, beams, laser sights, arcs, ion trails. Rewritten each frame, one draw call.
import { AddEquation, BufferAttribute, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3 } from 'three';
import { DEPTH, LINE_VERT, LINE_FRAG } from './shaders.js';
import { rnd } from './util.js';

export const LINE = { tracer: 0, beam: 1, laser: 2, arc: 3, streak: 4, ion: 5, /** time: how far the front has fallen, amp: how far the end has (0..1). */ molten: 6, /** amp: radius of the coil. */ tether: 7, /** One length of a thrown stream. time: metres along the stream, amp: how far it has cooled. */ slag: 8, /** Lit bodies: colour = brightness, share of sun, opacity. salt runs from its tail to its head. */ salt: 9, /** time: speed of the flow in m/s. */ steam: 10, rope: 11, /** A lamp's beam in the dust, lamp to end; amp: metres to half the light. */ beamlight: 12, /** Gas out of a valve, from the valve to the end of the lane. Lit like salt. time: how far the front has got, amp: how far the end has (0..1). */ gas: 13, /** A strip of doped cloth that flutters from its fixed end. time: how fast, amp: metres it beats. */ cloth: 14, /** Falling or racing water, dark where it leaves, white further on. Lit like gas. time: speed of the flow, amp: metres it sags on the way. */ water: 15, /** A stream straight down, from its mouth to its foot (meltgl.js). time: how fast it falls, amp: 1 its head is still on the way, 2 its tail is, 3 both. */ stream: 16, /** A curve (lodegl.js). seed, time, amp: where its control point lies from the middle of its ends; soft: 1 and over, it fades in from its beginning. */ curve: 17 };
const SEG = 28;
export class Lines {
  constructor({ cap = 384, uniforms, haze }) {
    this.cap = cap; this.n = 0; const g = (this.geometry = new InstancedBufferGeometry()), p = [], ix = []; for (let i = 0; i <= SEG; i++) { p.push(i / SEG, -1, 0, i / SEG, 1, 0); if (i < SEG) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix);
    this.ib = new InstancedInterleavedBuffer(new Float32Array(cap * 16), 16); this.ib.setUsage(DynamicDrawUsage); ['iA', 'iB', 'iC', 'iD'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.ib, 4, i * 4))); g.instanceCount = 0;
    this.material = new ShaderMaterial({ name: 'fx_lines', uniforms, vertexShader: haze + LINE_VERT, fragmentShader: DEPTH + LINE_FRAG, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    this.mesh = new Mesh(g, this.material); this.mesh.name = 'fx_lines'; this.mesh.frustumCulled = false; this.mesh.visible = false;
    /** Pooled travelling streaks: from, dir, len, speed, age, tail, width, colour. */ this.tr = Array.from({ length: 96 }, () => ({ on: false, from: new Vector3(), dir: new Vector3(), len: 0, speed: 0, age: 0, tail: 0, w: 0, r: 0, g: 0, b: 0, type: 0, life: 0, w1: 0, platform: null })); this.cur = 0;
  }
  clear() { for (const t of this.tr) t.on = false; this.n = 0; this.geometry.instanceCount = 0; this.mesh.visible = false; }
  begin() { this.n = 0; }
  /** One line for this frame. */
  add(type, ax, ay, az, bx, by, bz, wa, wb, r, g, b, seed = 0, time = 0, amp = 0, soft = 0.05) {
    if (this.n >= this.cap) return; const a = this.ib.array, o = this.n++ * 16; a[o] = ax; a[o + 1] = ay; a[o + 2] = az; a[o + 3] = wa; a[o + 4] = bx; a[o + 5] = by; a[o + 6] = bz; a[o + 7] = wb; a[o + 8] = r; a[o + 9] = g; a[o + 10] = b; a[o + 11] = seed; a[o + 12] = type; a[o + 13] = time; a[o + 14] = amp; a[o + 15] = soft;
  }
  /** A bullet streak that flies from a to b. */
  tracer(from, to, { speed = 420, tail = 9, width = 0.02, color, delay = 0 }) {
    const t = this.tr[this.cur]; this.cur = (this.cur + 1) % this.tr.length; t.on = true; t.from.copy(from); t.dir.subVectors(to, from); t.len = t.dir.length(); if (t.len < 0.5) { t.on = false; return t; } t.dir.multiplyScalar(1 / t.len); t.speed = speed; t.age = -delay; t.tail = tail; t.w = width; t.r = color[0]; t.g = color[1]; t.b = color[2]; t.type = 0; return t;
  }
  /** A trail that hangs in the air from a to b and breaks up over its life. */
  ion(from, to, { life = 0.7, width = 0.05, width1 = 0.2, color }) { const t = this.tracer(from, to, { color, width }); if (t.on) { t.type = 5; t.life = life; t.w1 = width1; t.speed = rnd() * 10; } return t; }
  update(dt) {
    for (const t of this.tr) { if (!t.on) continue; t.age += dt; if (t.type === 5 ? t.age > t.life : t.age * t.speed - t.tail > t.len) t.on = false; }
  }
  /** Add all live travelling streaks. Call between begin() and end(). */
  addTracers() {
    for (const t of this.tr) {
      if (!t.on || t.age < 0) continue; const f = t.from, d = t.dir;
      if (t.type === 5) { const u = t.age / t.life, k = (1 - u) * (1 - u), w = t.w + (t.w1 - t.w) * (1 - (1 - u) * (1 - u)); this.add(5, f.x, f.y, f.z, f.x + d.x * t.len, f.y + d.y * t.len, f.z + d.z * t.len, w * 0.6, w, t.r * k, t.g * k, t.b * k, t.speed, t.age, u * 0.75, 0.05); continue; }
      const h = Math.min(t.len, t.age * t.speed + 1.2), a = Math.max(0, Math.min(h - 0.3, t.age * t.speed - t.tail)); this.add(0, f.x + d.x * a, f.y + d.y * a, f.z + d.z * a, f.x + d.x * h, f.y + d.y * h, f.z + d.z * h, t.w * 0.5, t.w, t.r, t.g, t.b, 0, 0, 0, 0.03);
    }
  }
  end() { const n = this.n; if (n) { this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, n * 16); this.ib.needsUpdate = true; } this.geometry.instanceCount = n; this.mesh.visible = n > 0; }
}
