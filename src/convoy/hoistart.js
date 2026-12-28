// The looks of the hoists of Head Office: cars, cabins and counterweights hung on their pooled platforms, ropes from car over sheave to weight, wheels and governors that turn. It only looks at what office/hoists.js does.
import { CylinderGeometry, Group, InstancedMesh, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import { mergeStatic, ensureWearAttributes } from '../core/geometry.js'; import { getMaterial } from '../render/materials.js'; import { LIFT } from '../world/layout.js'; import { palettize } from './palette.js';
const UP = new Vector3(0, 1, 0), HALF = Math.PI / 2, _a = new Vector3(), _b = new Vector3(), _d = new Vector3(), _q = new Quaternion(), _o = new Object3D(); const LAMP = { white: [1, 0.8, 0.52, 0.5], amber: [1, 0.42, 0.05, 1.3], blue: [0.05, 0.1, 1, 1.4], dark: [0, 0, 0, 0] };
/** A car's open side is -Z in the model. How far it turns for the sides a hoist leaves open. */
const turnOf = (open) => { const s = open.join(''); return s === 'l' ? HALF : /l|r/.test(s) ? (s === 'r' ? -HALF : HALF) : s === 'b' ? Math.PI : 0; };
const ROPES = 8;
export class HoistArt {
  /** hoists: () => convoyArt.hoists. */
  constructor(ctx, arts, lamps, hoists) { this.ctx = ctx; this.lamps = lamps; this.hoists = hoists; this.arts = arts.filter((a) => a.vehicle.def.train === 5); this.kits = new Map(); this.halls = []; ctx.assets.loadModel('convoy/office_lift'); }
  build() {
    const scene = this.ctx.assets.scene('convoy/office_lift'); if (!scene) return; palettize(scene); const part = {}; for (const n of ['car', 'pater', 'weight', 'wreck', 'sheave', 'chainwheel', 'rail_b', 'plate_on', 'plate_off']) part[n] = scene.getObjectByName(n);
    // One mesh a material for each thing; every platform of the pool gets clones that share them.
    const flat = (o, keep = []) => { const g = new Group(); o.position.set(0, 0, 0); g.add(o); mergeStatic(g, { skip: (k) => keep.includes(k) }); for (const m of g.children) if (m.isMesh) m.castShadow = /pal_metal|wood/.test(m.material.name); return g.children.filter((m) => m.isMesh); }; const inner = ['rail_b', 'plate_on', 'plate_off'].map((n) => part[n]); inner.forEach((o) => o?.removeFromParent()); const meshes = {}; for (const n in part) if (part[n]) meshes[n] = flat(part[n]); this.meshes = meshes;
    const group = (n) => { const g = new Group(); g.name = n; for (const m of meshes[n] ?? []) { const c = new Mesh(m.geometry, m.material); c.castShadow = m.castShadow; c.receiveShadow = true; g.add(c); } return g; };
    for (const v of this.ctx.convoy.lifts) {
      const P = v.platform, root = new Group(); root.name = 'model'; const k = { P, root, state: null }; if (v.def.lift === 'car') { k.car = group('car'); for (const n of ['rail_b', 'plate_on', 'plate_off']) k.car.add((k[n] = group(n))); k.pater = group('pater'); k.wreck = group('wreck'); root.add(k.car, k.pater, k.wreck); k.wreck.visible = k.pater.visible = false; for (const [n, y, size] of [['glow', -0.55, 2.2], ['cabin', 2.2, 1.0]]) { const o = new Object3D(); o.position.set(0, y, 0); root.add(o); P.object3D.add(root); P.object3D.updateMatrixWorld(true); k[n] = this.lamps.add({ platform: P, node: o, name: `lift_${n}`, color: n === 'glow' ? 'amber' : 'white', size, intensity: n === 'glow' ? 1.1 : 0.5 }); } } else root.add(group('weight')); P.object3D.add(root); this.kits.set(v.id, k);
    }
    const rope = ensureWearAttributes(new CylinderGeometry(0.013, 0.013, 1, 5, 1, true)); { const m = rope.attributes.masks; for (let i = 0; i < m.count; i++) m.setXYZ(i, 0.42, 0, 0.42); } const line = new Mesh(rope, getMaterial('M_o_rope')); palettize(line);
    for (const a of this.arts) {
      const P = a.platform, defs = P.def.hoists, wheels = [], inst = (m, n, name) => { const o = new InstancedMesh(m.geometry, m.material, n); o.name = name; o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; P.object3D.add(o); return o; };
      for (const d of defs) for (const [end, sg] of [['car', 1], ['weight', 1], ['up', 1], ['down', -1]]) { const n = a.node(`sheave_${d.id}_${end}`); if (!n) continue; const p = P.object3D.worldToLocal(n.getWorldPosition(new Vector3())), x = n.userData; wheels.push({ id: d.id, end, sg, p, r: x.r ?? 0.3, ry: x.axis === 'x' ? HALF : 0, big: end === 'up' || end === 'down' }); }
      const set = (name, l) => (l.length ? (meshes[name] ?? []).map((m) => inst(m, l.length, `wheels_${name}`)) : []), small = wheels.filter((w) => !w.big), big = wheels.filter((w) => w.big);
      this.halls.push({ a, P, defs, small, big, smallMesh: set('sheave', small), bigMesh: set('chainwheel', big), ropes: inst(line, Math.max(1, defs.length * ROPES), 'ropes'), run: new Map(defs.map((d) => [d.id, { s: 0, y: null, spin: 0, gov: a.node(`JOINT_gov_${d.id}`) }])) });
    }
    this.update(0);
  }
  _wheels(meshes, list, h) { if (!meshes.length) return; list.forEach((w, i) => { const r = h.run.get(w.id); _o.position.copy(w.p); _o.rotation.set(0, w.ry, (w.sg * r.s) / w.r, 'YXZ'); _o.scale.setScalar(w.big ? 1 : w.r / 0.3); _o.updateMatrix(); for (const m of meshes) m.setMatrixAt(i, _o.matrix); }); for (const m of meshes) m.instanceMatrix.needsUpdate = true; }
  update(dt) {
    if (!this.meshes || (this.ctx.convoy.train !== 5 && dt > 0)) return; const H = this.hoists(); if (!H) return;
    for (const c of H.cars) { const k = this.kits.get(c.id); if (!k?.car) continue; const h = c.hoist, chain = h.kind === 'paternoster', down = !!c.wreck, open = h.def.open; k.car.visible = !chain && !down; k.pater.visible = chain; k.wreck.visible = down; if (k.hoist !== h) { k.hoist = h; k.car.rotation.y = turnOf(open); k.rail_b.visible = open.length < 2; }
      const lit = !chain && !down && c.state !== 'gone' && !h.locked && h.state !== 'dead'; k.plate_on.visible = lit; k.plate_off.visible = !lit; const lamp = down ? 'dark' : h.locked ? 'blue' : h.lamp ?? (h.state === 'held' ? 'amber' : 'white'), q = LAMP[lamp] ?? LAMP.white; k.glow.on = lit || (h.locked && !down && !chain); k.glow.col.fromArray(h.locked ? LAMP.blue : LAMP.amber); k.cabin.on = q[3] > 0; k.cabin.col.fromArray(q); k.cabin.intensity = q[3]; }
    for (const h of this.halls) {
      if (!h.P.object3D.visible) continue; let n = 0; const put = (a, b, w = 1) => { _d.subVectors(b, a); const L = _d.length(); if (L < 0.01) return; _o.position.copy(a).addScaledVector(_d, 0.5); _o.quaternion.copy(_q.setFromUnitVectors(UP, _d.divideScalar(L))); _o.scale.set(w, L, w); _o.updateMatrix(); h.ropes.setMatrixAt(n++, _o.matrix); };
      for (const d of h.defs) {
        const e = H.list.find((x) => x.platform === h.P.id && x.id === d.id), r = h.run.get(d.id), c = e?.car; if (e && c) { const y = c.s ?? c.y, dy = r.y === null ? 0 : y - r.y; if (Math.abs(dy) < 2) { r.s += dy; r.spin += Math.abs(dy) * 6; } r.y = y; if (r.gov) r.gov.rotation.y = r.spin % (Math.PI * 2); } else r.y = null;
        if (d.kind === 'paternoster' || !e || !c || c.state === 'gone' || e.state === 'dead') continue; const sc = h.small.find((w) => w.id === d.id && w.end === 'car'), sw = h.small.find((w) => w.id === d.id && w.end === 'weight'), w = e.weight; if (!sc || !sw) continue; const ax = Math.abs(d.weight[0]) > Math.abs(d.weight[1]), top = c.wreck ? LIFT.wreck - 0.2 : 2.9;
        for (const g of [-1, 0, 1]) put(_a.set(d.x + g * 0.1, c.y + top, d.z), _b.set(d.x + g * 0.1, sc.p.y, d.z));
        if (w) { const wx = d.x + d.weight[0], wz = d.z + d.weight[1]; for (const g of [-1, 1]) put(_a.set(wx + g * 0.65, w.y + 0.06, wz), _b.set(wx + (ax ? 0.2 * sw.r * g : g * 0.2), sw.p.y + (w.y > sw.p.y - 3 ? 0.1 : 0), wz)); put(_a.set(sc.p.x, sc.p.y + 0.28, sc.p.z), _b.set(wx, sw.p.y + 0.22, wz)); }
        put(_a.set(d.x + 1.32, h.P.size[1] + 0.05, d.z + 1.42), _b.set(d.x + 1.32, sc.p.y, d.z + 1.42), 0.5);
      }
      h.ropes.count = n; h.ropes.instanceMatrix.needsUpdate = true; this._wheels(h.smallMesh, h.small, h); this._wheels(h.bigMesh, h.big, h);
    }
  }
  reset() { for (const h of this.halls) for (const r of h.run.values()) r.y = null; }
}
