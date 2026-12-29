// What is iron in the hazards of the ice works, as far as one sees it: the brine mains with their valves and the frost on them, the two kinds of plate and their lamps, the hoppers with doors, counterweight and the chain they go round on, the main stop valve, the cold dial, and the beat of the compressors in the floor (their flywheels are worksart.js's). It reads what the hazards do; nothing here is solid.
// One rig of rigid joints a section, so three draws each. Model: convoy/ice_parts.glb (tools/blender/ice/parts.py); without it the boxes of the colliders stand in, with amber shapes on them.
import { BoxGeometry, BufferAttribute, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, Sphere, SphereGeometry, Vector3 } from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, approach, clamp01, damp, ease, noise1 } from '../../core/math.js'; import { toSkinned } from '../../core/geometry.js'; import { HOPPER, ICE } from '../../world/layout.js'; import { blockoutMesh } from '../blockout.js'; import { Lamps } from '../lamps.js'; import { palettize } from '../palette.js'; import { along } from './hoppers.js'; import { frostMaterial } from './mat.js'; import { getMaterial } from '../../render/materials.js';
const MODEL = 'convoy/ice_parts', DEG = Math.PI / 180, GONE = 1e-4, _m = new Matrix4(), _q = new Quaternion(), _v = new Vector3(), _one = new Vector3(1, 1, 1), UP = new Vector3(0, 1, 0);
/** Joints that turn about a point of their own (parts.py). */ const PIVOT = { hand: [0, 1.7, 0], door_l: [-0.5, 0.1, 0], door_r: [0.5, 0.1, 0], weight: [0.98, 0.62, 0] };
/** Of the pipes in a main: height, radius over the lagging. */ const PIPES = [[0.64, 0.235, 12], [0.215, 0.148, 9]], PITCH = 0.25, TRACK = 2.3 /* m over the door */, SPIN = 5.2 /* rad/s: two beats a round */;
/** Thickness of the frost on a main: beside water, beside ice, just after the plate was hit. */ const THIN = 0.42, THICK = 0.56, WHITE = 0.84;
const kindOf = (c) => /* what this file draws instead of the plain box */ c.kind === 'header' || c.kind === 'hopper' || c.kind === 'ice' || c.kind === 'heap' || c.name === 'stop_wheel';

export class Gear {
  static load(ctx) { ctx.assets?.loadModel?.(MODEL); }
  constructor(ctx, ice) {
    this.ctx = ctx; this.ice = ice; this.t = 0; this.plates = []; this.hoppers = []; this.hands = []; this.chains = []; this.wheel = null; this.dial = null; this.run = this.spin = this.beat = 0; this.fronts = ice.colds.list.map(() => new Vector3(0, THIN, THIN)); this.pulse = ice.colds.list.map(() => 0);
    this.kit = this._kit(); if (!this.kit && ctx.headless) return; /** Their own glare: the convoy's list is closed before this is built. */ this.lamps = new Lamps(ctx); this.frost = frostMaterial(this.fronts); for (const P of ice.place.Ps) this._section(P); this.lamps.build(); this.lamps.mesh.name = 'iceGlare';
    const kick = (id) => (e) => { for (const p of this.plates) if (p.t.panel === e.panel && p.P.id === e.platform) { p.kick = 1; for (const h of this.hands) if (id === 'cold' && h.t === p.t) h.v = 14; } }; ctx.events.on('cold:ping', kick('cold')); ctx.events.on('hopper:ping', kick('salt')); this.update(0);
  }
  /** Every part of the model: name -> [mesh, matrix]. */
  _kit() { const s = this.ctx.assets?.instance?.(MODEL); if (!s) return null; const kit = new Map(); s.updateMatrixWorld(true); for (const c of s.children) { const list = []; c.traverse((o) => { if (o.isMesh) list.push([o, o.matrixWorld.clone()]); }); kit.set(c.name, list); } return kit; }

