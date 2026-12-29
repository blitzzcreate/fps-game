// The things of the ice works that are not the sections themselves (train 9): what the Trustee holds, in blocks of clear ice, and the drifters frozen in at the mole.
// It only looks; the layout says what is solid (colliders of kind block, blockstack, boat). Models: blocks.glb, boats.glb, frost.glb (worksart.js: frost), mole_far.glb. Handoff: docs/handoff/blockart.md.
import { BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, PlaneGeometry, Vector3 } from 'three';
import { buildBulletMesh, mergeStatic } from '../core/geometry.js'; import { getMaterial, wearGlobals } from '../render/materials.js'; import { palettize } from './palette.js'; import { blockGlobals, frostGlobals } from './blockmat.js'; import { WHARF } from './bargeart.js';

const TRAIN = 9, BLOCKS = 'convoy/blocks', BOATS = 'convoy/boats', FROST = 'convoy/frost', TOWN = 4, _v = new Vector3(), KINDS = new Set(['block', 'blockstack', 'boat']);
/** What lies in the single blocks, section by section in the order of the layout, and in the piles: names of nodes in blocks.glb. Two that stand together never hold the same. */
export const HELD = {
  mole: { block: ['bucket', 'fish', 'wheel', 'bell', 'crate'], blockstack: ['a'] },
  tankroom: { block: ['fish', 'crate', 'clock', 'lamp', 'none', 'skitter', 'pot', 'wheel', 'safe', 'sacks', 'typer'], blockstack: [] },
  coldstore: { block: ['wheel', 'safe', 'pot', 'skitter', 'crate', 'typer', 'lamp', 'clock', 'bucket', 'sacks', 'bell', 'fish', 'crate', 'wheel'], blockstack: ['legger', 'a', 'chair', 'b', 'axle', 'c', 'b', 'chair', 'c', 'legger', 'a', 'axle', 'chair'] },
  pond: { block: ['crate', 'clock', 'lamp', 'bucket', 'skitter', 'safe', 'typer', 'wheel', 'bell', 'fish'], blockstack: ['chair', 'legger', 'c', 'axle', 'b', 'a'] },
};

