// Kinematic physics for moving vehicles.
//
// Every vehicle is a Platform: a rigid frame that owns colliders in its own local space. Bodies (player, robots)
// are capsules moved with moveBody(); they are carried by whatever platform they stand on, and body.vel is always
// relative to body.platform (or to the convoy frame while airborne). Raycasts run against colliders, or against the
// visual triangle mesh of a platform when one has been supplied with platform.setVisualMesh().
import { Vector3, Matrix4, Quaternion, Box3, Group, Ray, Euler, DoubleSide } from 'three';

import { clamp } from './math.js'; import { Draughts } from './draught.js'; import { Waters } from './water.js'; import { Ice, Lid } from './ice.js'; import { Current } from './current.js'; import { Melt } from './melt.js'; import { Magnet } from './magnet.js';

const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3(), _n = new Vector3(), _o = new Vector3(), _p = new Vector3();
const _r1 = new Vector3(), _r2 = new Vector3(), _w = new Vector3(), _segBox = new Box3(), _m = new Matrix4();
const UP = new Vector3(0, 1, 0);
const SUB = 1 / 120;
const SKIN = 0.012;

export class Collider {
  /** def: {name,type:'box'|'cyl',kind,surface,c:[x,y,z],s:[w,h,d]|r,h, rx,ry,rz, tags, solid} */
  constructor(def) {
    this.def = def; this.name = def.name ?? ''; this.type = def.type ?? 'box'; this.kind = def.kind ?? 'block';
    this.surface = def.surface ?? 'metal'; this.tags = def.tags ?? []; this.enabled = def.enabled ?? true; this.solid = def.solid ?? true;
    this.center = new Vector3(...def.c);
    this.half = this.type === 'cyl' ? new Vector3(def.r, def.h / 2, def.r) : new Vector3(def.s[0] / 2, def.s[1] / 2, def.s[2] / 2);
    this.quat = new Quaternion(); this.inv = new Quaternion(); this.rotated = false;
    if (def.rx || def.ry || def.rz) { this.quat.setFromEuler(_euler(def.rx ?? 0, def.ry ?? 0, def.rz ?? 0)); this.rotated = true; }
    /** A conveyor belt (def.along: unit [x, z] on the platform) and how fast it runs along that right now, m/s, signed. Whoever drives it writes `speed`; moveBody() carries people by it. */ this.along = def.along ? new Vector3(def.along[0], 0, def.along[1]) : null; this.speed = 0;
    /** It never moves, but somebody else draws it (the floor of a pan), so it is not in the static mesh of its platform and bullets ask the box. */ this.bare = !!def.bare;
    this.aabb = new Box3(); this.refresh();
  }
  /** Call after changing center, half or quat at runtime (doors, carriages, crane loads). */
  refresh() {
    this.inv.copy(this.quat).invert();
    const h = this.half;
    if (!this.rotated) { this.aabb.min.copy(this.center).sub(h); this.aabb.max.copy(this.center).add(h); return this; }
    this.aabb.makeEmpty();
    for (let i = 0; i < 8; i++) this.aabb.expandByPoint(_a.set(i & 1 ? h.x : -h.x, i & 2 ? h.y : -h.y, i & 4 ? h.z : -h.z).applyQuaternion(this.quat).add(this.center));
    return this;
  }
  /** Signed distance from a platform-local point; writes the outward normal (platform-local) to outN. */
  distance(p, outN) {
    _p.subVectors(p, this.center); if (this.rotated) _p.applyQuaternion(this.inv);
    const h = this.half; let sd;
    if (this.type === 'cyl') {
      const len = Math.hypot(_p.x, _p.z), dr = len - h.x, dy = Math.abs(_p.y) - h.y, sy = _p.y < 0 ? -1 : 1, ux = len > 1e-6 ? _p.x / len : 1, uz = len > 1e-6 ? _p.z / len : 0;
      if (dr <= 0 && dy <= 0) { if (dr > dy) { outN.set(ux, 0, uz); sd = dr; } else { outN.set(0, sy, 0); sd = dy; } }
      else { const a = Math.max(dr, 0), b = Math.max(dy, 0); sd = Math.hypot(a, b); outN.set((ux * a) / sd, (sy * b) / sd, (uz * a) / sd); }
    } else {
      const qx = clamp(_p.x, -h.x, h.x), qy = clamp(_p.y, -h.y, h.y), qz = clamp(_p.z, -h.z, h.z);
      const dx = _p.x - qx, dy = _p.y - qy, dz = _p.z - qz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 1e-12) { sd = Math.sqrt(d2); outN.set(dx / sd, dy / sd, dz / sd); }
      else {
        const px = h.x - Math.abs(_p.x), py = h.y - Math.abs(_p.y), pz = h.z - Math.abs(_p.z);
        if (py <= px && py <= pz) { outN.set(0, _p.y < 0 ? -1 : 1, 0); sd = -py; } else if (px <= pz) { outN.set(_p.x < 0 ? -1 : 1, 0, 0); sd = -px; } else { outN.set(0, 0, _p.z < 0 ? -1 : 1); sd = -pz; }
      }
    }
    if (this.rotated) outN.applyQuaternion(this.quat);
    return sd;
  }
  /** Platform-local ray. Returns distance or -1; writes the normal to outN. Rays starting inside return -1. */
  ray(o, d, max, outN) {
    _o.subVectors(o, this.center); _d.copy(d); if (this.rotated) { _o.applyQuaternion(this.inv); _d.applyQuaternion(this.inv); }
    const h = this.half; let t = -1;
    if (this.type === 'cyl') {
      let best = Infinity;
      if (Math.abs(_d.y) > 1e-9) { const yy = _d.y > 0 ? -h.y : h.y, tt = (yy - _o.y) / _d.y; if (tt >= 0 && Math.hypot(_o.x + _d.x * tt, _o.z + _d.z * tt) <= h.x) { best = tt; outN.set(0, Math.sign(yy), 0); } }
      const A = _d.x * _d.x + _d.z * _d.z; if (A > 1e-9) { const B = _o.x * _d.x + _o.z * _d.z, C = _o.x * _o.x + _o.z * _o.z - h.x * h.x, D = B * B - A * C; if (D >= 0) { const tt = (-B - Math.sqrt(D)) / A; if (tt >= 0 && tt < best) { const y = _o.y + _d.y * tt; if (Math.abs(y) <= h.y) { best = tt; outN.set((_o.x + _d.x * tt) / h.x, 0, (_o.z + _d.z * tt) / h.x); } } } }
      t = best <= max ? best : -1;
    } else {
      let t0 = -Infinity, t1 = Infinity, ax = 0;
      for (let i = 0; i < 3; i++) {
        const oi = _o.getComponent(i), di = _d.getComponent(i), hi = h.getComponent(i);
        if (Math.abs(di) < 1e-9) { if (Math.abs(oi) > hi) return -1; continue; }
        let a = (-hi - oi) / di, b = (hi - oi) / di; if (a > b) { const s = a; a = b; b = s; }
        if (a > t0) { t0 = a; ax = i; } if (b < t1) t1 = b; if (t0 > t1) return -1;
      }
      if (t0 < 0 || t0 > max) return -1;
      t = t0; outN.set(0, 0, 0).setComponent(ax, _d.getComponent(ax) > 0 ? -1 : 1);
    }
    if (t >= 0 && this.rotated) outN.applyQuaternion(this.quat);
    return t;
  }
}
const _eul = new Euler(); function _euler(x, y, z) { return _eul.set(x, y, z, 'YXZ'); }

