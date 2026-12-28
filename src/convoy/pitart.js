// What moves in Number One Pit, as far as one sees it: props that kick out, roof that comes down, falls that lie and slump, belts and breakers that run, flaps that give way, levers, the cage with its rope, bulbs that come on along a road.
// It only looks at what src/convoy/pit/ (or src/stubs/pit.js) does, through convoyArt; nothing here is solid. The models are pit_<district>.glb (vehicle.js) and pit_parts.glb.
import { CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, Quaternion, SphereGeometry, Vector3, Color } from 'three';
import { clamp01, damp } from '../core/math.js'; import { ensureWearAttributes, mergeStatic } from '../core/geometry.js'; import { getMaterial } from '../render/materials.js'; import { CAGE, PD, ROOF, ST } from '../world/layout.js'; import { palettize } from './palette.js'; import { mainAt, pitGlobals } from './pitmat.js';
const TRAIN = 6, PARTS = 'convoy/pit_parts', UP = new Vector3(0, 1, 0), BELTS = 'abcde', ROLL = 0.22 /* m, radius of a breaker's roll */, WARM = new Color(1.0, 0.72, 0.40), _v = new Vector3(), _w = new Vector3(), _a = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), _o = new Object3D(), _c = new Color();
/** How far a prop has gone over (radians) t seconds after its plate was struck. It lets go with a jerk, then topples. */
const topple = (t) => 0.10 * clamp01(t / 0.08) + 1.35 * clamp01((t - 0.12) / 0.6) ** 2;