/** Every block of a section in one mesh. items: [{mesh, thing, half, middle, matrix, turn}]: a mesh of blocks.glb (whose nodes all stand at its origin), where the middle of its block is there, and where it goes. */
export function iceMesh(items) {
  let nv = 0, ni = 0; for (const { mesh: { geometry: g } } of items) { nv += g.attributes.position.count; ni += g.index.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), A = new Float32Array(nv * 3), B = new Float32Array(nv * 4), T = new Float32Array(nv * 2), I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); let o = 0, k = 0;
  items.forEach(({ mesh, matrix, turn, thing, half, middle }, n) => {
    const g = mesh.geometry, p = g.attributes.position, m = g.attributes.normal, seed = (0.05 + n * 0.618034 + thing * 0.137) % 1, base = o;
    for (let i = 0; i < p.count; i++, o++) { _v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); A[o * 3] = _v.x - middle[0]; A[o * 3 + 1] = _v.y - middle[1]; A[o * 3 + 2] = _v.z - middle[2]; _v.applyMatrix4(matrix).toArray(P, o * 3); _v.fromBufferAttribute(m, i).transformDirection(matrix).toArray(N, o * 3); B.set(half, o * 4); B[o * 4 + 3] = thing; T[o * 2] = turn; T[o * 2 + 1] = seed; }
    for (let i = 0; i < g.index.count; i++) I[k++] = g.index.getX(i) + base;
  });
  const g = new BufferGeometry(); for (const [name, a, s] of [['position', P, 3], ['normal', N, 3], ['iceAt', A, 3], ['iceBox', B, 4], ['iceTurn', T, 2]]) g.setAttribute(name, new BufferAttribute(a, s)); g.setIndex(new BufferAttribute(I, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new Mesh(g, getMaterial('M_bl_ice')); m.name = 'iceblocks'; m.castShadow = m.receiveShadow = true; return m;
}
/** Put a node of blocks.glb where it stands and note its ice; what is wood goes into `wood`. at: middle, turn: quarter turns. */
function stand(model, name, at, turn, items, wood) {
  const src = model.getObjectByName(name); if (!src) { console.warn('[convoy] no block', name); return; } const matrix = new Matrix4().makeRotationY((turn * Math.PI) / 2).setPosition(at);
  src.traverse((q) => { if (!q.isMesh) return; let x = q; while (x !== src && x.userData.thing === undefined) x = x.parent; const u = x.userData; if (u.thing !== undefined) items.push({ mesh: q, matrix, turn, thing: u.thing, half: u.half, middle: u.middle }); else { const m = new Mesh(q.geometry, q.material); new Matrix4().multiplyMatrices(matrix, q.matrixWorld).decompose(m.position, m.quaternion, m.scale); m.castShadow = false; m.receiveShadow = true; wood.add(m); } });
}

export class BlockArt {
  constructor(ctx, arts) { this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === TRAIN); for (const n of [BLOCKS, BOATS]) ctx.assets?.loadModel?.(n); this.frost = frostOf(ctx); /** Per section: {id, group, ice, boat}. */ this.sections = []; }
  build() {
    const blocks = this.ctx.assets?.scene?.(BLOCKS), boats = this.ctx.assets?.scene?.(BOATS); blocks?.updateMatrixWorld(true);
    for (const a of this.arts) this._soft(a.id, () => {
      const P = a.platform, items = [], wood = new Group(), group = new Group(), done = [], count = { block: 0, blockstack: 0 }; group.name = 'blockArt'; let boat = null;
      for (const c of P.colliders) {
        if (!KINDS.has(c.kind)) continue;
        if (c.kind === 'boat') { const o = boats?.getObjectByName(c.name)?.clone(true); if (!o) continue; o.position.set(c.center.x, c.center.y + c.half.y, c.center.z); (boat ??= new Group()).add(o); done.push(c, ...P.colliders.filter((q) => q.name === `${c.name}_house`)); continue; }
        if (!blocks) continue; const i = count[c.kind]++, list = HELD[a.id]?.[c.kind] ?? ['none'], what = list[i % list.length], turned = c.half.z > c.half.x; stand(blocks, `${c.kind === 'block' ? 'block' : 'stack'}_${what}`, c.center, (turned ? 1 : 0) + (i % 2 && what !== 'chair' /* it looks at whoever comes in */ ? 2 : 0), items, wood); done.push(c);
      }
      if (!items.length && !boat) return; const meshes = []; let ice = null;
      if (items.length) { ice = iceMesh(items); group.add(ice); meshes.push(ice); } if (wood.children.length) { palettize(wood); group.add(wood); mergeStatic(wood); }
      if (boat) { palettize(boat); mergeStatic(boat); boat.traverse((m) => { if (m.isMesh && /decal/.test(m.material.name)) m.castShadow = false; }); group.add(boat); meshes.push(...boat.children.filter((m) => m.isMesh)); }
      this._clear(a, done); (a.root ?? P.object3D).add(group); this._bullets(P, ice, meshes); this.sections.push({ id: a.id, group, ice, boat });
    }); this._soft('frost', () => this.frost.build());
  }
  /** A missing or odd model costs its own things and nothing else. */
  _soft(what, make) { try { make(); } catch (e) { console.warn('[convoy] block art:', what, e); } }
  update(dt) { this.frost.update(dt); const { ctx } = this; if (ctx.convoy.train === TRAIN) { const w = blockGlobals.uBlockWet, to = ctx.convoyArt?.stopvalve?.turned ? 1 : 0; /* with the rime: render/rime.js */ w.value = to ? Math.min(1, w.value + dt / 26) : 0; } }
  reset() { this.frost.off(); }
  /** While a section has no model yet, vehicle.js puts boxes for all that is solid: take ours away. */
  _clear(a, done) { a.platform.object3D.traverse((o) => { if (o.name !== 'blockout') return; for (const m of [...o.children]) if (done.some((c) => c.center.distanceTo(m.position) < 1e-4)) m.removeFromParent(); }); }
  /** Bullets meet triangles where there are any: add ours to those of the section. */
  _bullets(P, ice, meshes) {
    const old = P.visualBVH; if (!old) return; const n = old.geometry.index.count / 3, k = ice ? ice.geometry.index.count / 3 : 0, was = old.userData.surfaceAt, list = [old, ...meshes].map((m) => { const q = new Mesh(m.geometry, m === old ? getMaterial('M_paint_grey') : m.material); return q; });
    const mesh = buildBulletMesh(list.filter((m) => m.geometry?.index && !m.material.transparent), new Group()); mesh.userData.surfaceAt = (hit) => (hit.faceIndex < n ? was(hit) : hit.faceIndex < n + k ? 'ice' : 'timber'); P.setVisualMesh(mesh);
  }
}

