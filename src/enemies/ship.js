// The Underwriter: air that takes robots along, lanes and cells they keep out of, anchors for lines, and the skiff as they see it. Everything here acts on train 7 only. It asks physics.draughts, convoyArt.cells and
// convoyArt.gusts; what blows and when is theirs.
import { Quaternion, Vector3 } from 'three'; import { clamp, damp } from '../core/math.js'; import { GAS, SHIP, hullAt } from '../world/layout.js'; import { CLASSES } from './nav.js';

/** pre: seconds somebody digs their heels in before they go; safe: metres they fall without harm; gone: seconds past the edge until they count as lost; heavy: seconds a heavy one is off balance, shove: how fast it slides, m/s; late: seconds after the player is back until anybody shoots at them. */
export const AIR = { pre: 0.24, safe: 3.5, gone: 0.75, heavy: 2.2, shove: 2.4, late: 1, fill: 1.5 };
const G = 20, NONE = [], /** Things somebody in the air goes over, or through. */ SOFT = new Set(['rail', 'coaming', 'net', 'deck', 'ladder', 'canvas', 'cell']);
const _w = new Vector3(), _v = new Vector3(), _p = new Vector3(), _a = new Vector3(), _qa = new Quaternion();

export class Ship {
  constructor(sys) { this.sys = sys; /** Does anything blow at all just now? */ this.blowing = false; this.known = new Map(); this.perched = new Map(); this.anchors = new Map(); /** Is the player on the skiff (or in the air just over her deck)? */ this.aboard = false; this.over = false; this.back = -9; }
  init() {
    const e = this.sys.ctx.events; e.on('player:overboard', () => { this.over = true; for (const r of this.sys.alive) this.sys.director.release(r); }); e.on('player:aboard', () => { this.over = false; this.back = this.sys.ctx.time.now; });
  }
  get on() { return this.sys.ctx.convoy.train === 7; }
  /** Nobody aims at somebody who is over the side, nor for a second after they have been put back. */
  get spared() { return (this.on || this.sys.ctx.convoy.train === 8 || this.sys.ctx.convoy.train === 12) && (!!this.sys.ctx.player.overboard || (this.over && !!this.sys.ctx.player.tumbling) || this.sys.ctx.time.now - this.back < AIR.late); }
  clear() { this.known.clear(); this.over = false; this.back = -9; this.aboard = false; }

  update() {
    this.blowing = false; if (!this.on) { this.aboard = false; return; } const c = this.sys.ctx, D = c.physics.draughts; for (const d of D.list) if (d.speed && d.platform.enabled) { this.blowing = true; break; }
    const K = c.convoy.skiff, b = c.player.body; if (!this.spared) this.aboard = !!K && K.state !== 'hidden' && (b.platform === K.platform || (this.aboard && !b.platform && Math.abs(b.pos.x - K.pos.x) < 3 && Math.abs(b.pos.z - K.pos.z) < 5 && Math.abs(b.pos.y - K.pos.y) < 3));
    for (const P of (this.cars ??= c.convoy.trainCars(7))) { const N = this.sys.navs.get(P); if (N?.grid) this._squeeze(P, N); }
  }

