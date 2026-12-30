// Salt stone: how the stones of the minster look in their four stages (convoyArt.stones; what is solid of them is the core's, stageBox() in src/core/melt.js), and Basin Nine for the opening and the ending (washed, mirror; src/convoy/stonetown.js). It looks; it owns no collider. Handoff: docs/handoff/rain.md.
// Model: convoy/stones.glb (tools/blender/stones/stones.py): a shape in every stage, all in ctx.render.saltstone. Each of them is one InstancedMesh for the whole minster, filled with the stones of the sections one sees, so there are never more draws than there are shapes in sight, however many stones change in a tick: a change of stage is a line in another list.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { MELT } from '../world/layout.js'; import { clamp01, damp } from '../core/math.js'; import { Basin } from './stonetown.js';
const TRAIN = 11, MODEL = 'convoy/stones', /** From here on the shader lets a stone slump towards its foot (saltstone.js). */ SLUMP = 0.9, UP = new Vector3(0, 1, 0), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), _m = new Matrix4(), hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** Which shape stands for a stone, and how: {shape, ry, size: its box in the frame of the model}. load: what hangs on it. */
export function shapeOf(def, load = null, seed = 0) {
  const [x0, y0, z0, x1, y1, z1] = def.box, w = x1 - x0, h = y1 - y0, l = z1 - z0, turned = [l, h, w], as = [w, h, l], half = (seed * 2) % 1 < 0.5 ? 0 : Math.PI;
  if (def.kind === 'slab') { const k = Math.floor(seed * 4) % 4; return { shape: 'slab', ry: (k * Math.PI) / 2, size: k % 2 ? turned : as }; }
  if (def.kind === 'wall' || def.kind === 'screen') return { shape: def.kind, ry: l > w ? Math.PI / 2 : half, size: l > w ? turned : as };
  if (def.kind === 'pier') { const k = Math.floor(seed * 4) % 4; return { shape: h < 3 ? 'tall' : 'pier', ry: (k * Math.PI) / 2, size: k % 2 ? turned : as }; }
  if (def.kind === 'corbel') { if (Math.max(w, l) < 1.5) return { shape: 'boss', ry: 0, size: as }; const at = load ?? [(x0 + x1) / 2, 0, z0]; if (l >= w) return { shape: 'bracket', ry: at[2] < (z0 + z1) / 2 ? 0 : Math.PI, size: as }; return { shape: 'bracket', ry: at[0] < (x0 + x1) / 2 ? Math.PI / 2 : -Math.PI / 2, size: turned }; }
  if (h > 1.2) return { shape: 'head', ry: l > w ? Math.PI / 2 : half, size: l > w ? turned : as }; return { shape: 'tomb', ry: w > l ? Math.PI / 2 : half, size: w > l ? turned : as };
}
/** A node of the model as plain floats in its own frame, and the size it is modelled in. */
function pieceOf(node) {
  const mesh = node.isMesh ? node : node.getObjectByProperty('isMesh', true); if (!mesh) return null; node.updateWorldMatrix(true, true); _m.copy(node.matrixWorld).invert().multiply(mesh.matrixWorld); const { position: P, normal: N, masks: K } = mesh.geometry.attributes, n = P.count, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), masks = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { _p.fromBufferAttribute(P, i).applyMatrix4(_m).toArray(pos, i * 3); _p.fromBufferAttribute(N, i).transformDirection(_m).toArray(nor, i * 3); for (let c = 0; c < 4; c++) masks[i * 4 + c] = Math.round(clamp01(K ? K.getComponent(i, c) : c % 3 ? 0 : 1) * 255); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('masks', new BufferAttribute(masks, 4, true)); g.setIndex(new BufferAttribute(Uint16Array.from(mesh.geometry.index.array), 1)); g.computeBoundingSphere(); return { g, size: node.userData.size ?? [1, 1, 1] };
}

