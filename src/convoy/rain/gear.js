// What is lead, iron, brass and granite in the hazards of the minster, as far as one sees it: the two kinds of plate and their lamps, the gargoyles with their pipes, the awnings that run out and roll up, the bells and the saints, the rain dial, the penny balance on the altar. It reads what the hazards do; nothing here is solid.
// One rig of rigid joints a section, so a few draws each. Model: convoy/stones_gear.glb (tools/blender/stones/gear.py); without it there are only amber shapes on the plates. The stones are ../stoneart.js's, the water that falls is src/fx's.
import { BoxGeometry, CylinderGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, Object3D, Sphere, Vector3 } from 'three';
import { DEG, approach, clamp01, damp, noise1, smoothstep } from '../../core/math.js'; import { toSkinned } from '../../core/geometry.js'; import { Lamps } from '../lamps.js'; import { palettize } from '../palette.js'; import './mat.js';
const MODEL = 'convoy/stones_gear', GONE = 1e-4, _m = new Matrix4(), _a = new Vector3(), _b = new Vector3();
/** Joints that turn about a point of their own (gear.py). */ const PIVOT = { jaw: [0, 0.2, -0.02], awning_crank: [0.43, 0, -0.05] }, /** And where on the dial and on the balance these two have theirs. */ NEEDLE = [0, -0.16, -0.055], LEVER = [0.34, -0.02, 0.1];
/** Metres of cloth in one strip; seconds to roll up; links of chain a section has to winch with, a metre each. */ const STRIP = 0.95, ROLL = 0.9, CHAIN = 16;
/** Where each awning has its roller (`from`: the side of its box) and what holds it: `rails` that stay, or run out with the cloth; the pieces between points [x, y, z] of the section. */
const HOLD = {
  a_way: { from: 'x1', rails: true, beams: [['mast', [8.6, 2.7, -2.6], [8.6, 5.5, -2.6]], ['mast', [8.6, 2.7, -11.4], [8.6, 5.5, -11.4]], ['arm', [8.6, 4.12, -2.6], [7.6, 4.12, -3.2]], ['arm', [8.6, 4.12, -11.4], [7.6, 4.12, -10.8]], ['stay', [8.6, 5.45, -2.6], [4, 4.14, -3.2]], ['stay', [8.6, 5.45, -11.4], [4, 4.14, -10.8]]] },
  a_yard: { from: 'z1', rails: true, beams: [['mast', [6, 2.7, -20.6], [6, 6, -20.6]], ['arm', [6, 4.12, -20.6], [13.6, 4.12, -21.6]], ['arm', [6, 4.12, -20.6], [7, 4.12, -21.6]], ['stay', [6, 5.95, -20.6], [13.6, 4.16, -21.6]], ['stay', [6, 5.95, -20.6], [7, 4.14, -26.4]], ['stay', [6, 5.95, -20.6], [13.6, 4.14, -26.4]]] },
  a_n3: { from: 'z1', rails: true, beams: [-7.5, 7.5].flatMap((x) => [7.6, 4, 0.6].map((z) => ['mast', [x, 6.1, z], [x, 6.7, z]])) }, a_n5: { from: 'z1', rails: true, beams: [-7.5, 7.5].flatMap((x) => [-8.6, -12, -15.6].map((z) => ['mast', [x, 6.1, z], [x, 6.7, z]])) },
  a_h1: { from: 'z1', rails: true, beams: [-10, 2].flatMap((x) => [['arm', [x, 7.36, 1], [x, 7.36, -16.6]]]) },
  a_x1: { from: 'x0', beams: [7, 19].flatMap((z) => [['arm', [-27.4, 9.1, z], [-17, 9.1, z]], ['stay', [-27.4, 12, z], [-17.6, 9.2, z]]]) }, a_x2: { from: 'x1', beams: [7, 19].flatMap((z) => [['arm', [27.4, 9.1, z], [17, 9.1, z]], ['stay', [27.4, 12, z], [17.6, 9.2, z]]]) },
  a_x3: { from: 'x0', beams: [-15, -3].flatMap((z) => [['arm', [-27.4, 9.1, z], [-17, 9.1, z]], ['stay', [-27.4, 12, z], [-17.6, 9.2, z]]]) }, a_x4: { from: 'x1', beams: [-15, -3].flatMap((z) => [['arm', [27.4, 9.1, z], [17, 9.1, z]], ['stay', [27.4, 12, z], [17.6, 9.2, z]]]) },
};