  // ── what to keep out of
  /** Lanes that are about to blow or blowing, and places where a cell is about to stand again: once per tick and section. Each is the same object from the first tick to the last. */
  lanes(P) {
    let R = this.known.get(P); if (!R) this.known.set(P, (R = { at: -1, list: [], map: new Map() })); if (R.at === this.sys.frame) return R.list; R.at = this.sys.frame; R.list.length = 0; const A = this.sys.ctx.convoyArt, now = this.sys.ctx.time.now; for (const q of R.map.values()) q.on = false;
    const put = (key, a, y0, y1, o) => { let q = R.map.get(key); if (!q) R.map.set(key, (q = { x0: a[0], z0: a[1], x1: a[2], z1: a[3], y0, y1, born: now, on: true, gust: !!o.gust, fill: !!o.fill, /** Shot by the player: hardly anybody has time to look up. Everything else announces itself. */ slow: o.by === 'player' ? 1 : 0.6 })); q.on = true; R.list.push(q); };
    for (const c of A?.cells?.danger?.(P.id) ?? NONE) { const l = c.lane ?? c.def?.lane; if (l) put(`c${c.id}`, l.rect, l.y0, l.y1, { by: c.by }); } for (const g of A?.gusts?.danger?.(P.id) ?? NONE) { const d = g.def ?? g; put(`g${g.id}`, d.rect, d.y0, d.y1, { gust: true }); }
    for (const c of A?.cells?.list ?? NONE) { if (c.platform !== P.id || !c.collider || c.def?.round || !(c.state === 'filling' || (c.state === 'slack' && c.t < AIR.fill))) continue; const b = c.def.box; put(`f${c.id}`, [b[0], b[2], b[3], b[5]], b[1] - 1, b[4], { fill: true }); }
    for (const [k, q] of R.map) if (!q.on) R.map.delete(k); return R.list;
  }
  /** Does somebody at this place of the section stand in one of them? */
  inLane(P, x, y, z, m = 0) { for (const q of this.lanes(P)) if (!q.fill && x > q.x0 - m && x < q.x1 + m && z > q.z0 - m && z < q.z1 + m && y > q.y0 && y < q.y1) return q; return null; }
  /** Like Hazards.pit(): out of a lane once they have looked up, out from under a cell at once, and into neither. Whoever is held down stays; the heavy ones brace themselves against the wind. */
  steer(r, w) {
    if (r.airborne || r.st === 'charge' || r.st === 'rush' || r.st === 'burst') return; const H = this.sys.hazards, p = r.pos, now = this.sys.ctx.time.now, k = Math.sqrt(this.sys.ctx.difficulty.tempo);
    for (const q of this.lanes(r.platform)) {
      if (p.y < q.y0 || p.y > q.y1 || (r.held && !q.fill)) continue; const inside = p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1; if (inside && !q.fill && now - q.born < (H._looks(r, q) * q.slow) / k) continue;
      if (inside && q.fill) { const n = r.nav.nets.find((s) => s.on && s.over(p.x, p.z) && Math.abs(s.top(p.z) - p.y) < 0.4); if (n) { w.set(0, 0, (p.z - n.z0 < n.z1 - p.z ? -1 : 1) * Math.max(r.def.run, 3)); return; } } /* off the netting by the nearer end */
      if (q.gust && !r.floats) { if (inside) { w.set(0, 0, 0); r.stays = true; r.brace = 0.3; return; } continue; } if (H._leave(r, w, q, inside ? 0.1 : r.def.gap * 0.55)) return;
    }
  }
  /** A cell that comes back moves whoever is still in its place, and netting that is rolled up drops whoever is still on it: they come out beside it, before anything pushes them through it. */
  _squeeze(P, N) {
    for (const s of N.cells) { const moved = s.y0 !== s.q0 || s.y1 !== s.q1; s.q0 = s.y0; s.q1 = s.y1; if (!moved || !s.on) continue; for (const r of this.sys.alive) if (this._stands(r, P) && s.blocks(r.pos.y, r.def.height, r.pos.z) && s.dist(r.pos.x, r.pos.z) < CLASSES[r.cls].R) this.sys.hazards.beside(r, s); }
    for (const s of N.nets) { const was = s.q; s.q = s.on; if (!was || s.on) continue; N.sync(); for (const r of this.sys.alive) if (this._stands(r, P) && s.dist(r.pos.x, r.pos.z) < 0.1 && Math.abs(s.top(r.pos.z) - r.pos.y) < 0.5) this.home(r, 5); }
  }
  _stands(r, P) { return r.platform === P && !r.def.flies && r.mode === 'live' && !r.hop && !r.airborne; }
  /** To the nearest place it can stand on, in one leap. */
  home(r, far = 3) { const n = r.nav.nearest(r.cls, r.pos.x, r.pos.y, r.pos.z, far); if (n < 0) return false; r.nav.nodePos(n, _v); if (_v.distanceTo(r.pos) < 0.05) return true; r.startHop(_v.x, _v.y, _v.z); r.hop.pre = 0; r.hop.T = Math.min(r.hop.T, 0.5); return true; }