/** All stones of the minster. */
export class StoneLook {
  /** list: convoyArt.stones.list; left(stone): seconds until it has gone; loads: convoyArt.loads.list; seen(platform). */
  constructor(ctx, model, { list, left, loads, seen }) {
    this.left = left; this.seen = seen; this.root = new Group(); this.root.name = 'stones'; this.root.visible = false; ctx.scene?.add(this.root); this.meshes = new Map(); this.fresh = true; this.key = ''; const mat = ctx.render?.saltstone?.material?.({}), need = new Map();
    this.stones = list.map((s, i) => { const seed = hash(i + 1), k = shapeOf(s.def, loads.find((l) => l.platform === s.platform && l.id === s.def.hold)?.def.at ?? null, seed), b = s.def.box; need.set(k.shape, (need.get(k.shape) ?? 0) + 1); return { s, ...k, seed, at: [(b[0] + b[3]) / 2, s.kind === 'slab' ? b[4] : b[1], (b[2] + b[5]) / 2], /** 0 stands .. 1 lies in its puddle */ slump: 0, wet: 0, sag: 0, was: s.stage }; });
    const total = this.stones.filter((v) => v.shape !== 'slab').length; for (const node of model.children) {
      const [shape, stage] = node.name.split('_'), piece = pieceOf(node), n = shape === 'stump' ? total : need.get(shape); if (!piece || !n) continue; const melt = new InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(DynamicDrawUsage); piece.g.setAttribute('melt', melt);
      const mesh = new InstancedMesh(piece.g, mat, n); mesh.name = `stones_${node.name}`; mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.castShadow = mesh.receiveShadow = true; mesh.count = 0; mesh.visible = false; mesh.matrixAutoUpdate = false; this.root.add(mesh); this.meshes.set(node.name, { mesh, melt, size: piece.size, n: 0, old: 0, stage });
    }
  }
  _put(name, v, wear, y = 0, tilt = 0, flat = false) {
    const M = this.meshes.get(name); if (!M) return; const { mesh, melt, size } = M, i = M.n++; _q.setFromAxisAngle(UP, v.ry); if (tilt) { _p.set(Math.cos(v.seed * 40), 0, Math.sin(v.seed * 40)); _q.multiply(_qt.setFromAxisAngle(_p, tilt)); }
    _p.set(v.at[0], v.at[1] + y, v.at[2]); _s.set(v.size[0] / size[0], flat ? 1 : v.size[1] / size[1], v.size[2] / size[2]); _m.compose(_p, _q, _s).premultiply(v.s.P.object3D.matrixWorld).toArray(mesh.instanceMatrix.array, i * 16); melt.setXYZW(i, wear, v.wet, v.light ?? 0, v.seed);
  }
  update(dt, now) {
    let live = this.fresh, key = ''; for (const v of this.stones) {
      const { s } = v; if (s.P !== this._P) { this._P = s.P; this._on = this.seen(s.P); if (this._on) key += s.platform; } v.on = this._on;
      const wet = s.stage === 'gone' ? 0 : s.wet === 'stream' ? 1 : s.wet ? 0.5 : 0; if (Math.abs(wet - v.wet) > 0.004) { v.wet = dt > 0 ? damp(v.wet, wet, wet > v.wet ? 7 : 0.5, dt) : wet; live = v.on || live; } else v.wet = wet;
      const t = this.left(s), to = s.stage === 'gone' ? 1 : s.kind === 'slab' ? 0 : clamp01(1 - t / MELT.flashAt); if (v.slump !== to) { const d = to - v.slump, most = dt > 0 ? dt / (d > 0 ? (s.stage === 'gone' ? 0.16 : 0.05) : 0.45) : 1; v.slump += Math.max(-most, Math.min(most, d)); live = v.on || live; }
      if (s.kind === 'slab') { const g = s.stage !== 'gone' && (s.cracked || t < MELT.crack) ? clamp01(1 - t / MELT.crack) : 0; if (g !== v.sag) { v.sag = g; live = v.on || live; } }
      if (s.wear !== v.wear || s.stage !== v.was) { v.wear = s.wear; v.was = s.stage; live = v.on || live; }
    } this._P = null;
    if (!live && key === this.key) return; const moved = key !== this.key; this.fresh = false; this.key = key; for (const M of this.meshes.values()) M.n = 0; for (const v of this.stones) if (v.on) this._draw(v, now);
    for (const M of this.meshes.values()) { const { mesh } = M; mesh.count = M.n; mesh.visible = M.n > 0; if (!M.n) { M.old = 0; continue; } mesh.instanceMatrix.needsUpdate = M.melt.needsUpdate = true; mesh.instanceMatrix.clearUpdateRanges(); M.melt.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, M.n * 16); M.melt.addUpdateRange(0, M.n * 4); const sig = moved || M.old !== M.n; M.old = M.n; if (sig || !mesh.boundingSphere) mesh.computeBoundingSphere(); }
  }
  _draw(v, now) {
    const { s } = v, wear = Math.min(0.88, s.wear), gone = s.stage === 'gone'; v.light = 0;
    if (s.kind === 'slab') { if (gone) this._put('slab_gone', v, 0.8, 0, 0, true); else if (v.sag > 0) { v.light = 0.2 * v.sag; this._put('slab_crack', v, 0.84, -0.05 * v.sag * v.sag + 0.006 * Math.sin(now * 61 + v.seed * 9) * v.sag, 0.006 * Math.sin(now * 47) * v.sag, true); } else this._put(`slab_${s.stage}`, v, wear, 0, 0, true); return; }
    const hangs = s.kind === 'corbel'; if (gone && !hangs) this._put('stump_gone', v, 0.86, 0, 0, true); if (v.slump >= 1) return; v.light = 0.3 * v.slump;
    /* what hangs has no floor to run down to: it drops off in one */ this._put(`${v.shape}_${gone ? 'thin' : s.stage}`, v, v.slump > 0 ? SLUMP + (1 - SLUMP) * (hangs ? 0.6 * v.slump : v.slump) : wear, hangs ? -0.5 * v.slump * v.slump : 0);
  }
  /** Draws that all of it costs now, without shadows. */ get draws() { let n = 0; if (this.root.visible) for (const M of this.meshes.values()) if (M.mesh.visible) n++; return n; }
  reset() { for (const v of this.stones) { v.slump = v.s.stage === 'gone' ? 1 : 0; v.wet = v.sag = 0; } this.fresh = true; }
}
const _qt = new Quaternion();

