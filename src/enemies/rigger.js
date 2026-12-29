// Rigger: a hand of the airship, in a harness on a line. As long as it is clipped on, no wind and no jet shifts it, and the line takes it wherever there is a view: across a gap, round a corner, over the edge. It shoots three
// rivets at a time from there. The line can be shot, or the reel on its back: whoever hangs from it falls, and whoever stands fights on as a drudge does, on foot, unsteady, and goes with the next draught.
import { Vector3, Quaternion } from 'three';
import { clamp, damp, wrapPi } from '../core/math.js';
import { Drudge } from './drudge.js'; import { frame, pyr } from './ik.js';

const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _f = new Vector3(), _a = new Vector3(), _b = new Vector3(), _pole = new Vector3(), _q = new Quaternion(), _qa = new Quaternion(), _qb = new Quaternion(), _flip = pyr(Math.PI, 0, 0, new Quaternion()), Z = new Vector3(0, 0, 1);
const GAIT = { hip: 0.905, crouchDrop: 0.42, stride: (v) => clamp(0.6 + 0.35 * v, 0.68, 2.3), duty: [0.62, 0.42], lift: 0.15, bob: 0.024, sway: 0.045, twist: 0.18, walk: 1.7, run: 4.6, kick: 0.6, hunch: 0.13, crouchHunch: 0.75, toeOut: 0.12, stepTime: 0.28, headMax: 1.4 };
/** Where the cord leaves its back, from the chest joint. From the clip to the end of the cord, metres. Seconds until a cut cord is wound in. */
const EYE = new Vector3(0, 0.405, 0.23), CLIP = 0.2, WIND = 0.35, SHORT = 1.2;

export class Rigger extends Drudge {
  get gait() { return GAIT; }
  constructor(sys, type, o) { super(sys, type, o); this.hook = o.hook ?? (this.nav.ship ? sys.ship.hook(o.P, o.pos, this.def.line.reach) : null); }
  build() { super.build(); /** 'none' (not clipped on yet, or let go of), 'on', 'cut' */ this.line = 'none'; this.lineHp = 0; this.cutT = 0; /** The anchor it hangs from: {name, pos}. */ this.hook = null; /** Where it is on its line: see Ship.perches(). */ this.perch = null; /** On its way to the next place: {a, b, u, T, hit}. */ this.sw = null; this.next = null; this.shotsHere = 0; this.stay = 3; this.blindT = 0; this.legs = 0.2; this.wind = new Vector3(); this.spun = 0; this.len = 0; this.look_ = { yaw: 0, pitch: 0 }; this.letGo = false; for (const n of ['cord', 'clip']) this.rig.node(n).scale.setScalar(0); }
  hitboxes() { /** The cord: a box down from the clip, much fatter than what one sees. */ this.cordBox = { node: this.rig.node('clip'), type: 'box', c: [0, -1, 0], s: [0.4, 1, 0.4], zone: 'line', mult: 1, surface: 'rope', enabled: false }; this.reelBox = { node: this.rig.node('reel'), type: 'box', c: [0, 0, 0.03], s: [0.26, 0.3, 0.26], zone: 'reel', mult: this.def.line.reel, surface: 'metal', enabled: false }; const L = super.hitboxes(); L[0].mult = 2; return [this.reelBox, ...L, this.cordBox]; }
  /** Clipped on: then nothing that blows moves it. */
  get held() { return this.alive && this.line === 'on'; }
  /** In the air on its line. */
  get hanging() { return this.line === 'on' && !this.toss && (!!this.sw || (!!this.perch && this.perch.kind !== 'deck')); }
  get airborne() { return this.hanging || super.airborne; }

