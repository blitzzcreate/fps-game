// What is iron, copper and slate in the hazards of the electric works, as far as one sees it: the two kinds of plate, their lamps, the knives and the wheels, the frames of the pans, the shutters with their hoods and motors, the walkway, the main earthing switch and the charge dial. It reads what the hazards do; nothing here is solid. Copper mains, posts, boards and the pipes themselves are stationart.js's.
// One rig of rigid joints a section, so a few draws each. Model: convoy/station_parts.glb (tools/blender/current/parts.py); without it the boxes of the colliders stand in, with amber shapes on them.
import { BoxGeometry, CylinderGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, Object3D, Sphere, Vector3 } from 'three';
import { DEG, approach, clamp01, damp, noise1, smoothstep } from '../../core/math.js'; import { toSkinned } from '../../core/geometry.js'; import { SD, VOLT } from '../../world/layout.js'; import { Lamps } from '../lamps.js'; import { palettize } from '../palette.js'; import '../water/mat.js'; import '../ice/mat.js';
const MODEL = 'convoy/station_parts', GONE = 1e-4, _m = new Matrix4();
/** Joints that turn about a point of their own (parts.py). */ const PIVOT = { knife: [0, -0.27, -0.115], rotor: [0.94, 0.34, -0.3], earth_blade: [0, 0.72, -0.22], meter_needle: [0, -0.3, -0.075] };
/** Radians the knives stand off when they are open. */ const OPEN = 0.92, EARTH = 1.08; const SLAT = 0.2, TOP = 2.4 /* m: a standpipe */, SWEEP = 45 /* degrees of the dial either way */, FRAME = { panfield: 'wood', cellhouse: 'slate', switchyard: 'stone', beds: 'wood' }, WIDE = { wood: 0.17, slate: 0.13, stone: 0.17 };

export class Gear {
  static load(ctx) { ctx.assets?.loadModel?.(MODEL); }
  constructor(ctx, works) {
    this.ctx = ctx; this.works = works; this.t = 0; this.plates = []; this.knives = []; this.wheels = []; this.shutters = []; this.walks = []; this.dial = null; this.blade = null; this.kit = this._kit(); if (!this.kit && ctx.headless) return;
    /** Their own glare: the convoy's list is closed before this is built. */ this.lamps = new Lamps(ctx); for (const P of works.place.Ps) this._section(P); this.lamps.build(); this.lamps.mesh.name = 'currentGlare';
    const kick = (e) => { for (const p of this.plates) if (p.t.panel === e.panel && p.P.id === e.platform) p.kick = 1; }; ctx.events.on('breaker:ping', kick); ctx.events.on('pipe:ping', kick); this.update(0);
  }
  /** Every part of the model: name -> [mesh, matrix]. */
  _kit() { const s = this.ctx.assets?.instance?.(MODEL); if (!s) return null; const kit = new Map(); s.updateMatrixWorld(true); for (const c of s.children) { const list = []; c.traverse((o) => { if (o.isMesh) list.push([o, o.matrixWorld.clone()]); }); kit.set(c.name, list); } return kit; }

