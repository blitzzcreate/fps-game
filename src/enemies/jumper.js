// Jumper: the works' hand. It carries the current to where it should not go: it clamps one end of a lead to the nearest bar and runs the other on to the boards or the mat that the player thought safe, and for as long as the lead lies those boards are a wet pan on that bar. When there is somebody on them it
// throws the breaker itself. The lead parts under a dash, or from thirty of damage, or with the jumper. With nothing to bridge it fights as a drudge does, from cover, with a spark pistol, two at a time.
import { Vector3, Quaternion, Object3D } from 'three';
import { clamp, clamp01, damp, smoothstep } from '../core/math.js'; import { VOLT } from '../world/layout.js';
import { Drudge } from './drudge.js'; import { frame, pyr } from './ik.js'; import { toBar } from './station.js';

const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _a = new Vector3(), _b = new Vector3(), _p = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion(), Z = new Vector3(0, 0, 1), UP = new Vector3(0, 1, 0);
const GAIT = { hip: 0.885, crouchDrop: 0.4, stride: (v) => clamp(0.58 + 0.34 * v, 0.62, 2.3), duty: [0.62, 0.42], lift: 0.12, bob: 0.022, sway: 0.045, twist: 0.17, walk: 1.8, run: 5.2, kick: 0.6, hunch: 0.17, crouchHunch: 0.8, toeOut: 0.14, stepTime: 0.27, headMax: 1.4 };
/** Pieces of the cable; how high it lies; how far its jaw hangs over the top of the bar; seconds until a parted one is wound in; seconds between two looks for something to bridge; how wide the braid is. */
const N = 8, LIE = 0.035, SNAP = 0.45, LOOK = 0.35, WEB = 1.0, PARTS = ['jaw', 'web', ...Array.from({ length: N }, (_, i) => `lead_${i + 1}`)];
/** What can be bridged. */
const SAFE = new Set(['boards', 'mat']);
const inBox = (b, x, z, m = 0) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
/** Do the pieces p-q and a-b cross, seen from above, or pass within r of each other at their ends? */
const near = (px, pz, qx, qz, ax, az, bx, bz, r) => { const c = (ox, oz, ux, uz, vx, vz) => (ux - ox) * (vz - oz) - (uz - oz) * (vx - ox); if (c(ax, az, bx, bz, px, pz) * c(ax, az, bx, bz, qx, qz) < 0 && c(px, pz, qx, qz, ax, az) * c(px, pz, qx, qz, bx, bz) < 0) return true; const d = (x, z, ux, uz, vx, vz) => { const l = (vx - ux) ** 2 + (vz - uz) ** 2, t = l > 0 ? clamp(((x - ux) * (vx - ux) + (z - uz) * (vz - uz)) / l, 0, 1) : 0; return Math.hypot(x - ux - (vx - ux) * t, z - uz - (vz - uz) * t); }; return Math.min(d(px, pz, ax, az, bx, bz), d(qx, qz, ax, az, bx, bz)) < r; };