export class Gear {
  static load(ctx) { ctx.assets?.loadModel?.(MODEL); }
  constructor(ctx, rain) {
    this.ctx = ctx; this.rain = rain; this.t = 0; this.plates = []; this.beasts = []; this.cloths = []; this.weights = []; this.chains = new Map(); this.dial = null; this.scale = null; this.kit = this._kit(); if (!this.kit && ctx.headless) return;
    /** Their own glare: the convoy's list is closed before this is built. */ this.lamps = new Lamps(ctx); for (const P of rain.place.Ps) this._section(P); this.lamps.build(); this.lamps.mesh.name = 'rainGlare';
    const kick = (e) => { for (const p of this.plates) if (p.t.panel === e.panel && p.P.id === e.platform) p.kick = 1; }; ctx.events.on('spout:ping', kick); ctx.events.on('awning:ping', kick); this.reset();
  }
  /** Every part of the model: name -> [mesh, matrix]. */
  _kit() { const s = this.ctx.assets?.instance?.(MODEL); if (!s) return null; const kit = new Map(); s.updateMatrixWorld(true); for (const c of s.children) { const list = []; c.traverse((o) => { if (o.isMesh) list.push([o, o.matrixWorld.clone()]); }); kit.set(c.name, list); } return kit; }

  _section(P) {
    const { rain, kit } = this, root = new Group(); root.name = `rain_gear_${P.id}`; const mine = (l) => l.filter((q) => q.P === P);
    /** One part of the kit on a joint of its own. size: stretched along its axes. fixed: it never moves, so it shares a joint with all the others that do not. */
    const put = (name, at, ry = 0, { parent = root, size = [1, 1, 1], fixed = false } = {}) => { const j = new Group(), v = PIVOT[name] ?? [0, 0, 0]; j.name = fixed ? `${name}__mesh` : name; j.position.set(...at); j.rotation.order = 'YXZ'; j.rotation.y = ry; j.scale.set(...size); for (const [o, m] of kit?.get(name) ?? []) { const c = new Mesh(o.geometry, o.material); c.applyMatrix4(_m.makeTranslation(-v[0], -v[1], -v[2]).multiply(m)); j.add(c); } parent.add(j); return j; };
    const still = (name, at, ry, o) => put(name, at, ry, { ...o, fixed: true });
    /** A bar from a to b. */ const beam = (name, a, b) => { _a.set(...a); _b.set(...b); const L = _a.distanceTo(_b); if (name === 'mast') return still(name, a, 0, { size: [1, L, 1] }); const j = still(name, a, 0, { size: [1, 1, L] }); j.rotation.set(-Math.asin((_b.y - _a.y) / L), Math.atan2(_b.x - _a.x, _b.z - _a.z), 0, 'YXZ'); return j; };
    for (const g of mine(rain.spouts.list)) { for (const t of g.panels) this._plate(P, t, 'spout', put, root); if (kit) this._gargoyle(P, g, put, still, beam); }
    for (const a of mine(rain.awnings.list)) { for (const t of a.panels) this._plate(P, t, 'awning', put, root); if (kit) this._awning(a, put, still, beam, root); }
    if (!kit) { P.object3D.add(root); return; }
    let saints = 0; for (const l of mine(rain.loads.list)) { const bell = l.def.what === 'bell', [w, h] = l.def.size, k = bell ? w / 2.2 : w / 1.5; this.weights.push({ l, bell, j: put(bell ? 'bell' : `saint_${(saints++ % 2) + 1}`, l.def.at, bell ? 0.4 * saints : l.def.at[2] < l.s.def.box[2] + (l.s.def.box[5] - l.s.def.box[2]) / 2 ? 0 : Math.PI, { size: [k, bell ? k : h / 2.4, k] }), y: l.def.at[1], v: 0, tilt: 0, turn: 0, swing: 0, sv: 0 }); }
    if (mine(rain.loads.list).length) this.chains.set(P, Array.from({ length: CHAIN }, () => put('chain', [0, 0, 0])));
    const d = P.markersOf('dial')[0]; if (d) { const f = [-Math.sin(d.ry), -Math.cos(d.ry)], at = [d.pos.x - f[0] * 0.06, d.pos.y, d.pos.z - f[1] * 0.06], v = NEEDLE; still('dial', at, d.ry); this.dial = { n: put('needle', [at[0] + f[0] * -v[2], at[1] + v[1], at[2] + f[1] * -v[2]], d.ry), at: 1 }; }
    const s = P.markersOf('dish')[0]; if (s) { const at = s.pos.toArray(), v = LEVER, c = Math.cos(s.ry), n = Math.sin(s.ry); still('dish_stand', at, s.ry); this.scale = { dish: put('dish', at, s.ry), penny: put('penny', at, s.ry), lever: put('lever', [at[0] + c * v[0] + n * v[2], at[1] + v[1], at[2] - n * v[0] + c * v[2]], s.ry), y: at[1] + 0.056 /* over its board */ }; }
    palettize(root); const { skinned } = toSkinned(root, { radius: 1 }); for (const m of skinned) { m.boundingSphere = new Sphere(new Vector3(0, 8, 0), Math.hypot(P.def.size[0], P.def.size[2]) / 2 + 6); if (/glow/.test(m.material.name)) m.castShadow = false; } P.object3D.add(root);
  }

