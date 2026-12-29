// The Cut as one sees it: models of the four sections, whether what one sees is what one stands on and hides behind, whether the lamps light what has to be found in the dark, and what canalart.js does with them.
import { describe, it, expect, beforeAll } from 'vitest'; import { Vector3 } from 'three'; import { bootHeadless, errorsDuring } from './helpers.js'; import { CARS8, LOCK } from '../src/world/layout.js'; import { LAMP, SPOTS, cutGlobals } from '../src/convoy/canalmat.js';
let g, errs; const V = (x, y, z) => new Vector3(x, y, z), DOWN = V(0, -1, 0), art = (id) => g.ctx.convoyArt.arts.find((a) => a.id === id), P_ = (id) => g.ctx.convoy.get(id), IDS = CARS8.map((c) => c.id);
const tris = (root) => { let n = 0; root.traverse((o) => { if (o.isMesh && o.name !== 'shadowCaster') n += (o.geometry.index.count / 3) * (o.count ?? 1); }); return n; };
/** A ray in the frame of a section: against the models (visual) or the colliders. */
const ray = (P, from, dir, far, visual) => g.ctx.physics.raycast(P.toWorld(from.clone()), dir, far, { visual, platforms: [P], salt: false });
/** What canal art does not draw: the Receiver, the gear of the locks, doors, barges. */
const RECEIVER = /^(pontoon|leg_|spud_|house_|mast|engine_|tank|rail_d|stage$|capstan)/, foreign = (id, c) => (id === 'harbour' && RECEIVER.test(c.name)) || ['paddlegear', 'pumpcase', 'gate', 'door', 'housedoor'].includes(c.kind);
const fresh = () => { g.respawn(); g.ctx.convoy.setTrain(8); g.ctx.convoyArt.reset(); g.step(2); };
beforeAll(async () => { errs = await errorsDuring(async () => { g = await bootHeadless('convoy'); g.start(); g.ctx.convoy.setTrain(8); g.step(30); }); }, 120000);