export class Platform {
  /** def: {id, name, colliders:[...], markers:[{name,type,p:[x,y,z],ry}], size:[w,h,l]} */
  constructor(def) {
    this.id = def.id; this.def = def; this.size = def.size;
    /** Add visuals here. Do not set its transform directly: ConvoySim owns it. */
    this.object3D = new Group(); this.object3D.name = `platform:${def.id}`; this.object3D.matrixAutoUpdate = false;
    this.position = this.object3D.position; this.quaternion = this.object3D.quaternion;
    this.colliders = (def.colliders ?? []).map((c) => (c.kind === 'ice' ? new Lid(c) : new Collider(c))); /** The conveyor belts among them. */ this.belts = this.colliders.filter((c) => c.along);
    this.markers = new Map(); for (const m of def.markers ?? []) this.markers.set(m.name, { ...m, pos: new Vector3(...m.p), ry: m.ry ?? 0 });
    this.matrix = new Matrix4(); this.prev = new Matrix4(); this.inv = new Matrix4(); this.delta = new Matrix4(); this.yawDelta = 0; this.dt = 1 / 60;
    this.enabled = true; this._visual = null; this.bounds = new Box3(); this.refreshBounds();
  }
  refreshBounds() { this.bounds.makeEmpty(); for (const c of this.colliders) this.bounds.union(c.aabb); if (this.bounds.isEmpty()) this.bounds.set(new Vector3(-1, -1, -1), new Vector3(1, 1, 1)); }
  addCollider(def) { const c = new Collider(def); this.colliders.push(c); if (c.along) this.belts.push(c); this.bounds.union(c.aabb); return c; }
  collider(name) { return this.colliders.find((c) => c.name === name); }
  /** The belt somebody with their feet at this platform-local point stands on, or null. Robots, who do not go through moveBody(), ask this and move `belt.along * belt.speed` along with it. */
  beltAt(p) { for (const c of this.belts) if (c.enabled && Math.abs(p.x - c.center.x) <= c.half.x && Math.abs(p.z - c.center.z) <= c.half.z && Math.abs(p.y - c.center.y - c.half.y) < 0.1) return c; return null; }
  marker(name) { const m = this.markers.get(name); if (!m) console.warn(`[platform ${this.id}] no marker "${name}"`); return m; }
  markersOf(type) { return [...this.markers.values()].filter((m) => m.type === type); }
  /** World position of a marker. */
  markerWorld(name, out = new Vector3()) { const m = this.marker(name); return m ? out.copy(m.pos).applyMatrix4(this.matrix) : out.copy(this.position); }
  /** Place without producing velocity (spawns, teleports). */
  teleport(x, y, z, yaw = 0) { this.position.set(x, y, z); this.quaternion.setFromAxisAngle(UP, yaw); this.object3D.updateMatrix(); this.matrix.copy(this.object3D.matrix); this.prev.copy(this.matrix); this.inv.copy(this.matrix).invert(); this.delta.identity(); this.yawDelta = 0; this.object3D.matrixWorldNeedsUpdate = true; return this; }
  /** Called once per tick after ConvoySim has moved the platform. */
  commit(dt) {
    this.prev.copy(this.matrix); this.object3D.updateMatrix(); this.matrix.copy(this.object3D.matrix); this.object3D.matrixWorldNeedsUpdate = true;
    this.delta.multiplyMatrices(this.matrix, _m.copy(this.inv)); this.inv.copy(this.matrix).invert(); this.dt = dt;
    const e = this.delta.elements; this.yawDelta = Math.atan2(e[8], e[10]);
  }
  toLocal(p, out = new Vector3()) { return out.copy(p).applyMatrix4(this.inv); }
  toWorld(p, out = new Vector3()) { return out.copy(p).applyMatrix4(this.matrix); }
  dirToLocal(d, out = new Vector3()) { return out.copy(d).transformDirection(this.inv); }
  dirToWorld(d, out = new Vector3()) { return out.copy(d).transformDirection(this.matrix); }
  /** Velocity of the platform surface at a world point, m/s in the convoy frame. */
  velocityAt(p, out = new Vector3()) { if (this.dt <= 0) return out.set(0, 0, 0); _w.copy(p).applyMatrix4(this.inv).applyMatrix4(this.prev); return out.subVectors(p, _w).multiplyScalar(1 / this.dt); }
  /** Supply a merged static mesh whose geometry has a boundsTree (three-mesh-bvh) for precise bullet hits. Its transform must be relative to object3D. */
  /** A mesh from buildBulletMesh(), or a function that makes one: it is called when the first bullet needs it, or by whoever reads visualBVH before that. */ setVisualMesh(mesh) { this._visual = mesh; }
  get visualBVH() { if (typeof this._visual === 'function') this._visual = this._visual(); return this._visual; }
}