  _section(P) {
    const { ice, kit } = this, root = new Group(); root.name = `iceworks_${P.id}`; this._clear(P);
    /** One part of the kit on a joint of its own. stretch: along its z. fixed: it never moves, so it shares a joint with all the others that do not. */ const put = (name, at, ry = 0, { parent = root, stretch = 1, fixed = false } = {}) => { const j = new Group(), v = PIVOT[name] ?? [0, 0, 0]; j.name = fixed ? `${name}__mesh` : name; j.position.set(...at); j.rotation.y = ry; j.scale.z = stretch; for (const [o, m] of kit?.get(name) ?? []) { const c = new Mesh(o.geometry, o.material); c.applyMatrix4(_m.makeTranslation(-v[0], -v[1], -v[2]).multiply(m)); j.add(c); } parent.add(j); return j; };
    const still = (name, at, ry, o) => put(name, at, ry, { ...o, fixed: true }), hinge = (name, parent) => put(name, PIVOT[name], 0, { parent });
    if (kit) this._mains(P, still, put);
    for (const h of ice.hoppers.list) if (h.P === P) {
      const g = new Group(); g.name = `hang_${h.id}`; g.position.set(h.fall[0], h.def.y, h.fall[1]); root.add(g); const e = { h, g, k: 0, v: 0, jolt: 0, sway: 0, was: h.state }; this.hoppers.push(e); if (!kit) { const b = new Mesh(new BoxGeometry(1.9, 2, 1.9), PLAIN); b.position.y = 1; g.add(b); } else { put('hopper', [0, 0, 0], 0, { parent: g }); e.l = hinge('door_l', g); e.r = hinge('door_r', g); e.w = hinge('weight', g); if (h.def.rail) put('hanger', [0, 0, 0], 0, { parent: g }); }
      for (const t of h.panels) this._plate(P, t, 'salt', put, g, [t.marker.pos.x - h.fall[0], t.marker.pos.y - h.def.y, t.marker.pos.z - h.fall[1]]);
    }
    for (const c of ice.colds.list) if (c.P === P) for (const t of c.panels) this._plate(P, t, 'cold', put, root, t.marker.pos.toArray());
    const rail = P.def.hoppers.find((h) => h.rail); if (rail && kit) this._chain(P, rail, still, root);
    const w = P.markersOf('valve')[0]; if (w && kit) { const y = w.pos.y - 1.2, at = [w.pos.x, y, w.pos.z]; still('valve_body', at, w.ry); const j = put('valve_wheel', [w.pos.x - Math.sin(w.ry) * 0.68, w.pos.y, w.pos.z - Math.cos(w.ry) * 0.68], w.ry); j.rotation.order = 'YXZ'; this.wheel = j; }
    const d = P.markersOf('dial')[0]; if (d && kit) { const at = d.pos.toArray(); still('dial', at, d.ry); const n = put('needle', at, d.ry); n.rotation.order = 'YXZ'; this.dial = { n, at: 0 }; }
    if (!kit) { P.object3D.add(root); return; } palettize(root); const { skinned } = toSkinned(root, { radius: 1 }); for (const s of skinned) { s.boundingSphere = new Sphere(new Vector3(0, 6, 0), Math.hypot(P.def.size[0], P.def.size[2]) / 2 + 4); if (/glow/.test(s.material.name)) s.castShadow = false; } P.object3D.add(root);
  }
  /** The plain boxes of the core and of a section without a model, wherever something is drawn here instead. */
  _clear(P) {
    for (const c of P.colliders) if (kindOf(c)) { if (!this.kit && (c.kind === 'header' || c.name === 'stop_wheel')) continue; P.object3D.getObjectByName(`DYN_${c.name}`)?.clear(); const b = P.object3D.getObjectByName('blockout'); if (b) for (const m of b.children) if (m.material.name === `block_${c.kind}` && m.position.distanceToSquared(c.center) < 1e-4) m.visible = false; }
    if (!this.kit && !P.object3D.getObjectByName('blockout')) for (const c of P.colliders) if (c.kind === 'header') P.object3D.add(blockoutMesh(c));
  }