  // ── plates
  _plate(P, t, kind, put, root) {
    const { pos, ry } = t.marker, at = pos.toArray(), e = { P, t, kind, kick: 0, at: pos.clone(), ry, joints: [], turn: 0 }; for (const k of ['frame', 'lit', 'dark']) e.joints.push((e[k] = put(`${kind}_${k}`, at, ry)));
    if (kind === 'spout') e.joints.push((e.part = put('spout_vane', at, ry))); else { const v = PIVOT.awning_crank; e.part = put('awning_crank', [at[0] + Math.cos(ry) * v[0] + Math.sin(ry) * v[2], at[1] + v[1], at[2] - Math.sin(ry) * v[0] + Math.cos(ry) * v[2]], ry); }
    const n = new Object3D(); n.position.set(at[0] - Math.sin(ry) * 0.16, at[1], at[2] - Math.cos(ry) * 0.16); n.rotation.y = ry; n.updateMatrixWorld(true); e.lamp = this.lamps.add({ platform: P, node: n, name: `plate_${kind}`, color: 'amber', intensity: 0.5, size: 0.8, facing: true }); this.plates.push(e);
    if (!this.kit) { const g = kind === 'spout' ? new CylinderGeometry(0.3, 0.3, 0.06, 24).rotateX(Math.PI / 2) : new BoxGeometry(0.52, 0.52, 0.08), b = new Mesh(g, new MeshStandardMaterial({ color: 0x553300, emissive: 0xffa020 })); b.position.copy(pos); b.rotation.y = ry; root.add(b); e.box = b; }
  }
  lit(e) { return e.kind === 'spout' ? this.rain.spouts.lit(e.t.of) : this.rain.awnings.api.lit(e.t.of); }

