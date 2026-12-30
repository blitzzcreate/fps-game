// The minster: melting salt as robots know it. Streams, floors that are about to go and loads that hang by a crumb, what those do to them and what they keep out of once they have looked up; the crypt, and the way back out of it. Everything here acts on train 11 only.
// It asks convoyArt.danger() what is coming and ctx.physics.melt what stands and what is wet; what runs where, and when, is theirs. A verger's umbrella is a roof like any other: it is kept here (shades) for whoever asks.
import { Vector3 } from 'three'; import { clamp, damp } from '../core/math.js'; import { MELT } from '../world/layout.js'; import { steady } from './works.js'; import { STAGES } from '../core/melt.js'; import { CLASSES } from './nav.js';

/**
 * late: share of the time to look up that anybody else's spout leaves them, over the player's; ahead: seconds of walking within which one turns them back; edge: metres they keep off a ring; detour: what a cell in one costs a path; far: how far they look for a way out;
 * down: seconds a light one is off its feet in a stream (MELT.drench is what that costs it), slow: share of its speed that is left to a heavy one, again: seconds until the same robot can be knocked down again; patience: seconds a robot looks for the stairs before it hauls itself up the edge.
 */
export const WASHED = { late: 0.5, ahead: 0.34, edge: 0.3, detour: 14, far: 11, down: 2, slow: 0.4, again: 4.5, patience: 9 };
const G = 20, NONE = [], UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), _w = new Vector3(), _v = new Vector3(), _opt = {};
const SOFT = new Set(['slab', 'crypt', 'stairs', 'rib', 'ladder']);
const inside = (b, x, z, m = 0) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
export { STAGES };

export class Minster {
  constructor(sys) { this.sys = sys; this.known = new Map(); /** Umbrellas: {platform, x, y, z (world; y is the underside), r, on, enemy}. Each is one of the covers of physics.melt too, so the stones under it stay dry. */ this.shades = []; /** Floors that have gone lately, and whose doing it was. */ this.holes = []; }
  get on() { return this.sys.ctx.convoy.train === 11; }
  get M() { return this.sys.ctx.physics.melt; }
  init() { const c = this.sys.ctx; /** Until which tick somebody may find himself in a stone that has just been laid. */ this.laid = -1; this.M?.onChange?.((rec, from) => { if (from === 'gone' && rec.kind !== 'slab') this.laid = this.sys.frame + 2; }); c.events.on('floor:gone', ({ platform, rect, by }) => { this.holes.push({ platform, rect, by, at: c.time.now }); if (this.holes.length > 24) this.holes.shift(); }); }
  clear() { this.known.clear(); for (const s of [...this.shades]) this.unshade(s); this.holes.length = 0; }
  update() {}
  shadeUp(s) { if (!this.shades.includes(s)) { this.shades.push(s); this.M?.covers.add(s); } }
  unshade(s) { const i = this.shades.indexOf(s); if (i >= 0) this.shades.splice(i, 1); s.on = false; this.M?.covers.delete(s); }