export class Jumper extends Drudge {
  get gait() { return GAIT; }
  build() {
    super.build(); /** What it is about: {bar, x, z (on the bar), y, sx, sy, sz (where it stands for that), box, top, st: 'go' | 'clamp' | 'lay' | 'back', t}. */ this.job = null; /** The lead that lies: {rec, bar, box, y, pts, t, hp}, or null. */ this.lead = null; this.line = null; this.leadCd = this.rng.range(0.4, 1.6); this.lookT_ = 0; this.fireCd = 0; this.cutT = 0; this.aloneT = 0; this.reach = 0; this.trip = 0; this.pf = new Vector3().copy(this.T.feet); this.hung = null; this.spin = 0; this.carry = 0;
    for (const n of PARTS) this.rig.node(n).scale.setScalar(0);
  }
  hitboxes() {
    const L = super.hitboxes(), n = (x) => this.rig.node(x); L[0].mult = 2; L[0].c = [0, 0.09, -0.02]; /** The lead: boxes that hang from nothing but the lead itself, fatter than what one sees. */ this.boxes = Array.from({ length: N + 1 }, () => { const node = new Object3D(); node.matrixAutoUpdate = false; return { node, type: 'box', c: [0, 0, 0], s: [0.34, 1, 0.34], zone: 'lead', mult: 1, surface: 'rope', enabled: false }; });
    return [{ node: n('drum'), type: 'capsule', c: [0, 0, 0.02], r: 0.2, h: 0.5, zone: 'core', mult: 2, surface: 'metal' }, { node: n('drum'), type: 'box', c: [0, 0, 0], s: [0.42, 0.42, 0.42], zone: 'core', mult: 2, surface: 'metal' }, ...L, ...this.boxes];
  }
  /** Is it at work on a lead, or has one lying? */
  get busy() { return !!this.job || !!this.lead; }
  /** Seconds of warning before it fires. */
  aimTime() { return this.def.pistol.aim / Math.sqrt(this.ctx.difficulty.tempo); }
  fire(n, gap, wide) { super.fire(Math.min(n, this.def.pistol.rounds), 0.16, Math.min(wide, 1.3)); }