  // ── the air
  /** Asks what blows at this robot. True while the air has it: then neither its head nor its legs have a say. */
  air(r, dt) {
    if (r.toss) return this._fly(r, dt); if (!this.blowing || dt <= 0) { r.gale = null; return false; }
    const { by } = this._at(r); if (!by) { r.gale = null; return false; } const fresh = r.gale !== by; r.gale = by; if (r.held) { r.buffet?.(_p, dt); return false; }
    if (!r.floats) { const l = Math.hypot(_p.x, _p.z); if (fresh && !(by.kind === 'gust' && r.brace > 0)) { r.stagger(AIR.heavy); r.eyeBoost = 1; } if (l > 0 && !(r.brace > 0)) r.knock.set((_p.x / l) * AIR.shove, 0, (_p.z / l) * AIR.shove); return false; } // it slides, as far as the rail
    this.toss(r, { by: by.by, kind: by.kind }); return true;
  }
  _at(r) { r.platform.toWorld(r.pos, _w); const h = r.def.flies ? 0.4 : r.def.height * (1 - 0.3 * Math.min(1, r.crouch ?? 0)); if (r.def.flies) _w.y -= 0.2; return this.sys.ctx.physics.draughts.at(_w, h, _p); }
  /** Off its feet. by: whose doing it is ('player' counts for them); pre: how long it still resists. */
  toss(r, { by = null, kind = null, v = null, pre = AIR.pre, info = null } = {}) {
    r.halt(); r.hop = null; if (r.leap) r.leap = null; this.sys.director.release(r); r.cancel?.(); r.stun = 0; r.steerDir = null; r.steerTo = 0; r.toss = { t: 0, by, kind, pre, v: new Vector3().copy(v ?? r.real).setY(0), vy: v ? v.y : 0, top: r.pos.y, off: false, out: 0, calm: 0, hit: 0, tilt: 0, ax: 0, az: 1, spin: (r.id & 1 ? 1 : -1) * 2.2, info }; r.eyeBoost = 1.6; r.wake(true); return r.toss;
  }
  /** What a body in the air runs into, feet at y; rails and cloth do not stop anybody. */
  solid(N, x, y, z, r, h, soft = SOFT) { const l = N._near(x, z), n = l?.length ?? 0; for (let i = 0; i < n + N.dyn.length; i++) { const s = i < n ? l[i] : N.dyn[i - n]; if (s.fence || !s.on || !s.solid || soft.has(s.kind)) continue; if (s.bottom(z) < y + h && s.top(z) > y + 0.4 && s.dist(x, z) < r) return s; } return null; }
  _fly(r, dt) {
    const T = r.toss, N = r.nav, p = r.pos, fly = !!r.def.flies; if (dt <= 0) return true; T.t += dt; T.hit -= dt; const { lift, by } = this._at(r); if (by && !T.off) { T.by = by.by ?? T.by; T.kind = by.kind; } T.calm = by ? 0 : T.calm + dt;
    const f0 = fly ? NaN : N.floor(p.x, p.z, p.y, 0.3, 0.12), stands = f0 === f0 && T.vy <= 0; T.pre -= dt; const k = T.pre > 0 ? 0.22 : 1; // heels first
    if (by) { T.v.x = damp(T.v.x, _p.x * k, T.pre > 0 ? 12 : 7, dt); T.v.z = damp(T.v.z, _p.z * k, T.pre > 0 ? 12 : 7, dt); const l = Math.hypot(_p.x, _p.z); if (l > 0) { T.ax = _p.x / l; T.az = _p.z / l; } } else if (stands || fly) { T.v.x = damp(T.v.x, 0, 6, dt); T.v.z = damp(T.v.z, 0, 6, dt); }
    if (lift > 0) T.vy = Math.min(lift, Math.max(T.vy, -2) + 60 * dt); else if (fly) T.vy = by ? damp(T.vy, 0.6, 5, dt) : T.vy - 9 * dt; else if (stands && T.pre <= 0 && Math.hypot(T.v.x, T.v.z) > 2.5) T.vy = 1.7; /* it skips along */ else T.vy -= G * dt;
    const len = Math.hypot(T.v.x, T.v.z) * dt, n = Math.max(1, Math.ceil(len / 0.2)), h = fly ? 0.3 : r.def.height * 0.8, y0 = fly ? -0.5 : 0; let wall = null;
    for (let i = 0; i < n && !wall; i++) { const x = p.x + (T.v.x * dt) / n, z = p.z + (T.v.z * dt) / n; wall = this.solid(N, x, p.y + y0, z, 0.32, h); if (wall && !(wall.dist(p.x, p.z) > wall.dist(x, z))) wall = null; /* on its way out of it */ if (!wall) { p.x = x; p.z = z; } }
    if (!wall && !fly) { const l = N._near(p.x, p.z); if (l) for (const s of l) if (!s.fence && s.on && (s.kind === 'rail' || s.kind === 'coaming') && s.dist(p.x, p.z) < 0.35 && s.y1 > p.y + 0.1 && s.y0 < p.y + 1) { T.vy = Math.max(T.vy, Math.sqrt(2 * G * (s.y1 - p.y + 0.15))); break; } } // heels over head, over the rail
    const was = p.y; p.y += T.vy * dt; T.top = Math.max(T.top, p.y); if (!fly) {
      const f = N.floor(p.x, p.z, was, 0.35, was - p.y + 0.02); if (f === f && T.vy <= 0 && p.y <= f) { p.y = f; T.vy = 0; const fell = T.top - f; T.top = f; if (fell > AIR.safe && !T.off) { if (this._smash(r, 'fall', 0, 0)) return true; T.calm = 0; } }
      const c = this._skin(N, p.x, p.z, p.y); if (c === c && p.y < c) { p.y = c; T.vy = Math.max(T.vy, -1); T.v.x += Math.sign(p.x) * 7 * dt; }
    } else { const f = N.floor(p.x, p.z, p.y, 0.1, 1); if (f === f && p.y < f + 0.35) { p.y = f + 0.35; T.vy = Math.max(0, T.vy); } }
    if (wall && T.off) T.v.set(0, 0, 0); /* the cover: it holds nobody, but it slows them down */ else if (wall && T.hit <= 0 && Math.hypot(T.v.x, T.v.z) > 3) { const vx = T.v.x, vz = T.v.z; T.v.multiplyScalar(-0.15); T.hit = 0.7; if (this._smash(r, 'jet', vx, vz)) return true; } else if (wall) T.v.set(0, 0, 0);
    r.vel.set(T.v.x, 0, T.v.z); r.real.set(T.v.x, 0, T.v.z); r.vy = T.vy; if (r.v3) { r.v3.set(T.v.x, T.vy, T.v.z); r.goal?.copy(p); } r.yaw += T.spin * dt * (T.pre > 0 ? 0 : 1); r.yawRate = 0; T.tilt = damp(T.tilt, T.pre > 0 ? 0.35 : by || T.off ? 1.05 : 0.3, 6, dt);
    const below = N.floor(p.x, p.z, p.y, 0.3, 30); if (below !== below && !T.off && (T.pre <= 0 || !fly)) { T.off = true; r.platform.toWorld(p, _w); this.sys.ctx.events.emit('enemy:overboard', { enemy: r, pos: _w.clone(), by: T.by }); }
    if (T.off) { T.out += dt; if (T.out > AIR.gone || p.y < r.platform.def.fall) this._lose(r); return true; }
    if (T.calm > (fly ? 0.35 : 0.05) && (fly || stands) && Math.hypot(T.v.x, T.v.z) < 2.5) { r.toss = null; r.vel.set(0, 0, 0); r.real.set(0, 0, 0); if (fly) { r.legT = 0; } else { r.body?.land?.(r.pose1?.() ?? r._sync?.() ?? r.b, 1); if (!N.fits(r.cls, p.x, p.y, p.z)) this.home(r); else r.stagger(0.9); } r.stuckAt.copy(p); }
    return true;
  }
  /** Top of the canvas under a point, or NaN. */
  _skin(N, x, z, y) { const l = N._near(x, z); let best = NaN; if (l) for (const s of l) if (!s.fence && s.skin && s.over(x, z)) { const t = s.skinAt(x); if (t < y + 1.2 && !(best >= t)) best = t; } return best; }
  /** Thrown against something, or down on something. True if that was the end of it. */
  _smash(r, weapon, vx, vz) { const T = r.toss, l = Math.hypot(vx, vz), dir = new Vector3(l ? vx / l : 0, l ? 0 : -1, l ? vz / l : 0), at = r.centre(new Vector3()), mine = T.by === 'player'; this.sys.ctx.combat.damage(r.target, { ...(T.info ?? {}), amount: GAS.robots, point: at, normal: dir.clone().negate(), dir, zone: 'body', hitbox: null, weapon, team: mine ? 'player' : 'neutral', source: T.kind ?? weapon, type: 'gust', impulse: 5 }); this.sys.impact(r, 0.8); return !r.alive; }
  _lose(r) { const T = r.toss, mine = T.by === 'player'; r.die({ type: 'overboard', weapon: 'overboard', team: mine ? 'player' : 'neutral', source: T.kind ?? 'fall', by: T.by, amount: r.maxHealth, dir: new Vector3(T.ax, -0.4, T.az).normalize(), point: r.centre(new Vector3()) }); }
  /** Lean of a body that is being carried, about its middle; after animate(), before the joints are worked out. */
  lean(r) { const T = r.toss, o = r.rig.root, k = r.def.flies ? 0 : r.mid(); if (!T || T.tilt < 0.01) return; _v.set(T.az, 0, -T.ax); /* up x dir */ _qa.setFromAxisAngle(_v, T.tilt); _a.set(r.pos.x, r.pos.y + k, r.pos.z); o.position.sub(_a).applyQuaternion(_qa).add(_a); o.quaternion.premultiply(_qa); }
  /** Wrecks lie in the wind like anything else. */
  sweep(W, dt) { if (!this.blowing || !W.P.enabled) return; const D = this.sys.ctx.physics.draughts; for (const p of W.parts) { if (p.gone) continue; W.P.toWorld(p.p, _w); _w.y -= 0.2; const { lift, by } = D.at(_w, 0.4, _p); if (!by) continue; W.asleep = false; W.still = 0; const k = Math.min(1, dt * 4 * clamp(40 / p.m, 0.15, 1)); p.v.x += (_p.x - p.v.x) * (Math.abs(_p.x) > 0.1 ? k : 0); p.v.z += (_p.z - p.v.z) * (Math.abs(_p.z) > 0.1 ? k : 0); if (lift) p.v.y += (lift - p.v.y) * k; } }

