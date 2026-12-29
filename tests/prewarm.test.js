import { describe, it, expect } from 'vitest'; import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial } from 'three'; import { plan } from '../src/core/prewarm.js';
const mesh = (verts) => new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(verts * 3), 3)), new MeshBasicMaterial());
const limit = { bytes: 1200, triangles: 1e6, things: 10 };
describe('sending the world to the card in portions', () => {
  it('keeps every portion within its limit and loses nothing', () => { const all = Array.from({ length: 25 }, () => mesh(30)), p = plan(all, Infinity, limit); expect(p.flatMap((x) => x.things)).toEqual(all); for (const x of p) expect(x.bytes).toBeLessThanOrEqual(1200); });
  it('gives something oversized a portion of its own', () => { const p = plan([mesh(30), mesh(3000), mesh(30)], Infinity, limit); expect(p.map((x) => x.things.length)).toEqual([1, 1, 1]); });
  it('counts shared geometry once', () => { const a = mesh(30), p = plan([a, new Mesh(a.geometry, a.material)], Infinity, limit); expect(p).toHaveLength(1); expect(p[0].bytes).toBe(360); });
  it('limits triangles too', () => { expect(plan([mesh(30), mesh(30)], Infinity, { ...limit, triangles: 15 })).toHaveLength(2); });
  it('stops at the budget', () => { const p = plan(Array.from({ length: 10 }, () => mesh(30)), 1000, limit); expect(p.reduce((n, x) => n + x.things.length, 0)).toBe(2); });
});