export const makeBody = (o = {}) => ({
  pos: new Vector3(), vel: new Vector3(), radius: 0.35, height: 1.8, stepHeight: 0.42, snap: 0.35,
  platform: null, grounded: false, groundNormal: new Vector3(0, 1, 0), groundCollider: null, onSalt: false,
  /** The conveyor belt stood on (a Collider) or null. While it is set, vel is relative to the belt as well. */ belt: null, /** World velocity that belt gives, as of the last tick on it; zero once grounded elsewhere. */ beltVel: new Vector3(),
  /** Wind or a jet that blows at it, world m/s, level; whoever moves the body writes it before moveBody() (physics.draughts.at()). It is added for the move and is no part of vel afterwards. */ push: new Vector3(),
  /** Seconds since last grounded, for coyote time. */ airTime: 0,
  /** Vertical distance absorbed by step-up/snap this tick; smooth the camera with it. */ stepOffset: 0,
  /** Downward speed at the moment of landing this tick, else 0. */ landSpeed: 0,
  /** Yaw the platform turned this tick; add to view yaw. */ carryYaw: 0,
  /** Horizontal wall contacts this tick: {normal, collider, platform}. */ walls: [], ...o,
});

export class Physics {
  constructor(events) { /** Metres a body has been pushed out from under a car this tick. */ this._slid = 0; this.events = events; this.platforms = []; this.byId = new Map(); this.groundY = 0; this.time = 0; /** Moving air: gusts, jets, risers. */ this.draughts = new Draughts(this); /** Pounds and races. */ this.waters = new Waters(this); /** Sheets of ice on them, glaze, grit. */ this.ice = new Ice(this); /** Pans, bars, and what is live. */ this.current = new Current(this); /** Stones of salt, spouts, awnings, and where it is wet. */ this.melt = new Melt(this); /** Coils, what they pull, and steel that is a floor. */ this.magnet = new Magnet(this); }
  addPlatform(p) { this.platforms.push(p); this.byId.set(p.id, p); if (p.def?.sheets) this.ice.section(p); if (p.def?.pans) this.current.section(p); if (p.def?.stones) this.melt.section(p); if (p.def?.coils) this.magnet.section(p); return p; }
  removePlatform(p) { this.platforms = this.platforms.filter((x) => x !== p); this.byId.delete(p.id); }
  platform(id) { return this.byId.get(id); }

