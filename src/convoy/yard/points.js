// Points: a lever stand with a big amber plate, and the blades at the fork that it moves. E on the lever or a shot at the plate throws them.
import { BufferAttribute, BufferGeometry, Group, Mesh, Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { clamp01, ease } from '../../core/math.js'; import { YD } from '../../world/layout.js'; import { ensureWearAttributes, getMaterial } from '../../render/materials.js';
import { GAUGE, RAIL_H } from './path.js'; import { AMBER, DARK, glare, Lenses, plainBox, solid } from './models.js';
export const THROW = 0.35, CLEAR = 3 /* m between the blades and the nearest end of a wagon */, PLATE_Y = 1.85, PLATE_R = 0.48;
const QUIET = 0.45 /* s without a hit before the plate takes another: a burst throws the points once */, TOE = 1.9, HEEL = 1.5, SWING = 0.16, HANDLE = 0.62, ARM = 0.7, _v = new Vector3(), UP = new Vector3(0, 1, 0);

export class Points {
  constructor(ctx, yard, lamps) {
    this.ctx = ctx; this.yard = yard; this.lamps = lamps; this.map = new Map(); ctx.assets.loadModel('yard/lever');
    const list = []; for (const r of yard.roads) if (r.pt) { const d = r.pt, p = { ...d, platform: r.platform.id, state: d.set ?? 0, locked: false }; list.push(p); this.map.set(`${p.platform}/${p.id}`, this._make(p, r)); }
    const own = (id, name) => this.map.get(`${id}/${name}`) ?? null;
    this.api = {
      list, get: (id, name) => own(id, name)?.p ?? null, state: (id, name) => own(id, name)?.p.state ?? 0,
      set: (id, name, state, by = 'script') => this._set(own(id, name), state ? 1 : 0, by),
      toggle: (id, name, by = 'player') => { const q = own(id, name); return this._set(q, q ? 1 - q.p.state : 0, by); },
      lock: (id, name, on = true) => { const q = own(id, name); if (q) q.p.locked = !!on; },
      /** May they be thrown now? False while a wagon is near the blades. */ free: (id, name) => { const q = own(id, name); return !!q && !this._busy(q); },
    };
  }
  _make(p, r) {
    const P = r.platform, at = P.markers.get(p.lever)?.pos ?? new Vector3(p.at[0], YD, p.at[1] + 3), root = new Group(); root.name = `lever:${p.id}`; root.position.copy(at); P.object3D.add(root); const plate = new Group(); plate.position.y = PLATE_Y; root.add(plate);
    const q = { p, r, P, root, plate, at: at.clone(), t: THROW, quiet: 0, angles: [0, 0], blades: [], hint: 0 };
    r.ways.forEach((w, i) => { const e = w.road.at(w.road.length, _v); q.angles[i] = Math.atan2(-(e.z - p.at[1]), e.x - p.at[0]); }); 
    q.target = { id: `points:${P.id}:${p.id}`, team: TEAM.NEUTRAL, kind: 'points', alive: false, root, platform: P, radius: 1, center: new Vector3(0, PLATE_Y, 0), hitboxes: [{ node: root, type: 'sphere', c: [0, PLATE_Y, 0], r: PLATE_R, zone: 'body', mult: 1, surface: 'metal' }], aimPoint: (o) => P.toWorld(o.copy(at).setY(at.y + PLATE_Y), o), onDamage: (i) => this._shot(q, i) };
    this.ctx.interact.add({ label: () => (p.state ? 'Set the road to the main line' : 'Set the road to the siding'), radius: 2.4, pos: (o) => P.toWorld(o.copy(at).setY(at.y + 1.25), o), enabled: () => this.yard.on && P.enabled && !p.locked && q.t >= THROW, onUse: () => this._set(q, 1 - p.state, 'player') });
    return q;
  }
  _busy(q) { return this.yard._wagons.near(q.r, CLEAR); }
  _deny(q, by) { if (by === 'player') { q.hint = 0.35; this.ctx.audio?.play?.('points_deny', { pos: q.target.aimPoint(new Vector3()), platform: q.P, volume: 0.9 }); } return false; }
  _set(q, state, by) {
    if (!q || q.p.state === state) return false; const p = q.p; if (by !== 'script') { if (p.locked) return this._deny(q, by); if (q.t < THROW) return false; } if (this._busy(q)) return this._deny(q, by);
    p.state = state; q.t = 0; this.ctx.events.emit('points:throw', { platform: p.platform, id: p.id, state, by, pos: q.P.toWorld(_v.set(p.at[0], YD + 0.1, p.at[1]), new Vector3()) }); this.yard._wagons.reroute(q.r); return true;
  }
  _shot(q, info) { if (info.team !== TEAM.PLAYER) return { dealt: 0, killed: false }; const fresh = q.quiet <= 0; q.quiet = QUIET; if (fresh) this._set(q, 1 - q.p.state, 'player'); return { dealt: 0, killed: false }; }

  build() {
    const by = new Map(); for (const q of this.map.values()) {
      const { P, root } = q; if (!by.has(P)) by.set(P, new Lenses(P, 4 * [...this.map.values()].filter((o) => o.P === P).length)); q.lens = by.get(P);
      const m = solid(this.ctx, 'yard/lever', ['PLATE', 'HANDLE'], (g) => this._arms(q, g)), pl = m?.getObjectByName('PLATE'); if (m) { root.add(m); q.handle = m.getObjectByName('HANDLE'); } if (pl) { q.plate.add(pl); pl.position.set(0, 0, 0); } else { q.plate.add(plainBox(0.8, 0.8, 0.06, 0xf0a020), plainBox(0.6, 0.12, 0.08, 0x14110c)); if (!m) { const post = plainBox(0.14, 1.6, 0.14, 0x3a3d40); post.position.y = 0.8; root.add(post); } }
      // Two lamps on arms, seen from both sides, each where its road leads: the arrow on the plate points at the lit one.
      q.lit = [0, 1].map((i) => { const at = this._lampAt(q, i, new Vector3()).add(q.at), ls = [0.075, -0.075].map((z) => q.lens.add(new Vector3(at.x, at.y, at.z + z), new Vector3(0.09, 0.09, 0.045))); return { ls, glare: glare(this.lamps, P, at, { name: `points_${q.p.id}_${i}`, color: 'amber', intensity: 1.1, size: 1.5 }) }; });
      this._blades(q); root.updateWorldMatrix(true, true); this.ctx.combat.register(q.target);
    }
  }
  _lampAt(q, i, out) { return out.set(Math.cos(q.angles[i]) * ARM, PLATE_Y + Math.sin(q.angles[i]) * ARM, 0); }
  _arms(q, g) { const arm = g.getObjectByName('ARM'), lamp = g.getObjectByName('LAMP'); if (!arm || !lamp) return; const home = arm.parent; for (const i of [0, 1]) { const a = arm.clone(true), l = lamp.clone(true); a.position.set(0, PLATE_Y, 0); a.rotation.z = q.angles[i]; this._lampAt(q, i, l.position); home.add(a, l); } arm.removeFromParent(); lamp.removeFromParent(); }
  /** Two tapered tongues between the rails, tied together. One lies against its stock rail, the other stands off. */
  _blades(q) {
    const { r, P } = q, a = r.ways[0].road, b = r.ways[1].road, f0 = r.ways[0].fork, f1 = r.ways[1].fork, d = a.dir(f0 + 4, new Vector3()), e = b.dir(f1 + 4, new Vector3()), side = Math.sign(d.x * e.z - d.z * e.x) || 1; /* +1: the siding leaves to the right */ q.side = side;
    const steel = getMaterial('M_blade'), dark = getMaterial('M_chair'), g = new Group(); g.name = `blades:${q.p.id}`; P.object3D.add(g);
    [[a, f0, side], [b, f1, -side]].forEach(([road, f, s]) => {
      const heel = road.at(f + HEEL, new Vector3(0, YD, 0)), n = new Group(); road.dir(f + HEEL, _v); heel.x += -_v.z * s * (GAUGE / 2); heel.z += _v.x * s * (GAUGE / 2); n.position.copy(heel); const m = new Mesh(blade(road, f, s, heel), steel); m.castShadow = m.receiveShadow = true; n.add(m); g.add(n); q.blades.push(n);
    });
    // Slide chairs, and the tie bar that runs on to the lever stand.
    a.at(f0 - TOE + 0.25, _v); const toe = new Vector3(_v.x, YD, _v.z), yaw = Math.atan2(-a.dir(f0 - TOE).x, -a.dir(f0 - TOE).z), bar = new Group(); bar.position.copy(toe); bar.rotation.y = yaw; const slab = (w, h, l, x, y, z, mat) => { const m = plainBox(w, h, l, 0xffffff); m.material = mat; ensureWearAttributes(m.geometry); m.position.set(x, y, z); return m; };
    bar.add(slab(GAUGE + 0.5, 0.05, 0.07, 0, 0.035, 0, dark)); const off = q.at.clone().sub(toe).applyAxisAngle(UP, -yaw), sx = Math.sign(off.x) || 1, link = slab(Math.max(0.2, Math.abs(off.x) - 0.3 - GAUGE / 2), 0.045, 0.045, 0, 0.05, 0, steel); link.position.x = sx * (GAUGE / 2 + 0.2 + link.geometry.parameters.width / 2 - 0.1); bar.add(link); if (Math.abs(off.z) > 0.3) bar.add(slab(0.05, 0.045, Math.abs(off.z), sx * (Math.abs(off.x) - 0.2), 0.05, off.z / 2, steel)); g.add(bar); q.bar = bar; q.barAt = toe;
    for (let i = 0; i < 4; i++) { a.at(f0 - TOE + 0.1 + i * 0.72, _v); const c = slab(GAUGE + 0.75, 0.03, 0.2, 0, 0, 0, dark); c.position.set(_v.x, YD + 0.012, _v.z); c.rotation.y = yaw; g.add(c); }
  }
  _pose(q) {
    const k = ease.inOutCubic(clamp01(q.t / THROW)), s = q.p.state ? k : 1 - k, [m, n] = q.angles, over = q.t < THROW ? Math.sin(k * Math.PI) * 0.06 : 0; q.plate.rotation.z = m + (n - m) * s + over; q.plate.position.x = q.hint > 0 ? Math.sin(q.hint * 60) * 0.02 : 0; if (q.handle) q.handle.rotation.z = HANDLE * (1 - 2 * s) * (Math.cos(n) < Math.cos(m) ? 1 : -1) * -1;
    if (q.blades.length) { const ang = SWING / (TOE + HEEL); q.blades[0].rotation.y = -q.side * ang * s; q.blades[1].rotation.y = q.side * ang * (1 - s); const c = Math.cos(q.bar.rotation.y), sn = Math.sin(q.bar.rotation.y), x = q.side * SWING * (0.5 - s) * 0.9; q.bar.position.set(q.barAt.x + c * x, q.barAt.y, q.barAt.z - sn * x); }
    if (q.lit) q.lit.forEach((l, i) => { const on = (s > 0.5 ? 1 : 0) === i && q.t >= THROW * 0.5; if (l.on !== on) { l.on = on; for (const j of l.ls) q.lens.set(j, on ? AMBER : DARK); } if (l.glare) l.glare.on = on; });
  }
  update(dt) { for (const q of this.map.values()) { q.target.alive = this.yard.on && q.P.enabled; if (dt <= 0) continue; if (q.quiet > 0) q.quiet -= dt; const moving = q.t < THROW || q.hint > 0; q.t = Math.min(THROW, q.t + dt); q.hint = Math.max(0, q.hint - dt); if (moving) this._pose(q); } }
  reset() { for (const q of this.map.values()) { q.p.state = q.p.set ?? 0; q.p.locked = false; q.t = THROW; q.quiet = q.hint = 0; q.target.alive = this.yard.on && q.P.enabled; if (q.lens) { for (const l of q.lit) l.on = null; this.ctx.combat.register(q.target); } this._pose(q); } }
}
/** Tongue of a switch: a rail section that thins out towards the toe. Origin at its heel. */
function blade(road, fork, side, heel) {
  const N = 9, pos = [], idx = [], c = new Vector3(), d = new Vector3(); for (let i = 0; i <= N; i++) {
    const k = i / N, s = fork - TOE + k * (TOE + HEEL); road.at(s, c); road.dir(s, d); const nx = -d.z * side, nz = d.x * side, w = 0.018 + 0.062 * Math.min(1, k * 1.5), h = RAIL_H + 0.012 - 0.03 * (1 - Math.min(1, k * 4)), o = GAUGE / 2 + 0.035; // the outer face stays on the running edge
    for (const [u, y] of [[o - w - 0.03, 0.01], [o - w, h], [o, h], [o + 0.01, 0.01]]) pos.push(c.x + nx * u - heel.x, y, c.z + nz * u - heel.z);
  }
  const quad = (a, b, e, f) => (side < 0 ? idx.push(a, b, e, a, e, f) : idx.push(a, e, b, a, f, e)); for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = a + 4; quad(a, b, b + 1, a + 1); } quad(0, 1, 2, 3); quad(N * 4 + 3, N * 4 + 2, N * 4 + 1, N * 4);
  let g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) + p.getY(i); uv[i * 2 + 1] = p.getZ(i); } g.setAttribute('uv', new BufferAttribute(uv, 2)); ensureWearAttributes(g); return g;
}
