// Basin Nine as a place: models of the four sections and the bucket, what the others look up in them, and whether what one sees is what one stands on.
import { describe, it, expect, beforeAll } from 'vitest'; import { Vector3 } from 'three'; import { bootHeadless, errorsDuring } from './helpers.js'; import { CARS4, TD } from '../src/world/layout.js'; import { townGlobals } from '../src/convoy/townmat.js';
let g, errs; const V = (x, y, z) => new Vector3(x, y, z), DOWN = V(0, -1, 0), art = (id) => g.ctx.convoyArt.arts.find((a) => a.id === id);
/** A ray in the frame of a section: against the models (visual) or the colliders. */
const ray = (P, from, dir, far, visual) => g.ctx.physics.raycast(P.toWorld(from.clone()), dir, far, { visual, platforms: [P], salt: false });
beforeAll(async () => { errs = await errorsDuring(async () => { g = await bootHeadless('convoy'); g.start(); g.ctx.convoy.setTrain(4); g.step(30); }); }, 120000);

describe('Basin Nine', () => {
  it('boots with a model for every section, within budget', () => {
    expect(errs).toEqual([]); for (const c of CARS4) {
      const a = art(c.id); expect(a.complete, c.id).toBe(true); expect(a.platform.visualBVH, c.id).toBeTruthy(); let tris = 0; const mats = new Set(); a.root.traverse((o) => { if (!o.isMesh || o.name === 'shadowCaster' || o.name === 'drums') return; tris += o.geometry.index.count / 3; if (!/^block_/.test(o.material.name)) mats.add(o.material.name); else expect.fail(`${c.id} still has a grey box: ${o.material.name}`); });
      console.log(c.id, Math.round(tris), mats.size, [...mats].join(' ')); expect(tris, c.id).toBeLessThan(150000); expect(mats.size, [...mats].join()).toBeLessThanOrEqual(12); expect(a.parts.filter((p) => p.z).length).toBeGreaterThan(2);
    }
  });
  it('has the nodes the others ask for', () => {
    const A = g.ctx.convoyArt; for (const [id, names] of Object.entries({ halt: ['DYN_gate', 'LIGHT_pylon_a_1', 'LIGHT_portal_a_in'], rows: ['DYN_gate', 'panel_a1', 'panel_l1', 'LIGHT_pylon_b_4', 'LIGHT_pylon_c_1'], works: ['DYN_works_door', 'panel_w1', 'panel_w2', 'LIGHT_pylon_d_3'], square: ['JOINT_cord', 'whistle_top', 'LIGHT_pylon_e_4', 'LIGHT_pylon_f_2'] })) for (const n of [...names, 'DYN_heap_1', 'DYN_heap_2', 'DYN_heap_3']) expect(A.node(id, n), `${id} ${n}`).toBeTruthy();
    for (const id of ['works', 'square']) for (const m of g.ctx.convoy.get(id).markersOf('vent')) expect(A.lamps.find(m.name, g.ctx.convoy.get(id)).length, m.name).toBeGreaterThan(0);
    for (const v of g.ctx.convoy.buckets) { const o = v.platform.object3D; expect(o.getObjectByName('blockout')).toBeUndefined(); let t = 0; for (const n of ['JOINT_tub', 'load', 'plate']) expect(o.getObjectByName(n), n).toBeTruthy(); o.traverse((m) => { if (m.isMesh) t += m.geometry.index.count / 3; }); expect(t).toBeLessThan(3000); }
  });
  it('a panel is gone when a bailiff has come through, and a heap shows where its collider is', () => {
    const { panels } = g.ctx.convoyArt, n = g.ctx.convoyArt.node('rows', 'panel_a1'); g.step(2); expect(n.visible).toBe(true); panels.breach('rows', 'panel_a1'); g.step(2); expect(n.visible).toBe(false); panels.reset(); g.step(2); expect(n.visible).toBe(true);
    const c = g.ctx.convoy.get('halt').collider('heap_2'), h = g.ctx.convoyArt.node('halt', 'DYN_heap_2'); expect(h.visible).toBe(false); c.enabled = true; c.center.set(1, 0.95, -4); c.refresh(); g.step(2); expect(h.visible).toBe(true); expect(h.position.distanceTo(c.center)).toBeLessThan(1e-6); c.enabled = false; c.center.set(...c.def.c); c.refresh();
  });
  it('is walked on where it looks solid: street, roofs, steps, awnings, walkways', () => {
    for (const { id, size: [W, , L] } of CARS4) {
      const P = g.ctx.convoy.get(id), bad = [], solid = P.colliders.filter((c) => c.enabled && c.type !== 'cyl' && !c.rotated), within = (p) => solid.some((c) => Math.abs(p.x - c.center.x) < c.half.x + 0.03 && Math.abs(p.y - c.center.y) < c.half.y && Math.abs(p.z - c.center.z) < c.half.z + 0.03); let n = 0; for (let z = -L / 2 + 0.93; z < L / 2 - 0.6; z += 0.71) for (let x = -W / 2 + 0.83; x < W / 2 - 0.6; x += 0.67) for (const y of [9.2, 6.9, 3.5]) {
        const from = V(x, y, z); if (within(from)) continue; const c = ray(P, from, DOWN, 12, false); if (!c || c.collider?.kind === 'front' || c.normal.y < 0.6 || /pylon|heap|pump|boiler|crate|cover|console|tank|stall|bandstand|barrel|cord/.test(`${c.collider?.kind} ${c.collider?.name}`)) continue; const v = ray(P, from, DOWN, 12, true); n++;
        const d = v ? c.distance - v.distance : -99, slope = c.normal.y < 0.97; if (d > 2.1) continue; /* over everybody's head: an arm of the ropeway, a lamp */ if (d > (slope ? 0.17 : 0.12) || d < (slope ? -0.17 : -0.07)) bad.push(`${x.toFixed(2)},${(y - c.distance).toFixed(2)},${z.toFixed(2)} ${c.collider?.name} ${d.toFixed(2)}`);
      }
      const share = bad.length / n; console.log(id, n, 'probes,', bad.length, 'off'); expect(share, `${id}\n${bad.slice(0, 60).join('\n')}`).toBeLessThan(0.012);
    }
  });
  it('stops a shot at the face of whatever is cover', () => {
    for (const { id } of CARS4) { const P = g.ctx.convoy.get(id), bad = []; for (const c of P.colliders) { if (!['crate', 'cover', 'stall', 'barricade', 'boiler', 'tank'].includes(c.kind) || c.half.y < 0.3 || /^(table_2|cart_)/.test(c.name) /* a pedestal and spokes */) continue; let ok = 0; for (const [ax, s] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) { const o = c.center.clone(), dir = V(0, 0, 0); o[ax] += s * (c.half[ax] + 0.5); o.y += c.half.y * 0.35; o[ax === 'x' ? 'z' : 'x'] += 0.06; dir[ax] = -s; const h = ray(P, o, dir, 2, true); if (h && Math.abs(h.distance - 0.5) < 0.2) ok++; } if (ok < 2) /* some stand against a neighbour */ bad.push(`${c.name} ${ok}/4`); } expect(bad, id).toEqual([]); }
  });
  it('says what it is made of', () => {
    const P = g.ctx.convoy.get('rows'), seen = {}; for (let i = 0; i < 160; i++) { const h = ray(P, V(-13 + ((i * 7.3) % 26), 12, -34 + ((i * 11.7) % 68)), DOWN, 14, true); if (h) seen[h.surface] = (seen[h.surface] ?? 0) + 1; } expect(seen.plaster).toBeGreaterThan(20); expect(seen.paving).toBeGreaterThan(20); expect(ray(g.ctx.convoy.get('halt'), V(-4, 4, 13), DOWN, 5, true).surface).toBe('wood');
  });
  it('fronts are never seen lower than 7 m, and nobody looks out between them', () => {
    for (const { id, size: [W, , L] } of CARS4) { const P = g.ctx.convoy.get(id), low = []; for (const s of [-1, 1]) for (let z = -L / 2 + 0.7; z < L / 2 - 0.5; z += 0.9) for (const y of [2, 4.9, 7.0]) { const h = ray(P, V(s * (W / 2 - 1.2), y, z), V(s, 0, 0), 7, true) ?? ray(P, V(s * (W / 2 - 0.45), y, z), V(s, 0, 0), 7, true); if (!h) low.push(`${s} ${y} ${z.toFixed(1)}`); } expect(low, id).toEqual([]); }
  });
  it('gets coarser with distance, and what a shut gate hides is hardly drawn', async () => {
    const A = CARS4.map((c) => art(c.id)), look = (id, x, y, z) => { const p = g.ctx.convoy.get(id).toWorld(V(x, y, z)); for (const a of A) a._lod(p); }, n = (id) => art(id).statics.filter((m) => m.visible).reduce((t, m) => t + m.geometry.index.count / 3, 0);
    for (const a of A) { await a.buildLods(false); expect(a.lods).toBe(true); expect(a.casters.length).toBeGreaterThan(1); } look('halt', 0, 2, 20); const near = n('halt'), far = n('square'), rows = n('rows'); expect(rows + far).toBeLessThan(110000); look('square', 0, 2, 0); expect(n('halt')).toBeLessThan(near / 2.2); look('halt', 0, 8.5, 0); expect(n('rows')).toBeGreaterThan(rows);
  }, 120000);
  it('the shutters are down until the boilers let go, then go up along the rows, and are down again after a reset', () => {
    const A = g.ctx.convoyArt, U = townGlobals.uShutters; g.respawn(); g.ctx.convoy.setTrain(4); g.step(30); expect(U.value).toBe(-1); A.boilers.vent(); g.step(60); expect(U.value).toBeGreaterThan(0.9); expect(U.value).toBeLessThan(1.1);
    for (const id of ['halt', 'rows', 'square']) { const ms = art(id).statics.filter((m) => m.material.name === 'M_t_shutter'); expect(ms.length, id).toBeGreaterThan(0); const P = art(id).platform, late = []; for (const m of ms) { const k = m.geometry.attributes.masks, p = m.geometry.attributes.position; let low = 0; for (let i = 0; i < k.count; i++) { low = Math.max(low, k.getZ(i)); late.push([p.getZ(i), k.getY(i) * 24]); } expect(low, id).toBeGreaterThan(0.4); } const t = late.map((q) => q[1]); expect(Math.min(...t), id).toBeGreaterThan(0.5); expect(Math.max(...t), id).toBeLessThan(20); if (id !== 'rows') continue; const L = P.size[2], mean = (f) => { const l = late.filter(f).map((q) => q[1]); return l.reduce((a, b) => a + b, 0) / l.length; }; expect(mean((q) => q[0] < -L / 4)).toBeGreaterThan(mean((q) => q[0] > L / 4) + 4); }
    expect(art('works').statics.some((m) => m.material.name === 'M_t_shutter')).toBe(false); g.step(60 * 24); expect(U.value).toBeGreaterThan(22); g.respawn(); expect(U.value).toBe(-1); g.ctx.convoy.setTrain(1); A.boilers.vent(); g.step(5); expect(U.value).toBe(-1); g.respawn(); g.ctx.convoy.setTrain(4); g.step(5);
  });
  it('cable and lamps follow the ropeway', () => {
    const A = g.ctx.convoyArt, P = g.ctx.convoy.get('halt'), m = P.object3D.getObjectByName('cable_a'), lamp = A.lamps.find('pylon_a_1', P)[0]; expect(m).toBeTruthy(); g.step(2); expect(lamp.on).toBe(false); A.ropeway.setActive('halt', true); g.step(90); expect(lamp.on).toBe(true); A.ropeway.hold('halt', 'a', 3); g.step(5); expect(lamp.col.g).toBeLessThan(0.6); A.ropeway.cut('halt', 'a', 4); g.step(5); expect(m.visible).toBe(false); g.respawn(); g.ctx.convoy.setTrain(4); g.step(5); expect(m.visible).toBe(true);
  });
});