  // ── the line
  tell(stage, pos, to = null) { this.ctx.events.emit('enemy:line', { enemy: this, stage, pos: this.platform.toWorld(pos, new Vector3()), to: to ? this.platform.toWorld(to, new Vector3()) : null }); }
  clip() { this.line = 'on'; this.lineHp = this.def.line.health; this.cordBox.enabled = this.reelBox.enabled = true; this.target.radius = this.def.line.reach + 2; this.perch ??= { x: this.pos.x, y: this.pos.y, z: this.pos.z, kind: 'deck' }; this.tell('clip', this.hook.pos); this.shotsHere = 0; this.stay = this.rng.range(...this.def.line.stay); this.set('perch'); }
  _off() { this.cordBox.enabled = this.reelBox.enabled = false; this.target.radius = this.def.bounds.r; this.perch = this.sw = this.next = null; this.sys.director.release(this); this.shots = 0; }
  /** It lets go by itself, with its feet on a deck. */
  unclip() { this._off(); this.line = 'none'; this.hook = null; this.letGo = true; this.set('decide'); }
  cut(info = {}) {
    if (this.line !== 'on') return; const up = this.hanging, v = new Vector3().copy(this.real).setY(this.vy); _v.copy(this.hook.pos).lerp(this.pos, 0.5); this.line = 'cut'; this.cutT = WIND; this.tell('cut', _v); this.sys.fx('line_cut', { pos: info.point?.clone() ?? this.platform.toWorld(_v, new Vector3()), platform: this.platform }); this.eyeBoost = 2; this._off(); this.wake();
    if (up) this.sys.ship.toss(this, { by: info.team === 'player' ? 'player' : null, kind: 'line', v, pre: 0, info: { source: info.source } }); else { this.body.leanP.kick(-3); this.set('decide'); this.stagger(0.55); }
  }
  damage(info) {
    if (this.held && this.mode !== 'wait' && (info.zone === 'line' || info.zone === 'reel')) { this.lineHp -= info.amount; this.hurtT = 0; this.wake(); this.wind.x += (Math.random() - 0.5) * 0.3; if (info.zone === 'reel') this.spun += 2; this.ctx.events.emit('enemy:hurt', { enemy: this, zone: info.zone, point: info.point ?? this.centre(new Vector3()) }); if (this.lineHp <= 0) this.cut(info); return { dealt: info.amount, killed: false, blocked: false }; }
    return super.damage(info);
  }
  /** A draught it feels and does not follow. */
  buffet(push, dt) { this.wind.x = damp(this.wind.x, push.x * 0.045, 6, dt); this.wind.z = damp(this.wind.z, push.z * 0.045, 6, dt); }

