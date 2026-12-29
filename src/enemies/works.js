// The ice works: ice as robots know it. Sheets that set and go (the grid follows), dark ice, holes and falling salt they keep out of, light ones that slide from every shot, whoever stands in the water when it sets, whoever stands on it when it goes. Everything here acts on train 9 only.
// It asks convoyArt.danger() for what is about to happen, convoyArt.sheets and the lids of physics.ice for what is there; who freezes, melts and drops what, and when, is theirs.
import { Vector3 } from 'three'; import { clamp, damp } from '../core/math.js'; import { HOPPER, ICE, WASH } from '../world/layout.js'; import { CLASSES } from './nav.js';

/**
 * push: m/s that a shot of 20 gives a robot of 240 kg on ice; catch: how fast it finds its feet again (1/s), start: faster than this it cannot, and slides until something stops it; drag, slow: what the ice takes from a slide (m/s², 1/s), rough: anything else than ice;
 * hit: m/s from which a wall hurts, robots: how much; grip, turn: share of acceleration and turning a light one has on ice, walk: of its speed; out: seconds a heavy one stands under a hole before it looks for the edge, wade: its speed on the bed; flat: seconds salt keeps a light one down on ice that is about to go; draft: share of a body that hangs under the surface.
 */
export const SKID = { push: 1.15, catch: 1.4, start: 2.6, drag: 0.35, slow: 0.1, rough: 6, hit: 4.2, robots: 60, grip: 0.42, turn: 0.55, walk: 0.88, out: 5, wade: 1.3, flat: 1.7, draft: 0.62 };
const G = 20, NONE = [], /** What a sliding body goes over, or through. */ SOFT = new Set(['ice', 'bed', 'stairs', 'slip', 'glaze', 'rail', 'ladder']), HANDS_OFF = new Set(['skid', 'frozen', 'drowned']), NOPUSH = new Set(['fire', 'shock', 'cold', 'water', 'script']);
const _w = new Vector3(), _v = new Vector3(), _d = new Vector3();
/** Is a point in something that danger() lists, or within m of it? */
const within = (q, x, z, m = 0) => (q.circle ? (x - q.circle[0]) ** 2 + (z - q.circle[1]) ** 2 < (q.circle[2] + m) ** 2 : x > q.rect[0] - m && x < q.rect[2] + m && z > q.rect[1] - m && z < q.rect[3] + m);
const inHole = (h, x, z) => (h.rect ? x > h.rect[0] && x < h.rect[2] && z > h.rect[1] && z < h.rect[3] : (x - h.x) ** 2 + (z - h.z) ** 2 < h.r * h.r);
/** Too heavy for ice to matter much, and for water to float. */
export const steady = (def) => !!(def.wades || def.dives);

export class Works {
  constructor(sys) { this.sys = sys; this.known = new Map(); /** Who last set a sheet: `platform/sheet` -> {by, at}. */ this.setBy = new Map(); }
  init() { this.sys.ctx.events.on('sheet:set', ({ platform, sheet, to, by }) => { if (to === 'ice') this.setBy.set(`${platform}/${sheet}`, { by, at: this.sys.ctx.time.now }); }); }
  get on() { return this.sys.ctx.convoy.train === 9; }
  clear() { this.known.clear(); this.setBy.clear(); }
  update() { if (!this.on) return; for (const P of (this.cars ??= this.sys.ctx.convoy.trainCars(9))) { const N = this.sys.navs.get(P); if (N?.grid && N.works) this._sheets(P, N); } }
  /** The grid of a section learns where there is ice. Ice that is dark counts as none, so that nobody walks on to it. */
  _sheets(P, N) {
    for (const q of N.sheets) { const s = (q.src ??= this.sys.ctx.convoyArt?.sheets?.get?.(P.id, q.id) ?? null), firm = q.lid.enabled, holes = s?.holes ?? NONE; let sig = firm ? 1 : 0; for (const h of holes) sig = (sig * 31 + (h.rect ? h.rect[0] * 7.3 + h.rect[1] * 13.7 + 5 : h.x * 7.3 + h.z * 13.7 + h.r)) % 1e9; if (sig === q.sig && N.built === q.told) continue; q.sig = sig; q.told = N.built; N.frost(q, firm, [...holes]); }
  }

