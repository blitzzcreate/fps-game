// The Cut: water as robots know it. Pounds that go up and down (the grid follows), races and rising water they get out of the way of, bodies that float, are carried off, short out or stall, and robots that ride a barge. Everything here acts on train 8 only.
// It asks convoyArt.pounds and convoyArt.gates for what is about to happen and physics.waters for what is there; who opens what, and when, is theirs.
import { Vector3 } from 'three'; import { clamp, damp } from '../core/math.js'; import { WASH } from '../world/layout.js';

/**
 * pre: seconds somebody digs their heels in before a race has them; stall: a heavy one deeper than this stands still, wade: share of its speed that is left in less; heavy: seconds a race puts it off balance, shove: how fast it slides, m/s; draft: share of the body that hangs under the surface;
 * shut: a pound that is down, but not for longer than this many seconds, is as good as full; gone: seconds in the air past an edge.
 */
export const POND = { pre: 0.16, stall: 1.6, wade: 0.5, heavy: 2.2, shove: 2.6, draft: 0.72, shut: 3.5, gone: 0.75 };
const G = 20, NONE = [], /** What a body in the water goes over, or through. */ SOFT = new Set(['rail', 'gatewalk', 'ladder', 'stairs', 'bed', 'coaming']);
const _w = new Vector3(), _v = new Vector3(), _p = new Vector3(), _q = { depth: 0, level: 0, flow: new Vector3(), by: null, pound: null, water: null };
/** Where riders stand on a barge, metres from its middle. */
const DECK = { barge: [[2, -2.6], [-2, 1.8], [2, 3.4], [-2, -6.8], [0.6, 8.3], [-0.7, -7.7]], lighter: [[0.9, 1.2], [-0.8, 3.3], [0.7, -1], [-0.9, 0.2]], pontoon: [[0, 0], [0.8, 0.8], [-0.8, -0.8]] };

export class Cut {
  constructor(sys) { this.sys = sys; this.known = new Map(); /** Does any race run just now? */ this.running = false; /** The helmet of the nearest diver that is out of the water, as a real lamp. */ this.torch = null; this.torchAt = new Vector3(); this.torchTo = new Vector3(0, 0, -1); }
  get on() { return this.sys.ctx.convoy.train === 8; }
  clear() { this.known.clear(); this.running = false; if (this.torch) this.torch.level = 0; }
  _torch() {
    const c = this.sys.ctx, L = c.render?.canal; if (!L?.add) return; let best = null, bd = 60 * 60; for (const r of this.sys.alive) { if (!r.def.dives || r.sunk > 0.25 || !r.rig?.node('lamp')) continue; const e = r.rig.node('lamp').matrixWorld.elements, d = _w.set(e[12], e[13], e[14]).distanceToSquared(c.camera.position); if (d < bd) { bd = d; best = r; } }
    if (!best) { if (this.torch) this.torch.level = 0; return; } const e = best.rig.node('lamp').matrixWorld.elements; this.torchAt.set(e[12], e[13], e[14]); this.torchTo.set(-e[8], -e[9] - 0.12, -e[10]); this.torch ??= L.add({ pos: this.torchAt, dir: this.torchTo, length: 16, angle: 62, color: [1, 0.72, 0.4], power: 3, level: 0 }); this.torch.level = Math.min(1, (best.rig.look?.lamp ?? 2.4) / 2.4);
  }

  update() {
    this.running = false; if (!this.on) return; this._torch(); const c = this.sys.ctx; for (const d of c.physics.waters.races.list) if (d.speed && d.platform.enabled) { this.running = true; break; }
    for (const P of (this.cars ??= c.convoy.trainCars(8))) { const N = this.sys.navs.get(P); if (N?.ponds) this._levels(P, N); }
  }
  /** The grid of a section learns how its pounds stand. One that is about to fill counts as full, so that nobody starts down into it. */
  _levels(P, N) {
    const L = this.lanes(P); for (const q of N.ponds) {
      const s = (q.src ??= this.sys.ctx.convoyArt?.pounds?.get?.(P.id, q.id) ?? null); if (!s) continue; q.level = s.level; const still = s.state === 'high' || s.state === 'low'; for (const r of N.rafts) if (r.pound === q.id) r.lay(s.level, still); if (!N.grid) continue;
      let wet = s.state !== 'low'; if (!wet) for (const l of L) if (l.pound === q.id) wet = true; N.flood(q, wet, s.state === 'high');
    }
  }

