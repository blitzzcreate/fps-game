// The Lodestar: magnets as robots know them. A light steel one in reach and in sight of a live coil is dragged to its face and hangs there, flat against it, until the coil lets go; a heavy one keeps its feet, slowly, and is turned towards it. Brass is not steel.
// And steel that flies: which lanes and heaps they keep out of once they have looked up, and what a crate does to whoever is still in the way. Everything here acts on train 12 only.
// It asks ctx.physics.magnet what is on and convoyArt.danger() what is coming; what runs where, and when, and what a piece of scrap costs somebody, is the owner's of the coils (src/convoy/magnet/). What to keep out of works as in the minster, so most of that is minster.js.
import { Vector3 } from 'three'; import { clamp, damp } from '../core/math.js'; import { MAGNET } from '../world/layout.js'; import { Minster } from './minster.js';

/**
 * pull: m/s² towards a coil, fast: m/s at the most; off: metres between the face and the middle of whoever hangs on it, apart: between two of them; creep: m/s at which a heavy one is drawn, near: metres from the face at which that ends, slow: share of its own speed that is left to it, daze: seconds it needs to get its balance when it is taken hold of; look: seconds between two looks for a coil in sight.
 */
export const PULL = { pull: 34, fast: 12, off: 0.42, apart: 0.85, creep: 0.8, near: 2.4, slow: 0.35, daze: 0.35, look: 0.1 };
const G = 20, NONE = [], _w = new Vector3(), _v = new Vector3(), _f = new Vector3(), _s = new Vector3(), _t = new Vector3(), _c = new Vector3();
/** What somebody who is dragged or falls goes over or past: what stands in the way of a body on its feet only. */
const SOFT = new Set(['quay', 'landing', 'stairs', 'ladder', 'coaming', 'rail', 'coil', 'plating', 'scrap', 'heap']);
/** Places on a face, in the order in which they are taken: across, up. */
const SEATS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0]];
const heavy = (r) => r.def.light === false;
/** Metres between an upright body (feet at x, y, z; h tall) and the piece of line a-b (six numbers). */
function gap(l, x, y, z, h) {
  const dx = l[3] - l[0], dy = l[4] - l[1], dz = l[5] - l[2], q = dx * dx + dy * dy + dz * dz || 1; let best = 1e9; for (let i = 0; i <= 2; i++) { const by = y + 0.25 + (h - 0.5) * (i / 2), t = clamp(((x - l[0]) * dx + (by - l[1]) * dy + (z - l[2]) * dz) / q, 0, 1), px = l[0] + dx * t - x, pz = l[2] + dz * t - z, py = l[1] + dy * t, qy = Math.max(0, y - py, py - y - h); best = Math.min(best, Math.hypot(px, pz, qy)); } return best;
}

export class Lodestar extends Minster {
  get on() { return this.sys.ctx.convoy.train === 12; }
  get M() { return this.sys.ctx.physics.magnet; }
  init() {}
  clear() { this.known.clear(); }
  update() {}

  // ── what to keep out of
  /** What danger() lists, once per tick and section, each the same object from the first tick to the last: a lane that steel is about to fly along or flies along ({line, r}), and the place at the foot of a coil where what it holds will come down ({ring, y}). Plating that is about to let go is nothing to anybody on a floor. */
  lanes(P) {
    let R = this.known.get(P); if (!R) this.known.set(P, (R = { at: -1, list: [], map: new Map() })); if (R.at === this.sys.frame) return R.list; R.at = this.sys.frame; R.list.length = 0; const c = this.sys.ctx, now = c.time.now; for (const q of R.map.values()) q.on = false;
    for (const d of c.convoyArt?.danger?.(P.id) ?? NONE) { if ((d.kind !== 'lane' && d.kind !== 'heap') || (!d.ring && !d.rect)) continue; const key = `${d.kind}/${d.id}`; let q = R.map.get(key); if (!q) R.map.set(key, (q = { kind: d.kind, id: d.id, born: now, on: true, ring: null, rect: null, line: null, r: 0, y: null, t: 0, by: d.by })); q.on = true; q.ring = d.ring ?? null; q.rect = d.rect ?? null; q.line = d.line ?? null; q.r = d.r ?? 0; q.t = d.t; q.by = d.by; if (d.kind === 'heap') q.y ??= this.M.coil(P.id, d.coil ?? d.id)?.def.foot?.[1] ?? null; R.list.push(q); }
    for (const [k, q] of R.map) if (!q.on) R.map.delete(k); return R.list;
  }
  hits(P, q, x, y, z, m = 0.3) {
    if (q.ring) return (x - q.ring[0]) ** 2 + (z - q.ring[1]) ** 2 < (q.ring[2] + m) ** 2 && (q.y === null || Math.abs(q.y - y) < 1.5); const b = q.rect; if (x < b[0] - m || x > b[2] + m || z < b[1] - m || z > b[3] + m) return false; return !q.line || gap(q.line, x, y, z, 1.8) < q.r + m;
  }
  minds() { return true; }