  // ── what to keep out of
  /** What danger() lists, once per tick and section; each is the same object from the first tick to the last, with the time since when. */
  lanes(P) {
    let R = this.known.get(P); if (!R) this.known.set(P, (R = { at: -1, list: [], map: new Map() })); if (R.at === this.sys.frame) return R.list; R.at = this.sys.frame; R.list.length = 0; const c = this.sys.ctx, now = c.time.now; for (const q of R.map.values()) q.on = false;
    for (const d of c.convoyArt?.danger?.(P.id) ?? NONE) {
      const key = d.kind === 'hole' ? `${d.kind}/${d.id}/${d.circle ? `${d.circle[0].toFixed(2)},${d.circle[1].toFixed(2)}` : `${d.rect[0].toFixed(2)},${d.rect[1].toFixed(2)},${d.rect[2].toFixed(2)}`}` : `${d.kind}/${d.id}`; let q = R.map.get(key);
      if (!q) { q = { kind: d.kind, id: d.id, born: now, on: true, rect: null, circle: null, t: 0, /** Shot by the player: hardly anybody has time to look up. */ slow: d.by === 'player' ? 1 : 0.6, whole: false }; if (d.kind === 'hole' && d.circle) for (const o of R.map.values()) if (o.kind === 'fall' && within(o, d.circle[0], d.circle[1])) q.born = o.born; /* the salt was warning enough */ R.map.set(key, q); }
      q.on = true; q.rect = d.rect ?? null; q.circle = d.circle ?? null; q.t = d.t; if (d.kind === 'hole' && d.rect) { const b = P.def.sheets.find((s) => s.id === d.id)?.box; q.whole = !!b && d.rect[0] <= b[0] && d.rect[1] <= b[1] && d.rect[2] >= b[2] && d.rect[3] >= b[3]; } R.list.push(q);
    } for (const [k, q] of R.map) if (!q.on) R.map.delete(k); return R.list;
  }
  /** Has this one looked up yet? */
  _sees(r, q) { return this.sys.ctx.time.now - q.born >= (this.sys.hazards._looks(r, q) * q.slow) / Math.sqrt(this.sys.ctx.difficulty.tempo); }
  /** Is salt or a hole coming, or there, within m of this place? For those who choose where to go. */
  bad(P, x, z, m = 0.4) { for (const q of this.lanes(P)) if (q.kind !== 'freeze' && within(q, x, z, m)) return true; return false; }
  /** Out from under the salt and off dark ice once they have looked up, and on to neither. */
  steer(r, w) {
    if (r.airborne || r.fixed || r.iced) return; const p = r.pos, L = this.lanes(r.platform); if (L.length && r.st !== 'charge' && r.st !== 'rush' && r.st !== 'burst') for (const q of L) {
      if (q.kind === 'freeze' || q.whole) continue; if (q.kind === 'hole') { const s = r.nav.sheets.find((o) => o.id === q.id); if (!s || Math.abs(p.y - s.def.level) > 0.6) continue; }
      if (within(q, p.x, p.z, 0.1)) { if (!this._sees(r, q)) continue; this._off(r, w, q); break; }
      const m = 0.15 + r.def.gap * 0.55, nx = p.x + w.x * 0.3, nz = p.z + w.z * 0.3; if (!within(q, nx, nz, m)) continue; let ax, az; if (q.circle) { ax = p.x - q.circle[0]; az = p.z - q.circle[1]; } else { ax = p.x - clamp(p.x, q.rect[0], q.rect[2]); az = p.z - clamp(p.z, q.rect[1], q.rect[3]); } const l = Math.hypot(ax, az) || 1, inn = (w.x * ax + w.z * az) / l; if (inn >= 0) continue; w.x -= (ax / l) * inn; w.z -= (az / l) * inn; // round its edge
      if (Math.hypot(w.x, w.z) < 0.5) { if (r.going && Math.hypot(r.dest.x - p.x, r.dest.z - p.z) > 1.4 && !within(q, r.dest.x, r.dest.z, m)) { const s = (r.dest.x - p.x) * -az + (r.dest.z - p.z) * ax > 0 ? 1 : -1, v = r.def.walk * 1.2; w.set((-az / l) * s * v, 0, (ax / l) * s * v); } else { w.set(0, 0, 0); r.stays = true; } }
    } if (r.wadeK < 1) w.multiplyScalar(r.wadeK);
  }
  _off(r, w, q) {
    const now = this.sys.ctx.time.now, p = r.pos; if (!r.lane || now > r.lane.until || Math.hypot(r.lane.x - p.x, r.lane.z - p.z) < 0.2) { r.flushed?.(); r.lane = this._exit(r, q); r.lane.until = now + 0.35; } const ax = r.lane.x - p.x, az = r.lane.z - p.z, l = Math.hypot(ax, az) || 1, v = Math.max(r.def.run, 3); w.set((ax / l) * v, 0, (az / l) * v); r.eyeBoost = Math.max(r.eyeBoost, 0.4);
  }
  /** The nearest firm place outside it that lies open, straight ahead. The grid says no to all of the dark ice, so the way there is tried for itself. */
  _exit(r, q) {
    const N = r.nav, p = r.pos, far = (q.circle ? q.circle[2] * 2 : Math.max(q.rect[2] - q.rect[0], q.rect[3] - q.rect[1])) + 2.5; let best = null, bs = 1e9; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a); let y = p.y; for (let d = 0.4; d < far; d += 0.4) { const x = p.x + sx * d, z = p.z + sz * d, f = N.floor(x, z, y, 0.5, 0.5); if (f !== f || !N.fits(r.cls, x, f, z)) break; y = f; if (within(q, x, z, 0.3)) continue; const n = N.node(x, y, z, 0.3); if (n < 0 || !N.pass[r.cls][n]) continue; const s = d - 0.15 * (sx * r.vel.x + sz * r.vel.z); if (s < bs) { bs = s; best = { x, z, until: 0 }; } break; } } if (best) return best;
    const cx = q.circle ? q.circle[0] : (q.rect[0] + q.rect[2]) / 2, cz = q.circle ? q.circle[1] : (q.rect[1] + q.rect[3]) / 2, l = Math.hypot(p.x - cx, p.z - cz) || 1; return { x: p.x + ((p.x - cx) / l) * 2, z: p.z + ((p.z - cz) / l) * 2, until: 0 };
  }
  /** It stands in water that is about to set, or on a sheet that is about to go as a whole: for the bank. True while it runs: then its brain has no say. */
  flee(r) {
    const d = r.def; if (d.flies || r.hop || r.fixed) return false; const N = r.nav, p = r.pos, q = N.sheetOver(p.x, p.z); let L = null; if (q) { const low = p.y < q.def.level - 0.3; for (const l of this.lanes(r.platform)) if (l.id === q.id && (l.kind === 'freeze' ? low && q.def.shallow : l.whole && !low && Math.abs(p.y - q.def.level) < 0.3)) { L = l; break; } }
    if (!L) { if (r.bolt) { if (!r.bolt.none) r.halt(); r.bolt = null; } return false; } if (!r.bolt) { if (!this._sees(r, L)) return false; r.bolt = this._bank(r, q, L.kind === 'freeze') ?? { none: true }; if (!r.bolt.none) { this.sys.director.release(r); r.cancel?.(); r.flushed?.(); r.halt(); r.wake(true); r.eyeBoost = Math.max(r.eyeBoost, 0.6); } }
    const b = r.bolt; if (b.none) return false; r.face = null; if (r.crouch !== undefined) r.wantCrouch = 0; if (Math.hypot(b.x - p.x, b.z - p.z) < 0.5 && Math.abs(b.y - p.y) < 0.6) { r.speed = 0; return true; } if (b.tried && !r.going && !r.needPath && r.stT > 0.5) { r.bolt = { none: true }; return false; } b.tried = true; r.go(b.x, b.y, b.z, d.run * 1.08); r.speed = d.run * 1.08; return true;
  }
  _bank(r, q, wet) { const N = r.nav; let L; if (wet) L = N.banks(q, r.cls); else { L = (q.shore ??= {})[r.cls]; if (!L) { const set = new Set(); for (const n of q.top) for (let d = 0; d < 4; d++) { const m = N.link[n * 8 + d]; if (m >= 0 && !N.onSheet[m] && N.dry[r.cls][m]) set.add(m); } L = q.shore[r.cls] = [...set]; } } let best = -1, bs = 1e9; for (const n of L) { if (!N.pass[r.cls][n]) continue; N.nodePos(n, _v); const s = Math.hypot(_v.x - r.pos.x, _v.z - r.pos.z); if (s < bs) { bs = s; best = n; } } if (best < 0) return null; N.nodePos(best, _v); return { x: _v.x, y: _v.y, z: _v.z, none: false, tried: false }; }

  // ── bodies on ice, in it and under it
  _world(r) { return r.platform.toWorld(r.pos, new Vector3()); }
  _hole(q, x, z) { for (const h of q.src?.holes ?? NONE) if (h.state !== 'melt' && inHole(h, x, z)) return h; return null; }
  _team(by) { return by === 'player' ? 'player' : 'neutral'; }
  /** What ice and water do to this robot. True while they have it: then neither its head nor its legs have a say. */
  ice(r, dt) {
    const d = r.def; r.wadeK = r.gripK = r.gripT = 1; r.depth = 0; if (d.flies || dt <= 0) return false; if (r.iced) return this._held(r, dt); if (r.toss) return this._carry(r, dt); if (r.downIn) return this._under(r, dt); if (r.hop) { r.foot = null; return false; }
    const p = r.pos, N = r.nav, q = N.sheetOver(p.x, p.z); if (q) {
      const lv = q.def.level, ice = q.lid.covers(p.x, p.z); if (ice && p.y < lv - 0.12) { this._caught(r, q); return !r.alive || !!r.iced; } if (!ice && p.y > lv - 0.12 && p.y < lv + 0.15) { this._through(r, q); return true; }
      if (!ice && p.y < lv - 0.12) { r.foot = null; if (!q.def.shallow) { this._through(r, q); return true; } r.depth = lv - p.y; if (r.depth > WASH.wade) r.wadeK = steady(d) ? 0.5 : WASH.slow; if (!CLASSES[r.cls].hop) this._clamber(r, q, dt); r.glide.set(0, 0, 0); return false; }
    } r.stranded = 0; if (r.foot === null || (r.id + this.sys.frame) % 4 === 0) r.foot = this.sys.ctx.physics.ice.footing(r.platform.toWorld(p, _w));
    if (steady(d)) { r.glide.set(0, 0, 0); return false; } if (r.foot === 'ice') { if (!d.glides) { r.gripK = SKID.grip; r.gripT = SKID.turn; r.wadeK = SKID.walk; } const v = r.glide.length(); if (v > SKID.start) { this.skid(r, _v.copy(r.glide).addScaledVector(r.vel, 0.6)); return true; } if (v > 0.01) { r.push.add(r.glide); r.glide.multiplyScalar(Math.exp(-SKID.catch * dt)); } } else r.glide.set(0, 0, 0); return false;
  }
  /** Somebody who cannot vault has been left in a pit as deep as his knee: over the edge, after a moment, if he wants to be anywhere else. */
  _clamber(r, q, dt) { if ((r.stranded = (r.stranded ?? 0) + dt) < 3 || !r.aware || r.stun > 0 || r.fixed) return; r.stranded = 0; const N = r.nav, p = r.pos; let best = -1, bs = 5; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, n = N.nearest(r.cls, clamp(p.x + Math.sin(a) * 9, q.def.box[0] - 0.9, q.def.box[2] + 0.9), q.def.level + ICE.free, clamp(p.z + Math.cos(a) * 9, q.def.box[1] - 0.9, q.def.box[3] + 0.9), 0.8); if (n < 0 || N.onBed[n] || N.onSheet[n]) continue; N.nodePos(n, _v); const s = Math.hypot(_v.x - p.x, _v.z - p.z); if (s < bs) { bs = s; best = n; } } if (best < 0) { r.go(clamp(p.x, q.def.box[0] + 1, q.def.box[0] + 2), p.y, p.z, r.def.walk); return; } N.nodePos(best, _v); r.halt(); r.startHop(_v.x, _v.y, _v.z); r.hop.T = 0.8; r.hop.pre = 0.4; }

  // ── held
  /** Whose doing it is that this water has set, for somebody who has been in it because of `was`. */
  _who(r, q, was) { const s = this.setBy.get(`${r.platform.id}/${q.id}`); return s && this.sys.ctx.time.now - s.at < 1.5 ? s.by : (was ?? q.src?.by ?? null); }
  /** The water it stands or floats in is ice. */
  _caught(r, q) {
    const heavy = steady(r.def), by = this._who(r, q, r.downIn?.by ?? r.toss?.by); if (!q.def.shallow) { r.downIn = null; r.stalled = false; r.die({ type: 'cold', weapon: 'frozen', team: this._team(by), by, source: 'ice', amount: r.maxHealth, dir: new Vector3(0, -1, 0), point: r.centre(new Vector3()) }); return; }
    r.toss = null; r.hop = null; const y = Math.max(r.pos.y, q.def.level - Math.min(ICE.shallow, r.def.height * 0.4)), dy = y - r.pos.y; r.pos.y = y; r.body?.carry?.(0, dy, 0); this.hold(r, { seconds: heavy ? ICE.holdHeavy : ICE.hold, hurt: heavy ? ICE.hurtHeavy : ICE.hurt, by, q });
  }
  /** Fast where it stands, helpless, and hurt times what it would take. q: the sheet that has it; without one it has done that to itself. */
  hold(r, { seconds, hurt = 1, by = null, q = null }) { r.stagger(seconds); r.bolt = null; r.iced = { left: seconds, seconds, hurt, by, q }; r.vel.set(0, 0, 0); r.knock.set(0, 0, 0); r.glide.set(0, 0, 0); r.real.set(0, 0, 0); r.eyeBoost = 1.6; this.sys.ctx.events.emit('enemy:held', { enemy: r, on: true, pos: r.centre(new Vector3()), by }); }
  _held(r, dt) {
    const h = r.iced, q = h.q, gone = q && !q.lid.covers(r.pos.x, r.pos.z); r.vel.set(0, 0, 0); r.real.set(0, 0, 0); r.vy = 0; r.yawRate = 0; r.stun = Math.max(0.05, Math.min(1, h.left)); if ((h.left -= dt) > 0 && !gone) return true;
    r.iced = null; r.stun = 0; if (q && !gone) { const dy = q.def.level - r.pos.y; r.pos.y += dy; r.body?.carry?.(0, dy, 0); } r.recovered?.(); this.sys.ctx.events.emit('enemy:held', { enemy: r, on: false, pos: r.centre(new Vector3()), by: null }); if (r.mode === 'live') { r.body?.land?.(r.pose1?.() ?? r._sync?.() ?? r.b, 0.4); r.stagger(0.35); if (q && !gone && !r.nav.fits(r.cls, r.pos.x, r.pos.y, r.pos.z)) this.sys.ship.home(r); } r.stuckAt.copy(r.pos); return true;
  }

  // ── what a blow does
  /** Before it is taken. What is held is brittle; and salt that is about to melt the ice under a light one throws it down there, and leaves the rest to the water. */
  hurt(r, info) {
    let k = r.iced ? r.iced.hurt : 1; if (info.weapon === 'salt' && !steady(r.def) && !r.def.flies && !r.iced) { const q = r.nav.sheetOver(r.pos.x, r.pos.z); if (q && !q.def.shallow && q.lid.covers(r.pos.x, r.pos.z) && Math.abs(r.pos.y - q.def.level) < 0.3 && !q.src?.rec?.block && !this.sys.ctx.physics.ice.at(this._world(r))?.rec?.block) { r.flat = true; return { ...info, amount: clamp(r.health - 1, 0, info.amount) }; } } return k === 1 ? info : { ...info, amount: info.amount * k };
  }
  /** After it. On ice every shot pushes, and what has been pushed keeps going. */
  shove(r, info, a) {
    if (r.mode !== 'live' || HANDS_OFF.has(info.weapon)) return; if (info.weapon === 'salt') { if (steady(r.def)) r.stagger(HOPPER.stagger); else if (r.flat) { r.stagger(SKID.flat); r.body?.hs?.kick?.(-3); this.sys.impact(r, 1); } r.flat = false; return; }
    if (steady(r.def) || r.def.flies || r.foot !== 'ice' || r.iced || r.hop || NOPUSH.has(info.type) || !(info.dir || info.origin)) return; if (info.type === 'explosive' && info.origin) r.platform.toLocal(info.origin, _d).sub(r.pos).negate(); else if (info.dir) r.platform.dirToLocal(info.dir, _d); else return; _d.y = 0; if (_d.lengthSq() < 1e-4) return; _d.normalize(); const v = SKID.push * (Math.min(a, 160) / 20) ** 0.8 * Math.cbrt(240 / r.def.mass) * Math.sqrt(clamp(info.impulse ?? 1, 0.5, 4)); if (r.toss?.kind === 'skid') { r.toss.v.addScaledVector(_d, v).clampLength(0, 12); if (info.team === 'player') r.toss.by = 'player'; return; } if (r.toss) return; r.glide.addScaledVector(_d, v).clampLength(0, 12); if (info.team === 'player') r.pushed = this.sys.ctx.time.now;
  }

  // ── sliding, and in the water
  /** Off its feet, and away over the ice at v (m/s, section space). */
  skid(r, v) { const by = this.sys.ctx.time.now - (r.pushed ?? -9) < 1.5 ? 'player' : null, T = this.sys.ship.toss(r, { by, kind: 'skid', pre: 0, v: _d.copy(v).setY(0).clampLength(0, 12) }); this._begin(r, T); T.spin *= 0.7 + 0.12 * T.v.length(); r.glide.set(0, 0, 0); this.sys.ctx.events.emit('enemy:skid', { enemy: r, pos: this._world(r), vel: r.platform.dirToWorld(_d.copy(T.v), new Vector3()).multiplyScalar(T.v.length()) }); return T; }
  _begin(r, T) { T.wet = T.spark = 0; T.afloat = false; r.bolt = null; r.foot = r.foot ?? null; return T; }
  /** The ice is gone from under it. */
  _through(r, q) {
    const h = this._hole(q, r.pos.x, r.pos.z), by = h?.by ?? (r.toss?.by || q.src?.by) ?? null, deep = !q.def.shallow; if (deep) this.sys.ctx.events.emit('enemy:through', { enemy: r, pos: this._world(r), by }); r.glide.set(0, 0, 0);
    if (steady(r.def)) { r.stagger(0.5); r.bolt = null; r.fixed = false; r.downIn = { t: 0, by, q, st: 'sink', site: null, v: 0 }; if (deep) r.stalled = true; return; } if (r.toss) { r.toss.by = by ?? r.toss.by; r.toss.kind = 'hole'; return; } this._begin(r, this.sys.ship.toss(r, { by, kind: 'hole', pre: 0 }));
  }
  _carry(r, dt) {
    const T = r.toss, N = r.nav, p = r.pos, I = this.sys.ctx.physics.ice; T.t += dt; T.hit -= dt; const q = N.sheetOver(p.x, p.z), lv = q ? q.def.level : 0, ice = q && q.lid.covers(p.x, p.z), deep = q && !ice ? Math.max(0, lv - p.y) : 0; if (ice && p.y < lv - 0.12) { this._caught(r, q); return true; }
    r.depth = deep; if (q && !ice && !q.def.shallow && deep > 0 && T.kind === 'skid') this._through(r, q); const draft = r.def.height * SKID.draft, up = deep > 0 && !q.def.shallow && deep >= Math.min(draft, WASH.float) * (T.afloat ? 0.7 : 1); if (up && !T.afloat) { T.afloat = true; T.vy *= 0.35; } else if (!up) T.afloat = false;
    const f0 = N.floor(p.x, p.z, p.y, 0.3, 0.12), stands = f0 === f0 && T.vy <= 0; r.foot = stands ? I.footing(r.platform.toWorld(p, _w)) : null; if (T.afloat) { T.v.x = damp(T.v.x, 0, 2, dt); T.v.z = damp(T.v.z, 0, 2, dt); } else if (stands) { const s = T.v.length(), k = r.foot === 'ice' ? Math.max(0, s - (SKID.drag + SKID.slow * s + (T.t > 1.2 ? (T.t - 1.2) * 2.2 : 0)) * dt) : s * Math.exp(-SKID.rough * dt); T.v.multiplyScalar(s > 1e-4 ? k / s : 0); }
    if (T.afloat) T.vy = damp(T.vy, clamp((lv - draft - p.y) * 6 + Math.sin(T.t * 2.3 + r.id) * 0.12, -3.5, 5), 7, dt); else T.vy -= G * (deep > 0.4 ? 0.5 : 1) * dt;
    const len = T.v.length() * dt, n = Math.max(1, Math.ceil(len / 0.15)), h = r.def.height * 0.8; let wall = false; for (let i = 0; i < n && !wall; i++) { const x = p.x + (T.v.x * dt) / n, z = p.z + (T.v.z * dt) / n; if (this._stops(N, p, x, z, h, stands)) wall = true; else { p.x = x; p.z = z; } }
    const was = p.y; p.y += T.vy * dt; const f = N.floor(p.x, p.z, was, 0.35, Math.max(0, was - p.y) + (stands && T.vy <= 0 ? 0.2 : 0.02)); if (f === f && T.vy <= 0 && p.y <= f + (stands ? 0.2 : 0)) { p.y = f; T.vy = 0; }
    if (wall) { const vx = T.v.x, vz = T.v.z, s = Math.hypot(vx, vz), hard = T.hit <= 0 && s > SKID.hit; T.v.multiplyScalar(T.afloat || !hard ? 0 : -0.14); if (hard) { T.hit = 0.9; if (this._smash(r, vx, vz)) return true; } }
    r.vel.set(T.v.x, 0, T.v.z); r.real.set(T.v.x, 0, T.v.z); r.vy = T.vy; r.yaw += T.spin * Math.min(1, T.v.length() / 4 + (T.afloat ? 0.25 : 0)) * dt; r.yawRate = 0; T.tilt = damp(T.tilt, T.afloat ? 0.5 + 0.14 * Math.sin(T.t * 3.1) : T.kind === 'skid' ? 0.28 + 0.1 * Math.sin(T.t * 7) : 0.35, 5, dt); if (T.v.lengthSq() > 0.05) { T.ax = T.v.x / T.v.length(); T.az = T.v.z / T.v.length(); }
    if (T.afloat) { // it is not built for this
      T.wet += dt; if ((T.spark -= dt) <= 0) { T.spark = 0.3 + 0.3 * Math.random(); r.eyeBoost = 1.2 * Math.random(); this.sys.fx('sparks', { pos: r.centre(new Vector3()), normal: new Vector3(0, 1, 0), scale: 0.5 + 0.3 * (T.wet / WASH.short), platform: r.platform }); } if (T.wet >= WASH.short) { r.die({ type: 'water', weapon: 'drowned', team: this._team(T.by), by: T.by, source: 'water', amount: r.maxHealth, dir: new Vector3(0, -1, 0), point: r.centre(new Vector3()) }); return true; }
    } else if (stands && T.v.length() < 0.8 && T.t > 0.3) this._up(r); return true;
  }
  /** Does something stand in the way of a body that slides from p to x, z? A step up counts, and the wall of ice round a hole. */
  _stops(N, p, x, z, h, stands) { const q = N.sheetOver(x, z); if (q && p.y < q.def.level - 0.12 && q.lid.covers(x, z)) return true; const s = this.sys.ship.solid(N, x, p.y, z, 0.3, h, SOFT); if (s && !(s.dist(p.x, p.z) > s.dist(x, z))) return true; const l = N._near(x, z); if (!l) return true; for (const o of l) if (!o.fence && !o.lid && o.on && o.solid && !o.run && o.over(x, z) && o.y1 > p.y + 0.14 && o.y1 < p.y + 1.3 && o.y0 < p.y + 0.1 && o.kind !== 'rail') return true; return stands && N.floor(x, z, p.y, 0.5, 30) !== N.floor(x, z, p.y, 0.5, 30); }
  _smash(r, vx, vz) { const T = r.toss, l = Math.hypot(vx, vz) || 1, dir = new Vector3(vx / l, 0, vz / l), at = r.centre(new Vector3()); this.sys.ctx.combat.damage(r.target, { amount: SKID.robots, point: at, normal: dir.clone().negate(), dir: r.platform.dirToWorld(dir, new Vector3()), zone: 'body', hitbox: null, weapon: 'skid', team: this._team(T.by), source: 'ice', type: 'melee', impulse: 4 }); this.sys.impact(r, 0.7); return !r.alive; }
  _up(r) { const p = r.pos; r.toss = null; r.vel.set(0, 0, 0); r.real.set(0, 0, 0); r.vy = 0; r.body?.land?.(r.pose1?.() ?? r._sync?.() ?? r.b, 0.6); if (!r.nav.fits(r.cls, p.x, p.y, p.z)) this.sys.ship.home(r); else r.stagger(0.55); r.stuckAt.copy(p); }

  // ── a heavy one, under a hole
  /** Down to the bed, and there it stands for a while. If nobody shuts the lid on it, it walks to the edge and hauls itself out. */
  _under(r, dt) {
    const U = r.downIn, p = r.pos, q = U.q, N = r.nav, lv = q.def.level; U.t += dt; r.vel.set(0, 0, 0); r.real.set(0, 0, 0); r.stun = 0.3; r.depth = Math.max(0, lv - p.y); if (U.st !== 'climb' && q.lid.covers(p.x, p.z) && p.y < lv - 0.12) { this._caught(r, q); if (r.iced) r.downIn = null; return true; } if (U.st === 'climb' && q.lid.covers(p.x, p.z) && p.y < lv - 1.2 && !r.hop) { this._caught(r, q); return true; }
    if (U.st === 'sink') { U.v = damp(U.v, r.depth > 0.6 ? 3 : 6, 5, dt); const y = Math.max(q.def.bed, p.y - U.v * dt); r.body?.carry?.(0, y - p.y, 0); p.y = y; r.vy = -U.v; if (y <= q.def.bed) { r.vy = 0; this.sys.impact(r, 0.8); if (q.def.shallow) { r.downIn = null; r.stagger(0.8); return true; } U.st = 'stand'; U.t = 0; } return true; }
    if (U.st === 'stand') { if (U.t > SKID.out) { U.site = this._rim(r, q); if (U.site) U.st = 'walk'; else U.t = SKID.out - 1; } return true; } const s = U.site;
    if (U.st === 'walk') { const x = s.ex + s.ox * 0.52, z = s.ez + s.oz * 0.52, dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz), v = Math.min(l, SKID.wade * dt); r.yaw += clamp(Math.atan2(Math.sin(Math.atan2(s.ox, s.oz) - r.yaw), Math.cos(Math.atan2(s.ox, s.oz) - r.yaw)), -2 * dt, 2 * dt); if (l > 0.05) { p.x += (dx / l) * v; p.z += (dz / l) * v; r.real.set((dx / l) * SKID.wade, 0, (dz / l) * SKID.wade); return true; } const at = this._rim(r, q); if (!at) { U.st = 'stand'; U.t = 0; return true; } U.site = at; const y = p.y; this.sys.climb.begin(r, at); r.body?.carry?.(r.pos.x - x, r.pos.y - y, r.pos.z - z); U.st = 'climb'; return true; }
    const x = p.x, y = p.y, z = p.z, done = this.sys.climb.step(r, dt); if (!r.hop) r.body?.carry?.(p.x - x, p.y - y, p.z - z); if (!done) return true; r.downIn = null; r.site = null; r.stalled = false; r.stun = 0; r.vy = 0; r.stuckAt.copy(p); r.stagger(0.4); return true;
  }
  /** The nearest edge of the water it is in that has room behind it: what Climb wants to know. */
  _rim(r, q) {
    const N = r.nav, p = r.pos, lv = q.def.level; let best = null, bs = 1e9; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832, sx = Math.sin(a), sz = Math.cos(a); for (let d = 0.2; d < 14; d += 0.2) { const x = p.x + sx * d, z = p.z + sz * d, wet = N.sheetOver(x, z)?.id === q.id && !q.lid.covers(x, z); if (wet) { if (this.sys.ship.solid(N, x, q.def.bed, z, 0.3, 1.6, SOFT)) break; continue; } const y = N.floor(x + sx * 0.1, z + sz * 0.1, lv + 0.6, 0.1, 0.8); if (y !== y || d >= bs) break; const k = CLASSES[r.cls].R + 0.4, n = N.nearest(r.cls, x + sx * k, y, z + sz * k, 0.7); if (n < 0 || Math.abs(N.y[n] - y) > 0.45) break; bs = d; best = { ox: -sx, oz: -sz, ex: x, ez: z, land: N.nodePos(n, new Vector3()), deck: y, rail: y, wall: false, base: y - 3.3, foot: q.def.bed < y - 3.3 ? q.def.bed : null }; break; } } return best;
  }

  // ── arriving, and what is left
  /** Where somebody comes in at a climb marker: over the edge that it stands behind, off the frozen sea; over a low wall; or, where there is neither, out of a hatch in the floor. */
  site(r) {
    const N = r.nav, p = r.pos, key = r.cls; let m = r.marker?.type === 'climb' ? r.marker : null; if (!m) { let bs = 14; for (const q of N.P.markersOf('climb')) { const s = Math.hypot(q.pos.x - p.x, q.pos.z - p.z) + Math.abs(q.pos.y - p.y) * 4; if (s < bs) { bs = s; m = q; } } } if (!m) return this.sys.climb._hall(r);
    const at = m.pos, ox = Math.sin(m.ry), oz = Math.cos(m.ry), y = at.y; let d = 0; while (d < 1.7 && N.floor(at.x + ox * d, at.z + oz * d, y, 0.15, 0.15) === N.floor(at.x + ox * d, at.z + oz * d, y, 0.15, 0.15)) d += 0.05; let n = -1; for (const b of [0.2, 0.7, 1.2]) if (n < 0) { n = N.nearest(key, at.x - ox * b, y, at.z - oz * b, 1.2); if (n >= 0 && Math.abs(N.y[n] - y) > 0.12) n = -1; } const land = n >= 0 ? N.nodePos(n, new Vector3()) : new Vector3(at.x - ox * 0.3, y, at.z - oz * 0.3);
    let wall = y, wd = 9; for (const s of N.shapes) if (s.on && s.solid && !s.fence && !s.run && s.y1 > y + 0.9 && s.y0 < y + 2.6 && s.dist(at.x + ox * 1, at.z + oz * 1) < 0.5) { wall = Math.max(wall, s.y1); wd = Math.min(wd, s.dist(at.x, at.z)); }
    if (wall > y) return N.roofed || wall > y + 4.2 || wall < y + 0.9 ? this.sys.climb._hall(r) : { ox, oz, ex: at.x + ox * (wd + 0.35), ez: at.z + oz * (wd + 0.35), land, deck: y, rail: wall, wall: true, base: wall - 4.4 }; if (d >= 1.7) return this.sys.climb._hall(r);
    const ex = at.x + ox * d, ez = at.z + oz * d, f = N.floor(ex + ox * 0.6, ez + oz * 0.6, y - 0.3, 0, 12), base = f === f ? Math.max(y - 3.3, f) : y - 3.3; return { ox, oz, ex, ez, land, deck: y, rail: y, wall: false, base, foot: base > y - 3.3 ? base : null, ground: base > y - 3.3 };
  }
  /** What is left of a robot goes down in open water; what was frozen in stands until the ice is gone. */
  sink(W, dt) {
    if (!W.P.enabled || !W.nav.works) return; const N = W.nav, A = W.parts[0]; if (W.frozen) { const q = N.sheetOver(A.p.x, A.p.z); if (q && q.lid.covers(A.p.x, A.p.z)) return; W.frozen = false; W.asleep = false; W.still = 0; W.stiff = W.t + 0.2; }
    for (const p of W.parts) { if (p.gone) continue; const deep = N.wetAt(p.p.x, p.p.y, p.p.z); if (deep > 0.4) W.asleep = false; else if (deep <= 0) { if (W.asleep && W.t > 1 && W.t - (W.looked ?? 0) > 0.4) { W.looked = W.t; const q = N.sheetOver(p.p.x, p.p.z); if (q && p.p.y > q.def.level && p.p.y < q.def.level + 1.2 && !q.lid.covers(p.p.x, p.p.z)) { W.asleep = false; W.still = 0; } } continue; } const k = Math.min(1, deep * 2.5); p.v.multiplyScalar(Math.exp(-2.6 * k * dt)); p.w.multiplyScalar(Math.exp(-2 * k * dt)); p.v.y += 13 * k * dt; }
  }
}