  // ── gargoyles
  /** It looks at its plate, and its water comes to it down a pipe from the roof, or along the beam it sits at. */
  _gargoyle(P, g, put, still, beam) {
    const [x, y, z] = g.def.at, p = g.panels[0].marker.pos, ry = Math.hypot(p.x - x, p.z - z) > 0.6 ? Math.atan2(x - p.x, z - p.z) : Math.PI; still('gargoyle', [x, y, z], ry); const v = PIVOT.jaw; this.beasts.push({ g, j: put('jaw', [x + Math.sin(ry) * v[2], y + v[1], z + Math.cos(ry) * v[2]], ry), k: 0 });
    let top = Infinity, side = null; for (const c of P.colliders) { if (c.tags.includes('dynamic') || c.kind === 'spout') continue; const { min, max } = c.aabb; if (x >= min.x - 0.01 && x <= max.x + 0.01 && z >= min.z - 0.01 && z <= max.z + 0.01 && min.y > y + 0.5) top = Math.min(top, min.y); if (c.kind === 'beam' && min.y < y + 0.7 && max.y > y + 0.3 && z > min.z && z < max.z && (Math.abs(min.x - x) < 0.6 || Math.abs(max.x - x) < 0.6)) side = min.x > x ? min.x : max.x; }
    if (side !== null) { const L = Math.abs(side - x) + 0.1, j = still('pipe', [x, y + 0.42, z], 0, { size: [1, L, 1] }); j.rotation.set(0, 0, side > x ? -Math.PI / 2 : Math.PI / 2); return; }
    if (top === Infinity || top > y + 3) for (const r of P.def.roofs) for (const h of r.holes) if (x > h[0] && x < h[2] && z > h[1] && z < h[3]) { top = r.y - 0.07; for (const s of [-0.16, 0.16]) beam('arm', [x + s, r.y, h[1] - 0.3], [x + s, r.y, h[3] + 0.3]); }
    if (top < Infinity && top - y > 0.7) { still('pipe', [x, y + 0.6, z], 0, { size: [1, top - y - 0.6, 1] }); still('collar', [x, top, z]); }
  }

  // ── awnings
  /** On a group in the middle of its roller: +z in here is the way it runs out, y 0 the top of the cloth. */
  _awning(a, put, still, beam, root) {
    const [x0, z0, x1, z1] = a.def.box, H = HOLD[a.id] ?? { from: 'z1', beams: [] }, alongX = H.from[0] === 'z', W = alongX ? x1 - x0 : z1 - z0, L = alongX ? z1 - z0 : x1 - x0, dir = H.from[1] === '1' ? -1 : 1, g = new Group(); g.name = `awning_${a.id}`;
    g.position.set(alongX ? (x0 + x1) / 2 : dir < 0 ? x1 : x0, a.def.y + 0.11, alongX ? (dir < 0 ? z1 : z0) : (z0 + z1) / 2); g.rotation.y = alongX ? (dir < 0 ? Math.PI : 0) : dir < 0 ? -Math.PI / 2 : Math.PI / 2; root.add(g); const o = { parent: g }, n = Math.max(2, Math.round(L / STRIP)), step = L / n;
    const c = { a, g, L, n, step, W, k: 0, was: 'in', fall: -1, roller: put('roller', [0, 0.02, -0.1], 0, { ...o, size: [W, 1, 1] }), bar: put('bar', [0, 0, 0], 0, { ...o, size: [W, 1, 1] }), strips: Array.from({ length: n }, () => put('strip', [0, 0, 0], 0, { ...o, size: [W - 0.1, 1, step] })), rails: [] };
    for (const s of [-1, 1]) { still('roller_end', [(s * W) / 2, 0.02, -0.1], 0, { ...o, size: [s, 1, 1] }); const j = (H.rails ? still : put)('rail', [s * (W / 2 + 0.02), -0.02, 0], 0, { ...o, size: [1, 1, L] }); if (!H.rails) c.rails.push(j); }
    for (const [name, p, q] of H.beams) beam(name, p, q); this.cloths.push(c);
  }
  _cloth(c, dt) {
    const { a } = c; if (a.state !== c.was) { if (a.torn && a.state === 'spent') c.fall = 0; c.was = a.state; } const to = a.state === 'out' ? 1 : a.state === 'warn' ? smoothstep(0, 1, 1 - a.t / Math.max(a.span, 1e-3)) : 0;
    if (c.fall >= 0) { c.fall += dt; c.k = 0; if (c.fall > 1.1 || a.state === 'in') c.fall = -1; } else c.k = to >= c.k ? to : dt > 0 ? approach(c.k, to, dt / ROLL) : to;
    const front = c.k * c.L, wet = this.rain.spouts.list.some((g) => g.state === 'running' && g.P === a.P && g.def.at[1] > a.def.y && inBox(a.def.box, g.def.ring)) ? 1 : 0; c.beat = damp(c.beat ?? 0, wet, 6, dt);
    for (let i = 0; i < c.n; i++) {
      const j = c.strips[i], z = front - (i + 1) * c.step; if (c.fall >= 0) { const u = Math.max(0, c.fall - 0.05 * i), s = i % 2 ? 1 : -1; j.position.set(0, -4.9 * u * u, c.L - (i + 1) * c.step); j.rotation.set(u * 2.6 * s, 0, u * 0.5 * s); j.scale.set(c.W - 0.1, 1, c.step * (u > 0.9 ? GONE : 1)); continue; }
      const seen = clamp01((z + c.step) / c.step); j.position.set(0, seen > 0 ? (0.006 + 0.05 * c.beat) * noise1(this.t * (2 + 9 * c.beat), i * 3.7) * c.k : 0, Math.max(0, z)); j.rotation.set(0, 0, 0); j.scale.set(c.W - 0.1, seen > 0 ? 1 : GONE, seen > 0 ? c.step * seen : GONE);
    }
    c.bar.position.z = front + 0.05; for (const r of c.rails) r.scale.z = Math.max(0.06, front + 0.1); c.roller.rotation.x = -front / 0.12;
  }