  // ── mains
  _mains(P, still, put) {
    const { ice } = this, shells = []; for (const [i, c] of ice.colds.list.entries()) {
      if (c.P !== P) continue; const of = (k) => P.colliders.filter((q) => q.kind === 'header' && q.name.startsWith(k)), pipes = of(`header_${c.sheet}_`), posts = of(`post_${c.id}_`), away = (x, z) => Math.min(...posts.map((q) => Math.hypot(Math.max(Math.abs(x - q.center.x) - 0.25, 0), Math.max(Math.abs(z - q.center.z) - 0.25, 0))));
      /** A sleeve round a pipe, for the frost. */ const sleeve = (x, y, z, r, L, turn, seg) => { const g = new CylinderGeometry(r, r, L, seg, Math.max(1, Math.round(L / 0.22)), true); if (turn !== null) { g.rotateX(Math.PI / 2); g.rotateY(turn); } g.translate(x, y, z); const p = g.attributes.position, a = new Float32Array(p.count * 2); for (let v = 0; v < p.count; v++) { a[v * 2] = away(p.getX(v), p.getZ(v)); a[v * 2 + 1] = i; } g.setAttribute('frost', new BufferAttribute(a, 2)); g.deleteAttribute('uv'); shells.push(g); };
      const far = { v: 1 }; for (const q of pipes) {
        const { min, max } = q.aabb, ax = max.x - min.x > max.z - min.z, L = ax ? max.x - min.x : max.z - min.z, n = Math.max(1, Math.round(L / 2)), ry = ax ? Math.PI / 2 : 0, y = min.y, x = q.center.x, z = q.center.z; const at = (s) => (ax ? [min.x + s, y, z] : [x, y, min.z + s]);
        for (let k = 0; k < n; k++) still(k % 3 === 1 ? 'main_b' : 'main_a', at(((k + 0.5) * L) / n), ry + (k % 2 ? Math.PI : 0), { stretch: L / n / 2 }); for (const s of [0, 1]) { const e = at(s * L), out = (ax ? Math.PI / 2 : 0) + (s ? 0 : Math.PI); still('main_end', [e[0] - Math.sin(out) * 0.1, y, e[2] - Math.cos(out) * 0.1], out);
          /* bare pipe on to a post that stands in line with it */ for (const o of posts) { const dx = o.center.x - e[0], dz = o.center.z - e[2], d = ax ? dx : dz, off = Math.abs(ax ? dz : dx); if (off < 0.2 && d * (s ? 1 : -1) > 0 && Math.abs(d) < 1.6) { still('stub', e, out, { stretch: Math.abs(d) }); for (const [h, r] of [[0.64, 0.165], [0.215, 0.11]]) sleeve(e[0] + (ax ? d / 2 : 0), y + h, e[2] + (ax ? 0 : d / 2), r, Math.abs(d), ry, 10); } } }
        for (const [h, r, seg] of PIPES) sleeve(x, y + h, z, r, L, ry, seg); for (const s of [0, L]) far.v = Math.max(far.v, away(at(s)[0], at(s)[2]));
      }
      for (const [k, q] of posts.entries()) { const t = c.panels[k], ry = t.marker.ry, at = [q.center.x, q.aabb.min.y, q.center.z]; still('post', at, ry); const j = put('hand', [at[0], at[1] + PIVOT.hand[1], at[2]], ry); this.hands.push({ c, t, j, a: ry, v: 0 }); sleeve(at[0], at[1] + 0.62, at[2], 0.245, 0.66, null, 14); sleeve(at[0], at[1] + 0.24, at[2], 0.14, 0.24, null, 12); sleeve(at[0], at[1] + 1.27, at[2], 0.1, 0.4, null, 10); } c.far = far.v;
    }
    if (!shells.length) return; const m = new Mesh(mergeGeometries(shells), this.frost); m.name = `frost_${P.id}`; m.receiveShadow = true; P.object3D.add(m);
  }

  // ── plates
  _plate(P, t, kind, put, parent, at) {
    const ry = t.marker.ry, e = { P, t, kind, kick: 0, at: new Vector3(...at), ry }; for (const k of ['frame', 'lit', 'dark']) e[k] = put(`${kind}_${k}`, at, ry, { parent }); const n = new Object3D(), moving = kind === 'salt' && !!t.of.def.rail; n.position.set(at[0] - Math.sin(ry) * 0.13, at[1], at[2] - Math.cos(ry) * 0.13); n.rotation.y = ry;
    // A lamp that stands still wants its place on the platform, one that moves its node in the world.
    if (!moving) { const p = new Object3D(); p.add(n); if (kind === 'salt') p.position.copy(parent.position); p.updateMatrixWorld(true); } else { parent.add(n); P.object3D.updateMatrixWorld(true); parent.updateMatrixWorld(true); } e.lamp = this.lamps.add({ platform: P, node: n, moving, name: `plate_${kind}`, color: 'amber', intensity: 0.5, size: 0.85, facing: true }); this.plates.push(e); e.dark.traverse((o) => { if (o.isMesh && o.material.name === 'M_l_dull') o.material = getMaterial('M_i_spent'); });
    if (!this.kit) { const g = kind === 'cold' ? new SphereGeometry(0.3, 16, 10) : new BoxGeometry(0.62, 0.62, 0.12), b = new Mesh(g, new MeshStandardMaterial({ color: 0x553300, emissive: 0xffa020 })); b.position.set(...at); b.rotation.y = ry; parent.add(b); e.box = b; }
  }
  lit(e) { const { colds, hoppers } = this.ice; return e.kind === 'cold' ? colds.lit(e.t.of, e.t.panel) : hoppers.lit(e.t.of); }