  // ── lines
  /** The anchors of a section, section space. */
  hooks(P) { let a = this.anchors.get(P); if (!a) this.anchors.set(P, (a = P.markersOf('anchor').map((m) => ({ name: m.name, pos: m.pos })))); return a; }
  /** The nearest anchor within `far` metres that a line can be thrown to from here (if there is none in view, the nearest one). not: any but this. */
  hook(P, pos, far, not = null) { const N = this.sys.nav(P); let best = null, bs = far + 100; for (const h of this.hooks(P)) { if (h === not) continue; const d = Math.hypot(h.pos.x - pos.x, h.pos.y - pos.y - 1.4, h.pos.z - pos.z); if (d > far) continue; const s = d + (this.open(N, h.pos, pos.x, pos.y, pos.z) ? 0 : 100); if (s < bs) { bs = s; best = h; } } return best; }
  /** Does a line hang free between an anchor and the shoulders of somebody whose feet are here? */
  open(N, A, x, y, z) { const dx = x - A.x, dy = y + 1.45 - A.y, dz = z - A.z, l = Math.hypot(dx, dy, dz) || 1, k = Math.min(0.5, 0.45 / l); return N.sees(A.x + dx * k, A.y + dy * k, A.z + dz * k, x, y + 1.45, z); }
  /**
   * Where a rigger can be that hangs from this anchor: [{x, y, z, kind: 'deck' | 'hang' | 'edge'}]. An anchor up in the frames: on the decks round about, or in the air under it. One on a rail: along the edge outside it, or on the deck.
   */
  perches(P, h) {
    let L = this.perched.get(h); if (L) return L; this.perched.set(h, (L = [])); const N = this.sys.nav(P), A = h.pos, floor = (x, z, y, d) => N.floor(x, z, y, 0.05, d); let deck = NaN; for (let i = 0; i < 8; i++) { const f = floor(A.x + Math.sin(i * 0.785) * 0.7, A.z + Math.cos(i * 0.785) * 0.7, A.y, 1.4); if (f === f) deck = f; }
    const low = deck === deck, add = (x, y, z, kind) => { if (!L.some((q) => Math.hypot(q.x - x, q.z - z) < 0.9 && Math.abs(q.y - y) < 1)) L.push({ x, y, z, kind }); }, stand = (x, z, y, d) => { const f = floor(x, z, y, d); if (f !== f) return; const n = N.nearest('human', x, f, z, 0.5); if (n < 0 || N.cost[n] > 2 || Math.abs(N.y[n] - f) > 0.1) return; N.nodePos(n, _v); add(_v.x, _v.y, _v.z, 'deck'); };
    if (low) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const out = (k) => [A.x + dx * k, A.z + dz * k]; if (floor(...out(0.7), deck, 0.5) === floor(...out(0.7), deck, 0.5) || floor(...out(-0.7), deck, 0.2) !== floor(...out(-0.7), deck, 0.2)) continue; for (let s = -4.5; s < 4.6; s += 0.9) { const x = A.x + dx * 0.5 + dz * s, z = A.z + dz * 0.5 + dx * s, f = floor(x, z, deck, 1), g = floor(x - dx * 1.2, z - dz * 1.2, deck, 0.2); if (f === f || g !== g || this.solid(N, x, deck - 0.3, z, 0.35, 1.7, EDGE)) continue; add(x, deck - 0.3, z, 'edge'); } }
      for (let i = 0; i < 24; i++) { const R = 2 + (i % 3) * 2; stand(A.x + Math.sin(i * 2.4) * R, A.z + Math.cos(i * 2.4) * R, A.y, 1.4); }
    } else {
      for (let i = 0; i < 42; i++) { const R = 1 + (i % 6) * 1.5; stand(A.x + Math.sin(i * 2.4) * R, A.z + Math.cos(i * 2.4) * R, A.y - 2.6, 30); }
      const level = (x, z) => { const n = N.nearest('human', x, clamp(P.def.in * 4 + 0.4, 0.4, A.y), z, 9); return n >= 0 ? N.y[n] : NaN; }; for (let i = 0; i < 30; i++) { const R = 0.5 + (i % 5) * 1.1, x = A.x + Math.sin(i * 2.4) * R, z = A.z + Math.cos(i * 2.4) * R, f = floor(x, z, A.y - 2.6, 30), b = f === f ? f : level(x, z); if (b !== b) continue; const y = Math.min(b + (f === f ? 1.5 : 0.4) + (i % 3) * 0.7, A.y - 2.4); if (f === f && y < f + 0.8) continue; if (!this.solid(N, x, y - 0.3, z, 0.55, 2.2, HANG)) add(x, y, z, 'hang'); }
    } return L;
  }
}
const EDGE = new Set(['rail', 'coaming', 'canvas', 'deck', 'net', 'ladder']), HANG = new Set(['canvas', 'net']);

/** Distance from a world point to the round of the hull, metres; negative inside it. out: the way out. */
export function hullGap(x, y, z, out = null) { const R = hullAt(z); if (R <= 0) return 99; const dy = y - SHIP.axis, d = Math.hypot(x, dy) || 1; if (out) out.set(x / d, dy / d, 0); return d - R; }