  // ── what to keep out of
  /** What danger() lists, once per tick and section; each is the same object from the first tick to the last, with the time since when. */
  lanes(P) {
    let R = this.known.get(P); if (!R) this.known.set(P, (R = { at: -1, list: [], map: new Map() })); if (R.at === this.sys.frame) return R.list; R.at = this.sys.frame; R.list.length = 0; const c = this.sys.ctx, now = c.time.now; for (const q of R.map.values()) q.on = false;
    for (const d of c.convoyArt?.danger?.(P.id) ?? NONE) { if (!d.ring && !d.rect) continue; const key = `${d.kind}/${d.id}`; let q = R.map.get(key); if (!q) R.map.set(key, (q = { kind: d.kind, id: d.id, born: now, on: true, ring: null, rect: null, t: 0, by: d.by })); q.on = true; q.ring = d.ring ?? null; q.rect = d.rect ?? null; q.t = d.t; q.by = d.by; R.list.push(q); }
    for (const [k, q] of R.map) if (!q.on) R.map.delete(k); return R.list;
  }
  /** Has this one looked up yet? Once for everything that one shot has set going. */
  _sees(r, q) { if (r.heard !== q.born) { r.heard = q.born; r.hears = (r.def.reflex ?? 0.6) * this.sys.rng.range(1.15, 2.3); } return this.sys.ctx.time.now - q.born >= (r.hears * (q.by === 'player' ? 1 : WASHED.late)) / Math.sqrt(this.sys.ctx.difficulty.tempo); }
  /** Would it take somebody whose feet are at this place of the section? Down in the crypt only what comes through a hole does. */
  hits(P, q, x, y, z, m = WASHED.edge) {
    if (q.ring ? (x - q.ring[0]) ** 2 + (z - q.ring[1]) ** 2 > (q.ring[2] + m) ** 2 : !inside(q.rect, x, z, q.kind === 'floor' ? 0 : m)) return false; const deck = P.size[1], low = y < deck - 1.2; if (q.kind === 'floor') return Math.abs(y - deck) < 0.7; return !low || !this.holds(P, x, z);
  }
  /** Is there a floor at this place now? */
  holds(P, x, z) { const M = this.M; return M?.holds ? !!M.holds(P.id, x, z) : true; }
  /** Does it have to mind this one? A stream is nothing to whoever stands under lead. */
  minds(r, q) { return !(q.kind === 'stream' && this.covered(r)); }
  /** Under an umbrella that is up, its own or somebody else's. */
  covered(r) { r.platform.toWorld(r.pos, _w); for (const s of this.shades) if (s.on && s.y > _w.y + 0.8 && Math.hypot(s.x - _w.x, s.z - _w.z) < s.r) return true; return false; }
  bad(P, x, y, z) { for (const q of this.lanes(P)) if (this.hits(P, q, x, y, z)) return true; return false; }
  /** Nobody plans a way over a floor that is about to go, or through a stream. */
  route(r, base) { const P = r.platform, L = this.lanes(P); let any = false; for (const q of L) if (this.minds(r, q) && this._sees(r, q)) any = true; if (!any) return base; const N = r.nav; _opt.leap = base?.leap; if (_opt.leap === undefined) delete _opt.leap; _opt.bias = (n) => { N.nodePos(n, _v); for (const q of L) if (this.hits(P, q, _v.x, _v.y, _v.z)) return WASHED.detour; return 0; }; return _opt; }
  barred(r, x, y, z) { for (const q of this.lanes(r.platform)) if (this.minds(r, q) && this._sees(r, q) && this.hits(r.platform, q, x, y, z)) return true; return false; }
  /** Out of what is coming down once they have looked up, and into none of it. */
  steer(r, w) {
    if (r.wadeK < 1) w.multiplyScalar(r.wadeK); if (r.airborne || r.fixed || r.st === 'charge' || r.st === 'rush' || r.st === 'burst') return; const L = this.lanes(r.platform); if (!L.length) return; const p = r.pos, P = r.platform; let off = null; for (const q of L) if (this.minds(r, q) && this._sees(r, q) && this.hits(P, q, p.x, p.y, p.z, 0.15)) { off = q; break; }
    if (off) { const now = this.sys.ctx.time.now; if (!r.lane || now > r.lane.until || Math.hypot(r.lane.x - p.x, r.lane.z - p.z) < 0.2) { if (!r.lane || now > r.lane.until + 1) r.flushed?.(); r.lane = this._exit(r); r.lane.until = now + 0.4; } const ax = r.lane.x - p.x, az = r.lane.z - p.z, l = Math.hypot(ax, az) || 1, v = Math.max(r.def.run, 3) * 1.15 * Math.max(0.6, r.wadeK); w.set((ax / l) * v, 0, (az / l) * v); r.eyeBoost = Math.max(r.eyeBoost, 0.4); return; }
    if (Math.hypot(w.x, w.z) < 0.05) return; const k = WASHED.ahead, free = (vx, vz) => { const l = Math.hypot(vx, vz) || 1; for (const u of [0.15, 0.55, 1]) { const x = p.x + (vx * k + (vx / l) * 0.2) * u, z = p.z + (vz * k + (vz / l) * 0.2) * u; for (const q of L) if (this.minds(r, q) && this._sees(r, q) && this.hits(P, q, x, p.y, z)) return false; } return true; };
    if (free(w.x, w.z)) return; const a = Math.abs(w.x) > 0.4 && free(w.x, 0), c = Math.abs(w.z) > 0.4 && free(0, w.z); if (a && (!c || Math.abs(w.x) > Math.abs(w.z))) w.z = 0; else if (c) w.x = 0; else { w.set(0, 0, 0); r.stays = true; }
  }
  /** The nearest place where nothing comes down, straight ahead. */
  _exit(r) {
    const N = r.nav, p = r.pos, P = r.platform; let best = null, bs = 1e9; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a); let y = p.y; for (let d = 0.35; d < Math.min(WASHED.far, bs + 1); d += 0.35) { const x = p.x + sx * d, z = p.z + sz * d, f = N.floor(x, z, y, 0.46, 0.46); if (f !== f || (d > 0.7 && !N.fits(r.cls, x, f, z))) break; y = f; if (this.bad(P, x, y, z)) continue; const s = d - 0.12 * (sx * r.vel.x + sz * r.vel.z); if (s < bs) { bs = s; best = { x: x + sx * 0.25, z: z + sz * 0.25, until: 0 }; } break; } } if (best) return best;
    let cx = p.x, cz = p.z - 1; for (const q of this.lanes(P)) if (this.hits(P, q, p.x, p.y, p.z)) { cx = q.ring ? q.ring[0] : (q.rect[0] + q.rect[2]) / 2; cz = q.ring ? q.ring[1] : (q.rect[1] + q.rect[3]) / 2; } const l = Math.hypot(p.x - cx, p.z - cz) || 1; return { x: p.x + ((p.x - cx) / l) * 2, z: p.z + ((p.z - cz) / l) * 2, until: 0 };
  }

  // ── water from above, and no floor below
  /** What falls on the head of this robot, umbrellas counted: 0, 'rain' or 'stream'. */
  wet(r) { if (this.covered(r)) return 0; r.platform.toWorld(r.pos, _w); _w.y += Math.min(1.9, r.def.height); return this.M?.wet?.(_w) || 0; }
  /** Whose spout runs over this place of the section. */
  whose(P, x, y, z) { P.toWorld(_w.set(x, y + 1.5, z), _w); return this.M?.streamAt?.(_w)?.by ?? null; }
  /** Once a tick for everybody who is here. True when it has been taken: then neither its head nor its legs have a say. */
  tick(r, dt) {
    r.wadeK = 1; if (dt <= 0) return false; r.washT = Math.max(0, (r.washT ?? 0) - dt); if (r.toss) return this._carry(r, dt); if (r.haul) return this._hauling(r, dt); if (r.hop) return false; const p = r.pos, d = r.def;
    if (this.sys.frame <= this.laid && !d.flies) { r.nav.resolve(r.cls, p); if (!r.nav.fits(r.cls, p.x, p.y, p.z)) this.sys.ship.home(r); if (r.hop) return false; }
    if (!d.flies) { const f = r.nav.floor(p.x, p.z, p.y, 0.5, 0.5); if (f !== f && this._gone(r)) return this.fall(r); }
    const w = (r.soaked = this.wet(r)); r.onWet?.(w, dt); if (w !== 'stream') return false; const by = this.whose(r.platform, p.x, p.y, p.z); if (steady(d) || r.unmoved) { r.wadeK = WASHED.slow; if (r.washT <= 0) this._say(r, by); r.washT = WASHED.again; return false; } if (r.washT > 0) return false; this._say(r, by); return this.drench(r, by);
  }
  _say(r, by) { r.washT = WASHED.again; r.eyeBoost = Math.max(r.eyeBoost, 1); this.sys.ctx.events.emit('enemy:drenched', { enemy: r, pos: r.centre(new Vector3()), by }); }
  /** Two tonnes a second on somebody of a hundred kilos: flat, and out of the ring. */
  drench(r, by) {
    const p = r.pos; let ax = 0, az = 0; r.platform.toWorld(_w.set(p.x, p.y + 1.5, p.z), _w); const s = this.M?.streamAt(_w); if (s) { ax = p.x - s.def.ring[0]; az = p.z - s.def.ring[1]; } const l = Math.hypot(ax, az); if (l < 0.05) { ax = Math.sin(r.id); az = Math.cos(r.id); } else { ax /= l; az /= l; }
    this.sys.ctx.combat.damage(r.target, { amount: MELT.drench, type: 'water', weapon: 'spout', team: by === 'player' ? 'player' : 'neutral', by, source: 'spout', point: r.centre(new Vector3()), normal: UP.clone(), dir: DOWN.clone(), zone: 'body', hitbox: null, impulse: 2 }); if (!r.alive) return true;
    const T = this.sys.ship.toss(r, { by, kind: 'drench', pre: 0, v: _v.set(ax * 3.4, 0, az * 3.4) }); T.ax = ax; T.az = az; T.spin *= 0.25; T.top = p.y; return true;
  }
  /** Really no floor there, and not merely a seam or the edge of a step? */
  _gone(r) { const p = r.pos, N = r.nav; for (const [x, z] of [[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]]) { const f = N.floor(p.x + x, p.z + z, p.y, 0.5, 0.5); if (f === f && this.holds(r.platform, p.x, p.z)) return false; } const f = N.floor(p.x, p.z, p.y, 0.3, 30); return f === f && f < p.y - 0.9; }
  fall(r) {
    const p = r.pos, id = r.platform.id, now = this.sys.ctx.time.now; let by = null, bs = 1e9; for (const h of this.holes) if (h.platform === id && now - h.at < 20) { const s = (inside(h.rect, p.x, p.z, 0.4) ? 0 : 50) + (now - h.at); if (s < bs && s < 50) { bs = s; by = h.by; } } this.sys.ctx.events.emit('enemy:fell', { enemy: r, pos: r.platform.toWorld(p, new Vector3()), by }); r.leaving = null;
    const v = _v.copy(r.real).multiplyScalar(0.3).setY(0); const T = this.sys.ship.toss(r, { by, kind: 'fell', pre: 0, v }); T.spin *= 0.4; T.top = p.y; return true;
  }
  /** In the air, or flat on its back. */
  _carry(r, dt) {
    const T = r.toss, N = r.nav, p = r.pos; T.t += dt; const was = p.y; T.vy -= G * dt; p.y += T.vy * dt; const f = N.floor(p.x, p.z, was, 0.35, Math.max(0, was - p.y) + 0.05), stands = f === f && T.vy <= 0 && p.y <= f + 0.05; if (stands) { p.y = f; const v = -T.vy; T.vy = 0; const fell = T.top - f; T.top = f; if (fell > 1.6) { if (this._thud(r, v, fell)) return true; } } else if (f !== f && T.kind === 'drench' && T.vy < -4) { /* washed into a hole */ T.kind = 'fell'; const by = T.by; this.sys.ctx.events.emit('enemy:fell', { enemy: r, pos: r.platform.toWorld(p, new Vector3()), by }); }
    const s = Math.exp(-(stands ? 3.2 : 0.4) * dt); T.v.multiplyScalar(s); const n = Math.max(1, Math.ceil((T.v.length() * dt) / 0.15)), h = r.def.height * 0.8; for (let i = 0; i < n; i++) { const x = p.x + (T.v.x * dt) / n, z = p.z + (T.v.z * dt) / n, hit = this.sys.ship.solid(N, x, p.y, z, 0.3, h, stands ? undefined : SOFT); if (hit && !(hit.dist(p.x, p.z) > hit.dist(x, z))) { T.v.multiplyScalar(-0.1); break; } const g = N.floor(x, z, p.y, 0.5, 30); if (g !== g) { T.v.set(0, 0, 0); break; } p.x = x; p.z = z; }
    r.vel.set(T.v.x, 0, T.v.z); r.real.copy(r.vel); r.vy = T.vy; r.yaw += T.spin * Math.min(1, T.v.length() / 3) * dt; r.yawRate = 0; T.tilt = damp(T.tilt, T.kind === 'drench' ? (T.t > WASHED.down - 0.45 ? 0.1 : 1.25) : T.down ? 0.12 : 0.42, T.kind === 'drench' ? 9 : 5, dt); if (stands && T.t > (T.kind === 'drench' ? WASHED.down : 0.1) && (T.kind === 'drench' || T.down)) this._up(r, T); return true;
  }
  _thud(r, v, fell) {
    const T = r.toss, heavy = steady(r.def); T.down = true; this.sys.impact(r, 1); r.body?.land?.(r.pose1?.() ?? r._sync?.() ?? r.b, 1.2); const k = clamp(fell / MELT.crypt, 0.4, 1); this.sys.ctx.combat.damage(r.target, { amount: (heavy ? MELT.fallHeavy : MELT.fall) * k, type: 'melee', weapon: 'fall', team: T.by === 'player' ? 'player' : 'neutral', by: T.by, source: 'floor', point: r.centre(new Vector3()), normal: UP.clone(), dir: DOWN.clone(), zone: 'body', hitbox: null, impulse: 3 }); return !r.alive;
  }
  _up(r, T) { const p = r.pos; r.toss = null; r.vel.set(0, 0, 0); r.real.set(0, 0, 0); r.vy = 0; r.stuckAt.copy(p); r.wake(true); if (T.kind !== 'drench') r.stagger(MELT.daze); r.recovered?.(); if (!r.nav.fits(r.cls, p.x, p.y, p.z)) this.sys.ship.home(r); }

  // ── the crypt
  under(r) { return r.pos.y < r.platform.size[1] - 1.6; }
  /** Down there, and the player is not: up again before anything else. True while it is about that: then its brain has no say. */
  flee(r) {
    if (r.def.flies || r.hop || r.fixed || !r.aware) return false; if (!this.under(r) || (this.sys.player.platform === r.platform && r.T.feet.y < r.platform.size[1] - 1.6)) { if (r.leaving) { r.leaving = null; r.halt(); r.recovered?.(); } return false; }
    const now = this.sys.ctx.time.now; let L = r.leaving; if (!L) { this.sys.director.release(r); r.cancel?.(); r.halt(); r.leaving = L = { since: now, next: 0, at: new Vector3(), ok: false }; } if (r.crouch !== undefined) r.wantCrouch = 0; r.wantAim = false; r.face = null;
    if (now > L.next || (!r.going && !r.needPath)) { if (now > L.next) { L.next = now + 3; L.ok = this._landing(r, L.at); } if (L.ok) r.go(L.at.x, L.at.y, L.at.z, r.def.run); } r.speed = r.def.run * 0.9; const seen = L.seen ?? (L.seen = r.pos.clone()); if (seen.distanceTo(r.pos) > 1) { seen.copy(r.pos); L.since = now; }
    if (now - L.since > (L.ok ? WASHED.patience : 3) && r.stun <= 0) this._haul(r); return true;
  }
  /** Somewhere on the floor above that it can walk to, by the shortest way in plan. */
  _landing(r, out) { const N = r.nav, c = r.cls, p = r.pos, deck = r.platform.size[1], n0 = N.nearest(c, p.x, p.y, p.z, 2); if (n0 < 0) return false; const comp = N.comp[c][n0], pass = N.pass[c]; let best = -1, bs = 1e9; for (let n = 0; n < N.N; n++) { if (!pass[n] || N.comp[c][n] !== comp || Math.abs(N.y[n] - deck) > 0.3 || N.cost[n] > 3) continue; N.nodePos(n, _v); const s = Math.hypot(_v.x - p.x, _v.z - p.z); if (s < bs) { bs = s; best = n; } } if (best < 0) return false; N.nodePos(best, out); return !this.bad(r.platform, out.x, out.y, out.z); }
  /** Too broad for the stairs, or no way to them: hand over hand up the rim of a hole, or up through where there will be room. */
  _haul(r) {
    const N = r.nav, p = r.pos, deck = r.platform.size[1], C = CLASSES[r.cls]; let best = null, bs = 1e9; for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.2832, sx = Math.sin(a), sz = Math.cos(a); for (let d = 0.4; d < 24; d += 0.3) { const x = p.x + sx * d, z = p.z + sz * d, open = (u) => { const f = N.floor(x + sx * u, z + sz * u, deck, 0.2, 0.3); return f !== f; }; if (d >= bs) break; if (Math.abs(x) > N.W / 2 - 1 || Math.abs(z) > N.L / 2 - 1) break; if (open(0) || !open(-0.7)) continue; const k = C.R + 0.4, n = N.nearest(r.cls, x + sx * k, deck, z + sz * k, 0.8); if (n < 0 || Math.abs(N.y[n] - deck) > 0.3 || N.area[r.cls][N.comp[r.cls][n]] < 30) continue; bs = d; best = { ox: -sx, oz: -sz, ex: x, ez: z, land: N.nodePos(n, new Vector3()), deck, rail: deck, wall: false, base: deck - 3.3, foot: p.y < deck - 3.3 ? p.y : null }; break; } }
    if (best) { const fx = best.ex + best.ox * 0.52, fz = best.ez + best.oz * 0.52; r.haul = { st: 'walk', site: best, x: fx, z: fz, t: 0 }; r.halt(); r.leaving = null; return true; }
    const n = N.nearest(r.cls, p.x, deck, p.z, 12); r.leaving.since = this.sys.ctx.time.now; if (n < 0 || Math.abs(N.y[n] - deck) > 0.3) return false; /* every slab still lies: up through the nearest hatch, which is what the sextons use */ N.nodePos(n, _v); r.haul = { st: 'walk', site: { ox: 0, oz: 1, ex: _v.x, ez: _v.z + 0.6, land: _v.clone(), deck, rail: deck, wall: false, base: deck - 3.3, foot: p.y < deck - 3.3 ? p.y : null }, x: _v.x, z: _v.z + 1.1, t: 0 }; r.halt(); r.leaving = null; return true;
  }
  _hauling(r, dt) {
    const H = r.haul, p = r.pos, S = this.sys; H.t += dt; r.stun = 0; r.speed = 0; if (H.st === 'walk') { const dx = H.x - p.x, dz = H.z - p.z, l = Math.hypot(dx, dz), v = Math.max(1.5, r.def.walk) * 1.2, s = Math.min(l, v * dt); if (l > 0.08 && H.t < 14) { p.x += (dx / l) * s; p.z += (dz / l) * s; const f = r.nav.floor(p.x, p.z, p.y, 0.5, 0.8); if (f === f) p.y = f; r.yaw = Math.atan2(-dx, -dz); r.real.set((dx / l) * v, 0, (dz / l) * v); r.vel.copy(r.real); return true; } const x = p.x, y = p.y, z = p.z; S.climb.begin(r, H.site); r.body?.carry?.(p.x - x, p.y - y, p.z - z); H.st = 'climb'; return true; }
    const x = p.x, y = p.y, z = p.z, done = S.climb.step(r, dt); if (!r.hop) r.body?.carry?.(p.x - x, p.y - y, p.z - z); r.vel.set(0, 0, 0); r.real.set(0, 0, 0); if (!done) return true; r.haul = null; r.site = null; r.vy = 0; r.stuckAt.copy(p); r.stagger(0.3); return true;
  }
}