  // ── what to keep out of
  /** Lanes that are about to run or running, and pounds that are about to fill: once per tick and section. Each is the same object from the first tick to the last. */
  lanes(P) {
    let R = this.known.get(P); if (!R) this.known.set(P, (R = { at: -1, list: [], map: new Map() })); if (R.at === this.sys.frame) return R.list; R.at = this.sys.frame; R.list.length = 0; const c = this.sys.ctx, A = c.convoyArt, now = c.time.now; for (const q of R.map.values()) q.on = false;
    const put = (key, a, y0, y1, by, pound = null) => { let q = R.map.get(key); if (!q) R.map.set(key, (q = { x0: a[0], z0: a[1], x1: a[2], z1: a[3], y0, y1, born: now, on: true, pound, by, /** Shot by the player: hardly anybody has time to look up. */ slow: by === 'player' ? 1 : 0.6 })); q.on = true; R.list.push(q); };
    for (const d of A?.gates?.danger?.(P.id) ?? NONE) put(`${d.kind}/${d.id}`, d.rect, d.y0, d.y1, d.by, d.kind === 'pound' ? d.id : null);
    for (const d of c.physics.waters.races.list) if (d.speed && d.platform === P && !R.map.get(`race/${d.gate}`)?.on) put(`run/${d.name}`, [d.x0, d.z0, d.x1, d.z1], d.y0, d.y1, d.by); /* one that no gate has let loose */
    for (const p of A?.pounds?.list ?? NONE) if (p.platform === P.id && p.state === 'low' && p.def.rest === 'high' && !p.held && p.idle > 0 && p.idle < POND.shut && !R.map.get(`pound/${p.id}`)?.on) put(`pound/${p.id}`, p.def.box, p.def.bed - 0.3, p.def.high, 'rest', p.id);
    for (const [k, q] of R.map) if (!q.on) R.map.delete(k); return R.list;
  }
  /** Does somebody at this place of the section stand in the lane of a race? */
  inLane(P, x, y, z, m = 0) { for (const q of this.lanes(P)) if (!q.pound && x > q.x0 - m && x < q.x1 + m && z > q.z0 - m && z < q.z1 + m && y > q.y0 && y < q.y1) return q; return null; }
  /** Out of a lane once they have looked up, and not into one; and slowly through what water there is. */
  steer(r, w) {
    if (!r.airborne && !r.fixed && r.st !== 'charge' && r.st !== 'rush' && r.st !== 'burst') {
      const H = this.sys.hazards, p = r.pos, now = this.sys.ctx.time.now, k = Math.sqrt(this.sys.ctx.difficulty.tempo); for (const q of this.lanes(r.platform)) { if (q.pound || p.y < q.y0 || p.y > q.y1) continue; const inside = p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1; if (inside && now - q.born < (H._looks(r, q) * q.slow) / k) continue; if (H._leave(r, w, q, inside ? 0.1 : r.def.gap * 0.55)) break; }
    } if (r.wadeK < 1) w.multiplyScalar(r.wadeK);
  }
  /** The chamber it stands in is filling: up the steps, if there is a way and time. True while it runs: then its brain has no say. */
  flee(r) {
    const d = r.def; if (d.skates || d.dives || d.flies || r.hop || r.raft) return false; let q = null; for (const l of this.lanes(r.platform)) if (l.pound && r.pos.x > l.x0 && r.pos.x < l.x1 && r.pos.z > l.z0 && r.pos.z < l.z1 && r.pos.y < l.y1 - 0.4) { q = l; break; }
    if (!q) { if (r.bolt) { if (!r.bolt.none) r.halt(); r.bolt = null; } return false; } if (!r.bolt) { if (this.sys.ctx.time.now - q.born < (this.sys.hazards._looks(r, q) * q.slow) / Math.sqrt(this.sys.ctx.difficulty.tempo)) return false; r.bolt = this._way(r, q) ?? { none: true }; if (!r.bolt.none) { this.sys.director.release(r); r.cancel?.(); r.flushed?.(); r.halt(); r.wake(true); r.eyeBoost = Math.max(r.eyeBoost, 0.6); } }
    const b = r.bolt; if (b.none) return false; r.face = null; if (r.crouch !== undefined) r.wantCrouch = 0; if (Math.hypot(b.x - r.pos.x, b.z - r.pos.z) < 0.5 && Math.abs(b.y - r.pos.y) < 0.6) { r.speed = 0; return true; } if (!r.going && !r.needPath && r.stT > 0.5 && r.bolt.tried) { r.bolt = { none: true }; return false; } b.tried = true; r.go(b.x, b.y, b.z, d.run * 1.08); r.speed = d.run * 1.08; return true;
  }
  /** The nearest cell that stays dry, as the crow flies. */
  _way(r, l) { const N = r.nav, q = N.ponds?.find((o) => o.id === l.pound); if (!q || !N.grid) return null; let best = -1, bs = 1e9; for (const n of N.outs(q, r.cls)) { N.nodePos(n, _v); const s = Math.hypot(_v.x - r.pos.x, _v.z - r.pos.z) + Math.abs(_v.y - r.pos.y); if (s < bs) { bs = s; best = n; } } if (best < 0) return null; N.nodePos(best, _v); return { x: _v.x, y: _v.y, z: _v.z, none: false, tried: false }; }