describe('the Cut to look at', () => {
  it('boots with a model for every section, within budget, and nothing of it grey', () => {
    expect(errs).toEqual([]); for (const id of IDS) { const a = art(id), mats = new Set(); expect(a.complete, id).toBe(true); expect(a.platform.visualBVH, id).toBeTruthy(); let n = 0; a.root.traverse((o) => { if (!o.isMesh || o.name === 'shadowCaster' || !/^M_(cut_|decal_c)/.test(o.material.name)) return; n += o.geometry.index.count / 3; mats.add(o.material.name); }); expect(n, id).toBeLessThan(150000); expect(n, id).toBeGreaterThan(30000); expect(mats.size, [...mats].join()).toBeLessThanOrEqual(12); if (id !== 'harbour') expect(a.locators.has('DYN_gate'), id).toBe(true); }
  });
  it('is walked on where it looks solid: flags, steps, planks, silt', () => {
    fresh(); for (const { id, size: [W, , L] } of CARS8) {
      const P = P_(id), bad = [], solid = P.colliders.filter((c) => c.enabled && c.solid !== false && !c.rotated), within = (p) => solid.some((c) => Math.abs(p.x - c.center.x) < c.half.x + 0.14 && Math.abs(p.y - c.center.y) < c.half.y && Math.abs(p.z - c.center.z) < c.half.z + 0.14); let n = 0;
      for (let z = -L / 2 + 0.93; z < L / 2 - 0.6; z += 0.97) for (let x = -W / 2 + 0.83; x < W / 2 - 0.6; x += 0.91) for (const y of [2.4, 7.4, 11.4, 15.2]) {
        const from = V(x, y, z); if (within(from) || (id === 'dock' && y > 14)) continue; const c = ray(P, from, DOWN, 4.4, false); if (!c || c.normal.y < 0.6 || !/quay|bed|gatewalk|ladder|stairs|culvert/.test(c.collider?.kind ?? '')) continue; n++; const v = ray(P, from, DOWN, 5, true), d = v ? c.distance - v.distance : -99; if (d > 0.45) continue; /* a lamp, a board, the hood of a ladder */ const slope = c.normal.y < 0.97; if (d > (slope ? 0.36 : 0.22) || d < (slope ? -0.34 : -0.08)) bad.push(`${x.toFixed(2)},${(y - c.distance).toFixed(2)},${z.toFixed(2)} ${c.collider?.name} ${d.toFixed(2)}`);
      }
      expect(n).toBeGreaterThan(900); expect(bad.length / n, `${id} ${bad.length}/${n}\n${bad.slice(0, 40).join('\n')}`).toBeLessThan(0.02);
    }
  });
  it('stops a shot at the face of whatever is cover, and at the walls', () => {
    fresh(); for (const { id, size: [W, , L] } of CARS8) { const P = P_(id), bad = [], solid = P.colliders.filter((k) => k.solid !== false && k.enabled && !k.rotated); let n = 0; for (const c of P.colliders) { if (foreign(id, c) || c.rotated || !['crate', 'cabin', 'beam', 'bollard', 'blocks', 'barge', 'pillar', 'quay', 'wall'].includes(c.kind)) continue; for (const ax of ['x', 'z']) for (const s of [-1, 1]) { const o = c.center.clone(), dir = V(0, 0, 0), other = ax === 'x' ? 'z' : 'x'; o.y = Math.min(c.center.y + 0.07, c.center.y - c.half.y + 0.83); o[ax] += s * (c.half[ax] + 0.8); o[other] += Math.min(0.23, c.half[other] * 0.3); dir[ax] = -s; if (Math.abs(o.x) > W / 2 - 0.65 || Math.abs(o.z) > L / 2 - 0.65 || solid.some((k) => k !== c && Math.abs(o.x - k.center.x) < k.half.x + 0.3 && Math.abs(o.y - k.center.y) < k.half.y + 0.1 && Math.abs(o.z - k.center.z) < k.half.z + 0.3)) continue; const p = ray(P, o, dir, 3, false); if (!p || Math.abs(p.distance - 0.8) > 0.05 + (c.kind === 'bollard' ? 0.2 : 0)) continue; n++; const h = ray(P, o, dir, 3, true); if (!h || h.distance < 0.42 || h.distance > (c.kind === 'bollard' ? 1.3 : 1.02)) bad.push(`${c.name} ${ax}${s} ${h?.distance.toFixed(2)}`); } } expect(n, id).toBeGreaterThan(50); expect(bad.length, `${id} of ${n}: ${bad.join(', ')}`).toBeLessThanOrEqual(2); }
  });
  it('railings stop people, but neither a bullet nor the eye', () => {
    fresh(); for (const id of ['wharf', 'flight', 'harbour']) { const P = P_(id), c = P.colliders.filter((k) => k.kind === 'bars')[0]; expect(c, id).toBeTruthy(); let n = 0; for (let i = 0; i < 40; i++) { const x = c.center.x + (i / 39 - 0.5) * 1.8 * c.half.x, o = V(x, c.center.y, c.center.z + 1); n += +!!ray(P, o, V(0, 0, -1), 2, true); } expect(n, id).toBe(0); expect(ray(P, V(c.center.x + 1, c.center.y, c.center.z + 1), V(0, 0, -1), 2, false), id).toBeTruthy(); let seen = 0; P.object3D.traverse((o) => { if (/^soft_/.test(o.name)) seen++; }); expect(seen, id).toBeGreaterThan(0); }
  });
  it('nothing one sees stands in a race, nor in the open where a body passes', () => {
    fresh(); const bad = []; for (const c of CARS8) { const P = P_(c.id); for (const d of c.gates) { const [x0, z0, x1, z1] = d.lane.rect, [dx, dz] = d.lane.dir, L = dx ? x1 - x0 : z1 - z0, y = d.lane.y0 + 0.3; for (const u of [0.45, 1.1, 1.7]) for (const k of [0.25, 0.5, 0.75]) { const from = dx ? V(dx > 0 ? x0 + 0.5 : x1 - 0.5, y + u, z0 + (z1 - z0) * k) : V(x0 + (x1 - x0) * k, y + u, dz > 0 ? z0 + 0.5 : z1 - 0.5), v = ray(P, from, V(dx, 0, dz), L - 1.2, true), h = ray(P, from, V(dx, 0, dz), L - 1.2, false); if (v && (!h || v.distance < h.distance - 0.3)) bad.push(`${c.id} ${d.id} ${u} ${k} at ${v.distance.toFixed(1)}`); } } } expect(bad).toEqual([]);
    for (const c of CARS8) { const P = P_(c.id), hits = []; let n = 0; for (const m of c.markers) if (['enemy', 'checkpoint'].includes(m.type)) for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8 + 0.1, from = V(m.p[0], m.p[1] + 1.3, m.p[2]), d = V(Math.cos(a), 0, Math.sin(a)), v = ray(P, from, d, 6, true), h = ray(P, from, d, 6.4, false); n++; if (v && (!h || v.distance < h.distance - 0.35)) hits.push(`${m.name} ${i} ${v.distance.toFixed(1)}`); } expect(hits.length / n, `${c.id}\n${hits.slice(0, 20).join('\n')}`).toBeLessThan(0.04); }
  });
  it('a bullet hears stone, timber, mud, plaster and iron', () => {
    fresh(); const W = P_('wharf'), hit = (P, f, d = DOWN, far = 6) => ray(P, f, d, far, true)?.surface; expect(hit(W, V(9, 7, 11))).toBe('stone'); expect(hit(W, V(12.1, 7, -2))).toBe('timber'); expect(hit(W, V(-3, 3, -6))).toBe('mud'); const c = W.collider('cabin_1').center; expect(hit(W, V(c.x - 4.5, 6.9, c.z + 0.75), V(1, 0, 0))).toBe('plaster'); const b = W.collider('bollard_1').center; expect(hit(W, V(b.x, 7.4, b.z), DOWN)).toBe('metal'); expect(hit(P_('dock'), V(1.6, 2, 3), V(-1, 0, 0))).toBe('timber');
  });
  it('every lamp of the layout burns, but for the four that stand on the Receiver', () => {
    for (const c of CARS8) for (const m of c.markers) if (m.type === 'light') expect(g.ctx.convoyArt.lamps.find(m.name, P_(c.id)).length, `${c.id} ${m.name}`).toBe(c.id === 'harbour' && +m.name.slice(5) > 12 ? 0 : 1);
  });
  it('every quay edge, ladder, plate, lane and door is lit', () => {
    fresh(); for (const c of CARS8) {
      const a = art(c.id), pts = []; for (const p of a.parts) for (const m of p.meshes) if (/cut_(flag|ashlar|mud|oak)/.test(m.material.name)) { const G = p.levels[p.meshes.indexOf(m)]?.[0] ?? m.geometry, q = G.attributes.position, M = G.attributes.masks; for (let i = 0; i < q.count; i++) pts.push([q.getX(i), q.getY(i), q.getZ(i), M.getZ(i) ** 2 * LAMP]); }
      const lit = (x, y, z, r = 1.7) => { let best = 0; for (const p of pts) if (Math.abs(p[0] - x) < r && Math.abs(p[2] - z) < r && Math.abs(p[1] - y) < 0.7) best = Math.max(best, p[3]); return best; }, dark = [], want = (n, v, k) => v < k && dark.push(`${n} ${v.toFixed(3)}`);
      for (const m of c.markers) { const [x, y, z] = m.p; if (m.type === 'rung') want(m.name, lit(x, m.top, z), 0.05); if (m.type === 'plate') want(m.name, lit(x, y - 1.3, z), 0.05); if ((m.type === 'checkpoint' && m.name !== 'cp_receiver_3' /* on the Receiver */) || /^gate_/.test(m.name)) want(m.name, lit(x, y, z), 0.05); }
      for (const p of c.pounds) { const [x0, z0, x1, z1] = p.box, y = p.bed + LOCK.quay; for (let t = 0.06; t < 1; t += 0.11) for (const [x, z] of [[x0 - 0.3, z0 + (z1 - z0) * t], [x1 + 0.3, z0 + (z1 - z0) * t], [x0 + (x1 - x0) * t, z0 - 0.3], [x0 + (x1 - x0) * t, z1 + 0.3]]) { const h = ray(P_(c.id), V(x, y + 1, z), DOWN, 1.5, false); if (h && Math.abs(h.distance - 1) < 0.05) want(`${p.id} edge ${x.toFixed(1)},${z.toFixed(1)}`, lit(x, y, z), 0.025); } }
      for (const d of c.gates) { const [x0, z0, x1, z1] = d.lane.rect; want(`lane ${d.id}`, lit((x0 + x1) / 2, d.lane.y0 + 0.3, (z0 + z1) / 2, 3), 0.02); }
      expect(dark, `${c.id}: ${dark.join(', ')}`).toEqual([]);
    }
  });
  it('lamps come on one by one down to the sea, and burn again after a reset', () => {
    fresh(); const A = g.ctx.convoyArt, glare = (id, n = 'lamp_3') => A.lamps.find(n, P_(id))[0]; expect(cutGlobals.uCutFrom.value).toBeLessThan(-1e5); A.cutLamps(0); g.step(1); expect(IDS.some((id) => glare(id).on)).toBe(false); A.cutLamps(0.4); g.step(1); expect(glare('wharf').on).toBe(true); expect(glare('harbour').on).toBe(false); const mid = cutGlobals.uCutFrom.value; expect(mid).toBeLessThan(P_('wharf').position.z); expect(mid).toBeGreaterThan(P_('dock').position.z); A.cutLamps(1, 1); g.step(30); expect(cutGlobals.uCutFrom.value).toBeLessThan(mid); expect(glare('harbour', 'lamp_9').on).toBe(false); g.step(60); expect(glare('harbour', 'lamp_9').on).toBe(true); A.cutLamps(0); A.reset(); g.step(1); expect(IDS.every((id) => glare(id).on)).toBe(true); expect(cutGlobals.uCutFrom.value).toBeLessThan(-1e5);
  });
  it('the nearest lamps glint, and off stage none does; what a wall or a roof hides is not drawn', () => {
    fresh(); const on = () => cutGlobals.uCutSpot.value.filter((v) => v.w > 0).length, vis = () => IDS.filter((id) => art(id).root.visible).join(), look = (id, x, y, z) => { const p = P_(id).toWorld(V(x, y, z)); g.ctx.camera.position.copy(p); g.ctx.convoyArt.update(1 / 60); };
    look('wharf', 9, 7.3, 10); expect(on()).toBeGreaterThan(SPOTS - 4); expect(vis()).toBe('wharf,flight,dock'); look('dock', 6, 7.3, 0); expect(vis()).toBe('dock'); look('harbour', 0, 7.3, 0); expect(vis()).toBe('dock,harbour'); look('flight', 0, 15.3, 30); expect(vis()).toBe('wharf,flight,dock'); look('harbour', 0, 40, 0); expect(vis()).toBe(IDS.join());
    g.ctx.convoy.setTrain(7); g.step(2); expect(on()).toBe(0); g.ctx.convoy.setTrain(8); g.step(2);
  });
});