  _section(P) {
    const { works, kit } = this, root = new Group(); root.name = `station_gear_${P.id}`; if (kit) for (const m of works.motors.list) if (m.P === P) P.object3D.getObjectByName(`DYN_${m.collider.name}`)?.clear();
    /** One part of the kit on a joint of its own. size: stretched along its axes. fixed: it never moves, so it shares a joint with all the others that do not. */
    const put = (name, at, ry = 0, { parent = root, size = [1, 1, 1], fixed = false } = {}) => { const j = new Group(), v = PIVOT[name] ?? [0, 0, 0]; j.name = fixed ? `${name}__mesh` : name; j.position.set(...at); j.rotation.order = 'YXZ'; j.rotation.y = ry; j.scale.set(...size); for (const [o, m] of kit?.get(name) ?? []) { const c = new Mesh(o.geometry, o.material); c.applyMatrix4(_m.makeTranslation(-v[0], -v[1], -v[2]).multiply(m)); j.add(c); } parent.add(j); return j; };
    const still = (name, at, ry, o) => put(name, at, ry, { ...o, fixed: true });
    for (const b of works.bars.list) if (b.P === P) for (const t of b.panels) this._plate(P, t, 'breaker', put, root);
    for (const w of works.pipes.list) if (w.P === P) { for (const t of w.panels) this._plate(P, t, 'pipe', put, root); if (kit) { const [x, z] = w.def.at; still('gland', [x, SD + TOP, z]); this.wheels.push({ w, j: put('wheel', [x, SD + TOP + 0.48, z]), v: 0 }); } }
    if (!kit) { P.object3D.add(root); return; }
    this._frames(P, still); for (const m of works.motors.list) if (m.P === P) m.kind === 'shutter' ? this._shutter(P, m, put, still, root) : this._walkway(P, m, put, still, root);
    const s = P.markersOf('switch')[0]; if (s) { const wall = this._wall(P, s.pos.x, SD + 1, s.pos.z), z = wall ?? s.pos.z - 0.1; still('earth_board', [s.pos.x, SD, z], s.ry); const v = PIVOT.earth_blade; this.blade = put('earth_blade', [s.pos.x, SD + v[1], z - v[2]], s.ry); }
    const d = P.markersOf('dial')[0]; if (d) { const at = d.pos.toArray(), v = PIVOT.meter_needle; still('meter', at, d.ry); this.dial = { n: put('meter_needle', [at[0] + Math.sin(d.ry) * v[2], at[1] + v[1], at[2] + Math.cos(d.ry) * v[2]], d.ry), at: 0 }; }
    palettize(root); const { skinned } = toSkinned(root, { radius: 1 }); for (const m of skinned) { m.boundingSphere = new Sphere(new Vector3(0, 3, 0), Math.hypot(P.def.size[0], P.def.size[2]) / 2 + 4); if (/glow/.test(m.material.name)) m.castShadow = false; } P.object3D.add(root);
  }
  /** Where the wall behind a point of the platform has its face towards +z, or null. */
  _wall(P, x, y, z) { let best = null; for (const c of P.colliders) { const { min, max } = c.aabb; if (c.kind !== 'wall' || x < min.x || x > max.x || y < min.y || y > max.y || max.z > z + 0.6 || max.z < z - 0.8) continue; best = Math.max(best ?? -Infinity, max.z); } return best; }

  // ── plates
  _plate(P, t, kind, put, root) {
    const { pos, ry } = t.marker, at = pos.toArray(), e = { P, t, kind, kick: 0, at: pos.clone(), ry, joints: [] }; for (const k of ['frame', 'lit', 'dark']) e.joints.push((e[k] = put(`${kind}_${k}`, at, ry)));
    if (kind === 'breaker') { const v = PIVOT.knife, j = put('knife', [at[0] + Math.sin(ry) * v[2], at[1] + v[1], at[2] + Math.cos(ry) * v[2]], ry); this.knives.push({ b: t.of, t, j, k: 1, v: 0 }); }
    const n = new Object3D(); n.position.set(at[0] - Math.sin(ry) * 0.16, at[1], at[2] - Math.cos(ry) * 0.16); n.rotation.y = ry; n.updateMatrixWorld(true); e.lamp = this.lamps.add({ platform: P, node: n, name: `plate_${kind}`, color: 'amber', intensity: 0.5, size: 0.8, facing: true }); this.plates.push(e);
    if (!this.kit) { const g = kind === 'breaker' ? new CylinderGeometry(0.3, 0.3, 0.06, 24).rotateX(Math.PI / 2) : new BoxGeometry(0.52, 0.52, 0.08), b = new Mesh(g, new MeshStandardMaterial({ color: 0x553300, emissive: 0xffa020 })); b.position.copy(pos); b.rotation.y = ry; root.add(b); e.box = b; }
  }
  lit(e) { const { bars, pipes } = this.works; return e.kind === 'breaker' ? bars.lit(e.t.of, e.t.panel) : pipes.lit(e.t.of); }