  /** Deepest capsule contact with one collider. a,b: capsule core segment ends, platform-local. */
  _capsule(c, a, b, outN) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 14; i++) { const m1 = lo + (hi - lo) * 0.382, m2 = lo + (hi - lo) * 0.618; const d1 = c.distance(_r1.lerpVectors(a, b, m1), _n), d2 = c.distance(_r2.lerpVectors(a, b, m2), _n); if (d1 <= d2) hi = m2; else lo = m1; }
    // The minimum is usually at an end for upright capsules; compare against both ends to stay exact there.
    const t = (lo + hi) / 2; let best = c.distance(_r1.lerpVectors(a, b, t), outN), nx = outN.x, ny = outN.y, nz = outN.z;
    let d = c.distance(a, outN); if (d <= best + 1e-5) { best = d; nx = outN.x; ny = outN.y; nz = outN.z; }
    d = c.distance(b, outN); if (d < best - 1e-5) { best = d; nx = outN.x; ny = outN.y; nz = outN.z; }
    outN.set(nx, ny, nz); return best;
  }

  /**
   * Advance a capsule body by dt. body.pos is the feet position in world space; body.vel is relative to body.platform
   * (convoy frame when airborne). The caller applies gravity and input to body.vel before calling. Set body.vel.y > 0 to jump.
   */
  moveBody(body, dt) {
    body.walls.length = 0; body.stepOffset = 0; body.landSpeed = 0; body.carryYaw = 0;
    if (dt <= 0) return body;
    const wasGrounded = body.grounded;
    if (body.platform) {
      if (!body.platform.enabled) { body.platform = null; body.grounded = false; }
      else { body.pos.applyMatrix4(body.platform.delta); body.carryYaw = body.platform.yawDelta; }
    }
    // A belt works like a small platform: its speed is added for the move and taken off again at the end if the body is still on one. Whoever leaves it keeps the speed.
    if (body.belt && body.belt.enabled && body.platform?.belts.includes(body.belt)) body.vel.add(body.platform.dirToWorld(body.belt.along, body.beltVel).multiplyScalar(body.belt.speed)); else if (body.grounded) body.beltVel.set(0, 0, 0); body.belt = null;
    const { push } = body, blown = push && (push.x !== 0 || push.z !== 0), ownX = body.vel.x, ownZ = body.vel.z; if (blown) { body.vel.x += push.x; body.vel.z += push.z; }
    const lifts = this._lifts(body, dt), steps = Math.max(1, Math.ceil(dt / SUB - 1e-6)), h = dt / steps;
    let grounded = false, gPlat = null, gCol = null, settled = false; this._slid = 0;
    const ref = _refVel; if (body.platform) body.platform.velocityAt(body.pos, ref); else ref.set(0, 0, 0);
    const fall0 = body.vel.y;
    for (let s = 0; s < steps; s++) {
      body.pos.addScaledVector(body.vel, h); grounded = false;
      for (let it = 0; it < 4; it++) {
        let any = false;
        for (const P of this.platforms) {
          if (!P.enabled || (lifts && P._through === body)) continue;
          _a.copy(body.pos); _a.y += body.radius; _b.copy(body.pos); _b.y += Math.max(body.height - body.radius, body.radius);
          _a.applyMatrix4(P.inv); _b.applyMatrix4(P.inv);
          _segBox.makeEmpty().expandByPoint(_a).expandByPoint(_b).expandByScalar(body.radius + SKIN);
          if (!_segBox.intersectsBox(P.bounds)) continue;
          for (const c of P.colliders) {
            if (!c.enabled || !c.solid || !c.aabb.intersectsBox(_segBox)) continue;
            const sd = this._capsule(c, _a, _b, _c), pen = body.radius - sd; if (pen <= -SKIN) continue;
            const nW = _nW.copy(_c).transformDirection(P.matrix);
            if (pen <= 1e-6) {
              // Touching but not penetrating: keep the ground contact alive between substeps.
              if (nW.y > 0.65) { P.velocityAt(body.pos, _pv); if (_rel.copy(body.vel).add(ref).sub(_pv).dot(nW) < 0.25) { grounded = true; gPlat = P; gCol = c; body.groundNormal.copy(nW); } }
              continue;
            }
            if (P._under !== body && nW.y < 0.5 && nW.y > -0.5 && body.stepHeight > 0 && (wasGrounded || grounded) && body.vel.y <= 0.5 && this._tryStep(body, P, nW)) { any = true; grounded = true; gPlat = P; gCol = c; break; }
            if (lifts && (nW.y < -0.1 || P._under === body) && this._aside(body, P, c, nW, pen, wasGrounded || grounded, dt)) { any = true; _a.copy(body.pos); _a.y += body.radius; _b.copy(body.pos); _b.y += Math.max(body.height - body.radius, body.radius); _a.applyMatrix4(P.inv); _b.applyMatrix4(P.inv); continue; }
            body.pos.addScaledVector(nW, pen); any = true;
            // A floor under somebody whose car has just come down level with it: the ride down is over already (the body was carried exactly as far), so its speed must not come back as a kick upwards.
            if (nW.y > 0.65 && ref.y < 0 && body.platform?.def?.lift && P !== body.platform) { if (body.vel.y < 0) body.vel.y = 0; settled = true; grounded = true; gPlat = P; gCol = c; body.groundNormal.copy(nW); _a.copy(body.pos); _a.y += body.radius; _b.copy(body.pos); _b.y += Math.max(body.height - body.radius, body.radius); _a.applyMatrix4(P.inv); _b.applyMatrix4(P.inv); continue; }
            P.velocityAt(body.pos, _pv); _rel.copy(body.vel).add(ref).sub(_pv); const vn = _rel.dot(nW);
            // Landing on a car: it has made its whole move for this tick already, so from here on the body counts relative to it. Otherwise the rest of the substeps would carry it up a second time and it would hop along above the floor.
            if (vn < 0 && nW.y > 0.65 && P.def?.lift && P !== body.platform) { body.vel.copy(_rel).addScaledVector(nW, -vn); ref.copy(_pv); body.platform = P; }
            else if (vn < 0) body.vel.addScaledVector(nW, -vn);
            if (nW.y > 0.65) { grounded = true; gPlat = P; gCol = c; body.groundNormal.copy(nW); }
            else if (Math.abs(nW.y) < 0.5 && body.walls.length < 6) body.walls.push({ normal: nW.clone(), collider: c, platform: P });
            _a.copy(body.pos); _a.y += body.radius; _b.copy(body.pos); _b.y += Math.max(body.height - body.radius, body.radius); _a.applyMatrix4(P.inv); _b.applyMatrix4(P.inv);
          }
        }
        if (!any) break;
      }
    }
    // Stick to the ground when walking down ramps and small steps.
    if (!grounded && wasGrounded && body.vel.y <= 0.01 && body.snap > 0) {
      const hit = this.raycast(_o2.copy(body.pos).addScaledVector(UP, 0.3), _down, 0.3 + body.snap, { solidOnly: true });
      if (hit && hit.normal.y > 0.65 && hit.platform) { const dy = hit.point.y - body.pos.y; if (dy <= 0.02) { body.pos.y += dy; body.stepOffset += dy; grounded = true; gPlat = hit.platform; gCol = hit.collider; body.groundNormal.copy(hit.normal); body.vel.y = 0; } }
    }
    // The salt itself.
    body.onSalt = false;
    if (body.pos.y <= this.groundY) { body.pos.y = this.groundY; if (body.vel.y < 0) body.vel.y = 0; body.onSalt = true; if (!grounded) { grounded = true; gPlat = null; gCol = null; body.groundNormal.copy(UP); } }
    // Keep velocity relative to the platform being stood on.
    if (grounded) {
      if (gPlat !== body.platform) { body.vel.add(ref); if (gPlat) body.vel.sub(gPlat.velocityAt(body.pos, _pv)); body.platform = gPlat; if ((body.vel.y > 0 && fall0 <= 0) || settled) body.vel.y = 0; }
      if (!wasGrounded) body.landSpeed = Math.max(0, -fall0);
      body.airTime = 0;
    } else { if (body.platform) { body.vel.add(ref); body.platform = null; } body.airTime += dt; }
    if (grounded && gPlat?.belts.length) { const c = gPlat.beltAt(_a.copy(body.pos).applyMatrix4(gPlat.inv)) ?? (gCol?.along ? gCol : null); /* the latter: tipping over its edge */ if (c) { body.belt = gCol = c; body.vel.sub(gPlat.dirToWorld(c.along, _pv).multiplyScalar(c.speed)); } }
    // The wind is taken off again. What a wall has already taken of it must not come back as a kick the other way.
    if (blown) { body.vel.x -= push.x; body.vel.z -= push.z; for (const { normal: n } of body.walls) { if (push.x * n.x + push.z * n.z >= 0) continue; const v = body.vel.x * n.x + body.vel.z * n.z, own = Math.max(0, ownX * n.x + ownZ * n.z); if (v > own) { body.vel.x -= n.x * (v - own); body.vel.z -= n.z * (v - own); } } }
    body.grounded = grounded; body.groundCollider = gCol;
    return body;
  }

  /**
   * Hoist cars and counterweights (platforms whose def has `lift`) move up to 0.7 m in one tick, more than their own thickness, and nobody may be caught by one. Settled here once per tick, before the body moves itself:
   * whoever was above one before it moved is above it afterwards, and one that comes down fast on somebody goes through them (its landing is the hazard's business, not a collision). True if any lift is near.
   */
  _lifts(body, dt) {
    let near = false; for (const P of this.platforms) {
      if (!P.def?.lift || !P.enabled) continue; P._through = P._under = null; const c = P.colliders[0], dx = body.pos.x - P.position.x, dz = body.pos.z - P.position.z; if (Math.abs(dx) > c.half.x + 1.2 || Math.abs(dz) > c.half.z + 1.2) continue; near = true; if (P === body.platform) continue;
      const rise = P.delta.elements[13], top = P.position.y + c.aabb.max.y, foot = body.pos.y; if (!c.enabled || foot > top + 0.5 || foot + body.height < top - c.half.y * 2 - 1.5) continue;
      const above = foot >= top - rise - 0.06; // above it before this tick's move?
      if (above && rise > 0 && foot < top && Math.abs(dx) < c.half.x + body.radius * 0.6 && Math.abs(dz) < c.half.z + body.radius * 0.6) body.pos.y = top; else if (!above && rise < -4 * dt) P._through = body; else if (rise < 0 && foot + body.stepHeight + 0.03 < top) P._under = body;
    } return near;
  }
  /**
   * Something solid overhead while a lift is involved: a gallery's edge over somebody who leans out of a rising car, or a car that settles on somebody's head. Pushing them down would leave them between two things that do
   * not give, so they slide sideways: in towards the middle of the car they ride, or out from under the one that comes down.
   */
  _aside(body, P, c, nW, pen, grounded, dt) {
    const ride = body.platform?.def?.lift && body.platform !== P ? body.platform : null;
    if (ride) { const dx = ride.position.x - body.pos.x, dz = ride.position.z - body.pos.z, d = Math.hypot(dx, dz); if (d < 0.05) return false; const s = Math.min(d, pen + 0.02) / d; body.pos.x += dx * s; body.pos.z += dz * s; return true; }
    if (!P.def?.lift || !grounded || P === body.platform) return false;
    const dx = body.pos.x - P.position.x, dz = body.pos.z - P.position.z, ox = c.half.x + body.radius - Math.abs(dx), oz = c.half.z + body.radius - Math.abs(dz), s = Math.min(pen + 0.02, 6 * dt - this._slid); if (s <= 0) return true; /* no faster than 6 m/s: it is a shove, not a jump cut */ this._slid += s; if (ox < oz) body.pos.x += (dx < 0 ? -1 : 1) * Math.min(s, ox + 0.01); else body.pos.z += (dz < 0 ? -1 : 1) * Math.min(s, oz + 0.01); return true;
  }

  _tryStep(body, P, nW) {
    const mx = -nW.x, mz = -nW.z, l = Math.hypot(mx, mz) || 1, reach = body.radius + 0.06;
    _o2.set(body.pos.x + (mx / l) * reach, body.pos.y + body.stepHeight + 0.05, body.pos.z + (mz / l) * reach);
    const hit = this.raycast(_o2, _down, body.stepHeight + 0.04, { solidOnly: true, platforms: [P] });
    if (!hit || hit.normal.y < 0.7) return false;
    const rise = hit.point.y - body.pos.y; if (rise < 0.015 || rise > body.stepHeight) return false;
    _p2.set(body.pos.x + (mx / l) * 0.08, hit.point.y + 0.012, body.pos.z + (mz / l) * 0.08);
    if (this.overlapsCapsule(_p2, body.radius * 0.92, body.height, 0.02)) return false;
    body.stepOffset += _p2.y - body.pos.y; body.pos.copy(_p2); if (body.vel.y < 0) body.vel.y = 0; return true;
  }

  /** True if a standing capsule at feet position pos would overlap solid geometry by more than slop. */
  overlapsCapsule(pos, radius, height, slop = 0.02) {
    const sa = _s1.copy(pos), sb = _s2.copy(pos); sa.y += radius + 0.01; sb.y += Math.max(height - radius, radius);
    for (const P of this.platforms) {
      if (!P.enabled) continue;
      const la = _s3.copy(sa).applyMatrix4(P.inv), lb = _s4.copy(sb).applyMatrix4(P.inv); const bx = _box2.makeEmpty().expandByPoint(la).expandByPoint(lb).expandByScalar(radius);
      if (!bx.intersectsBox(P.bounds)) continue;
      for (const c of P.colliders) if (c.enabled && c.solid && c.aabb.intersectsBox(bx) && this._capsule(c, la, lb, _n2) < radius - slop) return true;
    }
    return false;
  }

  /**
   * Nearest hit along a ray, or null. dir must be normalised.
   * opts: {visual:true} use triangle meshes where available (bullets); {solidOnly:true}; {platforms:[...]}; {salt:false} ignore the ground.
   * Hit: {point, normal, distance, platform, collider, surface}. platform is null for the salt.
   */
  raycast(o, dir, max = 500, opts = {}) {
    let best = max, res = null;
    for (const P of opts.platforms ?? this.platforms) {
      if (!P.enabled) continue;
      const lo = _l1.copy(o).applyMatrix4(P.inv), ld = _l2.copy(dir).transformDirection(P.inv);
      if (!_rayBox(lo, ld, P.bounds, best) && !(opts.visual && P.visualBVH)) continue;
      if (opts.visual && P.visualBVH) {
        const g = P.visualBVH.geometry; _ray.origin.copy(lo); _ray.direction.copy(ld);
        if (P.visualBVH.matrix) { _m2.copy(P.visualBVH.matrix).invert(); _ray.applyMatrix4(_m2); }
        const hit = g.boundsTree?.raycastFirst?.(_ray, DoubleSide);
        if (hit && hit.distance < best) {
          best = hit.distance; const n = hit.face.normal.clone(); if (n.dot(ld) > 0) n.negate();
          res = { point: new Vector3().copy(dir).multiplyScalar(best).add(o), normal: n.transformDirection(P.matrix), distance: best, platform: P, collider: null, surface: P.visualBVH.userData?.surfaceAt?.(hit) ?? 'metal' };
        }
        // Dynamic colliders (doors, carriages) are not part of the static visual mesh.
        for (const c of P.colliders) if (c.enabled && (c.bare || c.tags.includes('dynamic'))) { const t = c.ray(lo, ld, best, _n3); if (t >= 0 && t < best) { best = t; res = { point: new Vector3().copy(dir).multiplyScalar(t).add(o), normal: _n3.clone().transformDirection(P.matrix), distance: t, platform: P, collider: c, surface: c.surface }; } }
        continue;
      }
      for (const c of P.colliders) {
        if (!c.enabled || (opts.solidOnly && !c.solid) || (!c.solid && !opts.includeTriggers)) continue;
        const t = c.ray(lo, ld, best, _n3); if (t < 0 || t >= best) continue;
        best = t; res = { point: new Vector3().copy(dir).multiplyScalar(t).add(o), normal: _n3.clone().transformDirection(P.matrix), distance: t, platform: P, collider: c, surface: c.surface };
      }
    }
    if (opts.salt !== false && dir.y < -1e-6) { const t = (this.groundY - o.y) / dir.y; if (t >= 0 && t < best) res = { point: new Vector3().copy(dir).multiplyScalar(t).add(o), normal: new Vector3(0, 1, 0), distance: t, platform: null, collider: null, surface: 'salt' }; }
    return res;
  }
  /** Fast yes/no visibility test between two world points (colliders only). */
  clearLine(a, b, opts = {}) { const d = _cl.subVectors(b, a), len = d.length(); if (len < 1e-4) return true; d.multiplyScalar(1 / len); return !this.raycast(a, _cl2.copy(d), len - 0.02, { salt: false, ...opts }); }
  /** Highest walkable surface under a point. */
  groundBelow(p, max = 30, opts = {}) { return this.raycast(p, _down, max, { solidOnly: true, ...opts }); }
}
const _refVel = new Vector3(), _nW = new Vector3(), _pv = new Vector3(), _rel = new Vector3(), _o2 = new Vector3(), _p2 = new Vector3(), _down = new Vector3(0, -1, 0);
const _s1 = new Vector3(), _s2 = new Vector3(), _s3 = new Vector3(), _s4 = new Vector3(), _box2 = new Box3(), _n2 = new Vector3(), _n3 = new Vector3(), _l1 = new Vector3(), _l2 = new Vector3(), _ray = new Ray(), _m2 = new Matrix4(), _cl = new Vector3(), _cl2 = new Vector3();
function _rayBox(o, d, b, max) { let t0 = 0, t1 = max; for (let i = 0; i < 3; i++) { const oi = o.getComponent(i), di = d.getComponent(i), lo = b.min.getComponent(i), hi = b.max.getComponent(i); if (Math.abs(di) < 1e-9) { if (oi < lo || oi > hi) return false; continue; } let a = (lo - oi) / di, c = (hi - oi) / di; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return false; } return true; }
