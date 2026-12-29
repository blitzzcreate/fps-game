// What moves in the locks as far as one sees it: the leaves swinging, the paddle gear with its racks, the amber plates and their lamps, the capstan with the chain of the sea gate, the three back-pumps, the dials. It reads what the hazards do; nothing here is solid.
// One rig of rigid joints a section, so three draws each. Model: convoy/lock_parts.glb (tools/blender/lock/parts.py); without it plain boxes stand in. The lamps shine on it live (src/render/canal.js), as on robots and barges.
import './mat.js';
import { BufferAttribute, BufferGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, Sphere, SphereGeometry, Vector3 } from 'three';
import { TAU, approach, clamp, clamp01, damp, ease, noise1 } from '../../core/math.js'; import { toSkinned } from '../../core/geometry.js'; import { LOCK } from '../../world/layout.js'; import { blockoutMesh } from '../blockout.js'; import { palettize } from '../palette.js'; import { wetMaterial } from './surface.js';
const MODEL = 'convoy/lock_parts', DEG = Math.PI / 180, _m = new Matrix4(), _o = new Object3D(), GONE = 1e-4;
/** Joints that do not turn about the origin of their model (parts.py). */ const PIVOT = { gear_wheel: [0, 1.02, 0], gear_pawl: [0.29, 1.32, -0.18] }, PITCH = 0.2 /* m from link to link */;
/** Leaves, by the width of the gateway and its height. */ const LEAF = [['leaf_sea', 14, 5], ['sluice', 5, 3], ['leaf_w', 4.4, 5], ['leaf_a', 4.4, 3.8], ['leaf_c', 4, 3]];
const LIFT = 0.42 /* m a rack goes up */, WIDE = 87 * DEG, DROPS = 26 /* a pump */;

export class Gear {
  static load(ctx) { ctx.assets?.loadModel?.(MODEL); }
  constructor(ctx, water) {
    this.ctx = ctx; this.water = water; this.t = 0; this.rigs = []; this.leaves = []; this.gears = []; this.plates = []; this.pumps = []; this.dials = []; this.boxes = []; this.spin = 0; this.run = 0; this.damp = 0; this.kit = this._kit(); this.capstan = null;
    if (!this.kit && ctx.headless) return; for (const P of water.place.Ps) this._section(P); ctx.events.on('paddle:ping', (e) => { for (const p of this.plates) if (p.m.name === e.panel && p.P.id === e.platform) p.kick = 1; }); this.update(0);
  }
  /** Every part of the model: name -> [mesh, matrix]. */
  _kit() { const s = this.ctx.assets?.instance?.(MODEL); if (!s) return null; const kit = new Map(); s.updateMatrixWorld(true); for (const c of s.children) { const list = []; c.traverse((o) => { if (o.isMesh) list.push([o, o.matrixWorld.clone()]); }); kit.set(c.name, list); } return kit; }

