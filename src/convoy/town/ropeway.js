// The ropeway of Basin Nine: endless lines of salt buckets over the roofs. Ride one, or shoot its release plate and two tonnes of salt come down.
// Everything that moves is moved from convoy.onTick(), inside the core's own step, so a rider is carried exactly as far as the bucket goes at any frame rate. update() only poses the looks.
// Where a bucket is follows from distances and clocks, not from the size of the step. Contract: section 16 of docs/ARCHITECTURE.md; src/stubs/ropeway.js is the plain stand-in with the same shape.
import { BoxGeometry, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three'; import { CONFIG, TEAM } from '../../core/config.js'; import { Spring, clamp, clamp01, ease } from '../../core/math.js'; import { BUCKET } from '../../world/layout.js';
import { Cable } from './cable.js'; import { Heaps, ground } from './heaps.js'; import { reach, strike } from './strike.js';
export { Cable };
export const SALT = { r: 2.4, robots: 260, player: 35 }, CRASH = { r: 1.6, robots: 80, player: 80 };
/** Seconds after the plate is struck: when the tub no longer carries anybody, when the salt has left it, when it is upside down (it counts as empty), when it starts back, when it is upright and can be ridden again. */
export const TIP = { slip: 0.12, pour: 0.28, over: 0.5, back: 0.68, up: 1.2, angle: 2.5 };
const ACC = 8 /* m/s^2 when a line stops and starts */, G = CONFIG.gravity, PART = 0.25 /* s a cut bucket hangs before it falls */, WHIP = 45 /* m/s the slack runs along a cut cable */, BOARD = 0.6 /* s off a bucket that still count as riding it: a hop */, LINGER = 1.5, UP = new Vector3(0, 1, 0), _a = new Vector3(), _b = new Vector3(), _c = new Vector3();
const TUB = BUCKET.drop + BUCKET.h;

/** Angle of the tub t seconds after the plate was struck. */
export function tilt(t) { return t <= 0 || t >= TIP.up ? 0 : t < TIP.over ? TIP.angle * ease.inQuad(t / TIP.over) : t < TIP.back ? TIP.angle : TIP.angle * (1 - ease.inOutCubic((t - TIP.back) / (TIP.up - TIP.back))); }

export class Ropeway {
  constructor(ctx, platforms) {
    this.ctx = ctx; const C = ctx.convoy; this.heaps = new Heaps(ctx, platforms); this.lines = []; this.buckets = []; this.loads = []; this.active = new Set(); this.owners = new Set(); this.now = 0; this.tick = 0; this.cache = new Map();
    for (const P of platforms) for (const d of P.def.lines ?? []) this.lines.push(this._line(P, d));
    this.free = C.buckets.map((v) => this._kit(v)); this.kits = [...this.free];
    const line = (id, l) => this.lines.find((x) => x.platform === id && x.id === l) ?? null;
    this.api = {
      lines: this.lines, buckets: this.buckets, pool: this.free, line,
      setActive: (id, on = true) => this.setActive(id, on), hold: (id, l, seconds = 3) => this.hold(line(id, l), seconds), release: (b, by = 'script') => this.release(b, by), cut: (id, l, at = 0, quiet = false) => this.cut(line(id, l), at, quiet), clear: () => this.clear(),
      nearest: (p, max = Infinity) => { let best = null, bd = max; for (const b of this.buckets) { const d = b.pos.distanceTo(p); if (d < bd) { bd = d; best = b; } } return best; },
      /** Where the load would land if the plate were struck now: it leaves the tub a moment later, so a little ahead of the bucket. World space. */ below: (b, out = new Vector3()) => b.line.P.toWorld(this._under(b, out), out),
      /** How many robots stand where the load would land. */ under: (b) => { let n = 0; reach(ctx, b.line.P, this._under(b, _c).clone(), SALT.r, () => n++); return n; },
      lanes: (id) => this.lanes(id), runs: (id) => this.runs(id),
      /** Someone too big to be a robot (the Paymaster) wants to know. fn({bucket, pos, platform, by, caught}) at every landing; return true and no heap is left there. catches({from, to, bucket, platform}): called as the salt falls; return true and it lands on you. Returns a function that ends it. Survives reset(). */
      onLand: (fn, { catches = null } = {}) => { const o = { fn, catches }; this.owners.add(o); return () => this.owners.delete(o); },
      /** Take a bucket off its line without a fall (somebody has torn it off). */ take: (b) => { if (!this.buckets.includes(b) || b.state === 'falling') return false; this._drop(b, 'taken'); return true; },
      /** A load that comes down at a point (world) by other means: same damage, same heap, same event. */ dump: (id, pos, { bucket = null, by = 'script' } = {}) => { const P = C.get(id); if (!P?.def.lines) return false; this._land({ b: bucket, P, by, at: ground(ctx, this.heaps, P, _a.copy(pos).setY(pos.y + 1), new Vector3()), rider: false }); return true; },
      heaps: this.heaps.list, /** Flatten heaps within r of a point (world); all of a section without one. */ flatten: (id, pos = null, r = 2.5) => { for (const h of [...this.heaps.list]) if (h.platform === id && (!pos || Math.hypot(h.base.x - h.P.toLocal(pos, _a).x, h.base.z - _a.z) < r)) this.heaps.remove(h); },
      /** Is the player on this bucket (or in the middle of a hop on it)? */ riding: (b) => this._aboard(b),
      /** Once per tick, from the owner. */ update: (dt = 0) => this.update(dt),
    };
    C.onTick((dt) => this.step(dt)); ctx.events.on('convoy:train', () => this.clear());
  }
  _emit(n, e) { this.ctx.events.emit(n, e); }
  _line(P, d) {
    const path = new Cable(d.pts), l = { id: d.id, platform: P.id, pts: d.pts, speed: d.speed, spacing: d.spacing, state: 'running', def: d, P, path, length: path.length, hold: 0, /** Speed now, m/s. */ v: d.speed, next: 0,
      /** For the lamps on the pylons: 'white' (runs), 'amber' (held), 'dark'. */ lamp: 'dark',
      /** The point on the cable s metres along, in the world; dir takes the direction of travel. */ at: (s, out = new Vector3(), dir = null) => { if (dir) P.dirToWorld(path.dir(s, dir), dir); return P.toWorld(path.at(s, out), out); }, /** Metres along the line nearest to a point in the world. */ nearest: (p) => path.nearest(P.toLocal(p, _c)) };
    return l;
  }
  /** What stays with one bucket of the pool for good: its plate, its target, its looks. */
  _kit(v) {
    const node = new Object3D(); node.name = 'release_plate'; node.position.copy(v.platform.marker('plate').pos); v.platform.object3D.add(node); const k = { id: v.id, v, P: v.platform, tub: v.platform.collider('tub'), node, b: null, joint: null, fill: null, sway: new Spring(22, 2.2), v0: 0 };
    k.target = { id: `plate:${v.id}`, team: TEAM.NEUTRAL, kind: 'plate', alive: false, root: node, platform: v.platform, radius: 0.5, blastRadius: 0.3, hitboxes: [{ node, type: 'sphere', c: [0, 0, 0], r: 0.29, zone: 'plate', mult: 0, surface: 'metal' }], aimPoint: (o) => (k.b ? o.copy(k.b.pos).add(node.position) : o.setFromMatrixPosition(node.matrixWorld)), velocity: (o) => k.P.velocityAt(k.b?.pos ?? k.P.position, o),
      onDamage: (i) => { if (i.team === TEAM.PLAYER && k.b) this.release(k.b, 'player'); return { dealt: 0, killed: false }; } };
    return k;
  }

  // ── buckets come and go
  _enter(l, s) {
    const k = this.free.shift(); if (!k) return null; const pos = l.at(s), b = (k.b = { id: k.id, platform: l.platform, line: l, s, pos, full: true, state: 'riding', t: -1, /** Angle of the tub, rad about its local X. */ tilt: 0, vehicle: k.P, node: k.node, target: k.target, kit: k, aboard: -9, retired: false, fall: null });
    k.tub.enabled = true; k.target.alive = true; this.ctx.convoy.put(k.id, pos.x, pos.y, pos.z); this._track(k, pos); this._looks(k); k.sway.reset(); k.v0 = l.v; this._pose(k, 0); this.ctx.combat.register(k.target); this.buckets.push(b); this._emit('bucket:enter', { bucket: b }); return b;
  }
  /** how: 'exit', 'tippler', 'off' (the section was switched off), 'crash', 'taken'. */
  _drop(b, how, quiet = false) {
    const i = this.buckets.indexOf(b), k = b.kit; if (i < 0) return; this.buckets.splice(i, 1); b.fall?.tele?.stop?.(); k.target.alive = false; k.b = null; k.tub.enabled = true; this.ctx.combat.unregister(k.target); this.ctx.convoy.hide(k.id); this.free.push(k); b.state = 'gone'; if (!quiet) this._emit('bucket:gone', { bucket: b, how });
  }
  /** Shots are tested before the next draw refreshes the matrices, so the plate's is set by hand. */
  _track(k, pos) { const n = k.node; n.matrixWorld.makeTranslation(pos.x + n.position.x, pos.y + n.position.y, pos.z + n.position.z); }
  _aboard(b) { return this.ctx.player?.body?.platform === b.vehicle || this.now - b.aboard < BOARD; }
  _inside(b) { const [W, , L] = b.line.P.size, l = b.line.P.toLocal(b.pos, _c); return Math.abs(l.x) < W / 2 - 0.9 && Math.abs(l.z) < L / 2 - 0.9; }

  setActive(id, on = true) {
    on = !!on; if (on === this.active.has(id)) return; const mine = this.lines.filter((l) => l.platform === id);
    if (!on) { this.active.delete(id); for (const l of mine) if (l.state !== 'down') l.lamp = 'dark'; for (const b of [...this.buckets]) if (b.platform === id && b.state !== 'falling') { if (this._aboard(b)) b.retired = true; else this._drop(b, 'off'); } return; } // whoever rides one is brought to the end of the ride
    if (this.ctx.convoy.train !== 4 || !mine.length) return; for (const o of [...this.active]) this.setActive(o, false); this.active.add(id); // the pool is enough for one section
    for (const l of mine) {
      if (l.state === 'down') continue; l.lamp = l.state === 'held' ? 'amber' : 'white'; if (l.state !== 'held') l.v = l.speed; const kept = this.buckets.filter((b) => b.line === l), first = (((kept[0]?.s ?? l.length - l.spacing / 2) % l.spacing) + l.spacing) % l.spacing; for (const b of kept) b.retired = false; let s = first; while (s + l.spacing < l.length) s += l.spacing;
      for (; s >= 0; s -= l.spacing) if (!kept.some((b) => Math.abs(b.s - s) < 1)) this._enter(l, s); l.next = l.spacing - first;
    }
  }
  hold(l, seconds) { if (!l || l.state === 'down') return false; if (!(seconds > 0)) { if (l.state === 'held') l.hold = 0; return true; } l.hold = seconds; if (l.state !== 'held') { l.state = 'held'; l.lamp = 'amber'; this._emit('ropeway:hold', { platform: l.platform, line: l.id, on: true, seconds }); } return true; }

  // ── the load
  _under(b, out) { const l = b.line, s = b.state === 'falling' ? b.s : Math.min(l.length, b.s + l.v * TIP.pour); l.at(s, _a); _a.y -= TUB + 0.05; return ground(this.ctx, this.heaps, l.P, _a, out); }
  release(b, by = 'script') {
    if (!b?.full || b.state !== 'riding' || !this._inside(b)) return false; const l = b.line, at = this._under(b, new Vector3()), top = l.at(Math.min(l.length, b.s + l.v * TIP.pour), _b).y - BUCKET.drop - 0.5, floor = l.P.toWorld(at, _a).y, T = TIP.pour + Math.sqrt((2 * Math.max(0.2, top - floor - 0.4)) / G), pos = _a.clone();
    b.state = 'tipping'; b.full = false; b.t = 0; b.kit.target.alive = false; this.loads.push({ b, P: l.P, by, at, from: new Vector3(pos.x, top, pos.z), y: top, t: 0, T, rider: this._aboard(b) }); this.tick++;
    this._emit('bucket:release', { bucket: b, by, pos: b.pos.clone(), at: pos, time: T }); return true;
  }
  _land(q) {
    const { ctx } = this, { P } = q, pos = P.toWorld(q.at, new Vector3()), targets = strike(ctx, P, q.at, { ...SALT, weapon: 'salt', spare: q.rider }), e = { bucket: q.b, pos, platform: P.id, hits: targets.length, targets, by: q.by, caught: !!q.caught }; let heap = !q.caught;
    ctx.cameraRig?.shake?.(0.5, { pos, radius: 22 }); for (const o of [...this.owners]) if (o.fn?.(e) === true) heap = false; this._emit('bucket:land', e); if (heap) this.heaps.add(P, q.at); this.tick++;
  }
  _falling(q, dt) {
    q.t += dt; const u = q.t - TIP.pour, y = u > 0 ? q.from.y - (G * u * u) / 2 : q.from.y;
    if (u > 0) for (const o of this.owners) if (o.catches) { _a.set(q.from.x, q.y, q.from.z); _b.set(q.from.x, y, q.from.z); if (o.catches({ from: _a, to: _b, bucket: q.b, platform: q.P.id })) { q.caught = true; q.P.toLocal(_b, q.at); break; } }
    q.y = y; return q.caught || q.t >= q.T;
  }

  // ── the cable parts
  /** quiet: it has been down for a while; nobody hears or sees it part. */
  cut(l, at = 0, quiet = false) {
    if (!l || l.state === 'down') return false; const i = clamp(Math.round(at), 0, l.pts.length - 1), s0 = l.path.at0[i]; l.state = 'down'; l.lamp = 'dark'; l.hold = l.v = 0; this._emit('ropeway:cut', { platform: l.platform, line: l.id, at: i, quiet, pos: l.P.toWorld(new Vector3(...l.pts[i])) });
    for (const b of this.buckets) if (b.line === l && b.state !== 'falling') {
      const base = this._ground(b, new Vector3()), floor = l.P.toWorld(base, new Vector3()), wait = PART + Math.abs(b.s - s0) / WHIP, time = wait + Math.sqrt((2 * Math.max(0.1, b.pos.y - TUB - floor.y)) / G); if (b.t >= 0) { b.t = -1; b.kit.tub.enabled = true; }
      b.state = 'falling'; b.tilt = 0; b.kit.target.alive = false; b.fall = { t: 0, wait, time, base, y: b.pos.y, tele: this._inside(b) ? this.ctx.fx?.spawn?.('telegraph_circle', { pos: floor.clone(), normal: UP.clone(), radius: CRASH.r, time, life: time, platform: l.P }) : null }; this._emit('bucket:fall', { bucket: b, pos: b.pos.clone(), at: floor.clone(), time });
    } this.tick++; return true;
  }
  _ground(b, out) { _a.copy(b.pos); _a.y -= TUB + 0.05; return ground(this.ctx, this.heaps, b.line.P, _a, out); }
  _crash(b) {
    const { ctx } = this, P = b.line.P, base = b.fall.base, pos = P.toWorld(base, new Vector3()), inside = this._inside(b), targets = inside ? strike(ctx, P, base, { ...CRASH, weapon: 'bucket', spare: this._aboard(b) }) : [];
    b.pos.y = pos.y + TUB; if (inside) { ctx.cameraRig?.shake?.(0.45, { pos, radius: 20 }); this._emit('bucket:crash', { bucket: b, pos, platform: P.id, hits: targets.length, targets }); } this._drop(b, 'crash');
  }

  // ── every tick, before the vehicles are committed and the player moves
  step(dt) {
    if (this.ctx.convoy.train !== 4) { if (this.buckets.length || this.active.size || this.loads.length || this.heaps.list.length) this.clear(); return; } if (!(dt > 0)) return;
    this.now += dt; this.tick++; this.heaps.update(dt); const C = this.ctx.convoy, under = this.ctx.player?.body?.platform;
    for (const l of this.lines) {
      if (l.state === 'held' && (l.hold -= dt) <= 0) { l.state = 'running'; l.lamp = this.active.has(l.platform) ? 'white' : 'dark'; this._emit('ropeway:hold', { platform: l.platform, line: l.id, on: false }); }
      const want = l.state === 'running' ? l.speed : 0, gap = want - l.v, tt = Math.min(dt, Math.abs(gap) / ACC), a = Math.sign(gap) * ACC; l.move = l.v * tt + (a * tt * tt) / 2; l.v = tt < dt ? want : l.v + a * tt; l.move += want * (dt - tt);
    }
    for (let i = this.buckets.length - 1; i >= 0; i--) {
      const b = this.buckets[i], l = b.line, k = b.kit; if (under === b.vehicle) b.aboard = this.now;
      if (b.state === 'falling') { const f = b.fall; f.t += dt; const u = f.t - f.wait; if (f.t >= f.time) { this._crash(b); continue; } if (u > 0) b.pos.y = f.y - (G * u * u) / 2; }
      else {
        b.s += l.move; if (b.s >= l.length) { this._drop(b, l.def.end === 'tippler' ? 'tippler' : 'exit'); continue; } if (b.retired && this.now - b.aboard > LINGER) { this._drop(b, 'off'); continue; }
        if (l.def.end === 'tippler' && b.state !== 'tipping' && l.length - b.s < l.speed * TIP.over * 0.9) { b.state = 'tipping'; b.full = false; b.t = 0; k.target.alive = false; this._emit('bucket:tippler', { bucket: b, pos: b.pos.clone() }); }
        l.at(b.s, b.pos); if (b.t >= 0) this._tip(b, dt);
      }
      C.move(b.id, b.pos.x, b.pos.y, b.pos.z); this._track(k, b.pos);
    }
    for (const l of this.lines) if (l.state !== 'down' && this.active.has(l.platform)) { l.next -= l.move; while (l.next <= 0) { this._enter(l, -l.next); l.next += l.spacing; } }
    for (let i = this.loads.length - 1; i >= 0; i--) { const q = this.loads[i]; if (this._falling(q, dt)) { this.loads.splice(i, 1); this._land(q); } }
  }
  /** The tub goes over: whoever stands on it slides off and falls beside the salt. It carries again once it is upright, but never closes round somebody who is in its place. */
  _tip(b, dt) {
    const k = b.kit, t0 = b.t, p = this.ctx.player; b.t += dt; b.tilt = tilt(b.t); if (b.t >= TIP.over && b.state === 'tipping') b.state = 'empty';
    if (t0 < TIP.slip && b.t >= TIP.slip) { k.tub.enabled = false; if (p?.body?.platform === b.vehicle) p.body.vel.z += 1.4; } else if (b.t >= TIP.up && !k.tub.enabled) { const q = p?.body; if (q) { _a.subVectors(q.pos, b.pos); if (Math.abs(_a.x) < 1.25 && Math.abs(_a.z) < 1.25 && _a.y < -BUCKET.drop - 0.02 && _a.y + q.height > -TUB - 0.05) return; } k.tub.enabled = true; b.t = -1; b.tilt = 0; }
  }

  // ── what the robots ask
  /** Places something is about to hit: [{kind: 'load' | 'bucket', line, track, pos, a, b (all the same point on the ground, platform space), r, t: seconds left}]. The list is reused for one tick: do not keep it. */
  lanes(id) {
    const c = this.cache.get(id); if (c && c.tick === this.tick) return c.out; const out = [], put = (kind, line, pos, r, t) => out.push({ kind, line, track: line, pos, a: pos, b: pos, r, t }); this.cache.set(id, { tick: this.tick, out });
    for (const q of this.loads) if (q.P.id === id) put('load', q.b.line.id, q.at, SALT.r, Math.max(0, q.T - q.t)); for (const b of this.buckets) if (b.fall && b.platform === id) put('bucket', b.line.id, b.fall.base, CRASH.r, Math.max(0, b.fall.time - b.fall.t)); return out;
  }
  /** Where the lines of a section run, as straight pieces of cable in platform space: [{line, a, b}]. Fixed: keep it if you like. */
  runs(id) { return ((this._runs ??= new Map()).get(id) ?? (this._runs.set(id, this.lines.filter((l) => l.platform === id).flatMap((l) => l.path.pts.slice(1).map((b, i) => ({ line: l.id, a: l.path.pts[i], b })))), this._runs.get(id))); }

  // ── looks
  /** The art's model brings JOINT_tub (tips about its X) and plate, and if it likes `load` (the heaped salt, gone when empty). Without them a grey box does the same. */
  _looks(k) {
    if (k.joint) return; const o = k.P.object3D; k.joint = o.getObjectByName('JOINT_tub') ?? null; k.fill = o.getObjectByName('load') ?? null; const grey = o.getObjectByName('blockout'); if (k.joint || !grey) return;
    const j = (k.joint = new Object3D()); j.name = 'JOINT_tub'; j.position.y = -BUCKET.drop - BUCKET.h * 0.4; o.add(j); j.add(grey); grey.position.y -= j.position.y; const box = (w, h, d, y, color) => { const m = new Mesh(new BoxGeometry(w, h, d), new MeshStandardMaterial({ color, roughness: 0.7, name: 'bucket_plain' })); m.position.y = y; m.castShadow = true; return m; }; o.add(box(0.08, BUCKET.drop + 0.4, 0.08, -BUCKET.drop / 2 - 0.2, 0x3a3d40)); const pl = box(0.5, 0.5, 0.06, k.node.position.y, 0xf0a020); pl.name = 'plate'; o.add(pl);
  }
  _pose(k, dt) {
    const b = k.b, l = b.line, v = b.state === 'falling' ? 0 : l.v; if (dt > 0) { k.sway.kick(clamp((k.v0 - v) * 0.03, -0.1, 0.1)); k.v0 = v; k.sway.update(dt); } k.rest ??= k.joint?.rotation.x ?? 0;
    if (k.joint) k.joint.rotation.x = k.rest + b.tilt + clamp(k.sway.x, -0.06, 0.06); if (k.fill) k.fill.scale.setScalar(b.full || (b.t >= 0 && b.t < TIP.pour) ? 1 : 1e-4);
  }
  update(dt) { for (const b of this.buckets) this._pose(b.kit, dt); }
  /** Everything off, whole and forgotten. No events. */
  clear() {
    for (const b of [...this.buckets]) this._drop(b, 'off', true); this.active.clear(); this.loads.length = 0; this.heaps.clear(); this.cache.clear(); this.tick++; for (const l of this.lines) { l.state = 'running'; l.hold = l.next = l.move = 0; l.v = l.speed; l.lamp = 'dark'; }
    this.free.sort((a, b) => a.v.idx - b.v.idx); // the same run gives the same buckets
  }
}