  // ── frames of the pans
  /** Boards, slate or concrete round a pan, but not where a duckboard lies over it anyway. The models of the sections bring their own, but for the trenches; so all of them are drawn only where there is no model. */
  _frames(P, still) {
    const bare = !!P.object3D.getObjectByName('blockout');
    const kind = FRAME[P.id] ?? 'wood', w = WIDE[kind], boards = P.colliders.filter((c) => c.kind === 'boards'), under = (x, z) => boards.some(({ aabb: { min, max } }) => x > min.x && x < max.x && z > min.z && z < max.z);
    for (const { box: [x0, z0, x1, z1], trench } of P.def.pans) if (bare || trench) for (const [x, z, ry, L] of [[x1, z0, 0, z1 - z0], [x0, z1, Math.PI, z1 - z0], [x1 + w, z1, -Math.PI / 2, x1 - x0 + 2 * w], [x0 - w, z0, Math.PI / 2, x1 - x0 + 2 * w]]) {
      const n = Math.max(1, Math.round(L / 2)), l = L / n, dx = Math.sin(ry), dz = Math.cos(ry); for (let i = 0; i < n; i++) { const a = i * l, on = (s) => under(x + dx * s + dz * 0.08, z + dz * s - dx * 0.08); if (!(on(a + 0.1) && on(a + l - 0.1))) still(`edge_${kind}`, [x + dx * a, SD, z + dz * a], ry, { size: [1, 1, l / 2] }); }
    }
  }

  // ── motors and what they drive
  /** Everything of a shutter on one group at the foot of its opening, on the face of its wall, which looks to +z: so in here +x is -x of the platform. */
  _shutter(P, m, put, still, root) {
    const c = m.collider, W = c.half.x * 2, H = c.half.y * 2, foot = m.home - c.half.y, face = this._wall(P, c.center.x, foot + H + 0.3, c.center.z) ?? c.center.z + c.half.z, g = new Group(); g.name = `shut_${m.id}`; g.position.set(c.center.x, foot, face); g.rotation.y = Math.PI; root.add(g); const o = { parent: g };
    const n = Math.round(H / SLAT), depth = face - c.center.z, slats = Array.from({ length: n }, (_, i) => put(i ? 'slat' : 'rubber_lip', [0, i * SLAT, depth], 0, { ...o, size: [W, 1, 1] })); for (const s of [-1, 1]) { still('guide', [(s * W) / 2, 0, 0], 0, { ...o, size: [s, H, 1] }); still('hood_end', [(s * W) / 2 + s * 0.1, H, 0], 0, { ...o, size: [s, 1, 1] }); }
    const k = Math.round(W + 0.2), l = (W + 0.2) / k; for (let i = 0; i < k; i++) still('hood', [-W / 2 - 0.1 + (i + 0.5) * l, H, 0], 0, { ...o, size: [l, 1, 1] });
    // The motor sits on the side its bar comes past, and has its current from there.
    const pts = m.b.def.pts, x = pts.reduce((b, [q, z]) => (Math.abs(z - face) + Math.abs(q - c.center.x) < Math.abs(b[1] - face) + Math.abs(b[0] - c.center.x) ? [q, z] : b))[0], s = x < c.center.x ? 1 : -1, at = [s * (W / 2 + 0.2), H, 0], size = [s, 1, 1], v = PIVOT.rotor; still('motor', at, 0, { ...o, size }); const rotor = put('rotor', [at[0] + s * v[0], at[1] + v[1], v[2]], 0, { ...o, size });
    const bx = c.center.x - x, y = m.b.def.y - foot, far = at[0] + s * 0.55; still('box', [bx, y, 0], 0, o); if (Math.abs(far - bx) > 0.1) still('conduit', [bx, H + 0.02, -0.05], bx < far ? Math.PI / 2 : -Math.PI / 2, { ...o, size: [1, 1, Math.abs(far - bx)] }); const up = still('conduit', [bx, y + 0.16, -0.05], 0, { ...o, size: [1, 1, Math.max(0.1, H - y - 0.14)] }); up.rotation.x = -Math.PI / 2;
    this.shutters.push({ m, g, slats, rotor, H, a: 0, v: 0 });
  }
  /** It lies in the gallery it runs out of, a finger under its floor. */
  _walkway(P, m, put, still, root) {
    const { min, max } = m.collider.aabb, L = max.z - min.z, g = new Group(), n = Math.round(L), x = (min.x + max.x) / 2; g.name = `walkway_${m.id}`; g.position.set(x, max.y - 0.012, min.z); root.add(g); for (let i = 0; i < n; i++) still('walk', [0, 0, (i * L) / n], 0, { parent: g, size: [(max.x - min.x) / 2, 1, L / n] });
    const at = [x + 0.59, max.y - 0.38, max.z - 0.22]; still('walk_motor', at); this.walks.push({ m, g, L, z: min.z, y: max.y - 0.012, pinion: put('pinion', at) });
  }