// ── Frost on Basin Nine ─────────────────────────────────────────────────────────────────────────
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** What frost(v, seconds) does (convoyArt.frost, worksart.js): Basin Nine under rime on top of breakfast(true), train 4 on stage. v 0..1; from 0.03 on the coffee steams less, from 0.22 not at all, the pound behind the works freezes from its head gate to the town, at 1 all is white. It is seen only while breakfast is, and gone after frost(0), a reset or another train. */
export class Frost {
  constructor(ctx) { this.ctx = ctx; this.v = this.from = this.to = 0; this.t = this.dur = 0; this.on = false; this.root = null; ctx.assets?.loadModel?.(FROST); ctx.events.on('convoy:train', () => this.off()); }
  build() {
    const { ctx } = this, model = ctx.assets?.instance?.(FROST), root = (this.root = new Group()); root.name = 'frost'; root.visible = false; ctx.scene?.add(root); const street = (this.street = new Group()), wharf = new Group(); street.name = 'frost_halt'; wharf.name = 'frost_wharf'; wharf.position.set(...WHARF.at); root.add(street, wharf);
    if (model) for (const [name, g] of [['street', street], ['wharf', wharf]]) { const o = model.getObjectByName(name); if (!o) continue; g.add(o); mergeStatic(g); }
    const mat = ctx.render?.ice?.material?.({}); if (!mat) return; const [x, z] = WHARF.half, p = new PlaneGeometry(2 * x, 2 * z, 48, 6).rotateX(-Math.PI / 2), n = p.attributes.position.count; this.sheet = new BufferAttribute(new Float32Array(n * 4), 4); p.setAttribute('ice', this.sheet); for (let i = 0; i < n; i++) this.sheet.setW(i, (z - Math.abs(p.attributes.position.getZ(i))) / 4); const m = (this.pound = new Mesh(p, mat)); m.name = 'pound'; m.position.y = WHARF.water + 0.03; m.renderOrder = 2; m.receiveShadow = true; wharf.add(m);
  }
  set(v = 0, seconds = 0) { const to = Math.min(1, Math.max(0, v)); if (this.ctx.convoy.train !== TOWN) { if (to === 0) this.off(); return 0; } this.from = this.v; this.to = to; this.t = 0; this.dur = Math.max(0, seconds); this.on = true; if (!this.dur) this._show(to); return this.dur; }
  off() { if (!this.on && this.v === 0) return; this.on = false; this.to = this.from = 0; this._show(0); if (this.root) this.root.visible = false; this._steam(1); }
  _show(v) {
    this.v = v; frostGlobals.uGrown.value = v; if (this.ctx.convoy.train === TOWN) wearGlobals.uFrost.value = v * 0.92; /* on any other train that is render/rime.js's */ this._steam(1 - smooth(0.03, 0.22, v));
    if (this.sheet) { const s = this.sheet, p = this.pound.geometry.attributes.position, x = WHARF.half[0], at = -x - 6 + smooth(0.12, 0.8, v) * (2 * x + 12); for (let i = 0; i < s.count; i++) s.setX(i, 1 - smooth(at - 5, at + 1, p.getX(i) + 0.8 * Math.sin(p.getZ(i) * 1.3))); s.needsUpdate = true; this.pound.visible = v > 0.12; }
  }
  /** k: how much of the coffee's steam there is. A pot that will not pour does not steam. */ _steam(k) { if (this.warm === k) return; this.warm = k; this.steam ??= (() => { const l = []; this.ctx.scene?.getObjectByName?.('breakfast')?.traverse?.((o) => { if (o.name === 'steam') l.push(o); }); return l; })(); for (const m of this.steam) { m.visible = k > 0.02; m.scale.set(0.4 + 0.6 * k, Math.max(k, 0.02), 1); } }
  update(dt) {
    if (!this.on) return; if (this.ctx.convoy.train !== TOWN) return this.off(); if (this.v !== this.to) { this.t += dt; const k = this.dur > 0 ? Math.min(1, this.t / this.dur) : 1; this._show(k >= 1 ? this.to : this.from + (this.to - this.from) * k); }
    if (!this.root) return; const seen = this.v > 0 && !!this.ctx.convoyArt?.breakfast?.on; if (seen && !this.root.visible) { const P = this.ctx.convoy.get('halt'); P.object3D.updateWorldMatrix(true, false); this.street.matrixAutoUpdate = false; this.street.matrix.copy(P.object3D.matrixWorld); this.street.matrixWorldNeedsUpdate = true; } this.root.visible = seen; if (this.v === 0 && this.to === 0) this.off();
  }
}
/** One per game, whoever asks first (worksart.js makes the function, BlockArt runs it). */ const FROSTS = new WeakMap(); export const frostOf = (ctx) => { let f = FROSTS.get(ctx); if (!f) FROSTS.set(ctx, (f = new Frost(ctx))); return f; };
