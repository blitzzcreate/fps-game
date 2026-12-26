// Hydraulic rams and cables. A ram is a pair of nodes, RAM_<id> (cylinder) and ROD_<id>, that keep pointing at each other.
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import RIG from './rig.json';
import { CableSet } from './cables.js';

const _a = new Vector3(), _b = new Vector3(), _d = new Vector3(), _q = new Quaternion(), _m = new Matrix4();
/** Turn node so that its rest direction (parent space) points along dir (world space). */
export function pointAt(node, rest, dir) { node.quaternion.setFromUnitVectors(rest, _d.copy(dir).applyQuaternion(_q.setFromRotationMatrix(node.parent.matrixWorld).invert()).normalize()); node.updateMatrixWorld(true); }

export class Links {
  constructor(rig) {
    this.rig = rig; this.rams = []; for (const [name, o] of rig.nodes) if (name.startsWith('RAM_')) { const r = rig.nodes.get('ROD_' + name.slice(4)); if (!r) continue; _a.setFromMatrixPosition(o.matrixWorld); _b.setFromMatrixPosition(r.matrixWorld); const d = new Vector3().subVectors(_b, _a).normalize(); this.rams.push({ id: name.slice(4), a: o, b: r, da: d, db: d.clone().negate(), cut: false }); }
    this.cables = rig.ctx.headless ? null : new CableSet(rig.ctx.scene, { max: 28, segs: 12, sides: 5, material: 'M_rubber', name: 'foreman_cables' }); this.defs = RIG.cables ?? [];
    this.anchors = this.defs.map((c) => { const mk = ([joint, at]) => { const o = new Object3D(), p = RIG.joints[joint].at; o.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]); rig.nodes.get(joint).add(o); return o; }; return { id: c.id, a: mk(c.a), b: mk(c.b), sag: c.sag ?? 0.4, r: c.r ?? 0.05, wave: c.wave ?? 0 }; }); this.reset();
  }
  /** A joint has come off: cables that crossed the break hang from the body, rams that crossed it stop working. */
  sever(node) { const inside = (o) => { for (; o; o = o.parent) if (o === node) return true; return false; }; for (const c of this.anchors) { const a = inside(c.a), b = inside(c.b); if (a !== b && !this.cut.has(c.id)) { this.cut.add(c.id); if (Math.random() < 0.7) this.snap(c.id, a ? 'a' : 'b'); else this.drop(c.id); } } for (const r of this.rams) if (inside(r.a) !== inside(r.b)) r.cut = true; }
  reset() { this.cut = new Set(); for (const r of this.rams) r.cut = false; this.cables?.clear(); this.live = new Map(); for (const c of this.anchors) if (this.cables) this.live.set(c.id, this.cables.add({ a: c.a, b: c.b, sag: c.sag, r: c.r, wave: c.wave })); }
  /** Let one end of a cable go: it hangs from the end that is left. */
  snap(id, end = 'b') { const e = this.live.get(id); if (!e) return; const keep = end === 'b' ? e.a : e.b, len = 3 + Math.random() * 2.5; e.a = keep; e.b = (o) => { o.setFromMatrixPosition(keep.matrixWorld); o.y -= len; o.z += 1.4; return o; }; e.sag = 0.2; e.wave = 0.5; }
  drop(id) { const e = this.live.get(id); if (e) e.on = false; }
  show(on) { this.cables?.show(on); }
  update() {
    for (const r of this.rams) { if (r.cut) continue; _a.setFromMatrixPosition(r.a.matrixWorld); _b.setFromMatrixPosition(r.b.matrixWorld); _b.sub(_a); if (_b.lengthSq() < 1e-4) continue; pointAt(r.a, r.da, _b); pointAt(r.b, r.db, _b.negate()); }
    this.cables?.update(this.rig.t);
  }
}
export { _m };