  // ── bodies in water
  _at(r) { return this.sys.ctx.physics.waters.at(r.platform.toWorld(r.pos, _w), _q); }
  /** Whose doing it is that there is water here. */
  _whose(q) { return (q && this.sys.ctx.convoyArt?.pounds?.get?.(q.water.platform.id, q.pound)?.by) ?? null; }
  /** Asks what the water does to this robot. True while it has it: then neither its head nor its legs have a say. */
  water(r, dt) {
    const d = r.def; if (r.toss) return this._carry(r, dt); r.wadeK = 1; r.depth = 0; if (d.flies || dt <= 0) return false; if (r.raft) { this._ride(r, dt); return false; } if (r.fixed) return false;
    const q = this._at(r), deep = (r.depth = q ? q.depth : 0); let race = null; if (this.running) race = this.sys.ctx.physics.waters.races.at(_w, d.height, _p).by;
    if (race && (d.wades || d.dives)) { const l = Math.hypot(_p.x, _p.z) || 1; if (r.gale !== race) { r.stagger(POND.heavy); r.eyeBoost = 1; } r.gale = race; r.knock.set((_p.x / l) * POND.shove, 0, (_p.z / l) * POND.shove); } else if (race) { this.toss(r, { by: race.by, kind: 'race', race }); return true; } else r.gale = null;
    if (d.dives || d.skates) return false; if (d.wades) { if (deep > POND.stall) { if (!r.stalled) { r.stagger(0.5); r.stalled = true; } r.stun = Math.max(r.stun, 0.2); r.halt(); } else { r.stalled = false; if (deep > WASH.wade) r.wadeK = POND.wade; } return false; }
    if (deep >= WASH.float) { this.toss(r, { by: this._whose(q), kind: 'water', pre: 0 }); return true; } if (deep > WASH.wade) r.wadeK = WASH.slow;
    if (!r.hop && !r.airborne && (r.id + this.sys.frame) % 6 === 0) { const f = r.nav.floor(r.pos.x, r.pos.z, r.pos.y, 0.5, 0.9); if (f !== f) { this.toss(r, { kind: 'fall', pre: 0 }); return true; } } return false;
  }
  toss(r, { race = null, ...o }) { const T = this.sys.ship.toss(r, { pre: POND.pre, ...o }); T.race = race; T.wet = 0; T.spark = 0; T.afloat = false; r.bolt = null; return T; }
  _carry(r, dt) {
    const T = r.toss, N = r.nav, p = r.pos, P = r.platform, R = this.sys.ctx.physics.waters.races, skate = !!r.def.skates; if (dt <= 0) return true; T.t += dt; T.hit -= dt; T.pre -= dt; const q = this._at(r), deep = (r.depth = q ? q.depth : 0), top = q ? p.y + deep : NaN, whose = q ? this._whose(q) : null;
    let race = null; if (this.running) race = R.at(_w, r.def.height, _p).by; if (race) { T.by = race.by ?? T.by; T.race = race; const l = Math.hypot(_p.x, _p.z) || 1; T.ax = _p.x / l; T.az = _p.z / l; T.calm = 0; const k = T.pre > 0 ? 0.2 : 1; T.v.x = damp(T.v.x, _p.x * k, 9, dt); T.v.z = damp(T.v.z, _p.z * k, 9, dt); } else T.calm += dt;
    if (T.race?.open && (race || T.calm < 1.5) && R.left(T.race, p) < 0.7) return this._lose(r); // over the weir, or out through the gate
    const draft = skate ? 0.04 : Math.min(r.def.height * POND.draft, 1.3), up = deep >= (T.afloat ? 0.75 : skate ? 0.5 : WASH.float), f0 = N.floor(p.x, p.z, p.y, 0.3, 0.12), stands = f0 === f0 && T.vy <= 0; if (up && !T.afloat) { T.afloat = true; T.vy *= 0.35; } else if (!up) T.afloat = false;
    if (!race) { const s = T.afloat ? 1.6 : stands ? 6 : 0.2; T.v.x = damp(T.v.x, 0, s, dt); T.v.z = damp(T.v.z, 0, s, dt); }
    if (T.afloat) T.vy = damp(T.vy, clamp((top - draft - p.y) * 6 + Math.sin(T.t * 2.3 + r.id) * 0.12, -3.5, 5), 7, dt); else T.vy -= G * (deep > 0.4 ? 0.5 : 1) * dt;
    const len = Math.hypot(T.v.x, T.v.z) * dt, n = Math.max(1, Math.ceil(len / 0.2)), h = r.def.height * 0.8; let wall = null; for (let i = 0; i < n && !wall; i++) { const x = p.x + (T.v.x * dt) / n, z = p.z + (T.v.z * dt) / n; wall = this.sys.ship.solid(N, x, p.y, z, 0.32, h, SOFT); if (wall && !(wall.dist(p.x, p.z) > wall.dist(x, z))) wall = null; if (!wall) { p.x = x; p.z = z; } }
    const was = p.y; p.y += T.vy * dt; const f = N.floor(p.x, p.z, was, 0.35, Math.max(0, was - p.y) + 0.02); if (f === f && p.y <= f) { p.y = f; T.vy = Math.max(0, T.vy); }
    if (wall) { const vx = T.v.x, vz = T.v.z, hard = T.hit <= 0 && Math.hypot(vx, vz) > 4; T.v.multiplyScalar(hard ? -0.12 : 0); if (hard) { T.hit = 0.9; if (this._smash(r, vx, vz)) return true; } }
    r.vel.set(T.v.x, 0, T.v.z); r.real.set(T.v.x, 0, T.v.z); r.vy = T.vy; r.yaw += T.spin * (race ? 0.8 : 0.22) * dt; r.yawRate = 0; T.tilt = damp(T.tilt, T.pre > 0 ? 0.3 : race ? 0.95 : T.afloat && !skate ? 0.5 + 0.12 * Math.sin(T.t * 3.1) : 0.2, 5, dt);
    if (T.afloat && !skate) { // it is not built for this
      T.wet += dt; if ((T.spark -= dt) <= 0) { T.spark = 0.3 + 0.3 * Math.random(); r.eyeBoost = 1.2 * Math.random(); this.sys.fx('sparks', { pos: r.centre(new Vector3()), normal: new Vector3(0, 1, 0), scale: 0.5 + 0.3 * (T.wet / WASH.short), platform: P }); }
      if (T.wet >= WASH.short) { const mine = T.by === 'player' || whose === 'player'; r.die({ type: 'water', weapon: 'drowned', team: mine ? 'player' : 'neutral', source: 'water', by: mine ? 'player' : (whose ?? T.by), amount: r.maxHealth, dir: new Vector3(0, -1, 0), point: r.centre(new Vector3()) }); return true; }
    }
    if (f !== f && !T.afloat && !(deep > 0) && N.floor(p.x, p.z, p.y, 0.3, 30) !== N.floor(p.x, p.z, p.y, 0.3, 30)) { T.out += dt; if (T.out > POND.gone || p.y < P.def.fall) return this._lose(r); } else T.out = 0;
    if (T.calm > 0.15 && Math.hypot(T.v.x, T.v.z) < 2.5 && (skate ? T.afloat || stands : stands && !T.afloat && deep < WASH.float)) this._up(r); return true;
  }
  /** On its feet again. */
  _up(r) { const p = r.pos; r.toss = null; r.vel.set(0, 0, 0); r.real.set(0, 0, 0); r.vy = 0; r.body?.land?.(r.pose1?.() ?? r._sync?.() ?? r.b, 0.7); if (!r.nav.fits(r.cls, p.x, p.y, p.z)) this.sys.ship.home(r); else r.stagger(0.8); r.stuckAt.copy(p); }
  /** Thrown against something. True if that was the end of it. */
  _smash(r, vx, vz) { const T = r.toss, l = Math.hypot(vx, vz) || 1, dir = new Vector3(vx / l, 0, vz / l), at = r.centre(new Vector3()); this.sys.ctx.combat.damage(r.target, { amount: WASH.robots, point: at, normal: dir.clone().negate(), dir: r.platform.dirToWorld(dir, new Vector3()), zone: 'body', hitbox: null, weapon: 'washed', team: T.by === 'player' ? 'player' : 'neutral', source: 'race', type: 'water', impulse: 5 }); this.sys.impact(r, 0.7); return !r.alive; }
  _lose(r) {
    const T = r.toss, by = T.by, pos = r.centre(new Vector3()); this.sys.ctx.events.emit('enemy:washed', { enemy: r, pos: pos.clone(), by }); r.die({ type: 'water', weapon: 'washed', team: by === 'player' ? 'player' : 'neutral', source: T.kind ?? 'race', by, amount: r.maxHealth, dir: r.platform.dirToWorld(_v.set(T.ax, -0.15, T.az), new Vector3()).normalize(), point: pos }); return true;
  }