  update(dt) {
    if (!this.lamps) return; this.t += dt; this.lamps.mesh.visible = true; const { t, works } = this;
    for (const e of this.plates) {
      const o = e.t.of, lit = o.state === 'warn' ? Math.sin(t * 60) > -0.2 : this.lit(e); e.kick = Math.max(0, e.kick - dt * 4); const back = 0.03 * e.kick * e.kick + (o.state === 'warn' ? 0.004 * noise1(t * 50, e.at.x) : 0); for (const j of e.joints) { j.position.x = e.at.x + Math.sin(e.ry) * back; j.position.z = e.at.z + Math.cos(e.ry) * back; }
      e.lit.scale.setScalar(lit ? 1 : GONE); e.dark.scale.setScalar(lit ? GONE : 1); e.lamp.on = lit; if (e.kick > 0.7 && lit) e.lamp.boost = 0.5; if (e.box) e.box.material.emissiveIntensity = lit ? 1 : 0;
    }
    this._knives(dt); for (const h of this.wheels) { if (h.w.state === 'warn' || h.w.state === 'running') h.v = Math.max(h.v, 11); h.v = damp(h.v, 0, 2.2, dt); h.j.rotation.y -= h.v * dt; }
    this._shutters(dt); for (const w of this.walks) { w.g.position.z = w.z + w.L * (1 - w.m.k); w.g.position.y = w.y - 0.07 * (1 - smoothstep(0.8, 1, w.m.k)); w.pinion.rotation.x = (w.m.k * w.L) / 0.14; }
    if (this.blade) { const k = works.earth.api.thrown ? clamp01(works.earth.t / 0.28) : 0; this.blade.rotation.x = -EARTH * (1 - k * k) + (k >= 1 ? 0.05 * Math.exp(-(works.earth.t - 0.28) * 9) * Math.sin(works.earth.t * 46) : 0); }
    if (this.dial) { const s = works.station.api, d = this.dial; d.at = dt > 0 ? damp(d.at, s.charge, 4, dt) : s.charge; const shake = s.active ? 0.006 * noise1(t * 9, 4) * (0.4 + d.at) : 0; d.n.rotation.z = (SWEEP - 2 * SWEEP * clamp01(d.at + shake)) * -DEG; } this.lamps.update(dt);
  }
  /** Home while the breaker buzzes and the bar is live, off again when it is spent. A blade that goes home does it at once, and rings. */
  _knives(dt) {
    for (const e of this.knives) { const { b } = e, home = b.state === 'warn' || b.state === 'live' || this.works.earth.api.thrown; if (dt > 0) { if (home) { e.v -= 260 * dt; e.k += e.v * dt; if (e.k < 0) { e.k = -e.k * 0.2; e.v *= -0.2; if (Math.abs(e.v) < 1) e.k = e.v = 0; } } else { e.v = 0; e.k = approach(e.k, 1, dt / 0.5); } } e.j.rotation.x = -OPEN * e.k - (b.state === 'warn' ? 0.02 * Math.abs(noise1(this.t * 60, 2)) : 0); }
  }
  /** Slats go up one after the other into the hood; the motor runs while they move and turns over while it holds them. */
  _shutters(dt) {
    for (const s of this.shutters) { const { m } = s, up = m.k * s.H, busy = m.state === 'opening' || m.state === 'shutting'; s.slats.forEach((j, i) => { const y = i * SLAT + up; j.position.y = y; const v = y < s.H + 0.02 ? 1 : GONE; j.scale.y = j.scale.z = v; }); s.v = damp(s.v, busy ? 34 : m.state === 'open' ? 9 : 0, 5, dt); s.a += s.v * dt; s.rotor.rotation.x = s.a; s.g.position.x = s.m.collider.center.x + (busy ? 0.004 * noise1(this.t * 44, 6) : 0); }
  }
  hide() { if (this.lamps) this.lamps.mesh.visible = false; }
  reset() {
    if (!this.lamps) return; for (const e of this.plates) e.kick = 0; for (const e of this.knives) { e.k = 1; e.v = 0; } for (const h of this.wheels) h.v = h.j.rotation.y = 0; for (const s of this.shutters) s.v = s.a = 0; this.lamps.reset(); this.update(0); if (!this.works.place.on) this.hide();
  }
}
