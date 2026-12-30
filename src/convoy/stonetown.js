// Basin Nine at the two ends of part eleven (train 4 on stage, on top of breakfast(true)). It only looks; nothing here is solid. Handoff: docs/handoff/rain.md.
//   washed(v, seconds): the town's salt is going: heaps in the street that were swept together after part ten, the bandstand's new step, the sawn blocks under the long board beside the table. White runnels from all of them to the middle of the street. 0: as they were left, 1: gone.
//   mirror(on): still water in the street, and beyond the last house, on the flats, the table laid for the evening with a lamp on it and those who were at breakfast round it. mirror.table and mirror.cam say where.
// Both are undone by any reset, by another train and when breakfast is cleared away. Model: convoy/stones_town.glb (tools/blender/stones/town.py); salt in ctx.render.saltstone, water in ctx.render.mirror.
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, Sphere, Vector2, Vector3 } from 'three';
import { TD } from '../world/layout.js'; import { clamp01, noise1, smoothstep } from '../core/math.js'; import { mergeStatic } from '../core/geometry.js'; import { sharedTexture } from '../render/materials.js'; import { palettize } from './palette.js'; import './rain/mat.js'; import { WATER } from '../environment/minster.js'; 
const TOWN = 4, MODEL = 'convoy/stones_town', DEG = Math.PI / 180, _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(), UP = new Vector3(0, 1, 0), hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** [section, x, z, metres across the radius, where its water runs to (x, z), a shovel in it]. */
export const HEAPS = [['halt', -2.5, 22.6, 0.95, -0.4, 14.5, 1], ['halt', 4.3, 19.6, 0.8, 1.6, 13], ['halt', -1.2, 2.2, 0.8, -2.3, -6], ['halt', 3.6, -2.6, 0.7, 2.0, -11, 1], ['rows', -6.2, 9.4, 0.75, -7.4, 1.5], ['rows', 6.0, 9.8, 0.8, 5.8, -1, 1], ['rows', -6.2, -8, 0.8, -7.4, -16], ['square', -7.6, 13.4, 0.9, -7, 4.5], ['square', 7.4, 13.8, 1.0, 7, 4.5, 1], ['square', -8.6, -12.6, 0.85, -7.4, -21], ['square', 8.8, 1.6, 0.8, 8.4, -7.5]];
/** The step in front of the bandstand, facing the halt. */ export const STEP = ['square', 0, 3.75];
/** The far end of the long board beside the table, its height, and where along it the foot stands that goes first. */ export const BOARD = { at: [-3.45, TD + 0.72, 25.75], near: -0.12, far: -1.72, foot: 0.72 };
/** The table on the flats, world: out in the east, where there is nothing but water round it. */ export const TABLE = { x: 285, y: 0, z: -61, ry: 109.5 };
/** The camera of the last shot: the table in front with nobody on this side of it, behind it the whole east front of Basin Nine and the sun going down over the roofs. There is room to go back, along +x. */ export const CAM = { pos: [290.6, 1.6, -61.6], look: [279.3, 1.5, -63.3], fov: 54 };
/** Who comes along: which of those of the halt at breakfast (in the order of PEOPLE in people.js, the one who is carried goes with whoever carries), and where they stand: metres from the middle of the table, and the way they look, 0 at the table. */
const GUESTS = [[1, -0.72, 1.41, 10], [2, 0.67, -1.47, -8], [3, -0.54, -1.45, 6], [4, 0.74, 1.48, 0], [8, -1.1, -2.79, 14], [11, -1.75, 2.27, -10], [12, -1.14, 2.86, -26]];

