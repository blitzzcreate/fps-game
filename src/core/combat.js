// Damage, hit testing, projectiles and explosions. Everything that can be hurt registers a target here.
import { Vector3, Matrix4 } from 'three';
import { TEAM } from './config.js';
import { clamp } from './math.js'; import { WASH } from '../world/layout.js'; import { makePath } from './magnet.js';

const _leg = new Vector3(), _o = new Vector3(), _d = new Vector3(), _inv = new Matrix4(), _p = new Vector3(), _q = new Vector3(), _s = new Vector3(), _n = new Vector3(), _hn = new Vector3(), _seg = new Vector3(), _c = new Vector3();
let nextId = 1;
/** The way of a bent shot as one sees it: from the muzzle, and without what lies nearer to the eye than that (it would begin with a step back). The end of it always stays. */
const trace = (eye, muzzle, via) => { const d = eye.distanceToSquared(muzzle), n = via.length - 1; return [muzzle.clone(), ...via.filter((p, i) => i > 0 && (i === n || eye.distanceToSquared(p) > d)).map((p) => p.clone())]; };

/**
 * Target: { id?, team, alive, root:Object3D, hitboxes:[Hitbox], platform?, radius?, onDamage(info) -> {dealt, killed, blocked}|void, aimPoint?(out), velocity?(out) }
 * Hitbox: { node:Object3D, type:'sphere'|'capsule'|'box', c:[x,y,z], r, h (capsule, along Y), s:[w,h,d] (box), zone:'body'|'head'|'core'|'armor'|'shield'|'limb'|..., mult, surface, enabled? }
 * Hitbox shapes live in the local space of `node`, so they follow the animation. Owners must call root.updateMatrixWorld() after animating.
 */
export class Combat {
  constructor(ctx) { this.ctx = ctx; this.targets = new Set(); this.projectiles = []; this._dead = []; this._path = makePath(); }
  register(t) { t.id ??= `t${nextId++}`; t.alive ??= true; this.targets.add(t); return t; }
  unregister(t) { this.targets.delete(t); }
  reset() { this.projectiles.length = 0; }