  // ── bells and saints
  _weight(w, dt) {
    const { l, j } = w, home = l.def.at[1], y = l.collider.center.y; let lift = false;
    if (l.state === 'hung' && dt > 0 && w.y < home - 0.01) { lift = true; w.v = Math.min(5, w.v + 4 * dt); const slow = Math.min(1, (home - w.y) / 0.8 + 0.12); w.y = Math.min(home, w.y + w.v * slow * dt); if (w.y >= home) { w.v = 0; w.sv += 0.3; } } else { if (l.state === 'down' && w.was === 'falling') { w.v = 0; w.sv = 1.6; w.hop = 0; } if (l.state !== 'hung') w.v = 0; w.y = y; }
    w.was = l.state; w.hop = Math.min(1, (w.hop ?? 1) + dt * 3.2); const down = l.state === 'down', creak = l.state === 'warn' ? 1 - l.t / 0.6 : 0, rest = down ? (w.bell ? 0.10 : 0.05) : l.state === 'falling' ? 0.07 : lift ? 0.03 : creak * 0.05; w.tilt = damp(w.tilt, rest, l.state === 'falling' ? 4 : 9, dt);
    /* it rings itself out */ w.sv += -(down ? 260 : 9) * w.swing * dt; w.sv *= Math.exp(-(down ? 7 : 0.8) * dt); w.swing += w.sv * dt; const shake = creak * 0.012 * Math.sin(this.t * 71);
    j.position.set(l.def.at[0] + shake, w.y + (down ? 0.16 * Math.sin(Math.PI * w.hop) * (1 - w.hop) : 0), l.def.at[2] + shake * 0.7); j.rotation.x = w.tilt + w.swing * 0.12 + (w.bell && l.state === 'hung' && !lift ? 0.008 * Math.sin(this.t * 1.3 + l.def.at[0]) : 0); j.rotation.z = w.tilt * 0.6 + shake; return lift;
  }
  /** One chain a section: it is with whatever goes up. */
  _chain(P, links, w) { for (let i = 0; i < links.length; i++) { const c = links[i], y = w ? w.y + w.l.def.size[1] / 2 + 0.2 + i : 0, on = w && y < w.l.def.at[1] + w.l.def.size[1] / 2 + 0.9; c.scale.setScalar(on ? 1 : GONE); if (on) c.position.set(w.l.def.at[0], y, w.l.def.at[2]); } }