  _section(P) {
    const root = new Group(), { kit, water } = this; root.name = `locks_${P.id}`; const box = (c, more) => { const m = blockoutMesh(c); P.object3D.add(m); this.boxes.push({ m, ...more }); return m; };
    /** A joint with one part of the kit on it. flip: the mirror image. */ const put = (name, at, ry = 0, { flip = false, scale = 1, parent = root } = {}) => { const j = new Group(), v = PIVOT[name] ?? [0, 0, 0]; j.name = name; j.position.set(at[0], at[1], at[2]); j.rotation.y = ry; j.scale.setScalar(scale); for (const [o, m] of kit?.get(name) ?? []) { const c = new Mesh(o.geometry, o.material); _m.makeTranslation(-v[0], -v[1], -v[2]).multiply(m); if (flip) _m.premultiply(new Matrix4().makeScale(-1, 1, 1)); c.applyMatrix4(_m); j.add(c); } parent.add(j); return j; };
    const on = (name, at, ry) => { /* a joint that belongs to a thing standing at `at` and turned by ry */ const v = PIVOT[name] ?? [0, 0, 0], s = Math.sin(ry), c = Math.cos(ry), j = put(name, [at.x + v[0] * c + v[2] * s, at.y + v[1], at.z - v[0] * s + v[2] * c], ry); j.rotation.order = 'YXZ'; return j; };
    for (const l of water.leaves) if (l.P === P) {
      const [x0, z0, x1, z1] = l.box, w = x1 - x0, h = l.y1 - l.y0, z = (z0 + z1) / 2, [name] = LEAF.find(([, a, b]) => Math.abs(a - w) < 0.1 && Math.abs(b - h) < 0.1) ?? ['']; if (!kit?.has(name)) { box(l.c, { leaf: l }); continue; }
      const e = { l, k: 0, v: 0, sea: name === 'leaf_sea', wing: [], gate: l.def.gate ? water.gates.get(P.id, l.def.gate) : null, y: l.y0 }; if (name === 'sluice') e.up = put(name, [(x0 + x1) / 2, l.y0, z]); else e.wing.push(put(name, [x0, l.y0, z]), put(name, [x1, l.y0, z], 0, { flip: true })); this.leaves.push(e);
    }
    const plates = P.markersOf('plate').filter((m) => m.gate); for (const m of plates) {
      const g = water.gates.get(P.id, m.gate), at = m.pos, e = { P, m, g, kick: 0, lamp: null, frame: put('plate_frame', [at.x, at.y, at.z], m.ry), lit: put('plate_lit', [at.x, at.y, at.z], m.ry), dark: put('plate_dark', [at.x, at.y, at.z], m.ry) }, n = new Object3D(); n.position.set(at.x - Math.sin(m.ry) * 0.1, at.y, at.z - Math.cos(m.ry) * 0.1); n.rotation.y = m.ry; P.object3D.add(n); n.updateWorldMatrix(true, false);
      // The lamps list wants the place on the platform, not in the world.
      const parent = n.parent; n.removeFromParent(); n.updateMatrixWorld(true); e.lamp = this.ctx.convoyArt?.lamps?.add({ platform: P, node: n, name: 'plate', color: 'amber', intensity: 0.8, size: 1.3, facing: true }) ?? null; parent.add(n); this.plates.push(e);
      if (!kit) { const b = new Mesh(new SphereGeometry(0.28, 16, 10), new MeshStandardMaterial({ color: 0x553300, emissive: 0xffa020 })); n.add(b); e.box = b; }
    }
    for (const c of P.colliders) if (c.kind === 'paddlegear') {
      if (!kit) { if (!this._blocks(P)) box(c); continue; } const mine = plates.filter((m) => Math.hypot(m.pos.x - c.center.x, m.pos.z - c.center.z) < 0.8), ry = mine[0]?.ry ?? 0, at = { x: c.center.x, y: c.aabb.min.y, z: c.center.z }, g = mine[0] && water.gates.get(P.id, mine[0].gate); put('gear', [at.x, at.y, at.z], ry); this.gears.push({ g, k: 0, v: 0, y: at.y, rack: on('gear_rack', at, ry), wheel: on('gear_wheel', at, ry), pawl: on('gear_pawl', at, ry) });
    }
    const cap = P.markersOf('capstan')[0]; if (cap && kit) { const at = [cap.pos.x, cap.pos.y, cap.pos.z], a = new Vector3(at[0] - 0.42, at[1] + 0.42, at[2] - 0.1), b = new Vector3(7.45, at[1] + 0.15, -37.5), d = b.clone().sub(a), ry = Math.atan2(-d.x, -d.z), chain = put('chain', a.toArray(), ry); chain.rotation.order = 'YXZ'; chain.rotation.x = Math.atan2(d.y, Math.hypot(d.x, d.z)); d.normalize(); put('capstan', at); put('fairlead', [b.x, at[1], b.z], ry); this.capstan = { head: put('capstan_head', at), lit: put('capstan_lit', at), chain, a, d, turn: 0 }; }
    for (const m of P.markersOf('pump')) if (kit) { const at = [m.pos.x, m.pos.y, m.pos.z], j = put('pump', at, Math.PI); this.pumps.push({ P, at: m.pos, j, fly: put('pump_fly', at, Math.PI), rods: ['l', 'r'].map((s) => put(`pump_rod_${s}`, at, Math.PI)), pilot: put('pump_pilot', at, Math.PI), i: this.pumps.length }); }
    for (const [name, scale] of [['gauge_shaft', 1], ['gauge_d1', 0.55]]) { const m = kit && P.markers.get(name); if (!m) continue; const at = [m.pos.x + Math.sin(m.ry) * 0.02, m.pos.y, m.pos.z + Math.cos(m.ry) * 0.02]; put('dial', at, m.ry, { scale }); const n = put('needle', at, m.ry, { scale }); n.rotation.order = 'YXZ'; this.dials.push({ n, at: 0, pound: name === 'gauge_d1' ? water.pounds.get(P.id, 'd1') : null }); }
    if (!kit) return; if (this.pumps.some((p) => p.P === P)) this._sweat(P); palettize(root); const { skinned } = toSkinned(root, { radius: 1 }); for (const s of skinned) { s.boundingSphere = new Sphere(new Vector3(0, 6, 0), Math.hypot(P.def.size[0], P.def.size[2]) / 2 + 4); if (/glow/.test(s.material.name)) s.castShadow = false; } P.object3D.add(root); this.rigs.push(root);
  }
  /** Do the boxes of the section stand there already, because its own model is missing? */
  _blocks(P) { return !!P.object3D.getObjectByName('blockout'); }
  /** Water beading on the pipes of the pumps while they run: a film, and drops that creep, stop and run. */
  _sweat(P) {
    const mine = this.pumps.filter((p) => p.P === P), R = 0.408, H = 9.6, n = 18, pos = [], nor = [], uv = [], col = [], index = []; for (const p of mine) { const o = pos.length / 3; for (let j = 0; j <= 4; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, y = 3.1 + (H * j) / 4; pos.push(p.at.x + Math.cos(a) * R, p.at.y + y, p.at.z - 1.42 + Math.sin(a) * R); nor.push(Math.cos(a), 0, Math.sin(a)); uv.push(a * R * 2 + p.i * 7, y); col.push(1, 1, 1, 0.9 - 0.15 * j); if (i < n && j < 4) { const v = o + j * (n + 1) + i; index.push(v, v + n + 1, v + 1, v + 1, v + n + 1, v + n + 2); } } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 4)); g.setIndex(index); const film = new Mesh(g, (this.film = wetMaterial())), drops = new InstancedMesh(new SphereGeometry(0.008, 6, 5).scale(1, 2.4, 0.7), new MeshStandardMaterial({ name: 'M_drop', color: 0x5a6a6c, roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.6 }), mine.length * DROPS);
    drops.frustumCulled = false; film.visible = drops.visible = false; P.object3D.add(film, drops); this.sweat = { P, film, drops, list: mine.flatMap((p) => Array.from({ length: DROPS }, (_, i) => ({ p, a: Math.random() * TAU, t: Math.random() * 4, long: 2.4 + Math.random() * 4, top: 3.4 + Math.random() * 4.4, r: i }))) };
  }

  update(dt) {
    this.t += dt; const { t, water } = this;
    for (const b of this.boxes) if (b.leaf) b.m.visible = !b.leaf.isOpen;
    for (const e of this.leaves) {
      const open = +e.l.isOpen; if (dt > 0) { /* thrown open by the water behind it and against its stop; shut it goes evenly */ if (open) { e.v += ((1 - e.k) * (e.sea ? 14 : 26) - e.v * (e.sea ? 3.4 : 5)) * dt; e.k += e.v * dt; if (e.k > 1) { e.k = 1; e.v *= -0.22; } } else { e.v = 0; e.k = approach(e.k, 0, dt / (e.sea ? 1.6 : 0.9)); } }
      const g = e.gate, work = g && (g.state === 'warn' || g.state === 'running') ? 1 : 0, shiver = work * 0.006 * noise1(t * 21, e.y), k = open ? e.k : ease.inOutCubic(clamp01(e.k)); if (e.up) { e.up.position.y = e.y + 3 * k + Math.abs(shiver); continue; } const a = (WIDE * k + shiver) * (e.sea ? 1 : -1); e.wing[0].rotation.y = a; e.wing[1].rotation.y = -a;
    }
    for (const e of this.gears) {
      const s = e.g?.state, up = s === 'warn' || s === 'running'; const was = e.k; if (up) e.k = s === 'warn' ? Math.max(e.k, clamp01(1 - e.g.t / 0.4) * 0.9 + 0.1 * Math.abs(noise1(t * 31, 2))) : approach(e.k, 1, dt * 5); else if (e.k > 0) { e.v += 14 * dt; e.k -= e.v * dt; if (e.k <= 0) { e.k = 0; e.v = e.v > 0.8 ? -e.v * 0.3 : 0; if (e.v) e.k = 1e-3; } } if (up) e.v = 0;
      const rattle = s === 'warn' ? 0.012 * noise1(t * 43, 5) : s === 'running' ? 0.004 * noise1(t * 27, 5) : 0; e.rack.position.y = e.y + LIFT * e.k + rattle; e.wheel.rotation.x = -(LIFT * e.k) / 0.09; e.pawl.rotation.x = Math.abs(was - e.k) > 1e-4 ? -0.22 * Math.abs(Math.sin(e.wheel.rotation.x * 6)) : 0;
    }
    for (const e of this.plates) {
      const lit = water.gates.lit(e.g, e.m.name) && (e.g.state !== 'warn' || Math.sin(t * 60) > -0.2); e.kick = Math.max(0, e.kick - dt * 4); const k = e.kick * e.kick, back = 0.035 * k, s = Math.sin(e.m.ry), c = Math.cos(e.m.ry); for (const j of [e.frame, e.lit, e.dark]) { j.position.x = e.m.pos.x + s * back; j.position.z = e.m.pos.z + c * back; }
      e.lit.scale.setScalar(lit ? 1 : GONE); e.dark.scale.setScalar(lit ? GONE : 1); if (e.lamp) { e.lamp.on = lit; if (k > 0.5 && lit) e.lamp.boost = 0.6; } if (e.box) e.box.material.emissiveIntensity = lit ? 1 : 0;
    }
    const c = this.capstan; if (c) { const w = water.capstan, run = w.t > 0 ? Math.sin(Math.PI * clamp(1 - w.t / LOCK.capstan, 0.06, 0.94)) : 0; c.turn += run * 7 * dt; c.head.rotation.y = c.turn; c.lit.scale.setScalar(w.api.pulled ? GONE : 1); const out = (c.turn * 0.42) % PITCH; c.chain.position.copy(c.a).addScaledVector(c.d, out); c.chain.position.y += 0.01 * run * noise1(t * 24, 1); }
    this._pumps(dt); const P = water.pumps.api; for (const d of this.dials) { const v = d.pound ? 0.06 + (0.64 * (d.pound.level - d.pound.def.low)) / (d.pound.def.high - d.pound.def.low) : P.level; d.at = dt > 0 ? damp(d.at, v, 4, dt) : v; d.n.rotation.z = (270 * clamp01(d.at + (d.pound ? 0 : this.run * 0.006 * noise1(t * 9, 4))) - 135) * DEG; }
  }
  _pumps(dt) {
    if (!this.pumps.length) return; const on = +this.water.pumps.api.active, { t } = this; this.run = approach(this.run, on, dt / (on ? 2.5 : 4)); this.damp = approach(this.damp, on, dt / (on ? 5 : 14)); const k = this.run; this.spin = (this.spin + 8.5 * k * dt) % (TAU * 100);
    for (const p of this.pumps) { const s = this.spin + p.i * 2.1, a = k * k * 0.007, x = a * noise1(t * 26, p.i * 5), z = a * noise1(t * 24, p.i * 5 + 1), y = a * 0.7 * noise1(t * 31, p.i * 5 + 2); for (const j of [p.j, p.fly, p.pilot, ...p.rods]) j.position.set(p.at.x + x, p.at.y + y, p.at.z + z); p.j.rotation.z = a * 0.35 * noise1(t * 19, p.i * 5 + 3); p.fly.rotation.y = Math.PI + s; p.rods[0].position.y += 0.1 * Math.sin(s); p.rods[1].position.y -= 0.1 * Math.sin(s); p.pilot.scale.setScalar(k > 0.05 ? 1 : GONE); }
    const w = this.sweat; if (!w) return; const wet = this.damp; w.film.visible = w.drops.visible = wet > 0.01; if (!w.film.visible || !w.P.object3D.visible) return; this.film.opacity = 0.62 * wet; let i = 0; for (const d of w.list) { d.t += dt * (0.4 + 0.6 * k); if (d.t > d.long) { d.t = 0; d.a = Math.random() * TAU; } const u = d.t / d.long, y = d.top - (d.top - 3.0) * Math.max(0, u - 0.35) ** 2 * 2.3; _o.position.set(d.p.at.x + Math.cos(d.a) * 0.412, d.p.at.y + Math.max(3.0, y), d.p.at.z - 1.42 + Math.sin(d.a) * 0.412); _o.rotation.y = Math.PI / 2 - d.a; _o.scale.setScalar(wet * Math.min(1, u * 4) * (0.7 + (d.r % 5) * 0.16)); _o.updateMatrix(); w.drops.setMatrixAt(i++, _o.matrix); } w.drops.instanceMatrix.needsUpdate = true;
  }
  reset() { for (const e of this.leaves) { e.k = e.v = 0; } for (const e of this.gears) e.k = e.v = 0; for (const e of this.plates) e.kick = 0; if (this.capstan) this.capstan.turn = 0; this.run = this.damp = 0; for (const d of this.dials) d.at = 0; this.update(0); }
}