/** Milk that runs over paving: aRun: along it 0..1, across it -1..1, a number of its own. */
class Milk extends MeshStandardMaterial {
  constructor(at) { super({ color: 0xe9e6dc, roughness: 0.16, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); this.name = 'washed_milk'; this.at = at; }
  onBeforeCompile(s) {
    s.uniforms.uWashed = this.at; s.uniforms.tDetail = { value: sharedTexture('wear_detail') }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRun; varying vec3 vRun; varying vec2 vMilk;').replace('#include <project_vertex>', '#include <project_vertex>\nvRun = aRun; vMilk = (modelMatrix * vec4(transformed, 1.0)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRun; varying vec2 vMilk; uniform vec2 uWashed; uniform sampler2D tDetail;').replace('#include <map_fragment>', /* glsl */`{ vec2 q = vec2(vRun.y * 0.5 + vRun.z, vRun.x * 1.3); float a = texture2D(tDetail, vMilk * 0.21).g, b = texture2D(tDetail, vec2(q.x * 1.1, q.y * 0.35 - uWashed.y * 0.05)).g, c = texture2D(tDetail, vMilk * 0.9).r;
      float come = smoothstep(0.0, 0.18, uWashed.x * 1.5 - vRun.x), thin = smoothstep(0.55, 1.0, uWashed.x), w = 1.0 - abs(vRun.y) * (1.05 + 0.5 * vRun.x) - (a - 0.5) * 1.1; float body = smoothstep(0.05, 0.22, w), veins = smoothstep(0.42, 0.62, b * 0.7 + a * 0.4);
      diffuseColor.rgb *= 0.78 + 0.3 * c; diffuseColor.a = come * body * mix(0.62 + 0.36 * veins, 0.30 + 0.50 * veins, max(thin, vRun.x)) * (1.0 - smoothstep(0.82, 1.0, vRun.x)); if (diffuseColor.a < 0.01) discard; }`);
  }
  customProgramCacheKey() { return 'washedMilk'; }
}

export class Basin {
  constructor(ctx) {
    this.ctx = ctx; const W = (this.w = { on: false, v: 0, from: 0, to: 0, t: 0, dur: 0 }), me = this; this.still = false; this.t = 0; this.uAt = { value: new Vector2() }; ctx.assets?.loadModel?.(MODEL);
    /** Seconds it takes. .v: how far it has got. */ this.washed = Object.defineProperty((v = 0, seconds = 0) => me._wash(v, seconds), 'v', { get: () => W.v, set: (v) => { if (+v) me._wash(v); else me._dry(); } });
    /** 0 seconds: it is a cut. .v: 0 or 1; table, cam: see above. */ this.mirror = Object.defineProperty((on = true) => { me._flood(on); return 0; }, 'v', { get: () => +me.still, set: (v) => me._flood(!!v) }); Object.assign(this.mirror, { table: { x: TABLE.x, y: TABLE.y, z: TABLE.z }, cam: { pos: [...CAM.pos], look: [...CAM.look], fov: CAM.fov } }); ctx.events.on('convoy:train', () => this.off());
  }
  get _town() { return this.ctx.convoy.train === TOWN; }
  _wash(v, seconds = 0) { const { w } = this; if (!this._town) { if (!(+v > 0)) this._dry(); return 0; } w.on = true; w.from = w.v; w.to = clamp01(+v || 0); w.t = 0; w.dur = Math.max(0, seconds); if (!w.dur) this._show(w.to); return w.dur; }
  _dry() { const { w } = this; w.on = false; w.v = w.from = w.to = w.dur = 0; if (this.salt) this.salt.visible = false; }
  _flood(on) { on = !!on && this._town; if (on === this.still) return; this.still = on; if (on) this._people(); if (this.water) this.water.visible = this.flats.visible = on; this._street(!on); }
  /** What is out on the flats is not in the street. */ _street(on) { const g = this.ctx.scene?.getObjectByName('breakfast')?.getObjectByName('breakfast_halt'); if (!g) return; for (const o of g.children) if (o.name === 'people' || o.name === 'steam') o.visible = on; }

  build() {
    const { ctx } = this, model = ctx.assets?.instance?.(MODEL); if (!model || this.salt) return; model.updateMatrixWorld(true); const world = (id) => { const P = ctx.convoy.get(id); P.object3D.updateWorldMatrix(true, false); return P; };
    const salt = (this.salt = new Group()), water = (this.water = new Group()), flats = (this.flats = new Group()); salt.name = 'washed'; water.name = 'mirror_street'; flats.name = 'mirror_table'; for (const g of [salt, water, flats]) { g.visible = false; ctx.scene?.add(g); }
    // The salt.
    const at = (id, x, y, z) => world(id).toWorld(new Vector3(x, y, z)), mat = ctx.render?.saltstone?.material?.({}), pieces = (name, list) => { const o = model.getObjectByName(name), src = o?.isMesh ? o : o?.getObjectByProperty('isMesh', true); if (!src || !mat) return null; const g = src.geometry.clone().applyMatrix4(src.matrixWorld), melt = new InstancedBufferAttribute(new Float32Array(list.length * 4), 4).setUsage(DynamicDrawUsage); g.setAttribute('melt', melt); const m = new InstancedMesh(g, mat, list.length); m.name = `washed_${name}`; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; salt.add(m); return { m, melt, list }; };
    this.heaps = pieces('heap', HEAPS.map(([id, x, z, r], i) => ({ p: at(id, x, TD, z), r, ry: i * 2.1 }))); this.steps = pieces('step', [{ p: at(STEP[0], STEP[1], TD, STEP[2]), r: 1, ry: 0 }]); const B = BOARD; this.feet = pieces('foot', [B.near, B.far].map((d) => ({ p: at('halt', B.at[0], TD, B.at[2] + d), r: 1, ry: 0 })));
    /** Plain things, folded into the palette, on groups that may move. */ const plain = (name, parent) => { const o = model.getObjectByName(name); if (!o) return null; const g = new Group(), h = new Group(); g.name = name; h.add(o); o.position.set(0, 0, 0); palettize(h); mergeStatic(h); g.add(h); parent.add(g); return g; };
    this.board = plain('plank', salt); this.board?.position.copy(at('halt', ...B.at)); const cellar = plain('cellar', salt), T1 = ctx.convoy.get('halt').collider('table_1'); if (cellar && T1) cellar.position.copy(at('halt', T1.center.x + 0.33, T1.center.y + T1.half.y + 0.014, T1.center.z + 0.02));
    const tool = model.getObjectByName('shovel'); this.tools = []; if (tool) { const g = new Group(); g.add(tool); palettize(g); mergeStatic(g); HEAPS.forEach(([id, x, z, r, , , has], i) => { if (!has) return; const c = g.clone(); c.position.copy(at(id, x + 0.12, TD, z)); c.rotation.y = i * 1.7; salt.add(c); this.tools.push({ c, r, y: c.position.y }); }); }
    salt.add(this._runnels(at));
    // The water in the street, a piece a section from wall to wall; the flats have the environment's.
    const M = ctx.render?.mirror?.material?.({ kind: 'puddle' }); if (M) for (const P of ctx.convoy.trainCars(TOWN)) { const [w, , l] = P.size, W = w - 0.4, g = new PlaneGeometry(W, l, Math.round(W / 2), Math.round(l / 2)).rotateX(-Math.PI / 2), p = g.attributes.position, flood = new Float32Array(p.count); /* all of the middle, and along the houses only where it is low */ for (let i = 0; i < p.count; i++) flood[i] = 0.58 + 0.42 * smoothstep(0, 5, W / 2 - Math.abs(p.getX(i))); g.setAttribute('flood', new BufferAttribute(flood, 1)); const m = new Mesh(g, M); m.name = `mirror_${P.id}`; m.position.set(P.position.x, WATER.street, P.position.z); m.renderOrder = 1; water.add(m); }
    // The table.
    const o = model.getObjectByName('flats'), lamp = o?.getObjectByName('LAMP')?.position.clone() ?? new Vector3(-0.24, 0.94, 0), table = plain('flats', flats); if (table) table.rotation.y = TABLE.ry * DEG; flats.position.set(TABLE.x, TABLE.y, TABLE.z);
    if (!ctx.headless && table) { this.glow = new Mesh(new PlaneGeometry(1.1, 1.1), halo()); this.glow.position.copy(lamp).applyAxisAngle(UP, TABLE.ry * DEG); this.glow.name = 'mirror_lamp'; this.glow.renderOrder = 5; flats.add(this.glow); } this._show(0);
  }
  /** White that runs from every heap, from the step and from the feet of the board. */
  _runnels(at) {
    const runs = [...HEAPS.map(([id, x, z, r, tx, tz]) => [id, x, z, tx, tz, r * 0.95]), [STEP[0], -0.7, STEP[2] + 0.2, -1.8, 11, 0.5], [STEP[0], 0.7, STEP[2] + 0.2, 1.2, 9.5, 0.45], ['halt', BOARD.at[0], BOARD.at[2] + BOARD.far, -3.0, 19, 0.35], ['halt', BOARD.at[0], BOARD.at[2] + BOARD.near, -2.4, 24.6, 0.28]], pos = [], run = [], ix = [], n = 14;
    runs.forEach(([id, x, z, tx, tz, w], k) => { const dx = tx - x, dz = tz - z, L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L; for (let i = 0; i <= n; i++) { const u = i / n, o = pos.length / 3, bend = Math.sin(u * 5 + k) * 0.35 * u * w, wide = w * (1.15 - 0.45 * u) + 0.15; for (const s of [-1, 0, 1]) { at(id, x + dx * u + nx * (bend + s * wide), TD + 0.012, z + dz * u + nz * (bend + s * wide)).toArray(pos, pos.length); run.push(u, s, hash(k)); } if (i < n) for (const c of [0, 1]) ix.push(o + c, o + c + 1, o + c + 3, o + c + 1, o + c + 4, o + c + 3); } });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aRun', new BufferAttribute(new Float32Array(run), 3)); g.setIndex(ix); g.computeBoundingSphere(); const m = new Mesh(g, new Milk(this.uAt)); m.name = 'washed_runnels'; m.receiveShadow = true; m.renderOrder = 1; return m;
  }
  _show(v) {
    this.w.v = v; this.uAt.value.x = v; if (!this.salt) return; const wet = this.w.on ? 0.5 : 0, put = (S, f) => { if (!S) return; S.list.forEach((q, i) => { const [w, h, wear] = f(q, i); _m.compose(q.p, _q.setFromAxisAngle(UP, q.ry), _s.set(w, h, w)).toArray(S.m.instanceMatrix.array, i * 16); S.melt.setXYZW(i, wear, wet, 0, hash(i + 3)); }); S.m.instanceMatrix.needsUpdate = S.melt.needsUpdate = true; };
    const k = (i, lag) => clamp01(v * (1 + lag) - lag * hash(i + 5)); /* lower first, then in towards the middle */ const left = (i) => 1 - k(i, 0.25); put(this.heaps, (q, i) => { const l = left(i); return [q.r * (0.35 + 0.65 * Math.sqrt(l)) + 1e-3, q.r * (0.02 + 0.98 * l * (0.55 + 0.45 * l)), 0.86 * (1 - l)]; });
    put(this.steps, () => [1 - 0.12 * v, 1 - 0.86 * smoothstep(0, 1, v), 0.86 * v]); const foot = [1 - 0.08 * v, 1 - 0.42 * smoothstep(0.05, 0.95, v)]; put(this.feet, (q, i) => [1 - (i ? 0.38 : 0.12) * v, foot[i], (i ? 0.85 : 0.35) * v]);
    if (this.board) { const y0 = BOARD.foot * foot[0], y1 = BOARD.foot * foot[1], a = -Math.asin((y0 - y1) / (BOARD.near - BOARD.far)); this.board.rotation.x = a; this.board.position.y = TD + y0 + Math.sin(a) * BOARD.near + 0.004; }
    this.tools?.forEach(({ c, r, y }, i) => { const f = smoothstep(0.35, 0.6, v - 0.04 * i); c.position.y = y + (1 - f) * 0.42 * r * (1 - 0.5 * v) + f * 0.03; c.rotation.set(0, i * 1.7, f * 1.4, 'YXZ'); });
  }
  /** Those of the halt who are at breakfast (bargeart.js), taken out of their mesh and set down round the table. */
  _people() {
    if (this.guests || !this.flats) return; const from = this.ctx.scene?.getObjectByName('breakfast')?.getObjectByName('breakfast_halt')?.getObjectByName('people'); if (!from) return; const A = from.geometry.attributes, I = from.geometry.index.array, n = A.position.count , spans = []; for (let i = 0; i < n; ) { const ph = A.aPivot.getW(i); let j = i; while (j < n && A.aPivot.getW(j) === ph) j++; spans.push([i, j]); i = j; }
    const list = this.ctx.convoyArt?.breakfast?.people?.filter((p) => /^halt/.test(p.who) && p.section === 'halt' && p.body !== 'rider') ?? [], out = Object.fromEntries(Object.keys(A).map((k) => [k, []])), ix = [], v = new Vector3(); let base = 0;
    for (const [who, x, z, look] of GUESTS) {
      const span = spans[who], p = list[who]; if (!span || !p) continue; const face = Math.atan2(x, z) + look * DEG /* 0 looks to -z */, turn = _q.setFromAxisAngle(UP, face - p.ry * DEG).clone(), [a, b] = span;
      for (let i = a; i < b; i++) for (const k of Object.keys(A)) { const S = A[k].itemSize; if (k === 'position' || k === 'aPivot') { v.fromBufferAttribute(A[k], i).sub(_p.set(p.x, p.y, p.z)).applyQuaternion(turn).add(_p.set(x, 0, z)); out[k].push(v.x, v.y, v.z); if (S > 3) out[k].push(A[k].getW(i)); } else if (k === 'normal') { v.fromBufferAttribute(A[k], i).applyQuaternion(turn); out[k].push(v.x, v.y, v.z); } else for (let c = 0; c < S; c++) out[k].push(A[k].getComponent(i, c)); }
      for (let t = 0; t < I.length; t += 3) if (I[t] >= a && I[t] < b) ix.push(I[t] - a + base, I[t + 1] - a + base, I[t + 2] - a + base); base += b - a;
    }
    if (!base) return; const g = new BufferGeometry(); for (const k of Object.keys(A)) g.setAttribute(k, new BufferAttribute(new Float32Array(out[k]), A[k].itemSize)); g.setIndex(ix); g.boundingSphere = new Sphere(new Vector3(0, 1, 0), 5); const m = (this.guests = new Mesh(g, from.material)); m.name = 'mirror_people'; m.castShadow = m.receiveShadow = true; this.flats.add(m);
  }
  update(dt) {
    const { w, ctx } = this; if (!w.on && !this.still) return; if (!this._town) return this.off(); this.t += dt; this.uAt.value.y = this.t; const seen = !!ctx.convoyArt?.breakfast?.on;
    if (w.on) { if (w.v !== w.to) { w.t += dt; const k = w.dur > 0 ? clamp01(w.t / w.dur) : 1; this._show(k >= 1 ? w.to : w.from + (w.to - w.from) * k); } if (this.salt) this.salt.visible = seen && !this.still; }
    if (this.still) { if (!seen && ctx.convoyArt?.breakfast) return this.off(); if (this.glow && ctx.camera) { this.glow.quaternion.copy(ctx.camera.quaternion); this.glow.scale.setScalar(1 + 0.05 * noise1(this.t * 7, 3) + 0.03 * noise1(this.t * 19, 8)); } }
  }
  off() { this._dry(); this._flood(false); }
}
/** The light round the flame. */
function halo() { const m = new MeshStandardMaterial({ name: 'mirror_halo', color: 0, emissive: new Color(1, 0.62, 0.26), emissiveIntensity: 1.6, transparent: true, depthWrite: false }); m.blending = 2; m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vHalo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHalo = position.xy / 0.55;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vHalo;').replace('#include <opaque_fragment>', 'float hr = length(vHalo), ha = 0.55 * exp(-hr * hr * 9.0) + 0.16 * max(0.0, 1.0 - hr) * max(0.0, 1.0 - hr); outgoingLight = totalEmissiveRadiance; diffuseColor.a = ha;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'mirrorHalo'; return m; }