  // ── the pull
  /** Once a tick for everybody who is here and alive. True when it has been taken: then neither its head nor its legs have a say. */
  tick(r, dt) {
    r.turnTo = null; r.wadeK = 1; if (dt <= 0) return !!r.toss; if (r.toss) return r.toss.kind === 'pin' ? this._hang(r, dt) : this._drop(r, dt); if (r.def.brass) return false; const rec = this.sees(r, dt); if (!rec) { r.coil = null; r.onPull?.(null, dt); return false; } const fresh = r.coil !== rec; r.coil = rec;
    if (heavy(r)) { this._drag(r, rec, dt, fresh); return false; } this.grab(r, rec); return true;
  }
  /** The nearest coil that is on, in reach and in sight of the middle of this robot, or null. */
  sees(r, dt = 0) {
    const M = this.M; if (!M?.any) { r.coilT = 0; return null; } if (r.coil && r.coil.state !== 'on') { r.coil = null; r.coilT = 0; } if ((r.coilT = (r.coilT ?? 0) - dt) > 0) return r.coil; r.coilT = PULL.look; r.centre(_c); let best = null, bs = 1e9; for (const c of M.lit) { if (c.platform !== r.platform) continue; const d = c.pos.distanceTo(_c); if (d >= Math.min(c.reach, bs)) continue; if (!this.sys.sight.clear(_c, _w.copy(c.pos).addScaledVector(c.face, 0.7), true)) continue; bs = d; best = c; } return best;
  }
  /** Yaw from a robot to a coil. */
  yawTo(r, rec) { const a = rec.def.at; return Math.atan2(r.pos.x - a[0], r.pos.z - a[2]); }
  /** Two tonnes keep their feet, and not much else. */
  _drag(r, rec, dt, fresh) {
    const a = rec.def.at, dx = a[0] - r.pos.x, dz = a[2] - r.pos.z, l = Math.hypot(dx, dz) || 1; if (r.onPull) { if (r.onPull(rec, dt)) return; } else { r.turnTo = this.yawTo(r, rec); if (fresh && !r.stun) { r.stagger(PULL.daze); r.eyeBoost = 1; } } r.wadeK = PULL.slow; r.eyeBoost = Math.max(r.eyeBoost, 0.3); if (l > PULL.near) { r.push.x += (dx / l) * PULL.creep; r.push.z += (dz / l) * PULL.creep; }
  }
  /** Off its feet, and on its way to the face. */
  grab(r, rec) {
    const taken = new Set(); for (const o of this.sys.alive) if (o !== r && o.toss?.kind === 'pin' && o.toss.rec === rec) taken.add(o.toss.seat); let seat = 0; while (taken.has(seat) && seat < SEATS.length - 1) seat++; const T = this.sys.ship.toss(r, { by: rec.by, kind: 'pin', pre: 0 }); T.rec = rec; T.seat = seat; T.spin = 0; /** On the face, and has it been said? */ T.pinned = false; T.v3 = new Vector3().copy(r.real).setY(r.vy); return T;
  }
  /** Where the middle of somebody hangs on a face, section space, and which way they look. */
  _seat(r, T, out) { const n = T.rec.def.face, a = T.rec.def.at, [i, j] = SEATS[T.seat], k = PULL.apart; _s.set(n[2], 0, -n[0]); if (Math.abs(n[1]) > 0.5) { _s.set(1, 0, 0); _t.set(0, 0, 1); } else _t.set(0, 1, 0); const deep = Math.abs(n[1]) > 0.5 ? 0.35 : PULL.off * Math.max(0.55, r.def.bounds.r / 1.45); return out.set(...a).addScaledVector(_f.set(...n), deep).addScaledVector(_s, i * k).addScaledVector(_t, j * k * (Math.abs(n[1]) > 0.5 ? 1.5 : 1)); }
  _hang(r, dt) {
    const T = r.toss, p = r.pos, rec = T.rec; if (rec.state !== 'on') { this.fall(r, rec.by); return true; } T.t += dt; const n = rec.def.face, mid = r.mid(), flat = Math.abs(n[1]) > 0.5; this._seat(r, T, _v); _v.y -= mid; _w.subVectors(_v, p); const d = _w.length();
    if (!T.pinned) { const v = T.v3; if (d > 1e-3) v.addScaledVector(_w, (PULL.pull * dt) / d); const s = v.length(); if (s > PULL.fast) v.multiplyScalar(PULL.fast / s); /* what goes past it is brought round */ if (d < 4) v.lerp(_f.copy(_w).multiplyScalar(Math.max(s, 4) / (d || 1)), 1 - Math.exp(-10 * dt)); if (T.t > 0.05 && d <= v.length() * dt + 0.06) { p.copy(_v); v.set(0, 0, 0); this._stick(r, T); } else { p.addScaledVector(v, dt); const f = r.nav.floor(p.x, p.z, p.y + 0.4, 0.2, 0.5); if (f === f && p.y < f) p.y = f; } r.vy = v.y; r.vel.set(v.x, 0, v.z); r.real.copy(r.vel); if (T.t > 3) { p.copy(_v); this._stick(r, T); } }
    else { p.copy(_v); r.vel.set(0, 0, 0); r.real.set(0, 0, 0); r.vy = 0; T.shake = Math.max(0, (T.shake ?? 0) - dt * 2); }
    /* back to the face, or flat on it */ const want = flat ? r.yaw : Math.atan2(-n[0], -n[2]); let e = want - r.yaw; e -= Math.round(e / 6.28318) * 6.28318; r.yaw += e * (1 - Math.exp(-9 * dt)); r.yawRate = 0; if (flat) { T.ax = Math.sin(r.yaw); T.az = Math.cos(r.yaw); T.tilt = damp(T.tilt, 1.45, 8, dt); } else { const l = Math.hypot(_w.x, _w.z); if (!T.pinned && l > 0.1) { T.ax = _w.x / l; T.az = _w.z / l; } else { T.ax = -n[0]; T.az = -n[2]; } T.tilt = damp(T.tilt, T.pinned ? 0.1 : 0.6, 8, dt); } return true;
  }
  _stick(r, T) { T.pinned = true; T.shake = 1; r.eyeBoost = 1.4; this._tell(r, true, T.rec); }
  _tell(r, on, rec) { this.sys.ctx.events.emit('enemy:pinned', { enemy: r, on, pos: r.centre(new Vector3()), coil: rec.coil, platform: rec.platform.id, by: rec.by }); }
  /** No longer on the face, dead or alive. */
  letGo(r) { const T = r.toss; if (!T?.pinned) return; T.pinned = false; this._tell(r, false, T.rec); }
  /** The coil has let go, or it has lost its hold on something: down, wherever that is. */
  fall(r, by = null) { const T = r.toss ?? this.sys.ship.toss(r, { by, kind: 'drop', pre: 0 }), n = T.rec?.def.face; this.letGo(r); T.kind = 'drop'; T.by = by; T.t = 0; T.vy = 0; T.v.set(n ? n[0] : 0, 0, n ? n[2] : 0).multiplyScalar(1.1); T.top = r.pos.y; T.spin = (r.id & 1 ? 1 : -1) * 0.6; r.coil = null; return T; }
  _drop(r, dt) {
    const T = r.toss, N = r.nav, p = r.pos, fly = r.def.flies; T.t += dt; const was = p.y; T.vy -= G * dt; p.y += T.vy * dt; const f = N.floor(p.x, p.z, was, 0.35, Math.max(0, was - p.y) + (fly ? 0.6 : 0.05)), stands = f === f && p.y <= f + (fly ? 0.5 : 0.05);
    for (const k of ['x', 'z']) { const x = p.x + (k === 'x' ? T.v.x * dt : 0), z = p.z + (k === 'z' ? T.v.z * dt : 0), hit = this.sys.ship.solid(N, x, p.y, z, 0.4, r.def.height * 0.8, SOFT); if (hit && !(hit.dist(p.x, p.z) > hit.dist(x, z))) continue; const g = N.floor(x, z, p.y, 0.5, 40); if (g !== g) continue; p.x = x; p.z = z; }
    r.vel.set(T.v.x, 0, T.v.z); r.real.copy(r.vel); r.vy = T.vy; r.yaw += T.spin * dt; T.tilt = damp(T.tilt, 0.5, 4, dt); if (T.t > 6) { /* nowhere to land */ this.sys.ship.home(r, 9); r.toss = null; return true; } if (!stands) return true;
    p.y = fly ? f + 0.5 : f; const fell = T.top - f; r.toss = null; r.vel.set(0, 0, 0); r.real.set(0, 0, 0); r.vy = 0; r.v3?.set?.(0, 0, 0); r.stuckAt.copy(p); this.sys.impact(r, clamp(0.4 + fell * 0.12, 0.4, 1)); if (!fly) r.body?.land?.(r.pose1?.() ?? r._sync?.() ?? r.b, 1.2); r.wake(true); r.stagger(MAGNET.loose); if (fly) return true; N.resolve(r.cls, p); if (!N.fits(r.cls, p.x, p.y, p.z)) this.sys.ship.home(r); return true;
  }
  /** What everything does to somebody who hangs on a coil. */
  hurt(r, info) { if (!r.toss?.pinned || info.type === 'script' || info.weapon === 'scrap') return info; r.toss.shake = 1; return { ...info, amount: info.amount * MAGNET.pin }; }
  /** A crate at sixteen metres a second, and it is still on its feet. */
  struck(r, info) { if (r.mode !== 'live' || r.toss) return; r.stagger(1.4); r.body?.hs?.kick?.(-3); this.sys.impact(r, 1); if (!info.dir) return; r.platform.dirToLocal(info.dir, _v).setY(0); if (_v.lengthSq() > 0.01) { _v.normalize(); r.shove(_v.x, _v.z, clamp(5 * Math.cbrt(700 / r.def.mass), 2, 6)); } }
}