  // ── brain
  think(dt) {
    if (this.line !== 'on') { if (this.hook && this.line === 'none' && !this.letGo && this.nav.ship && !this.hop) return this.clip(); return super.think(dt); }
    const T = this.T, r = this.rng, D = this.sys.director, tempo = this.ctx.difficulty.tempo, L = this.def.line; this.cd -= dt; this.crouch = damp(this.crouch, 0, 8, dt); this.face = this.bearing; this.wantAim = this.aware && !this.lost.r && (this.canSee || this.lostT < 3); if (!this.aware) return; if (this.react > 0) { this.react -= dt; return; } this.blindT = this.canHit || !this.sys.player.alive ? 0 : this.blindT + dt;
    switch (this.st) {
      case 'ready': // the line comes taut: it is about to swing
        if (this.stT >= this.windT) { D.release(this); this._go(); } break;
      case 'swing': break;
      case 'aim': if (this.stT > this.aimT) { this.set('burst'); this.fire(3, 0.12, 1); } else if (!this.canHit && this.stT > 0.25 && this.lostT > 0.3) { D.release(this); this.set('perch'); } break;
      case 'burst': if (this.shots <= 0 && this.shotT <= 0) { D.release(this); this.shotsHere++; this.cd = r.range(...L.rest) / tempo; this.set('perch'); } break;
      default: {
        this.st = 'perch'; if (this.lost.r) { this._down(); break; } this.stay -= dt; const near = this.dist < 2.2 && Math.abs(T.feet.y - this.pos.y) < 1.5;
        if (near || this.blindT > 1.4 || (this.shotsHere >= 2 && this.stay <= 0)) { if (this.blindT > 9) { if (!this._rehook()) this._down(); this.blindT = 0; break; } const p = this._choose(); if (p) this._ready(p); else { this.stay = 0.8; this.shotsHere = 1; if (near && this.perch?.kind === 'deck') this.unclip(); } break; }
        if (this.canHit && this.cd <= 0 && D.ask(this, 'rifle')) { this.set('aim'); this.aimT = L.aim / Math.sqrt(tempo); this.eyeBoost = 0.9; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'aim', time: this.aimT }); } }
    }
  }
  _ready(p, k = 1) { this.next = p; this.windT = (this.def.swing.time * k) / Math.sqrt(this.ctx.difficulty.tempo); this.halt(); this.set('ready'); this.eyeBoost = 1; this.ctx.events.emit('enemy:telegraph', { enemy: this, kind: 'swing', time: this.windT, pos: this.platform.toWorld(_v.set(p.x, p.y, p.z), new Vector3()) }); }
  /** The best place on this line: a view of the player, 5 to 15 metres off, not where it is and not where somebody else is, with a free way there. deck: only where it can stand. */
  _choose(deck = false) {
    const T = this.T, N = this.nav, S = this.sys.ship, p = this.pos, list = S.perches(this.platform, this.hook), best = []; for (const q of list) {
      if (deck && q.kind !== 'deck') continue; const far = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); if (far < 1.6) continue; const d = Math.hypot(q.x - T.feet.x, q.z - T.feet.z); let s = this.rng.range(0, 3) - Math.max(0, 5 - d) * 1.6 - Math.max(0, d - 15) * 0.4 - Math.max(0, 2.5 - far); if (q.kind !== 'deck') s += 1.5;
      if (this.sys.sight.clear(this.platform.toWorld(_v.set(q.x, q.y + 1.42, q.z), _w), this.sys.player.chest, true)) s += 9; for (const o of this.sys.alive) if (o !== this && o.platform === this.platform) { const at = o.sw?.b ?? o.pos; if (Math.hypot(at.x - q.x, at.y - q.y, at.z - q.z) < 1.8) s -= 8; } best.push([s, q]);
    } best.sort((a, b) => b[0] - a[0]); for (let i = 0; i < Math.min(6, best.length); i++) { const q = best[i][1]; if (N.cellAt(q.x, q.z, q.y, 0.4)?.blocks(q.y, 1.7, q.z) || !S.open(N, this.hook.pos, q.x, q.y, q.z) || !this._free(p, q)) continue; return q; } return null;
  }
  /** Another anchor from which there is more to be seen. */
  _rehook() { const S = this.sys.ship, T = this.T, old = this.hook; let best = null, bs = Math.hypot(old.pos.x - T.feet.x, old.pos.z - T.feet.z) - 2; for (const h of S.hooks(this.platform)) { if (h === old || Math.hypot(h.pos.x - this.pos.x, h.pos.y - this.pos.y - 1.4, h.pos.z - this.pos.z) > this.def.line.reach || !S.open(this.nav, h.pos, this.pos.x, this.pos.y, this.pos.z)) continue; const d = Math.hypot(h.pos.x - T.feet.x, h.pos.z - T.feet.z); if (d < bs) { bs = d; best = h; } } if (!best) return false; this.hook = best; this.tell('clip', best.pos); this.shotsHere = 2; this.stay = 0; return true; }
  /** Off the line: at once if it stands, else it swings to a deck first, or drops. */
  _down() { if (this.perch?.kind === 'deck') return this.unclip(); const p = this._choose(true); if (p) { this._ready(p); this.letGo = true; return; } const below = this.nav.nearest(this.cls, this.pos.x, this.pos.y, this.pos.z, 5); if (below < 0) { this.blindT = 0; return; } this.unclip(); this.sys.ship.home(this, 5); }

  // ── swinging
  /** Point u (0..1) of the way from a to b on the line. Up in the frames that is an arc round the anchor; from a rail it is a leap, or a run along the outside of the hull. */
  _arc(a, b, u, out) {
    const A = this.hook.pos, e = u * u * (3 - 2 * u); if (Math.min(A.y - a.y, A.y - b.y) > 3) { _a.subVectors(a, A); _b.subVectors(b, A); const l = _a.length() + (_b.length() - _a.length()) * e; out.copy(_a).normalize().lerp(_b.normalize(), e); if (out.lengthSq() < 1e-4) out.set(0, -1, 0); out.normalize().multiplyScalar(l).add(A); }
    else { out.lerpVectors(a, b, e); out.y += Math.sin(Math.PI * u) * (Math.max(0, A.y + 0.15 - Math.min(a.y, b.y)) * 1.05 + 0.1); } const f = this.nav.floor(out.x, out.z, out.y + 1.3, 0, 1.7); if (f === f && out.y < f + 0.22 * Math.sin(Math.PI * u)) out.y = f + 0.22 * Math.sin(Math.PI * u); return out;
  }
  _free(a, b) { const N = this.nav, S = this.sys.ship; const n = Math.max(12, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 0.25)); /* close enough together that no shut door fits between two of them */ for (let i = 1; i < n; i++) { this._arc(a, b, i / n, _d); if (S.solid(N, _d.x, _d.y, _d.z, 0.3, 1.6, OVER)) return false; } return true; }
  _go() { const p = this.next, b = new Vector3(p.x, p.y, p.z), a = this.pos.clone(); let far = 0; _w.copy(a); for (let i = 1; i <= 8; i++) { this._arc(a, b, i / 8, _f); far += _f.distanceTo(_w); _w.copy(_f); } this.sw = { a, b, p, u: 0, T: clamp(far / this.def.swing.speed, 0.55, 1.5), hit: false }; this.next = null; this.perch = null; this.stT = 0; this.st = 'swing'; this.hop = null; this.tell('swing', a, b); }
  locomote(dt) {
    if (this.line !== 'on') return super.locomote(dt); if (dt <= 0) return; const s = this.sw, p = this.pos; if (!s && (!this.perch || this.perch.kind === 'deck')) { super.locomote(dt); if (this.perch) { this.perch.x = p.x; this.perch.y = p.y; this.perch.z = p.z; } return; }
    _v.copy(p); if (s) { if (this.stun <= 0) s.u = Math.min(1, s.u + dt / s.T); this._arc(s.a, s.b, s.u, p); this._sweep(s); } else { const q = this.perch, t = this.t; this.wind.multiplyScalar(Math.exp(-1.5 * dt)); p.set(q.x + this.wind.x + Math.sin(t * 1.1 + this.id) * 0.05, q.y + Math.sin(t * 1.7) * 0.02, q.z + this.wind.z + Math.cos(t * 0.9 + this.id) * 0.05); }
    this.real.set((p.x - _v.x) / dt, 0, (p.z - _v.z) / dt); this.vy = (p.y - _v.y) / dt; this.vel.set(0, 0, 0); this.legs = damp(this.legs, s ? 0.75 : this.perch.kind === 'edge' ? 0.35 : 0.18 + 0.08 * Math.sin(this.t * 1.7), 8, dt); const f = s && s.u < 0.6 && this.real.lengthSq() > 4 ? Math.atan2(-this.real.x, -this.real.z) : this.bearing, e = wrapPi(f - this.yaw); this.yawRate = damp(this.yawRate, clamp(e * 7, -7, 7), 12, dt); this.yaw = wrapPi(this.yaw + this.yawRate * dt);
    if (s && s.u >= 1) { this.sw = null; this.perch = { ...s.p }; p.copy(s.b); this.shotsHere = 0; this.stay = this.rng.range(...this.def.line.stay); this.cd = Math.max(this.cd, 0.25); this.set('perch'); if (s.p.kind === 'deck') { this.body.land(this.pose1(), 0.7); this.sys.impact(this, 0.4); this.stuckAt.copy(p); this.real.set(0, 0, 0); if (this.letGo) this.unclip(); } }
  }
  /** Whoever is in the way of it is swept aside. */
  _sweep(s) { const T = this.T, S = this.def.swing, p = this.pos; if (s.hit || this.astray || !this.sys.player.alive || Math.hypot(T.feet.x - p.x, T.feet.z - p.z) > S.radius || T.feet.y > p.y + 1.6 || T.feet.y + 1.5 < p.y) return; s.hit = true; const d = this.platform.dirToWorld(_d.set(this.real.x, 0, this.real.z), new Vector3()); if (d.lengthSq() < 0.1) d.set(0, 0, 1); d.normalize(); this.sys.hitPlayer(this, S.damage, d, 'rigger', 'melee'); this.ctx.player.knockback?.(d.clone().multiplyScalar(S.knock).setY(2.4)); }

  // ── what a drudge does, on a line
  bodyward(at) { const o = this.look_, x = at.x - this.pos.x, y = at.y + (at === this.last ? 1.2 : 0) - this.pos.y - 1.5, z = at.z - this.pos.z; o.yaw = wrapPi(Math.atan2(-x, -z) - this.yaw); o.pitch = Math.atan2(y, Math.hypot(x, z) || 1); return o; }
  /** Without a line under its hand it is unsteady; and it never fires more than three at a time. */
  fire(n, gap, wide) { super.fire(Math.min(n, 3), gap, this.line === 'on' ? wide : wide / this.def.line.steady); }
  flinch(dir, a, info) { super.flinch(dir, a, info); if (this.hanging && info.dir) { this.platform.dirToLocal(info.dir, _d); const k = clamp(a / 60, 0.1, 0.5); this.wind.x += _d.x * k; this.wind.z += _d.z * k; this.knock.set(0, 0, 0); } }
  cancel() { if (this.line === 'on') { this.rel = this.shots = this.shotT = 0; this.next = null; if (this.st !== 'idle' && !this.sw) this.set('perch'); this.cd = Math.max(this.cd, 0.4); } else super.cancel(); }
  blocked() { if (this.line !== 'on') super.blocked(); }
  flushed() { if (this.line === 'on') this.stay = 0; }
  onAware() { super.onAware(); if (this.line === 'on') this.set('perch'); }
  search() { if (this.line !== 'on') super.search(); }
  cleanup() { this.shots = 0; if (this.line === 'on') this.line = 'cut'; this.cordBox.enabled = this.reelBox.enabled = false; for (const n of ['cord', 'clip']) { const o = this.rig.node(n); o.scale.setScalar(0); o.matrixWorld.makeScale(0, 0, 0); } }

  // ── arriving
  /** Spawned at an anchor: down from the frames, or up over the edge, to the best place there is. */
  startIntro(kind) {
    if (kind !== 'line') return super.startIntro(kind); this.intr = kind; this.fall = { down: false }; const S = this.sys.ship, h = this.hook, L = S.perches(this.platform, h); if (!L.length) { const n = this.nav.nearest(this.cls, h.pos.x, h.pos.y - 2, h.pos.z, 9); if (n >= 0) this.nav.nodePos(n, this.pos); this.hook = null; return false; }
    const low = L.some((q) => q.kind === 'edge') || h.pos.y - L[0].y < 3, T = this.T; let best = null, bs = -1e9; for (const q of L) { if (!S.open(this.nav, h.pos, q.x, q.y, q.z) || S.solid(this.nav, q.x, q.y, q.z, 0.3, 1.6, OVER)) continue; let s = this.rng.range(0, 3) + (q.kind === 'deck' ? 0 : 4) - Math.abs(Math.hypot(q.x - T.feet.x, q.z - T.feet.z) - 10) * 0.3; if (!low) s -= Math.hypot(q.x - h.pos.x, q.z - h.pos.z) * 0.6; for (const o of this.sys.alive) if (o !== this && o.pos.distanceTo(_v.set(q.x, q.y, q.z)) < 1.8) s -= 8; if (s > bs) { bs = s; best = q; } }
    best ??= L[0]; this.pos.set(best.x, low ? best.y - 3 : h.pos.y - 1.9, best.z); if (!low) { this.pos.x = h.pos.x; this.pos.z = h.pos.z; } this.come = { from: this.pos.clone(), to: best, t: 0, T: low ? 0.9 : clamp((this.pos.y - best.y) / 6, 0.6, 1.6) }; this.yaw = this.yaw0 = Math.atan2(-(T.feet.x - best.x), -(T.feet.z - best.z)); this.clip(); this.perch = { ...best, kind: 'hang' }; return true;
  }
  intro(dt) { const c = this.come; if (this.intr !== 'line' || !c) return super.intro(dt); c.t += dt / c.T; const e = Math.min(1, c.t), k = e * (2 - e); this.pos.set(c.from.x + (c.to.x - c.from.x) * k, c.from.y + (c.to.y - c.from.y) * k, c.from.z + (c.to.z - c.from.z) * k); this.legs = 0.5; this.real.set(0, 0, 0); if (c.t < 1) return false; this.perch = { ...c.to }; this.come = null; if (c.to.kind === 'deck') this.body.land(this.pose1(), 0.7); this.cd = 0.3; return true; }

  // ── body
  animate(dt) {
    const c = this.crouch; if (this.st === 'ready' && this.alive && !this.hanging) this.crouch = 0.8 * clamp(this.stT * 4, 0, 1); super.animate(dt); this.crouch = c; const r = this.rig.root, B = this.body, cord = this.rig.node('cord'), clip = this.rig.node('clip'), on = this.line === 'on' && this.hook; if (this.cutT > 0) this.cutT -= dt; if (!on && this.cutT <= 0) { if (cord.scale.y) { cord.scale.setScalar(0); clip.scale.setScalar(0); } return; }
    _f.copy(EYE).applyQuaternion(B.CQ).add(B.CP); // where it leaves the reel, in the body's own space
    if (on) { _qa.copy(r.quaternion).conjugate(); _a.copy(this.hook.pos).sub(r.position).applyQuaternion(_qa); _d.subVectors(_a, _f); const l = _d.length() || 0.01, was = this.len; _d.multiplyScalar(1 / l); this.len = l; this.dir_ = (this.dir_ ?? new Vector3()).copy(_d); this.spun += (l - was) * 9; frame(_d, Z, _q); cord.position.copy(_f); cord.quaternion.copy(_q); cord.scale.set(1, Math.max(0.05, l - CLIP), 1); clip.position.copy(_a).addScaledVector(_d, -CLIP); clip.quaternion.copy(_q); clip.scale.setScalar(1); const h = Math.max(0.1, l - SHORT); this.cordBox.s[1] = h; this.cordBox.c[1] = -h / 2 - 0.02; }
    else { clip.scale.setScalar(0); cord.position.copy(_f); cord.scale.set(1, Math.max(0.01, this.len * 0.5 * (this.cutT / WIND)), 1); this.spun -= dt * 40; } pyr(this.spun, 0, 0, this.rig.node('reel').quaternion); if (this.rig.look) this.rig.look.core = 5 + 2 * Math.sin(this.t * 5);
    // The free hand has hold of the line as long as it hangs from it.
    if (on && this.hanging && !this.lost.l) { _w.copy(_f).addScaledVector(this.dir_, 0.3); _w.z -= 0.06; _qb.copy(_q).multiply(_flip); _pole.set(-0.9, 0.1, 0.3); B.arm('l', _w, _qb, _pole); }
  }
}
/** What a body on a line swings over or past. */
const OVER = new Set(['rail', 'coaming', 'canvas', 'deck', 'net', 'ladder']);