export class PitArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) { this.ctx = ctx; this.lamps = lamps; this.api = api; this.arts = arts.filter((a) => a.vehicle.def.train === TRAIN); this.props = []; this.slabs = []; this.falls = []; this.rolls = []; this.flaps = []; this.levers = []; this.bulbs = []; this.t = 0; this.run = {}; this.quake = { k: 0, t: 0 }; ctx.assets.loadModel(PARTS); ctx.events.on('subside', ({ strength = 0.5, seconds = 2 } = {}) => { this.quake = { k: strength, t: seconds }; }); }
  build() {
    const scene = this.ctx.assets.scene(PARTS), kit = {}; if (scene) { palettize(scene); for (const n of ['cage', 'heap_1', 'heap_2', 'block']) { const o = scene.getObjectByName(n), g = new Group(); if (!o) continue; o.position.set(0, 0, 0); g.add(o); mergeStatic(g); kit[n] = g.children.filter((m) => m.isMesh); } } this.kit = kit;
    const copy = (n) => { const g = new Group(); g.name = n; for (const m of kit[n] ?? []) { const c = new Mesh(m.geometry, m.material); c.castShadow = c.receiveShadow = !/glow|decal/.test(m.material.name); g.add(c); } return g; };
    for (const a of this.arts) {
      const P = a.platform, near = (n) => { const o = a.node(n); return o ? { o, p: o.position.clone(), q: o.quaternion.clone() } : null; };
      for (const b of P.def.bays) {
        const s = near(`JOINT_bay_${b.id}`); if (s) this.slabs.push({ ...s, P, id: b.id, h: b.roof - b.floor, seed: b.rect[0] + b.rect[1] * 3 });
        b.props.forEach((n) => { const c = P.collider(n), o = a.node(`DYN_${n}`); if (!o) return; const [x0, z0, x1, z1] = b.rect, x = c.center.x - (x0 + x1) / 2, z = c.center.z - (z0 + z1) / 2, l = Math.hypot(x, z) || 1; /* it goes over along the edge of its bay, not into it */ const side = Math.abs(x) > Math.abs(z) ? [0, 1] : [1, 0]; this.props.push({ P, name: n, bay: b.id, c, o, lit: a.node(`PLATE_${n}`), lamp: this.lamps.find(`plate_${n}`, P), axis: new Vector3(side[1] + (z / l) * 0.3, 0, -side[0] - (x / l) * 0.3).normalize(), going: -1 }); });
      }
      // The heaps: a mesh each, drawn only while it lies there.
      let k = 0; for (const c of P.colliders) if (c.kind === 'fall') { const road = !!c.def.road, g = copy(road ? 'block' : `heap_${(k++ % 2) + 1}`); g.name = `fall:${c.name}`; if (road) { const along = Roads.alongX(P, c), [w, h, d] = c.def.s; g.rotation.y = along ? Math.PI / 2 : 0; g.scale.set((along ? d : w) / 5, (h / 4) * 1.04 /* tight under the roof */, (along ? w : d) / 4.2); } else g.rotation.y = k * 2.1; g.visible = false; P.object3D.add(g); this.falls.push({ P, c, g, full: road ? c.def.s[1] : c.def.h, sy: g.scale.y }); }
      for (const b of P.def.belts) for (const i of [1, 2]) { const s = near(`JOINT_breaker_${b.id}_${i}`); if (s) { const x = s.o.userData; this.rolls.push({ ...s, belt: b.id, P, axis: new Vector3(...(x.axis ?? [1, 0, 0])), sign: x.sign ?? 1, a: 0 }); } }
      for (const n of [1, 2]) for (let i = 1; i <= 8; i++) { const s = near(`JOINT_flap_${n}_${i}`); if (s) this.flaps.push({ ...s, P, a: 0, v: 0, seed: i * 1.7 + n }); }
      for (const [n] of a.locators) { const m = /^JOINT_lever_(\w+)$/.exec(n); if (m) { const s = near(n); this.levers.push({ ...s, P, id: m[1], axis: new Vector3(...(s.o.userData.axis ?? [0, 0, 1])), a: 0 }); } if (n.startsWith('BULB_')) { const o = a.node(n), p = P.object3D.worldToLocal(o.getWorldPosition(new Vector3())), own = n.startsWith('BULB_own'); this.bulbs.push({ P, p, own, lamp: this.lamps.find(n.replace('BULB_', '').replace(/^(\d)/, 'main_$1'), P)[0] ?? null, k: 1 }); } }
      const wire = near('JOINT_bell_wire'); if (wire) this.wire = { ...wire, y: 0, v: 0 };
    }
    // The bulbs of the mains: one draw for all of them, each as bright as its lamp is.
    const m = (this.bulbMesh = new InstancedMesh(new SphereGeometry(0.052, 8, 6), new MeshBasicMaterial({ color: 0xffffff, name: 'pit_bulbs' }), Math.max(1, this.bulbs.length))); m.name = 'pitBulbs'; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.instanceMatrix.setUsage(DynamicDrawUsage); this.bulbs.forEach((b, i) => { P0(b, _v); _o.position.copy(_v); _o.scale.set(1, 1.35, 1); _o.updateMatrix(); m.setMatrixAt(i, _o.matrix); m.setColorAt(i, WARM); }); m.count = this.bulbs.length; m.visible = false; this.ctx.scene.add(m);
    // The cage hangs on its pooled platform; the hoists' car (hoistart.js) stays away from it while the pit is on stage.
    const v = this.ctx.convoy.get(CAGE.id); if (v && kit.cage) { this.cage = { P: v, g: copy('cage'), other: () => v.object3D.getObjectByName('model') }; this.cage.g.name = 'cage'; v.object3D.add(this.cage.g); const o = new Object3D(); o.position.set(0, 2.4, 0); this.cage.g.add(o); v.object3D.updateMatrixWorld(true); this.cage.lamp = this.lamps.add({ platform: v, node: o, name: 'cage', color: 'white', size: 1.0, intensity: 0.5 }); const L = this.ctx.convoy.get('landing'), g = ensureWearAttributes(new CylinderGeometry(0.02, 0.02, 1, 6, 1, true)); { const k = g.attributes.masks; for (let i = 0; i < k.count; i++) k.setXYZ(i, 0.6, 1, 0); } this.rope = palettize(new Mesh(g, getMaterial('M_p_iron'))); this.rope.name = 'cageRope'; this.rope.visible = false; L.object3D.add(this.rope); }
    this.update(0);
  }
  update(dt) {
    const on = this.ctx.convoy.train === TRAIN; if (this.bulbMesh) this.bulbMesh.visible = on; if (this.cage) this._cage(on); if (!on && dt > 0) return; const A = this.api(); if (!A?.props) return; this.t += dt; if (this.quake.t > 0) this.quake.t -= dt;
    this._lights(A); this._roof(A, dt); this._belts(A, dt); this._flaps(dt);
  }
  _lights(A) {
    const L = pitGlobals.uPitMain.value, mains = A.lights?.mains ?? []; this.arts.forEach((a, i) => { const m = mains.find((x) => x.platform === a.id); L.setComponent(i, m ? clamp01(m.level ?? +m.on) : +a.platform.def.main.on); }); let dirty = false;
    this.bulbs.forEach((b, i) => { const here = b.P.object3D.visible, k = !here ? 0 : b.own ? 1 : mainAt(P0(b, _v).z); if (b.lamp) { b.lamp.on = k > 0.01; b.lamp.intensity = 0.8 * k; } if (Math.abs(k - b.k) < 1e-3) return; b.k = k; dirty = true; this.bulbMesh.setColorAt(i, _c.copy(WARM).multiplyScalar(0.05 + 5 * k)); }); if (dirty) this.bulbMesh.instanceColor.needsUpdate = true;
  }
  _roof(A, dt) {
    const shake = this.quake.t > 0 ? this.quake.k * 0.012 : 0;
    for (const s of this.slabs) { const b = A.props.get(s.P.id, s.id); if (!b) continue; const { state } = b; if (state === 'up') { s.o.position.copy(s.p); if (shake) s.o.position.y += Math.sin(this.t * 61 + s.seed) * shake; s.o.quaternion.copy(s.q); s.o.scale.setScalar(1); s.warn = 0; continue; }
      if (state === 'warn') { s.warn = (s.warn ?? 0) + dt; const k = Math.min(1, s.warn / 0.35); s.o.scale.setScalar(1); s.o.position.copy(s.p); s.o.position.y -= 0.10 * k + Math.sin(this.t * 71 + s.seed) * 0.010; s.o.quaternion.copy(s.q).multiply(_q.setFromAxisAngle(_v.set(Math.sin(s.seed), 0, Math.cos(s.seed)), 0.022 * k)); }
      else if (state === 'falling') { const u = 1 - clamp01(b.t / ROOF.drop); s.o.position.copy(s.p); s.o.position.y -= 0.1 + (s.h - 0.7) * u * u; s.o.scale.setScalar(1); } else s.o.scale.setScalar(1e-4); }
    for (const p of this.props) {
      const q = A.props.list.find((x) => x.name === p.name && x.platform === p.P.id); if (!q) continue; const locked = q.locked, lit = q.state === 'set' && !locked; if (p.lit) p.lit.scale.setScalar(lit ? 1 : 1e-4); for (const l of p.lamp) l.on = lit && p.P.object3D.visible;
      if (q.state === 'set') { p.going = -1; p.o.quaternion.identity(); p.o.position.copy(p.c.center); p.o.scale.setScalar(p.c.enabled ? 1 : 1e-4); continue; } if (p.going < 0) p.going = 0; else p.going += dt; const a = topple(p.going); if (p.going > 0.75) { p.o.scale.setScalar(1e-4); continue; }
      const h = p.c.half.y; _q.setFromAxisAngle(p.axis, a); p.o.quaternion.copy(_q); _v.set(0, h, 0).applyQuaternion(_q); p.o.position.copy(p.c.center).add(_v); p.o.position.y -= h; p.o.scale.setScalar(1);
    }
    for (const f of this.falls) { const c = f.c, v = c.enabled; f.g.visible = v; if (!v) continue; f.g.position.set(c.center.x, c.center.y - c.half.y, c.center.z); f.g.scale.y = f.sy * Math.max(0.02, (c.half.y * 2) / f.full); }
  }
  _belts(A, dt) {
    const U = pitGlobals.uBeltRun.value; for (const b of A.belts?.list ?? []) { const v = b.v ?? A.belts.speedAt?.(b.platform, b.id) ?? 0; this.run[b.id] = (((this.run[b.id] ?? 0) + v * dt) % 1800 + 1800) % 1800; U[BELTS.indexOf(b.id)] = this.run[b.id]; b._art = v; }
    for (const r of this.rolls) { const v = A.belts?.speedAt?.(r.P.id, r.belt) ?? 0; r.v = damp(r.v ?? 0, v > 0.2 ? v * 0.55 : v < -0.2 ? v * 0.2 : 0, 3, dt); r.a = (r.a + (r.v * dt) / ROLL) % (Math.PI * 2); r.o.quaternion.copy(r.q).multiply(_q.setFromAxisAngle(r.axis, r.a * r.sign)); }
    for (const l of this.levers) { const m = l.id === 'main' ? A.lights?.mains?.find((x) => x.platform === l.P.id)?.on : (A.belts?.get?.(l.P.id, l.id)?.want ?? 1) > 0; l.a = damp(l.a, m ? -0.7 : 0.7, 14, dt || 1); l.o.quaternion.copy(l.q).multiply(_q.setFromAxisAngle(l.axis, l.a)); }
    const w = this.wire; if (w) { if (A.bell?.pulled && !w.done) { w.done = true; w.v = -2.4; } if (!A.bell?.pulled) w.done = false; w.v += (-90 * w.y - 5 * w.v) * dt; w.y = Math.max(-0.3, w.y + w.v * dt); w.o.position.y = w.p.y + w.y; }
  }
  /** Strips of rubber: whoever comes through pushes them the way they go; the draught of the road moves them a little. */
  _flaps(dt) {
    if (!this.flaps.length || !this.flaps[0].P.object3D.visible) return; const P = this.flaps[0].P, body = this.ctx.player?.body, who = []; if (body) { P.toLocal(body.pos, _v); who.push(_v.clone()); } for (const e of this.ctx.enemies?.list ?? []) if (e.alive && e.platform === P && e.pos?.isVector3) who.push(e.pos);
    for (const f of this.flaps) { let goal = 0.03 * Math.sin(this.t * 1.3 + f.seed); for (const p of who) { const dx = Math.abs(p.x - f.p.x), dz = p.z - f.p.z, dy = f.p.y - p.y; if (dx > 0.62 || Math.abs(dz) > 1.1 || dy < 0.2 || dy > 3.2) continue; f.side ??= dz > 0 ? -1 : 1; goal = f.side * 1.25 * (1 - Math.abs(dz) / 1.1) ** 0.5; } if (Math.abs(goal) < 0.1) f.side = undefined; f.v += ((goal - f.a) * 160 - f.v * 13) * Math.min(dt, 0.03); f.a += f.v * Math.min(dt, 0.03); f.o.quaternion.copy(f.q).multiply(_q2.setFromAxisAngle(_w.set(-1, 0, 0), f.a)); }
  }
  _cage(on) {
    const c = this.cage, A = this.api(), here = on && c.P.object3D.visible && A?.cage?.state !== 'hidden'; c.g.visible = on; const o = c.other(); if (o) o.visible = !on; c.lamp.on = here; c.g.parent !== c.P.object3D && c.P.object3D.add(c.g); this.rope.visible = here; if (!here) return;
    const L = this.ctx.convoy.get('landing'); L.toLocal(c.P.position, _a); const y0 = _a.y + 3.2, y1 = PD + ST * CAGE.level + CAGE.rise + 3.6; this.rope.position.set(CAGE.x, (y0 + y1) / 2, CAGE.z); this.rope.scale.set(1, Math.max(0.01, y1 - y0), 1);
  }
  reset() { this.t = 0; this.run = {}; this.quake.t = 0; for (const p of this.props) p.going = -1; for (const f of this.flaps) { f.a = f.v = 0; } for (const r of this.rolls) r.v = 0; if (this.wire) { this.wire.y = this.wire.v = 0; this.wire.done = false; } }
}
/** Where a bulb is in the world. */ const P0 = (b, out) => b.P.toWorld(out.copy(b.p), out);
const Roads = { /** Does the road this fall shuts run along x? Then there is salt beyond its z sides. */ alongX(P, c) { const e = 0.3, x = c.center.x, z1 = c.center.z + c.half.z + e; return P.colliders.some((k) => k.kind === 'rib' && Math.abs(k.center.x - x) < k.half.x && Math.abs(k.center.z - z1) < k.half.z && Math.abs(k.center.y - c.center.y) < k.half.y); } };