  _rayHitbox(hb, o, d, max, outN) {
    _inv.copy(hb.node.matrixWorld).invert(); _o.copy(o).applyMatrix4(_inv); _d.copy(d).transformDirection(_inv);
    const sc = hb.node.matrixWorld.getMaxScaleOnAxis() || 1; _o.x -= hb.c?.[0] ?? 0; _o.y -= hb.c?.[1] ?? 0; _o.z -= hb.c?.[2] ?? 0; const lm = max / sc; let t = -1;
    if (hb.type === 'box') {
      let t0 = 0, t1 = lm, ax = -1; const h = [hb.s[0] / 2, hb.s[1] / 2, hb.s[2] / 2], oo = [_o.x, _o.y, _o.z], dd = [_d.x, _d.y, _d.z];
      for (let i = 0; i < 3; i++) { if (Math.abs(dd[i]) < 1e-9) { if (Math.abs(oo[i]) > h[i]) return -1; continue; } let a = (-h[i] - oo[i]) / dd[i], b = (h[i] - oo[i]) / dd[i]; if (a > b) { const s = a; a = b; b = s; } if (a > t0) { t0 = a; ax = i; } if (b < t1) t1 = b; if (t0 > t1) return -1; }
      t = t0; outN.set(0, 0, 0); if (ax >= 0) outN.setComponent(ax, dd[ax] > 0 ? -1 : 1); else outN.copy(_d).negate();
    } else {
      // Sphere, or capsule along local Y via its closest sphere.
      const r = hb.r; let cy = 0;
      if (hb.type === 'capsule') {
        const half = Math.max(0, hb.h / 2 - r); // closest approach between ray and segment
        const b = _d.y, dO = _d.dot(_o), e = _o.y, den = 1 - b * b; let tr = den > 1e-6 ? (b * e - dO) / den : 0; tr = Math.max(0, tr); cy = clamp(_o.y + _d.y * tr, -half, half);
      }
      const ox = _o.x, oy = _o.y - cy, oz = _o.z, B = ox * _d.x + oy * _d.y + oz * _d.z, C = ox * ox + oy * oy + oz * oz - r * r; if (C > 0 && B > 0) return -1; const D = B * B - C; if (D < 0) return -1;
      t = Math.max(0, -B - Math.sqrt(D)); if (t > lm) return -1; outN.set(ox + _d.x * t, oy + _d.y * t, oz + _d.z * t).normalize();
    }
    outN.transformDirection(hb.node.matrixWorld); return t * sc;
  }
  /** Bullets lose to water: the share of a shot that arrives at a point. Explosions are not reduced. */
  _wet(point) { const W = this.ctx.physics.waters; return W?.list.length && W.sunk(point) > WASH.sunk ? WASH.bullet : 1; }
  /** Where a shot of so many metres goes into the water: an `impact` of its own, with surface 'water', beside whatever it hits in the end. */
  _splash(o, dir, dist, team, weapon) { const W = this.ctx.physics.waters, t = W?.list.length ? W.ray(o, dir, dist) : -1; if (t >= 0) this.ctx.events.emit('impact', { point: new Vector3().copy(dir).multiplyScalar(t).add(o), normal: new Vector3(0, 1, 0), dir, surface: 'water', team, weapon, platform: null, node: null, target: null }); }
  /**
   * Nearest target hit along the way of a shot. opts: {team} skips that team, {ignore:Set|target}, {straight: true} asks the line itself, whatever a magnet would make of it (projectiles, eyes). Returns {target, hitbox, zone, mult, distance, point, normal, surface} or null.
   * While a coil bends the shot (core/magnet.js) the pieces of its path are asked one after the other, each only as far as the next wall; distance is along the path, and the answer says `bent: true` if the target lies behind the bend.
   */
  raycastTargets(o, dir, max, opts = {}) { const M = this.ctx.physics.magnet; if (M?.any && !opts.straight) { const path = M.bend(o, dir, max, this._path); if (path.bent && !this._aimed(o, dir, max, opts.team)) return this._along(path, opts); } return this._targetsOn(o, dir, max, opts); }
  /** Is there an amber plate (a target with `plate`) in the line of the shot? Then it goes where it was aimed: nobody should have to guess how to hit the plate that turns the magnet off. */
  _aimed(o, dir, range, team) { let best = range; for (const t of this.targets) if (t.plate && t.alive && t.team !== team) { _c.setFromMatrixPosition(t.root.matrixWorld); const pr = _p.subVectors(_c, o).dot(dir); if (pr < 0 || pr > best || _p.lengthSq() - pr * pr > 1) continue; for (const hb of t.hitboxes) { const d = this._rayHitbox(hb, o, dir, best, _hn); if (d >= 0) best = d; } } return best < range && !this.ctx.physics.raycast(o, dir, best, { solidOnly: true }); }
  _along(path, opts) { let gone = 0; const q = { ...opts, brass: false }; for (let i = 1; i < path.n; i++) { const a = path.points[i - 1], d = _leg.subVectors(path.points[i], a), len = d.length(); if (len < 1e-6) continue; d.multiplyScalar(1 / len); const w = this.ctx.physics.raycast(a, d, len, { solidOnly: true }), behind = (q.brass = gone + 1e-3 >= path.straight), h = this._targetsOn(a, d, w ? w.distance : len, q); if (h) { h.distance += gone; h.bent = behind; return h; } if (w) return null; gone += len; } return null; }
  /** The same for one straight line. opts.brass: leave out whoever is made of brass: no shot comes round a corner to them. */
  _targetsOn(o, dir, max, opts) {
    let best = max, res = null;
    for (const t of this.targets) {
      if ((opts.brass && t.brass) || !t.alive || t.team === opts.team || t === opts.ignore || opts.ignore?.has?.(t)) continue;
      if (t.radius && t.root) { _c.setFromMatrixPosition(t.root.matrixWorld); if (t.center) _c.add(t.center); const L = _p.subVectors(_c, o), pr = L.dot(dir); if (pr < -t.radius || pr > best + t.radius || L.lengthSq() - pr * pr > t.radius * t.radius) continue; }
      for (const hb of t.hitboxes) { if (hb.enabled === false) continue; const dd = this._rayHitbox(hb, o, dir, best, _hn); if (dd >= 0 && dd < best) { best = dd; res = { target: t, hitbox: hb, zone: hb.zone ?? 'body', mult: hb.mult ?? 1, distance: dd, normal: _hn.clone(), surface: hb.surface ?? 'robot' }; } }
    }
    if (res) res.point = new Vector3().copy(dir).multiplyScalar(best).add(o);
    return res;
  }
  /**
   * Instant shot. opts: {origin, dir, range=300, damage, team, weapon, source, falloff:[start,end,minMult], pierce=0, impulse, muzzle:Vector3 (visual start), quiet}
   * Emits 'tracer', 'impact' and 'hit'. Returns the list of target hits.
   */
  hitscan(opts) {
    const { origin, dir, range = 300, damage, team = TEAM.PLAYER, weapon = '', pierce = 0, falloff, source } = opts, M = this.ctx.physics.magnet; if (M?.any) { const path = M.bend(origin, dir, range, this._path); if ((path.bent || path.eaten) && !this._aimed(origin, dir, range, team)) return this._bent(opts, path); } const hits = [], seen = new Set(); let left = pierce, end = null; const o = _s.copy(origin).clone(); let travelled = 0;
    const world = this.ctx.physics.raycast(o, dir, range, { visual: true }); const wd = world ? world.distance : range;
    for (;;) {
      const h = this._targetsOn(o, dir, wd - travelled, { team, ignore: seen }); if (!h) break; seen.add(h.target); const dist = travelled + h.distance;
      let dmg = damage; if (falloff) dmg *= clamp(1 - ((dist - falloff[0]) / (falloff[1] - falloff[0])) * (1 - falloff[2]), falloff[2], 1); dmg *= this._wet(h.point);
      const r = this.damage(h.target, { amount: dmg * h.mult, point: h.point, normal: h.normal, dir: dir.clone(), zone: h.zone, hitbox: h.hitbox, weapon, team, source, type: 'bullet', distance: dist, impulse: opts.impulse ?? 1 });
      hits.push({ ...h, ...r, distance: dist }); this.ctx.events.emit('impact', { point: h.point, normal: h.normal, dir, surface: r.blocked ? 'shield' : h.surface, team, weapon, platform: h.target.platform ?? null, node: h.hitbox.node, target: h.target, zone: h.zone });
      if (left-- <= 0 || r.blocked) { end = h.point; break; }
    }
    if (!end) { if (world) { end = world.point; this.ctx.events.emit('impact', { point: world.point, normal: world.normal, dir, surface: world.surface, team, weapon, platform: world.platform, node: null, target: null }); } else end = new Vector3().copy(dir).multiplyScalar(range).add(origin); }
    this._splash(origin, dir, end.distanceTo(origin), team, weapon);
    if (!opts.quiet) this.ctx.events.emit('tracer', { from: (opts.muzzle ?? origin).clone(), to: end.clone(), team, weapon });
    return hits;
  }
  /** The same for a shot that goes past a live coil: piece by piece along its path, until something stops it or a face eats it. 'tracer' has the way in `points` as well, hits behind the bend say `bent: true`, and a face that eats one says 'coil:eat'. */
  _bent(opts, path) {
    const { origin, damage, team = TEAM.PLAYER, weapon = '', pierce = 0, falloff, source } = opts, ev = this.ctx.events, hits = [], seen = new Set(), pts = path.points.slice(0, path.n).map((p) => p.clone()), { straight, eaten } = path, via = [pts[0]]; let left = pierce, gone = 0, end = null; const d = new Vector3();
    for (let i = 1; i < pts.length && !end; i++) {
      const a = pts[i - 1], len = d.subVectors(pts[i], a).length(); if (len < 1e-6) continue; d.multiplyScalar(1 / len); const dir = d.clone(), world = this.ctx.physics.raycast(a, dir, len, { visual: true }), wd = world ? world.distance : len, bent = gone + 1e-3 >= straight;
      for (;;) {
        const h = this._targetsOn(a, dir, wd, { team, ignore: seen, brass: bent }); if (!h) break; seen.add(h.target); const dist = gone + h.distance; let dmg = damage; if (falloff) dmg *= clamp(1 - ((dist - falloff[0]) / (falloff[1] - falloff[0])) * (1 - falloff[2]), falloff[2], 1);
        const r = this.damage(h.target, { amount: dmg * h.mult, point: h.point, normal: h.normal, dir, zone: h.zone, hitbox: h.hitbox, weapon, team, source, type: 'bullet', distance: dist, impulse: opts.impulse ?? 1, bent }); hits.push({ ...h, ...r, distance: dist, bent }); ev.emit('impact', { point: h.point, normal: h.normal, dir, surface: r.blocked ? 'shield' : h.surface, team, weapon, platform: h.target.platform ?? null, node: h.hitbox.node, target: h.target, zone: h.zone });
        if (left-- <= 0 || r.blocked) { end = h.point; break; }
      }
      if (!end && world) { end = world.point; ev.emit('impact', { point: world.point, normal: world.normal, dir, surface: world.surface, team, weapon, platform: world.platform, node: null, target: null }); } gone += len; via.push(end ?? pts[i]);
    }
    if (!end) { end = pts.at(-1); if (eaten) ev.emit('coil:eat', { platform: eaten.platform.id, coil: eaten.coil, pos: end.clone(), what: 'shot' }); } if (!opts.quiet) ev.emit('tracer', { from: (opts.muzzle ?? origin).clone(), to: end.clone(), team, weapon, bent: true, points: trace(origin, opts.muzzle ?? origin, via) }); return hits;
  }
  /** Apply damage to a target. Zone multipliers must already be in info.amount. Returns {dealt, killed, blocked}. */
  damage(target, info) {
    if (!target.alive) return { dealt: 0, killed: false, blocked: false };
    const r = target.onDamage?.(info) ?? {}; const res = { dealt: r.dealt ?? info.amount, killed: !!r.killed, blocked: !!r.blocked };
    this.ctx.events.emit('hit', { target, zone: info.zone, amount: res.dealt, killed: res.killed, blocked: res.blocked, point: info.point, dir: info.dir, weapon: info.weapon, team: info.team, type: info.type, ...(info.bent ? { bent: true } : null) });
    return res;
  }
  /**
   * Moving projectile. opts: {kind, pos, vel, team, damage, radius=0.08, splash:{radius,damage}, gravity=0, life=6, homing:{target|point, turn}, bounce, fuse, source, onHit(hit), data}
   * kind picks the look: 'bolt','heavybolt','grenade','rocket','missile','shell','harpoon','lance','plasma','debris'. FX draws everything in combat.projectiles.
   */
  spawnProjectile(opts) { const p = { id: nextId++, kind: 'bolt', radius: 0.08, gravity: 0, life: 6, team: TEAM.ENEMY, damage: 10, age: 0, alive: true, ...opts, pos: opts.pos.clone(), vel: opts.vel.clone() }; p.prev = p.pos.clone(); this.projectiles.push(p); this.ctx.events.emit('projectile:spawn', { p }); return p; }
  /**
   * Radial damage. opts: {pos, radius, damage, team, source, kind='medium' ('small'|'medium'|'large'|'boss'|'grenade'|'barrel'), selfDamage=0.5, impulse, platform}
   * team is the attacker; NEUTRAL hurts everyone. Emits 'explosion'.
   */
  explode(opts) {
    const { pos, radius, damage, team = TEAM.NEUTRAL, source, kind = 'medium' } = opts; const victims = [];
    for (const t of this.targets) {
      if (!t.alive) continue; const own = t.team === team && team !== TEAM.NEUTRAL; if (own && !(t.team === TEAM.PLAYER && opts.selfDamage !== 0)) continue;
      const c = t.aimPoint ? t.aimPoint(_q) : _q.setFromMatrixPosition(t.root.matrixWorld); const dist = Math.max(0, c.distanceTo(pos) - (t.blastRadius ?? 0.4)); if (dist > radius) continue;
      if (!opts.throughWalls && !this.ctx.physics.clearLine(_seg.copy(pos).addScaledVector(_n.set(0, 1, 0), 0.25), c) && dist > 1.2) continue; victims.push([t, dist, c.clone()]);
    }
    this.ctx.events.emit('explosion', { pos: pos.clone(), radius, kind, team, platform: opts.platform ?? null, source, normal: opts.normal ?? new Vector3(0, 1, 0) });
    for (const [t, dist, c] of victims) { const k = (1 - (dist / radius) ** 1.4 * 0.85) * (t.team === team && team !== TEAM.NEUTRAL ? opts.selfDamage ?? 0.5 : 1); this.damage(t, { amount: damage * k, point: c, normal: _n.set(0, 1, 0).clone(), dir: c.clone().sub(pos).normalize(), zone: 'body', weapon: opts.weapon ?? kind, team, source, type: 'explosive', impulse: (opts.impulse ?? 8) * k, origin: pos.clone() }); }
  }
  update(dt) {
    if (dt <= 0) return; const { physics, events } = this.ctx;
    for (const p of this.projectiles) {
      if (!p.alive) continue; p.age += dt; p.life -= dt; if (p.fuse !== undefined) { p.fuse -= dt; if (p.fuse <= 0) { this._detonate(p, p.pos, _n.set(0, 1, 0), null); continue; } } if (p.life <= 0) { p.alive = false; if (p.explodeOnExpire) this._detonate(p, p.pos, _n.set(0, 1, 0), null); continue; }
      if (p.kind === 'grenade' && physics.magnet?.any && this._drawn(p, dt)) continue; if (p.gravity) p.vel.y -= p.gravity * dt;
      if (p.homing) { const h = p.homing; const tp = h.point ?? (h.target?.alive ? h.target.aimPoint?.(_q) ?? _q.setFromMatrixPosition(h.target.root.matrixWorld) : null); if (tp && p.age > (h.delay ?? 0)) { const sp = p.vel.length(); _p.subVectors(tp, p.pos).normalize(); _q.copy(p.vel).normalize(); const ang = Math.acos(clamp(_q.dot(_p), -1, 1)); if (ang > 1e-4) { _q.lerp(_p, clamp((h.turn * dt) / ang, 0, 1)).normalize(); p.vel.copy(_q).multiplyScalar(sp); } } }
      if (p.accel) p.vel.multiplyScalar(1 + p.accel * dt);
      p.prev.copy(p.pos); const len = p.vel.length() * dt; if (len < 1e-6) continue; const dir = _seg.copy(p.vel).normalize().clone();
      this._splash(p.pos, dir, len, p.team, p.kind); const w = physics.raycast(p.pos, dir, len + p.radius, {}); const th = this.raycastTargets(p.pos, dir, w ? w.distance : len + p.radius, { team: p.team, ignore: p.ignore, straight: true });
      if (th) { const h = { point: th.point, normal: th.normal, target: th.target, zone: th.zone, mult: th.mult, hitbox: th.hitbox, surface: th.surface, platform: th.target.platform ?? null }; if (p.bounce && !p.stick) { p.fuse = 0.0001; p.pos.copy(th.point); continue; } if (p.damage) h.result = this.damage(th.target, { amount: p.damage * th.mult * this._wet(th.point), point: th.point, normal: th.normal, dir, zone: th.zone, hitbox: th.hitbox, weapon: p.kind, team: p.team, source: p.source, type: p.dmgType ?? 'bullet', impulse: p.impulse ?? 1 }); this._detonate(p, th.point, th.normal, h, dir); continue; }
      if (w) {
        if (p.bounce) { p.pos.copy(w.point).addScaledVector(w.normal, p.radius + 0.01); const vn = p.vel.dot(w.normal); p.vel.addScaledVector(w.normal, -vn * (1 + p.bounce)); p.vel.multiplyScalar(0.72); if (w.platform === null) p.vel.z += (this.ctx.convoy?.speed ?? 0) * 0.6; if (Math.abs(vn) > 1.2) events.emit('projectile:bounce', { p, point: w.point.clone(), normal: w.normal, surface: w.surface, speed: Math.abs(vn) }); continue; }
        this._detonate(p, w.point, w.normal, w, dir); continue;
      }
      p.pos.addScaledVector(p.vel, dt); if (p.pos.y < physics.groundY - 3) p.alive = false;
    }
    if (this.projectiles.some((p) => !p.alive)) this.projectiles = this.projectiles.filter((p) => p.alive || (events.emit('projectile:end', { p }), false));
  }
  /** A grenade near a live coil is steel like any other: it is pulled, and at the face it sticks until its fuse goes or the coil does. */
  _drawn(p, dt) { const M = this.ctx.physics.magnet, c = M.holds(p.pos); if (!c) { M.pull(p.pos, _p); p.vel.multiplyScalar(Math.exp(-0.035 * _p.length() * dt)); /* or it would swing round it for ever */ p.vel.addScaledVector(_p, dt); p.stuck = null; return false; } if (p.stuck !== c) { p.stuck = c; this.ctx.events.emit('coil:eat', { platform: c.platform.id, coil: c.coil, pos: p.pos.clone(), what: 'grenade' }); } p.vel.set(0, 0, 0); p.prev.copy(p.pos); return true; }
  _detonate(p, point, normal, hit, dir) {
    p.alive = false; p.pos.copy(point); p.onHit?.(hit, p); const e = this.ctx.events;
    e.emit('projectile:hit', { p, point: point.clone(), normal: normal.clone(), hit });
    if (p.splash) this.explode({ pos: point.clone().addScaledVector(normal, 0.12), radius: p.splash.radius, damage: p.splash.damage, team: p.team, source: p.source, kind: p.splash.kind ?? 'medium', weapon: p.kind, platform: hit?.platform ?? null, normal: normal.clone(), impulse: p.splash.impulse, selfDamage: p.splash.selfDamage });
    else if (hit) e.emit('impact', { point: point.clone(), normal: normal.clone(), dir: dir ?? p.vel.clone().normalize(), surface: hit.surface ?? 'metal', team: p.team, weapon: p.kind, platform: hit.platform ?? null, node: hit.hitbox?.node ?? null, target: hit.target ?? null, zone: hit.zone });
  }
}