  // ── wrecks
  /** What is left of a robot sinks slowly, drifts with a race, and what is hollow or cork floats. */
  sink(W, dt) {
    if (!W.P.enabled || !W.nav.ponds) return; const R = this.sys.ctx.physics.waters.races; for (const p of W.parts) {
      if (p.gone) continue; if (this.running) { W.P.toWorld(p.p, _w); _w.y -= 0.2; const by = R.at(_w, 0.4, _p).by; if (by) { W.asleep = false; W.still = 0; const k = Math.min(1, dt * 5); p.v.x += (_p.x - p.v.x) * k; p.v.z += (_p.z - p.v.z) * k; } }
      const deep = W.nav.depthAt(p.p.x, p.p.y, p.p.z); if (deep <= 0) continue; const cork = p.name === 'float' || p.name.startsWith('tip_'); if (cork || deep > 0.4) W.asleep = false; else if (W.asleep) continue; const k = Math.min(1, deep * 2.5); p.v.multiplyScalar(Math.exp(-2.6 * k * dt)); p.w.multiplyScalar(Math.exp(-2 * k * dt)); p.v.y += (cork ? 17 + 9 * k : 13 * k) * dt; }
  }

  // ── barges
  /** The barge with this id (or the platform itself), or null. */
  raft(id) { const C = this.sys.ctx.convoy, P = typeof id === 'string' ? C.get(id) : id; return P?.def?.barge ? P : null; }
  /** Somebody who has just been made stands on a barge from now on. at: place on it, metres from its middle; without one, the next that is free. */
  board(r, B, at = null) { const L = DECK[B.def.barge] ?? DECK.pontoon, n = this.sys.alive.filter((q) => q !== r && q.raft?.B === B).length, s = at ? [at.x, at.z] : L[n % L.length]; r.raft = { B, x: s[0], z: s[1], y: this._deck(B, s[0], s[1]), t: 0, blind: 0, last: r.pos.clone() }; this._seat(r); r.home.copy(r.pos); r.stuckAt.copy(r.pos); r.raft.last.copy(r.pos); r.body?.reset?.(r.pos.x, r.pos.y, r.pos.z, r.yaw); }
  _deck(B, x, z) { let y = 0; for (const c of B.colliders) if (c.kind === 'load' && x > c.aabb.min.x && x < c.aabb.max.x && z > c.aabb.min.z && z < c.aabb.max.z) y = c.aabb.max.y; return y; }
  _seat(r) { const f = r.raft; f.B.toWorld(_v.set(f.x, f.y, f.z), _w); r.platform.toLocal(_w, r.pos); }
  /** Up and down with it, feet and all; off it on to a quay that lies level and close by, once there is nothing more to shoot at from here. */
  _ride(r, dt) {
    const f = r.raft; if (!f.B.enabled) { r.raft = null; return; } f.t += dt; this._seat(r); const p = r.pos, L = f.last, dy = p.y - L.y; r.body?.carry?.(p.x - L.x, dy, p.z - L.z); r.vy = dy / dt; f.blind = r.canHit ? 0 : f.blind + dt; L.copy(p); r.halt();
    if (Math.abs(dy) > 1e-4 || f.t < 2 || (f.blind < 2.5 && f.t < 14) || !r.aware || r.stun > 0 || (r.id + this.sys.frame) % 20) return; const N = r.nav, n = N.nearest(r.cls, p.x, p.y, p.z, 2.7); if (n < 0) return; N.nodePos(n, _v); if (Math.abs(_v.y - p.y) > 1.3 || Math.hypot(_v.x - p.x, _v.z - p.z) > 2.6) return; r.raft = null; r.startHop(_v.x, _v.y, _v.z);
  }
}
