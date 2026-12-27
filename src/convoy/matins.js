// The Matins, the third train: a banking engine on the main line outside the right wall of the yard. A moving prop without collision.
// Also puts the main line itself, its turnout and the sand drag on stage (models/convoy/mainline.glb), which show whenever the yard does.
import { Group, Object3D, Vector3 } from 'three'; import { mergeStatic, toSkinned } from '../core/geometry.js'; import { clamp01, ease, noise1 } from '../core/math.js'; import { palettize } from './palette.js'; import { bare, plain, shadowCaster, simplify, withIndex } from './lod.js';
/** It is so wide that it takes both roads of the main line: its middle lies between them. Then metres between the bogies' middles; from the middle of the engine to its buffer beam; from the turnout to the sand and how far it ploughs in; length of the turnout's curve; heel at the end (rad). */
const HALF_GAP = 2.8, BOGIES = 26, NOSE = 23, SAND = 78, PLOUGH = 34, CURVE = 66, HEEL = 0.2;
const soft = (k) => { k = clamp01(k); return k * k * (3 - 2 * k); };
/** The line stands on a bank beside the arena, or the wall would hide the engine; the same curve as bank() in matins.py. */
const bank = (z) => 2.6 * soft((z + 196) / 34) * (1 - soft((z + 58) / 92));
export class Matins {
  constructor(ctx, lamps) {
    this.ctx = ctx; this.lamps = lamps; const P = (this.platform = ctx.convoy.get('tower')); this.root = new Group(); this.root.name = 'matins:line'; this.root.visible = false; this.node = new Group(); this.node.name = 'matins'; this.node.visible = false; this.root.add(this.node); ctx.scene?.add(this.root); this.state = 'hidden'; this.s = 0; this.v = 0; this.sink = 0; this.fx = []; this.smokes = []; this.spin = []; for (const m of ['convoy/matins', 'convoy/mainline']) ctx.assets.loadModel(m);
    const at = (n, d) => { const m = P?.markers.get(n); return m ? P.toWorld(m.pos.clone()) : new Vector3(...d); }; this.home = at('matins_home', [34, 0, -120]); this.fork = at('matins_points', [34, 0, 44]); this.drag = at('sand_drag', [52, 0, 154]); /** Arc length is measured along the line from home; the middle of the engine is what moves. */ this.sFork = this.fork.z - this.home.z; this.sEnd = this.sFork + SAND + PLOUGH - NOSE; this.toDrag = false; const self = this;
    this.api = { show: (on = true) => self.show(on), depart: (t) => self.depart(t), derail: (t) => self.derail(t), get state() { return self.state; }, node: this.node, /** World position of the buffer beam. */ get nose() { return self._at(self.s + NOSE, new Vector3()); } };
    ctx.events.on('convoy:train', ({ train }) => { if (train !== 3) this.show(false); this.root.visible = train === 3; });
  }
  build() {
    const { ctx } = this, line = ctx.assets.scene('convoy/mainline'), eng = ctx.assets.scene('convoy/matins'); this.complete = !!(line && eng);
    if (line) { palettize(line); this.lineMeshes = mergeStatic(line).meshes; for (const m of this.lineMeshes) m.castShadow = false; this.root.add(line); }
    if (eng) {
      const wheels = [], P = { object3D: this.node, matrix: this.node.matrixWorld }; eng.updateMatrixWorld(true); eng.traverse((o) => { if (/^WHEEL_/.test(o.name) && !o.isMesh && !/__mesh/.test(o.name)) wheels.push(o); else if (/^LIGHT_/.test(o.name)) this.lamps?.add({ platform: P, node: o, moving: false, ...o.userData, name: o.name.slice(6) }); else if (/^EMIT_smoke/.test(o.name)) this.smokes.push(o); });
      palettize(eng); const g = new Group(); g.name = 'wheels'; eng.add(g); g.updateMatrixWorld(true); for (const w of wheels) { g.attach(w); this.spin.push({ o: w, r: w.userData.radius ?? 0.9 }); } const skinned = wheels.length ? toSkinned(g, { radius: 26 }).skinned : []; for (const m of skinned) m.castShadow = false; this.engMeshes = [...mergeStatic(eng, { skip: (o) => o === g }).meshes, ...skinned]; this.eng = eng; this.node.add(eng);
    } else { const o = new Object3D(); this.node.add(o); }
    this._pose();
  }
  /** Nobody comes nearer than 13 m on foot: the engine and its road are never drawn in full, from the yard in a coarse version, and one bare mesh throws the shadow. */
  async buildLods(background = true) {
    for (const [meshes, cast] of [[this.engMeshes, true], [this.lineMeshes, false]]) { if (!meshes?.length) continue; const r = await simplify({ meshes: meshes.map((m) => plain(m.geometry, cast && m.castShadow && !m.material.transparent, m.material.transparent)), link: null, shadowError: 0.1 }, background); meshes.forEach((m, i) => { const l = r.levels[i]; if (l) { const b = m.boundingSphere, keep = !!m.material.userData.keepMasks, g = m.geometry; m.geometry = withIndex(g, l[1], keep); if (cast) (this.levels ??= []).push([m, withIndex(g, l[0], keep), m.geometry]); if (b) m.boundingSphere = b; } }); if (r.shadow) { for (const m of meshes) m.castShadow = false; this.eng.add(shadowCaster(bare(r.shadow))); } }
  }
  /** World point at arc length s: straight on, or through the turnout into the drag. */
  _at(s, out) { const d = s - this.sFork, w = this.drag.x - this.fork.x; out.set(this.home.x + HALF_GAP, 0, this.home.z + s); if (this.toDrag && d > 0) { const k = clamp01(d / CURVE); out.x += w * k * k * (3 - 2 * k); } out.y = bank(out.z); return out; }
  _pose() {
    const f = this._at(this.s + BOGIES / 2, _f), r = this._at(this.s - BOGIES / 2, _r), t = this.ctx.time?.now ?? 0, k = this.sink, rough = Math.min(1, this.v / 14) * (1 + k * 5) * (k < 1 ? 1 : 0); this.node.position.addVectors(f, r).multiplyScalar(0.5); this.node.position.y += -0.55 * k + noise1(t * 7, 3) * 0.05 * rough; this.node.rotation.set(Math.atan2(f.y - r.y, BOGIES) - 0.035 * k + noise1(t * 3.1, 8) * 0.006 * rough, Math.atan2(r.x - f.x, r.z - f.z), HEEL * k + noise1(t * 2.3, 5) * 0.012 * rough, 'YXZ');
  }
  show(on = true) { this.node.visible = !!on; this.root.visible = this.root.visible || !!on; if (!on) { this._stop(); this.state = 'hidden'; return; } if (this.state === 'hidden') { this.state = 'standing'; this.s = this.v = this.sink = 0; this.toDrag = false; this.run = null; this._pose(); this._smoke(0.7); } }
  /** Draw out towards +Z, slowly. It takes `seconds` to come up to the turnout and waits there. */
  depart(seconds = 90) { if (this.state === 'hidden') this.show(true); if (this.state !== 'standing') return 0; this.state = 'departing'; this.run = { kind: 'depart', t: 0, T: Math.max(4, seconds), a: this.s, b: this.sFork - NOSE - 14 }; this._smoke(1.6); this.ctx.events.emit('matins:depart', { pos: this._at(this.s, new Vector3()) }); return seconds; }
  /** The road is set for the sand drag. It takes the turnout, ploughs in, heels over and stops. `matins:derail` is sent (and the state changes) when the buffer beam meets the sand. Returns the seconds until it lies still. */
  derail(seconds = 11) { if (this.state === 'derailed' || this.run?.kind === 'derail') return 0; if (this.state === 'hidden') this.show(true); this.toDrag = true; this.state = 'departing'; const a = Math.max(this.s, this.sFork - NOSE - 34), sand = this.sFork + SAND - NOSE, A = sand - a, B = this.sEnd - sand, v = (A + 2 * B) / seconds; this.s = a; this.run = { kind: 'derail', t: 0, T: seconds, a, sand, v, t1: A / v, B }; this._smoke(2); return seconds; }
  _smoke(k) { this._stop(); if (this.ctx.headless && !this.ctx.fx?.spawn) return; for (const n of this.smokes) this.fx.push(this.ctx.fx?.spawn?.('smoke_column', { node: n, scale: (n.userData.scale ?? 1) * k, dir: new Vector3(0, 1, 0) })); }
  _stop() { for (const f of this.fx) f?.stop?.(); this.fx.length = 0; }
  update(dt) {
    if (this.levels && this.node.visible) { const near = this.ctx.camera.position.distanceTo(this.node.position) < 58; if (near !== this.near) { this.near = near; for (const [m, a, b] of this.levels) m.geometry = near ? a : b; } }
    if (dt <= 0 || !this.run) return; const R = this.run, s0 = this.s; R.t += dt;
    if (R.kind === 'depart') { const k = clamp01(R.t / R.T); this.s = R.a + (R.b - R.a) * (k * k * (1.9 - 0.9 * k)); if (k >= 1) this.run = null; }
    else if (R.t < R.t1) this.s = R.a + R.v * R.t;
    else {
      if (this.state !== 'derailed') { this.state = 'derailed'; const pos = this._at(R.sand + NOSE, new Vector3()); pos.y = 1.2; this.ctx.events.emit('matins:derail', { pos, dir: new Vector3(0, 0, 1) }); this.ctx.cameraRig?.shake?.(0.8, { pos, radius: 160 }); }
      const k = clamp01((R.t - R.t1) / (R.T - R.t1)); this.s = R.sand + R.B * (1 - (1 - k) ** 2); this.sink = ease.outCubic ? ease.outCubic(k) : 1 - (1 - k) ** 3; if (k >= 1) { this.run = null; this._smoke(0.9); }
    }
    this.v = this.run ? (this.s - s0) / dt : 0; for (const w of this.spin) w.o.rotation.x -= Math.min((this.s - s0) / w.r, 0.35); this._pose();
  }
  reset() { this._stop(); this.run = null; this.state = 'hidden'; this.node.visible = false; this.root.visible = this.ctx.convoy.train === 3; this.s = this.v = this.sink = 0; this.toDrag = false; this._pose(); }
}
const _f = new Vector3(), _r = new Vector3();