  // ── the chain of the pond
  _chain(P, d, still, root) {
    const y = d.y + TRACK, R = d.rail, xs = R.map((p) => p[0]), zs = R.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), n = Math.round((x1 - x0) / 2), m = Math.max(1, Math.round((z1 - z0) / 2));
    for (const z of [z0, z1]) for (let i = 0; i < n; i++) still('track', [x0 + ((i + 0.5) * (x1 - x0)) / n, y, z], 0); for (const x of [x0, x1]) for (let i = 0; i < m; i++) still('track', [x, y, z0 + ((i + 0.5) * (z1 - z0)) / m], Math.PI / 2);
    const wheels = []; for (const x of [x0, x1]) for (const z of [z0, z1]) { const g = new Group(), k = this.kit.get('sprocket') ?? []; g.name = 'sprocket'; g.position.set(x - Math.sign(x) * 0.45, d.y + 2.03, z - Math.sign(z) * 0.45); for (const [o, q] of k) { const c = new Mesh(o.geometry, o.material); c.applyMatrix4(q); g.add(c); } root.add(g); wheels.push(g); }
    const len = along(R, 0)[2], links = Math.round(len / PITCH), g = new Group(); for (const [o, q] of this.kit.get('link') ?? []) { const c = new Mesh(o.geometry, o.material); c.applyMatrix4(q); g.add(c); } palettize(g); const c = { P, R, len, links, wheels, y: d.y + 2.03, s: 0, last: NaN, mesh: null }; const [part] = g.children; if (part) { const mesh = (c.mesh = new InstancedMesh(part.geometry.clone().applyMatrix4(part.matrix), part.material, links)); mesh.name = 'chain'; mesh.frustumCulled = false; mesh.castShadow = false; P.object3D.add(mesh); } this.chains.push(c);
  }
  _links(dt) {
    for (const c of this.chains) { const h = this.ice.hoppers.list.find((q) => q.P === c.P && q.moving && q.state !== 'falling'); if (h) c.s += HOPPER.speed * dt; if (c.s === c.last) continue; c.last = c.s; for (const w of c.wheels) w.rotation.y = -c.s / 0.45; if (!c.mesh) continue; for (let i = 0; i < c.links; i++) { const s = (i * c.len) / c.links + c.s, [x, z] = along(c.R, s), [a, b] = along(c.R, s + 0.05); _q.setFromAxisAngle(UP, Math.atan2(z - b, a - x)); c.mesh.setMatrixAt(i, _m.compose(_v.set(x, c.y, z), _q, _one)); } c.mesh.instanceMatrix.needsUpdate = true; }
  }

  update(dt) {
    if (!this.lamps) return; this.t += dt; this.lamps.mesh.visible = true; this._frost(dt); this._drops(dt); const { t, ice } = this;
    for (const e of this.plates) {
      const o = e.t.of, lit = this.lit(e) && (o.state !== 'warn' || Math.sin(t * 60) > -0.2); e.kick = Math.max(0, e.kick - dt * 4); const k = e.kick * e.kick, back = 0.035 * k; for (const j of [e.frame, e.lit, e.dark]) { j.position.x = e.at.x + Math.sin(e.ry) * back; j.position.z = e.at.z + Math.cos(e.ry) * back; }
      e.lit.scale.setScalar(lit ? 1 : GONE); e.dark.scale.setScalar(lit ? GONE : 1); e.lamp.on = lit; if (k > 0.5 && lit) e.lamp.boost = 0.5; if (e.box) e.box.material.emissiveIntensity = lit ? 1 : 0;
    }
    /* the handwheel of a post spins when its valve is thrown */ for (const h of this.hands) { if (h.c.state === 'warn') h.v = Math.max(h.v, 9); h.v = damp(h.v, 0, 2.4, dt); h.a += h.v * dt; h.j.rotation.y = h.a; }
    this._links(dt); if (this.wheel) { const v = ice.valve; this.wheel.rotation.z = v.api.turned ? -3.25 * TAU * ease.inOutQuad(clamp01(1 - v.t / ICE.valve)) : 0; }
    this._plant(dt); if (this.dial) { const v = ice.plant.api.cold; this.dial.at = dt > 0 ? damp(this.dial.at, v, 4, dt) : v; this.dial.n.rotation.z = (270 * clamp01(this.dial.at + this.run * 0.006 * noise1(t * 7, 4)) - 135) * DEG; } this.lamps.update(dt);
  }
  /** It runs out from the plates in the time of the warning, stands white while the sheet sets, and thins again. */
  _frost(dt) {
    this.ice.colds.list.forEach((c, i) => { const f = this.fronts[i], far = (c.far ?? 1) + 0.8, hot = c.state === 'warn' || c.state === 'setting', rest = c.s.state === 'ice' ? THICK : THIN; if (hot) { f.x = c.state === 'warn' ? far * ease.outQuad(clamp01(1 - c.t / Math.max(c.span, 1e-3))) - 0.4 : far; f.y = WHITE; this.pulse[i] = 1; } else { this.pulse[i] = Math.max(0, this.pulse[i] - dt / 5); f.x = far; f.y = rest + (WHITE - rest) * this.pulse[i]; } f.z = hot && dt > 0 ? damp(f.z, THIN, 6, dt) : rest; });
  }
  /** Doors, counterweight, and the kick of two tons that are suddenly gone. */
  _drops(dt) {
    const { t } = this; for (const e of this.hoppers) {
      const { h } = e, open = h.state === 'falling' || (h.state === 'empty' && h.t > HOPPER.again - 0.9); if (dt > 0) { if (open) { e.v += ((1 - e.k) * 420 - e.v * 16) * dt; e.k += e.v * dt; } else { e.v = 0; e.k = approach(e.k, 0, dt / 0.7); } } if (h.state === 'falling' && e.was !== 'falling') e.jolt = 1; e.was = h.state; e.jolt = Math.max(0, e.jolt - dt * 1.6);
      const warn = h.state === 'warn' ? 1 : 0, shake = warn * 0.008 * noise1(t * 40, h.fall[0]) + 0.05 * e.jolt * e.jolt * Math.sin(t * 38); e.sway = damp(e.sway, h.moving ? 1 : 0, 2, dt); e.g.position.set(h.fall[0], h.def.y + shake, h.fall[1]); e.g.rotation.x = h.def.rail ? e.sway * 0.012 * Math.sin(t * 2.3 + h.s0) : 0; e.g.rotation.z = h.def.rail ? e.sway * 0.016 * Math.sin(t * 1.9 + h.s0 * 2) : 0;
      if (e.l) { const a = 1.5 * e.k + warn * 0.03 * Math.abs(noise1(t * 33, 3)); e.l.rotation.z = -a; e.r.rotation.z = a; e.w.rotation.x = -0.75 * Math.min(1.1, e.k) - warn * 0.05 * Math.abs(noise1(t * 29, 8)); }
    }
  }
  /** The compressors, by their beat: a slow heavy two-four that one feels through the floor beside the glass. */
  _plant(dt) {
    const on = +this.ice.plant.api.active; this.run = approach(this.run, on, dt / (on ? 3 : 9)); if (!this.run) return; const a = this.spin; this.spin += SPIN * ease.inOutQuad(this.run) * dt; const P = this.ctx.convoy.get('coldstore'); if (dt > 0 && Math.floor(a / Math.PI) !== Math.floor(this.spin / Math.PI)) this.ctx.cameraRig?.shake?.((++this.beat % 2 ? 0.05 : 0.03) * this.run, { pos: P.toWorld(_v.set(-14, 7, -30.7), new Vector3()), radius: 26 });
  }
  hide() { if (this.lamps) this.lamps.mesh.visible = false; }
  reset() {
    if (!this.lamps) return; for (const e of this.plates) e.kick = 0; for (const e of this.hoppers) { e.k = e.v = e.jolt = e.sway = 0; e.was = e.h.state; } for (const h of this.hands) { h.v = 0; h.a = h.t.marker.ry; } for (const c of this.chains) c.s = 0; this.pulse.fill(0); this.run = this.spin = 0; this.lamps.reset(); if (this.dial) this.dial.at = 0; this.update(0); if (!this.ice.place.on) this.hide();
  }
}
const PLAIN = new MeshStandardMaterial({ name: 'block_hopper', color: 0x8a6a4c, roughness: 0.75 });