  update(dt) {
    if (!this.lamps) return; this.t += dt; this.lamps.mesh.visible = true; const { t, rain } = this;
    for (const e of this.plates) {
      const o = e.t.of, lit = o.state === 'warn' ? Math.sin(t * 60) > -0.2 : this.lit(e); e.kick = Math.max(0, e.kick - dt * 4); const back = 0.03 * e.kick * e.kick + (o.state === 'warn' ? 0.004 * noise1(t * 50, e.at.x) : 0); for (const j of e.joints) { j.position.x = e.at.x + Math.sin(e.ry) * back; j.position.z = e.at.z + Math.cos(e.ry) * back; }
      const open = o.state === 'warn' || o.state === 'running' || o.state === 'out'; e.turn = approach(e.turn, open ? 1 : 0, dt / (open ? 0.3 : 0.8)); e.part.rotation.z = -smoothstep(0, 1, e.turn) * (e.kind === 'spout' ? Math.PI / 4 : Math.PI * 4);
      e.lit.scale.setScalar(lit ? 1 : GONE); e.dark.scale.setScalar(lit ? GONE : 1); e.lamp.on = lit; if (e.kick > 0.7 && lit) e.lamp.boost = 0.5; if (e.box) e.box.material.emissiveIntensity = lit ? 1 : 0;
    }
    for (const b of this.beasts) { const { state } = b.g; b.k = approach(b.k, state === 'running' ? 1 : state === 'warn' ? 0.35 : rain.dial.api.active ? 0.15 : 0, dt / (state === 'running' ? 0.12 : 0.5)); b.j.rotation.x = -0.75 * b.k + (state === 'running' ? 0.03 * noise1(t * 30, b.g.def.at[0]) : state === 'warn' ? 0.05 * noise1(t * 44, 2) : 0); }
    for (const c of this.cloths) this._cloth(c, dt); const up = new Map(); for (const w of this.weights) if (this._weight(w, dt)) up.set(w.l.P, w); for (const [P, links] of this.chains) this._chain(P, links, up.get(P));
    if (this.dial) { const d = this.dial; d.at = dt > 0 ? damp(d.at, rain.dial.api.left, 3, dt) : rain.dial.api.left; d.n.rotation.z = (70 - 140 * clamp01(d.at + 0.004 * noise1(t * 5, 4))) * DEG; }
    if (this.scale) { const s = this.scale, p = rain.altar.done ? rain.altar.t : -1, fall = p < 0 ? 0 : Math.max(0, 0.3 - 4.9 * p * p), sink = 0.045 * smoothstep(0.3, 1, p); s.penny.scale.setScalar(p < 0 ? GONE : 1); s.dish.position.y = s.y - sink; s.penny.position.y = s.y - (fall > 0 ? 0 : sink) + fall - 0.006; s.penny.rotation.x = fall * 21; s.lever.rotation.x = -1.1 * smoothstep(0.9, 1.25, p); }
    this.lamps.update(dt);
  }
  hide() { if (this.lamps) this.lamps.mesh.visible = false; }
  reset() {
    if (!this.lamps) return; for (const e of this.plates) e.kick = e.turn = 0; for (const b of this.beasts) b.k = 0; for (const c of this.cloths) { c.k = 0; c.fall = -1; c.was = 'in'; } for (const w of this.weights) { w.y = w.l.def.at[1]; w.v = w.tilt = w.swing = w.sv = 0; w.hop = 1; w.was = 'hung'; } this.lamps.reset(); this.update(0); if (!this.rain.place.on) this.hide();
  }
}
const inBox = ([x0, z0, x1, z1], [x, z]) => x > x0 - 0.5 && x < x1 + 0.5 && z > z0 - 0.5 && z < z1 + 0.5;