  // ── brain
  think(dt) {
    this.leadCd -= dt; this.fireCd -= dt; this.trip = Math.max(0, this.trip - dt); if (this.lead) this._watch(dt); if (this.job) return this._work(dt);
    if (this.aware && this.react <= 0 && !this.lead && this.leadCd <= 0 && !this.shots && this.nav.station && !this.lost.l && this.st !== 'melee' && this.st !== 'flee' && this.st !== 'aim' && (this.lookT_ -= dt) <= 0) { this.lookT_ = LOOK; const j = this._chance(); if (j) { this.leave(); this.sys.director.release(this); this.job = j; this.set('lead'); this.halt(); this.go(j.sx, j.sy, j.sz, this.def.run); return this._work(dt); } }
    super.think(dt);
  }
  /** The boards under the player, four metres of them: {box, y}, or null if what they stand on carries anyway. */
  _strip() {
    const f = this.T.feet, p = this.sys.player; if (!p.alive || !p.grounded || p.platform !== this.platform) return null; for (const s of this.nav.shapes) {
      if (!SAFE.has(s.kind) || !s.on || !s.over(f.x, f.z) || Math.abs(s.y1 - f.y) > 0.16) continue; const long = s.z1 - s.z0 > s.x1 - s.x0, h = VOLT.lead / 2, w = 0.8, cut = (v, a, b, r) => { const m = b - a <= 2 * r ? (a + b) / 2 : clamp(v, a + r, b - r); return [Math.max(a, m - r), Math.min(b, m + r)]; }, [x0, x1] = cut(f.x, s.x0, s.x1, long ? w : h), [z0, z1] = cut(f.z, s.z0, s.z1, long ? h : w); return { box: [x0, z0, x1, z1], y: s.y1, long };
    } return null;
  }
  /** Is there a bar near enough to those boards, and a place beside it to work from? */
  _chance() {
    const S = this._strip(); if (!S) return null; const N_ = this.nav, P = this.platform, I = this.ctx.physics.current, A = this.ctx.convoyArt?.bars, L = this.def.lead, p = this.pos, cx = (S.box[0] + S.box[2]) / 2, cz = (S.box[1] + S.box[3]) / 2, n0 = N_.nearest(this.cls, p.x, p.y, p.z, 1.5); if (n0 < 0) return null; const comp = N_.comp[this.cls][n0], lanes = this.sys.station; for (const o of this.sys.station.leads.keys()) if (o.platform === P && inBox(o.box, cx, cz, 0.6)) return null; let best = null, bs = 1e9;
    for (const d of P.def.bars) { const rec = I.bar(P.id, d.id), b = A?.get?.(P.id, d.id); if (!rec || rec.live || Math.abs(rec.y - VOLT.up - S.y) > 1 || b?.state === 'warn' || b?.locked) continue; for (const s of rec.segs) { const len = Math.hypot(s.dx, s.dz), k = Math.max(1, Math.ceil(len / 1.5)); for (let i = 0; i < k; i++) { const t = (i + 0.5) / k, x = s.x + s.dx * t, z = s.z + s.dz * t, far = Math.hypot(x - cx, z - cz); if (far > L.reach || far < 1.2) continue; const run = Math.hypot(x - p.x, z - p.z), v = run + far * 0.7; if (v >= bs || run > 22) continue;
      for (const e of [1, -1]) { const sx = x + (s.dz / (len || 1)) * e * 0.62, sz = z - (s.dx / (len || 1)) * e * 0.62, n = N_.nearest(this.cls, sx, rec.y - VOLT.up, sz, 0.7, comp); if (n < 0) continue; N_.nodePos(n, _v); if (Math.hypot(_v.x - x, _v.z - z) > 1.15 || lanes.bad(P, _v.x, _v.y, _v.z)) continue; bs = v + (e < 0 ? 0 : 0.01); best = { bar: d.id, rec, x, z, y: rec.y, sx: _v.x, sy: _v.y, sz: _v.z, box: S.box, top: S.y, long: S.long, st: 'go', t: 0 }; } } } }
    return best;
  }
  _drop(cd = 1) { this.job = null; if (this.line && !this.lead) this._part('off'); this.leadCd = Math.max(this.leadCd, cd); if (this.alive && this.st === 'lead') this.set('decide'); }
  _work(dt) {
    const j = this.job, L = this.def.lead, tempo = Math.sqrt(this.ctx.difficulty.tempo); j.t += dt; this.wantAim = false; this.crouch = damp(this.crouch, j.st === 'clamp' || j.st === 'lay' ? 0.75 : 0, 10, dt); this.st = 'lead'; const b = this.ctx.convoyArt?.bars?.get?.(this.platform.id, j.bar);
    switch (j.st) {
      case 'go': this.face = null; this.speed = this.def.run; if (j.rec.live || b?.state === 'warn' || j.t > 7 || this.sys.danger(this, 4)) return this._drop(1.2); if (Math.hypot(this.pos.x - j.sx, this.pos.z - j.sz) < 0.4) { this.halt(); const S = this._strip(); /* where they are now, not where they were */ if (!S || Math.hypot((S.box[0] + S.box[2]) / 2 - j.x, (S.box[1] + S.box[3]) / 2 - j.z) > L.reach) return this._drop(0.9); j.box = S.box; j.top = S.y; j.long = S.long; j.st = 'clamp'; j.t = 0; } else if (!this.going && !this.needPath) return this._drop(1.5); break;
      case 'clamp': this.speed = 0; this.face = Math.atan2(this.pos.x - j.x, this.pos.z - j.z); this.reach = clamp01(j.t / (L.clamp * 0.7)); if (j.t >= L.clamp / tempo) { j.st = 'lay'; j.t = 0; j.T = L.time / tempo; this._run(j); this.tell('clamp'); this.eyeBoost = 1.4; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'lead', time: j.T, pos: this.line.to.clone() }); } break;
      case 'lay': this.speed = 0; this.reach = 1; this.line.k = clamp01(j.t / (j.T * 0.6)); if (j.t >= j.T) { const { line } = this; line.k = 1; const rec = this.sys.station.lead(this, { bar: j.bar, box: j.box, y: j.top }); if (!rec) return this._drop(3); this.lead = { rec, bar: j.bar, box: j.box, y: j.top, t: 0 }; this.fireCd = L.arm / tempo; this.aloneT = 0; this.tell('lay'); j.st = 'back'; j.t = 0; const s = this._aside(j); if (s) this.go(s.x, s.y, s.z, this.def.run); } break;
      default: this.reach = damp(this.reach, 0, 12, dt); this.face = null; this.speed = this.def.run; if ((!this.going && !this.needPath) || j.t > 2.5) { this.job = null; this.set('decide'); }
    }
  }
  /** Off the copper, and out of the brine, before it is thrown. */
  _aside(j) { const N_ = this.nav, p = this.pos; let best = null, bs = 1e9; for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283, d = 2.2 + (i % 3) * 1.1, n = N_.nearest(this.cls, p.x + Math.sin(a) * d, p.y, p.z + Math.cos(a) * d, 0.8); if (n < 0) continue; N_.nodePos(n, _v); if (!this._clear(_v.x, _v.z)) continue; const s = Math.hypot(_v.x - p.x, _v.z - p.z) + (N_.pan[n] ? 4 : 0) + (N_.straight(this.cls, p.x, p.y, p.z, _v.x, _v.y, _v.z) ? 0 : 3) + (inBox(j.box, _v.x, _v.z, 0.5) ? 9 : 0); if (s < bs) { bs = s; best = { x: _v.x, y: _v.y, z: _v.z }; } } return best; }
  _clear(x, z) { const P = this.platform; for (const d of P.def.bars) { const rec = this.ctx.physics.current.bar(P.id, d.id); if (rec && Math.abs(rec.y - this.pos.y) < 1.5 && toBar(rec, x, z) < VOLT.reach + 0.35) return false; } return true; }
  /** The lead lies. Somebody on it: the breaker, if nobody of its own would go with them. Nobody near it for a while: up with it, and on. */
  _watch(dt) {
    const L = this.lead, D = this.def.lead, f = this.T.feet, P = this.platform; L.t += dt; const on = inBox(L.box, f.x, f.z, 0.1) && Math.abs(f.y - L.y) < 0.6 && this.sys.player.alive && this.sys.player.platform === P, d = Math.hypot(f.x - clamp(f.x, L.box[0], L.box[2]), f.z - clamp(f.z, L.box[1], L.box[3])); this.aloneT = d > 5 || this.sys.player.platform !== P ? this.aloneT + dt : 0; if (this.aloneT > D.leave || L.t > D.stay) return this._part('off');
    if (!on || this.fireCd > 0 || this.job || this.stun > 0) return; const A = this.ctx.convoyArt?.bars, b = A?.get?.(P.id, L.bar); this.fireCd = 0.3; if (!b || !A.lit(b) || !this._alone(L)) return; if (A.fire(P.id, L.bar, 'enemy')) { this.fireCd = D.again; this.trip = 0.7; this.eyeBoost = 1.2; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'breaker', time: VOLT.warnBy, pos: this.line.to.clone() }); }
  }
  /** Would nobody but the player be in it, if this bar went live now? */
  _alone(L) { const P = this.platform, I = this.ctx.physics.current, R = I.reach(P.id, L.bar); for (const r of this.sys.alive) { if (r.platform !== P || r.drinks || r.def.flies || r.mode === 'wait') continue; const p = r.pos, i = this.nav.panAt(p.x, p.z, p.y), id = i ? P.def.pans[i - 1].id : null; for (const q of R) if (q.kind === 'pan' ? q.id === id : Math.abs(I.bar(P.id, q.id).y - p.y) < 1.8 && toBar(I.bar(P.id, q.id), p.x, p.z) < VOLT.reach + 0.1) return false; } return true; }

  // ── the lead
  tell(stage) { const l = this.line; this.ctx.events.emit('enemy:lead', { enemy: this, stage, pos: l.from.clone(), to: l.to.clone(), /** The cable as it lies, world space: the robot draws it itself. */ pts: l.pts.map((p) => this.platform.toWorld(p, new Vector3())) }); }
  /** Where it will lie: down from the bar, over whatever is lower than a man's hip, on to the near end of the boards. */
  _run(j) {
    const B = j.box, cx = (B[0] + B[2]) / 2, cz = (B[1] + B[3]) / 2, long = B[3] - B[1] >= B[2] - B[0], ex = clamp(j.x, B[0], B[2]), ez = clamp(j.z, B[1], B[3]), x1 = long ? cx : ex, z1 = long ? ez : cz, dx = x1 - j.x, dz = z1 - j.z, l = Math.hypot(dx, dz) || 1, pts = [new Vector3(j.x + (dx / l) * 0.24, j.y + 0.09, j.z + (dz / l) * 0.24)], side = this.rng.range(-0.35, 0.35), y0 = j.y - VOLT.up;
    for (let i = 1; i <= N; i++) { const t = i === 1 ? Math.min(0.5, 0.55 / l) : Math.min(0.5, 0.55 / l) + (1 - Math.min(0.5, 0.55 / l)) * ((i - 1) / (N - 1)), w = Math.sin(t * Math.PI * 2) * side * Math.min(1, l / 6), x = j.x + dx * t - (dz / l) * w, z = j.z + dz * t + (dx / l) * w, f = this.nav.floor(x, z, Math.max(y0, pts[i - 1].y - 0.4), 1.15, 1.6); pts.push(new Vector3(x, (i === N ? j.top : f === f ? f : y0) + LIE, z)); }
    const P = this.platform; this.line = { pts, k: 0, hp: this.def.lead.health * this.ctx.difficulty.health, wx: cx, wz: cz, wy: j.top + 0.012, long, len: long ? B[3] - B[1] : B[2] - B[0], wide: Math.min(WEB, (long ? B[2] - B[0] : B[3] - B[1]) * 0.94), at: new Vector3(j.x, j.y, j.z), from: P.toWorld(new Vector3(j.x, j.y, j.z)), to: P.toWorld(new Vector3(cx, j.top, cz)), dir_: Math.atan2(dx, dz) }; for (const h of this.boxes) h.enabled = true; this.cutT = 0; this.rig.cull(false); this._span();
  }
  /** The target reaches as far as its lead does. */
  _span() { let r = this.def.bounds.r; if (this.line && this.cutT <= 0) for (const p of [...this.line.pts, _v.set(this.line.wx, this.line.wy, this.line.wz)]) r = Math.max(r, p.distanceTo(this.pos) + 2.6); this.target.radius = r; }
  /** why: 'dash', 'shot', 'dead', or 'off' (it takes it up itself). */
  _part(why) {
    if (!this.line || this.cutT > 0) return; const had = this.lead; if (had) this.sys.station.unlead(had.rec); this.lead = null; for (const h of this.boxes) h.enabled = false; this.tell('part'); this.why = why; this.cutT = why === 'dead' ? 0 : SNAP; this.leadCd = this.rng.range(...this.def.lead.rest) * (why === 'off' ? 0.35 : 1) / this.ctx.difficulty.tempo; if (why === 'dash' || why === 'shot') { this.eyeBoost = 1.6; this.rec.kick(4, 0, 2); if (this.job) this.stagger(0.5); } this.job = null; this._span();
  }
  damage(info) {
    if (info.zone === 'lead' && this.alive && this.line) { this.line.hp -= info.amount; this.hurtT = 0; this.wake(); this.ctx.events.emit('enemy:hurt', { enemy: this, zone: 'lead', point: info.point ?? this.centre(new Vector3()) }); if (this.line.hp <= 0) this._part('shot'); return { dealt: info.amount, killed: false, blocked: false }; } return super.damage(info);
  }
  /** Whoever goes across it in a dash takes it along. */
  _dashed() {
    const f = this.T.feet, p = this.pf, l = this.line, P = l.pts; if (this.sys.player.dashing && this.sys.player.platform === this.platform && this.cutT <= 0) { let hit = this.lead && inBox(this.lead.box, f.x, f.z, 0.2) && Math.abs(f.y - this.lead.y) < 1.1; for (let i = 1; i < P.length && !hit; i++) hit = Math.abs(f.y - Math.min(P[i].y, P[i - 1].y)) < 1.1 && near(p.x, p.z, f.x, f.z, P[i - 1].x, P[i - 1].z, P[i].x, P[i].z, 0.35); if (hit) this._part('dash'); }
  }
  cancel() { if (this.job && !this.lead) { this.job = null; if (this.line) this._part('off'); this.leadCd = Math.max(this.leadCd, 1.5); } this.job = null; super.cancel(); }
  blocked() { if (this.job?.st === 'go') this._drop(2); else super.blocked(); }
  flushed() { if (this.job && this.job.st !== 'back') this._drop(2); }
  cleanup() { super.cleanup?.(); this.job = null; if (this.line) this._part('dead'); this.line = null; this.cutT = 0; for (const n of PARTS) { const o = this.rig.node(n); o.scale.setScalar(0); o.matrixWorld.makeScale(0, 0, 0); } }

  // ── arriving
  /** At a spark marker: down its own cable from whatever is above. */
  startIntro(kind) { if (kind !== 'spark') return super.startIntro(kind); this.intr = 'spark'; const h = Math.min(6.5, this.sys.sky(this, 9)); this.hung = { y: this.pos.y, top: this.pos.y + h + 1.6 }; this.pos.y += h; this.fall = { down: false, t: 0 }; this.rig.cull(false); return true; }
  intro(dt) { const h = this.hung; if (this.intr !== 'spark') return super.intro(dt); if (!this.fall.down) { const left = this.pos.y - h.y, v = Math.min(6.5, 1.6 + left * 2.6); this.pos.y = Math.max(h.y, this.pos.y - v * dt); this.vy = -v; this.spin += v * dt * 5; if (this.pos.y <= h.y + 1e-3) { this.vy = 0; this.fall.down = true; this.fall.t = 0; this.crouch = 0.6; this.body.land(this.pose1(), 0.8); this.sys.impact(this, 0.45); this.cutT = SNAP; } return false; } this.crouch = damp(this.crouch, 0, 7, dt); this.fall.t += dt; return this.fall.t > 0.35; }

  // ── body
  animate(dt) {
    super.animate(dt); const r = this.rig.root, B = this.body, n = (x) => this.rig.node(x), l = this.line; if (l) this._dashed(); this.pf.copy(this.T.feet); if (this.cutT > 0 && (this.cutT -= dt) <= 0) { this.line = null; this.hung = null; this._span(); this.rig.cull(true); }
    const live = this.lead?.rec.state === 'live'; this.carry = damp(this.carry, !this.line || this.cutT > 0 ? 0 : live ? 1 : 0.22, live ? 40 : 8, dt); if (this.job?.st === 'lay') this.spin += dt * 24; else if (this.cutT > 0) this.spin -= dt * 30; pyr(this.spin, 0, 0, n('drum').quaternion);
    if (this.reach > 0.02 && this.job && this.alive && !this.lost.l) { const j = this.job; _qa.copy(r.quaternion).conjugate(); _w.set(j.x, j.y + 0.1, j.z).sub(r.position).applyQuaternion(_qa); _p.copy(B.arms.l.H).lerp(_w, smoothstep(0, 1, this.reach)); pyr(-0.5, 0, 0.2, _qb); _pole.set(-0.9, 0.1, 0.4); B.arm('l', _p, _qb, _pole); pyr(0, 0, 0.5 * (1 - this.reach), n('claw_a').quaternion); pyr(0, 0, -0.5 * (1 - this.reach), n('claw_b').quaternion); }
    else if (this.trip > 0 && this.alive && !this.lost.l) { _p.set(-0.12, 0.34, -0.36).applyQuaternion(B.CQ).add(B.CP); _p.lerp(B.arms.l.H, clamp01((this.trip - 0.35) * 3) * 0.4); pyr(0.4, 0, 0.6, _qb); _pole.set(-0.9, -0.4, 0.3); B.arm('l', _p, _qb, _pole); }
    this._pose(r);
  }
  /** The lead lies where it lies, whatever the body does: its joints are put there in the body's own space. */
  _pose(r) {
    const n = (x) => this.rig.node(x), l = this.line, h = this.hung; _qa.copy(r.quaternion).conjugate(); const own = (p, out) => out.copy(p).sub(r.position).applyQuaternion(_qa), piece = (i, a, b, s = 1) => { const o = n(`lead_${i}`); own(a, _a); own(b, _b); _d.subVectors(_b, _a); const len = _d.length() || 0.01; frame(_d.multiplyScalar(1 / len), Math.abs(_d.y) > 0.95 ? Z : UP, _q); o.position.copy(_a); o.quaternion.copy(_q); o.scale.set(s, len, s); };
    if (h && !l) { const gone = this.cutT > 0 ? this.cutT / SNAP : 1, low = _v.set(this.pos.x, this.pos.y + 1.5 + (h.top - this.pos.y) * (1 - gone), this.pos.z); piece(1, low, _w.set(this.pos.x, h.top, this.pos.z), gone > 0.05 ? 1 : 0); for (let i = 2; i <= N; i++) n(`lead_${i}`).scale.setScalar(0); if (this.cutT <= 0 && this.mode !== 'intro') this.hung = null; return; }
    if (!l) { if (n('jaw').scale.x || n('lead_1').scale.x) for (const k of PARTS) n(k).scale.setScalar(0); return; }
    const P = l.pts, wound = this.cutT > 0 ? this.cutT / SNAP : 1, out = l.k * N * wound; own(l.at, _a); const jaw = n('jaw'); jaw.position.copy(_a); jaw.quaternion.copy(_qa).multiply(pyr(0, l.dir_, 0, _qb)); jaw.scale.setScalar(wound > 0.6 ? 1 : 0);
    for (let i = 1; i <= N; i++) { const k = clamp01(out - (i - 1)), a = P[i - 1], b = P[i], hb = this.boxes[i - 1]; if (k <= 0.01) { n(`lead_${i}`).scale.setScalar(0); hb.enabled = false; continue; } _v.copy(a).lerp(b, k); if (this.cutT > 0) { const w = Math.sin(this.cutT * 40 + i) * 0.14; _v.x += w; _v.y += Math.abs(w); } piece(i, a, _v); if (this.cutT > 0) continue; hb.enabled = true; hb.s[1] = a.distanceTo(_v); _d.subVectors(_v, a).normalize(); frame(_d, Math.abs(_d.y) > 0.95 ? Z : UP, _q); _w.copy(a).add(_v).multiplyScalar(0.5); hb.node.matrixWorld.compose(_w, _q, ONE).premultiply(this.platform.matrix); }
    const web = n('web'), u = this.cutT > 0 ? wound * wound : smoothstep(0.75, 1, l.k), hb = this.boxes[N]; own(_v.set(l.wx, l.wy, l.wz), _a); web.position.copy(_a); web.quaternion.copy(_qa).multiply(pyr(0, l.long ? 0 : Math.PI / 2, 0, _qb)); web.scale.set((l.wide / WEB) * (0.4 + 0.6 * u), u > 0.02 ? 1 : 0, (l.len / VOLT.lead) * Math.max(0.001, u)); if (u <= 0.02) web.scale.setScalar(0); hb.enabled = u > 0.5 && this.cutT <= 0; hb.s[0] = l.long ? l.wide : l.len; hb.s[2] = l.long ? l.len : l.wide; hb.s[1] = 0.16; hb.node.matrixWorld.makeTranslation(l.wx, l.wy + 0.05, l.wz).premultiply(this.platform.matrix);
  }
  late(dt) { super.late(dt); const k = this.rig.look; if (k) k.core = (0.5 + 9 * this.carry * (0.85 + 0.15 * Math.sin(this.t * 60))) * this.farGlow; if (this.line && (this.sys.frame + this.id) % 6 === 0) this._span(); }
  wreckage(i) { const o = super.wreckage(i); if (o.breaks !== 'all' && this.rng.chance(0.5)) o.breaks.push('drum'); return o; }
}
const ONE = new Vector3(1, 1, 1);
