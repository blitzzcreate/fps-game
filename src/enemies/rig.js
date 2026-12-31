// A drawable robot: named joints, one skinned mesh per material, and its own material copies for damage and eye glow.
// Joints have no rest rotation, so a point in a joint's space becomes a point of the undeformed model by adding rest(name).
import { Group, Mesh, BoxGeometry, Vector3, Matrix4 } from 'three';
import { toSkinned, cloneSkinned } from '../core/geometry.js'; import { ensureWearAttributes } from '../render/materials.js';
import { robotMaterial } from './materials.js'; import JOINTS from './joints.json'; import DECALS from '../render/decals.json';

const _d = new Vector3();

const tint = (g, i) => { const a = g.attributes.masks; for (let k = 0; k < a.count; k++) a.setW(k, i / 15); return g; };
/** Stand-in built from the joint table when a model file is missing: a box per joint. */
function placeholder(type) {
  const J = JOINTS[type], root = new Group(), mat = robotMaterial(type), nodes = {}; root.name = `placeholder_${type}`; for (const n in J) { const g = (nodes[n] = new Group()); g.name = n; }
  for (const n in J) { const [x, y, z, p] = J[n]; if (p) { nodes[n].position.set(x - J[p][0], y - J[p][1], z - J[p][2]); nodes[p].add(nodes[n]); } else { nodes[n].position.set(x, y, z); root.add(nodes[n]); } }
  const box = (n, a, b, w, d) => { _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = Math.max(0.06, _d.length()), g = tint(ensureWearAttributes(new BoxGeometry(w, L, d)), /chest|head|pauldron|thigh|body|gun/.test(n) ? 1 : 3); const m = new Mesh(g, mat); m.name = `${n}__mesh`; m.position.copy(_d).multiplyScalar(0.5); if (_d.lengthSq() > 1e-6) m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), _d.normalize()); nodes[n].add(m); };
  const W = { chest: 0.55, pelvis: 0.3, body: 0.36, head: 0.24, shield: 1.3, gun: 0.14, tank: 0.4, tube: 0.2, turret: 0.4, drum: 0.6, hook: 0.16, baton: 0.05, trolley: 0.3, ram: 0.6, mast: 0.03, guard: 0.5, ledger: 0.9, punch: 0.16, block: 0.8, reel: 0.2, cord: 0.04, clip: 0.08, dart: 0.03, gaff: 0.05, float: 0.4, lance: 0.1, spike: 0.08, web: 1, jaw: 0.3, rack: 0.7, fill: 0.5, rod: 0.08, umbrella: 0.05, canopy: 1.6, pool: 0.01, bell: 0.15, hod: 0.6, maul: 0.2, magnet: 1, pole: 0.3 };
  for (const n in J) { if (/muzzle|eye|_ik|tip|pilot|shackle|coat_|^lead_|^fill|^gore_|^pool|^catch_|^field|^tally|^spike/.test(n)) continue; const kids = Object.keys(J).filter((k) => J[k][3] === n), a = J[n], k = kids.find((q) => !/pauldron|lid|core|tank|hatch|eye|muzzle|_ik|claw/.test(q)) ?? kids[0]; const b = k ? J[k] : [a[0], a[1] + (/head|chest/.test(n) ? 0.18 : -0.06), a[2] - 0.12]; const w = W[n] ?? 0.1; box(n, a, b, w, n === 'shield' ? 0.08 : w * 0.8); }
  if (nodes.shield) { const g = tint(ensureWearAttributes(new BoxGeometry(1.25, 1.7, 0.07)), 14), m = new Mesh(g, mat); m.name = 'shield__mesh2'; m.position.set(0.3, 0.05, -0.35); nodes.shield.add(m); }
  return root;
}

const NUMBERS = Object.keys(DECALS.rects).filter((n) => n.startsWith('num_')), S = DECALS.size;
/** Every robot gets its own stencilled numbers: the number decals of a copied mesh are pointed at other numbers in the atlas. */
function renumber(mesh, from) {
  const uv = mesh.geometry.attributes.uv, src = from.attributes.uv, pick = {}; for (let i = 0; i < src.count; i++) { const x = src.getX(i) * S, y = src.getY(i) * S; for (const n of NUMBERS) { const r = DECALS.rects[n]; if (x < r[0] - 1.5 || x > r[0] + r[2] + 1.5 || y < r[1] - 1.5 || y > r[1] + r[3] + 1.5) continue; const t = DECALS.rects[(pick[n] ??= NUMBERS[(Math.random() * NUMBERS.length) | 0])]; uv.setXY(i, (t[0] + ((x - r[0]) / r[2]) * t[2]) / S, (t[1] + ((y - r[1]) / r[3]) * t[3]) / S); break; } } uv.needsUpdate = true;
}

