// Scars the wheel and the fist leave in the deck: a dished plate with a torn rim, reused from a small pool.
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const N = 10, RINGS = 8, SEG = 44;
/** Unit-radius dish, `long` times wider along x, lips curled up unevenly round the edge. */
function dentGeometry(seed, long) {
  let s = seed * 9301 + 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, wob = Array.from({ length: SEG }, () => 0.84 + rnd() * 0.3), lip = Array.from({ length: SEG }, () => rnd()), pos = [], idx = [], mk = [];
  for (let r = 0; r <= RINGS; r++) for (let a = 0; a < SEG; a++) {
    const u = r / RINGS, an = (a / SEG) * Math.PI * 2, rad = u * (1 + (wob[a] - 1) * u), h = u < 0.7 ? 0.004 + 0.012 * u : 0.012 + Math.sin(((u - 0.7) / 0.3) * Math.PI) * (0.03 + 0.11 * lip[a] ** 2) - (r === RINGS ? 0.035 : 0);
    pos.push(Math.cos(an) * rad * long, h, Math.sin(an) * rad); mk.push(0.3 + 0.7 * u, u > 0.68 && u < 1 ? 0.95 : 0.4, 1 - u * 0.7, 1);
  }
  for (let r = 0; r < RINGS; r++) for (let a = 0; a < SEG; a++) { const i = r * SEG + a, j = r * SEG + ((a + 1) % SEG); idx.push(i, j, i + SEG, j, j + SEG, i + SEG); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('masks', new BufferAttribute(new Float32Array(mk), 4)); g.setIndex(idx); g.computeVertexNormals(); return ensureWearAttributes(g);
}
export class Dents {
  constructor(ctx) {
    this.ctx = ctx; this.i = 0; this.pool = []; if (ctx.headless) return; const G = ctx.convoy.get('gundeck').object3D, geos = [dentGeometry(1, 1.5), dentGeometry(5, 1.2), dentGeometry(9, 1.7)]; for (let i = 0; i < N; i++) { const m = new Mesh(geos[i % 3], getMaterial('M_steel_dark')); m.visible = false; m.receiveShadow = true; m.name = `NS_dent_${i}`; G.add(m); this.pool.push(m); }
  }
  /** Leave a dent at gun-deck local x, z. Skipped over the trench. */
  add(x, z, size = 1.4, ry = 0) { if (!this.pool.length || (x > 1.6 - size && x < 3.8 + size && z > -14 && z < 18)) return; const m = this.pool[this.i++ % N]; m.position.set(x, 7.03, z); m.rotation.y = ry + (Math.random() - 0.5) * 0.4; m.scale.setScalar(size); m.visible = true; }
  clear() { for (const m of this.pool) m.visible = false; }
}