export class StoneArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, api) {
    this.ctx = ctx; this.arts = new Map(arts.map((a) => [a.platform, a])); this.convoyArt = api; this.look = null; this.t = 0; ctx.assets?.loadModel?.(MODEL); const town = (this.town = new Basin(ctx));
    /** washed(v, seconds): how far the rain has got with the salt in the street (train 4 on stage, on top of breakfast(true)): the heaps, the white runnels, the table. mirror(on): the water standing, the sky in it, the table out on the flats. Both return the seconds it takes. */ this.api = { washed: town.washed, mirror: town.mirror };
  }
  build() {
    this.town.build(); const { ctx } = this, A = this.convoyArt(), model = ctx.assets?.instance?.(MODEL) ?? null; if (!model || this.look) return; const list = A.stones.list; this.look = new StoneLook(ctx, model, { list, left: (s) => A.stones.left?.(s) ?? Infinity, loads: A.loads.list, seen: (P) => { const a = this.arts.get(P); return P.enabled && P.object3D.visible && a?.root?.visible !== false && a?.full !== false; /* minsterart.js: behind a shut gate */ } });
  }
  update(dt) { this.town.update(dt); const L = this.look; if (!L) return; const on = this.ctx.convoy.train === TRAIN; if (on !== L.root.visible) { L.root.visible = on; L.reset(); } if (!on) return; this.t += dt; L.update(dt, this.t); }
  reset() { this.town.off(); this.look?.reset(); }
}
