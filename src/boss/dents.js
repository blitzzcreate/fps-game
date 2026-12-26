// Scars the wheel and the fist leave in the deck: a dished plate with a torn rim, reused from a small pool.
import { BufferAttribute, CircleGeometry, Mesh, Vector3 } from 'three';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const N = 8;
function dentGeometry(seed, long) {
  const g = new CircleGeometry(1, 40), p = g.attributes.position, pos = []; let s = seed * 9301 + 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  // Concentric rings give the plate enough vertices to bend.
  const rings = 7, seg = 40, v = [], idx = []; const wob = Array.from({ length: seg }, () => 0.86 + rnd() * 0.28); for (let r = 0; r <= rings; r++) for (let a = 0; a < seg; a++) { const u = r / rings, an = (a / seg) * Math.PI * 2, w = 1 + (wob[a] - 1) * u, rad = u * w; const h = u < 0.72 ? -0.02 + 0.045 * u : 0.013 + Math.sin(((u - 0.72) / 0.28) * Math.PI) * (0.05 + 0.09 * rnd()) - (u === 1 ? 0.03 : 0); v.push(Math.cos(an) * rad * long, h, Math.sin(an) * rad); }
  for (let r = 0; r < rings; r++) for (let a = 0; a < seg; a++) { const i = r * seg + a, j = r * seg + ((a + 1) % seg); idx.push(i, j, i + seg, j, j + seg, i + seg); } pos.push(...v); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g.setIndex(idx); g.computeVertexNormals(); void p;
  const mk = new Float32Array((v.length / 3) * 4); for (let i = 0; i < v.length / 3; i++) { const u = Math.floor(i / seg) / rings; mk[i * 4] = 0.35 + 0.65 * Math.abs(u - 0.3); mk[i * 4 + 1] = u > 0.7 ? 0.95 : 0.35; mk[i * 4 + 2] = 1 - u * 0.6; mk[i * 4 + 3] = 1; } g.setAttribute('masks', new BufferAttribute(mk, 4)); return ensureWearAttributes(g);
}
export class Dents {
  constructor(ctx) {
    this.ctx = ctx; this.i = 0; this.pool = []; if (ctx.headless) return; const G = ctx.convoy.get('gundeck').object3D, geos = [dentGeometry(1, 1.5), dentGeometry(5, 1.2), dentGeometry(9, 1.7)]; for (let i = 0; i < N; i++) { const m = new Mesh(geos[i % 3], getMaterial('M_steel_dark')); m.visible = false; m.receiveShadow = true; m.name = `NS_dent_${i}`; G.add(m); this.pool.push(m); }
  }
  /** Leave a dent at gun-deck local x, z. Skipped over the trench. */
  add(x, z, size = 1.4, ry = 0) { if (!this.pool.length || (x > 1.6 - size && x < 3.8 + size && z > -14 && z < 18)) return; const m = this.pool[this.i++ % N]; m.position.set(x, 7.03, z); m.rotation.y = ry + (Math.random() - 0.5) * 0.4; m.scale.setScalar(size); m.visible = true; }
  update() {}
  clear() { for (const m of this.pool) m.visible = false; }
}
export const _z = new Vector3();