export class RigFactory {
  constructor(ctx) { this.ctx = ctx; this.base = new Map(); this.pool = new Map(); }
  load(types) { for (const t of types) this.ctx.assets.loadModel(`robots/${t}`); }
  _base(type) {
    let b = this.base.get(type); if (b) return b; const src = this.ctx.assets.instance(`robots/${type}`); let root = src;
    if (root) { const have = new Set(); root.traverse((o) => have.add(o.name)); const miss = Object.keys(JOINTS[type]).filter((n) => !have.has(n)); if (miss.length) { console.warn(`[enemies] robots/${type}.glb lacks ${miss.join(', ')}; using the placeholder`); root = null; } }
    const isModel = !!root; root ??= placeholder(type); b = toSkinned(root, { radius: { bulwark: 2.4, lancer: 2.2, stoker: 2.1, coupler: 2.4, lineman: 2.7, bailiff: 2.1, usher: 2.4, registrar: 2.3, hewer: 2.9, rigger: 15, adjuster: 2.4, legger: 2.6, diver: 9, packer: 2.4, sealer: 2.8, jumper: 15, condenser: 3, verger: 4.2, mason: 3, brasshand: 1.9, keeper: 3.6 }[type] ?? 1.6 }); b.isModel = isModel;
    const junk = []; b.root.traverse((o) => { if (!o.isMesh && /__mesh/.test(o.name) && !o.children.length) junk.push(o); }); for (const o of junk) { o.removeFromParent(); b.nodes.delete(o.name); }
    this.base.set(type, b); return b;
  }
  get(type) { if (this.hot) this.cool(true); const p = this.pool.get(type); if (p?.length) return p.pop().rewind(); return new Rig(cloneSkinned(this._base(type)), type); }
  put(rig) { rig.root.removeFromParent(); let p = this.pool.get(rig.type); if (!p) this.pool.set(rig.type, (p = [])); p.push(rig); }
  /**
   * Draw every pooled robot a couple of times far below the ground while the menu is up. That compiles the robot shaders, uploads
   * the meshes and sets up each robot's material, so the first one to appear in play does not cost a frame.
   */
  preheat(scene, types = null) { if (this.hot) this.cool(true); this.hot = { rigs: [], frame: this._frame() }; for (const [t, p] of this.pool) if (!types || types.includes(t)) for (const r of p) { scene.add(r.root); r.root.position.set(0, -400, 0); r.cull(false); r.fk(); this.hot.rigs.push(r); } }
  _frame() { return this.ctx.render?.renderer?.info?.render?.frame ?? 0; }
  /** Called every tick; takes the robots away again once they have been drawn, or as soon as the game starts. */
  cool(force = false) { const h = this.hot; if (!h || (!force && this._frame() < h.frame + 14)) return; for (const r of h.rigs) { r.root.removeFromParent(); r.rewind(); } this.hot = null; }
  warm(counts) { for (const t in counts) { const a = []; for (let i = 0; i < counts[t]; i++) a.push(this.get(t)); for (const r of a) this.put(r); } }
}

export class Rig {
  constructor({ root, skinned, nodes, skeleton }, type) {
    this.type = type; this.root = root; this.skinned = skinned; this.skeleton = skeleton; this.nodes = nodes; this.list = []; this.restPos = new Map(); this.offs = [];
    root.position.set(0, 0, 0); root.updateMatrixWorld(true); root.traverse((o) => { if (o.isMesh || o === root) return; this.list.push(o); }); const inv = new Matrix4().copy(root.matrixWorld).invert();
    for (const o of this.list) { this.offs.push(o.position.clone()); this.restPos.set(o.name, new Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv)); o.userData.loose = false; }
    for (const o of [root, ...this.list]) { o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; }
    /** Per-robot copy of the shared robot material: soot, bullet marks, eye and lamp brightness. */
    this.mats = []; for (const m of skinned) if (m.material.isRobotMaterial) { m.material = m.material.instance(); this.mats.push(m.material); } this.look = this.mats[0]?.look ?? null;
    this.tags = []; for (const m of skinned) if (m.material.name === 'M_decal') { const from = m.geometry; m.geometry = from.clone(); this.tags.push([m, from]); renumber(m, from); }
  }
  node(name) { return this.nodes.get(name); }
  /** Rest position of a joint in model space (feet at the origin). */
  rest(name) { return this.restPos.get(name); }
  /** Back to the state it was built in. */
  rewind() {
    for (let i = 0; i < this.list.length; i++) { const o = this.list[i]; o.position.copy(this.offs[i]); o.quaternion.set(0, 0, 0, 1); o.scale.set(1, 1, 1); o.userData.loose = false; }
    this.root.position.set(0, 0, 0); this.root.quaternion.set(0, 0, 0, 1); this.root.scale.set(1, 1, 1); for (const m of this.mats) m.reset(); for (const [m, from] of this.tags) renumber(m, from); this.cull(true); return this;
  }
  cull(on) { for (const s of this.skinned) s.frustumCulled = on; }
  /** World matrices of all joints. Joints marked loose (torn off) are placed by the wreck simulation instead. */
  fk() {
    const r = this.root; r.matrix.compose(r.position, r.quaternion, r.scale); r.matrixWorld.multiplyMatrices(r.parent.matrixWorld, r.matrix);
    for (const o of this.list) { if (o.userData.loose) continue; o.matrix.compose(o.position, o.quaternion, o.scale); o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); }
  }
}
export { JOINTS };
