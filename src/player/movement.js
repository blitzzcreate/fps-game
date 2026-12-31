// Ground, air, slide, dash, mantle and the tumble across the salt. Everything works in the frame of the vehicle underfoot.
import { Vector3 } from 'three';
import { CONFIG } from '../core/config.js';
import { clamp, clamp01, ease, approach } from '../core/math.js';
import { TUNE as T } from './tuning.js';
import { mod } from '../perks/mod.js'; import { safeAboard } from '../core/overboard.js'; import { blocked } from '../core/plating.js'; import { GUST, VOLT, WASH } from '../world/layout.js';

const _w = new Vector3(), _d = new Vector3(), _o = new Vector3(), _q = new Vector3(), _v = new Vector3(), _l = new Vector3(), _lv = new Vector3(), _m = new Vector3(), _t = new Vector3(), _s = new Vector3(), _way = new Vector3();
const DOWN = new Vector3(0, -1, 0);
/** What a leap may be bent towards. */ const LANDING = new Set(['deck', 'quay', 'barge', 'stage', 'bank', 'boat']);
const SOLID = { solidOnly: true, salt: false };

export class Movement {
  constructor(ctx, p) {
    this.ctx = ctx; this.p = p; this.wish = new Vector3(); this.wishLen = 0; this.airRef = new Vector3(); this.dashDir = new Vector3(0, 0, -1); this.mantle = null; this.tumble = null; this.ledge = { point: new Vector3(), target: new Vector3(), platform: null, height: 0, clear: 0, low: false };
    this.reset();
  }
  reset() {
    this.phase = 0; this.foot = 0; this.jumpBuf = 0; this.jumped = false; this.jumpHeld = false; /** jumps already made in the air (an upgrade of the run mode) */ this.airJumps = 0; this.slideT = 0; this.slideCd = 0; this.slideAge = 9; this.slideBuf = 0; this.dashBuf = 0; this.dashT = 0; this.dashCd = 0; this.dashAir = false; this.dashGround = false;
    this.pushT = 0; this.mantle = null; this.tumble = null; this.lastPlat = null; this.safeT = 0; this.knockT = 0; this.airRef.set(0, 0, 0); this.assist = 0; this.stillT = 0; this.stroke = 0; /** A dash that began on ice: how fast they were going, else -1. */ this.dashIce = -1;
    const p = this.p; p.sliding = p.dashing = p.mantling = p.crouched = p.sprinting = p.tumbling = false; p.dashCharges = p.dashMax = T.dash.charges; p.dashRecharge = 1; p.body.height = T.stand;
  }

  tick(dt) {
    const { ctx, p } = this, b = p.body, I = ctx.input;
    this.dashCd -= dt; this.slideCd -= dt; this.slideAge += dt; this.knockT -= dt; this.jumpBuf -= dt; this.slideBuf -= dt; this.dashBuf -= dt;
    if (p.dashCharges < p.dashMax) { p.dashRecharge += dt / mod(ctx, 'player.dashCooldown', T.dash.recharge); if (p.dashRecharge >= 1) { p.dashCharges++; p.dashRecharge = p.dashCharges < p.dashMax ? 0 : 1; } }
    const act = p.alive && !this.tumble, mx = act ? I.move.x : 0, my = act ? I.move.y : 0; this._steer(mx, my);
    if (this.tumble) return this._tumble(dt); p.currentTick(dt); p.meltTick(dt); p.iceTick(dt); if (p.held) { this.wishLen = 0; this.jumpBuf = this.slideBuf = 0; if (p.sliding) this._slideEnd(); } p.waterTick(dt); if (p.overboardTick(dt)) { this.lastPlat = null; this.airRef.set(0, 0, 0); return; }
    if (this.mantle) return this._mantle(dt);
    if (act) { if (I.pressed('jump') && !p.held) this.jumpBuf = T.buffer; if (I.pressed('slide') && !p.held) this.slideBuf = 0.25; if (I.pressed('dash')) this.dashBuf = 0.16; if (p.swimming) { this.dashAir = this.jumped = false; this.airJumps = 0; this.airRef.set(0, 0, 0); } if ((p.swimming || p.wading) && p.sliding) this._slideEnd(); if (this.dashBuf > 0) this._dashStart(); }
    const down = p.plate; _way.copy(this.wish).multiplyScalar(this.wishLen); if (down) p.out(_way); if (p.plateTick(dt, _way)) { if (p.plate !== down) this._steer(mx, my); return this._plated(dt, mx, my, I, act); } if (down) this._steer(mx, my);
    const wasGrounded = b.grounded; if (wasGrounded) { this.dashAir = false; this.jumped = false; this.assist = 0; this.airJumps = 0; }

    if (p.dashing) this._dash(dt); else if (this.tether?.on) this.tether.pull(dt, this.wish, this.wishLen); else if (p.swimming) this._swim(dt); else if (p.sliding) this._slide(dt); else this._run(dt, mx, my);
    if (p.held && !p.dashing) b.vel.x = b.vel.z = 0; /* feet fast */ else if (p.footing === 'ice') { const v = Math.hypot(b.vel.x, b.vel.z); if (v > T.ice.top) { b.vel.x *= T.ice.top / v; b.vel.z *= T.ice.top / v; } if (!p.dashing) p.iceSlope(dt, T.ice.top); }
    this._jump(I); if (this.mantle) return;
    this._height(dt, I, act);

    if (p.swimming) p.buoy(dt); else if (!p.dashing) b.vel.y -= CONFIG.gravity * dt;
    if (!b.grounded && p.alive && !p.swimming) this._leapAssist(dt);
    this._blow(dt); const vyBefore = b.vel.y; ctx.physics.moveBody(b, dt); p.yaw += b.carryYaw;
    if (p.swimming) this.lastPlat = null; else if (b.grounded) this._grounded(dt, wasGrounded, vyBefore); else if (wasGrounded) this._leave();
    if (b.onSalt && p.alive && !ctx.game.cinematic) return ctx.convoy.train >= 10 ? this._offField() : this._saltStart();
    if (p.alive && !p.dashing) this._tryMantle(dt, I);
  }

  /** The stick as a direction (`wish`, `wishLen`), as the view lies now. */
  _steer(mx, my) { const sy = Math.sin(this.p.yaw), cy = Math.cos(this.p.yaw); this.wish.set(-sy * my + cy * mx, 0, -cy * my - sy * mx); this.wishLen = Math.min(1, this.wish.length()); if (this.wishLen > 1e-3) this.wish.normalize(); else this.wishLen = 0; }

  // ── plating (core/plating.js): the same run, dash, slide and jump, in the frame of the steel underfoot
  _plated(dt, mx, my, I, act) {
    const { p, ctx } = this, b = p.body; if (b.grounded) { this.dashAir = this.jumped = false; this.assist = 0; this.airJumps = 0; }
    const was = p.ride(dt, (v) => {
      this.airRef.set(0, 0, 0); if (p.dashing) this._dash(dt); else if (this.tether?.on) this.tether.pull(dt, this.wish, this.wishLen); else if (p.sliding) this._slide(dt); else this._run(dt, mx, my);
      if (this.jumped && this.jumpHeld && !I.down('jump')) { this.jumpHeld = false; if (v.y > 2.5) v.y *= T.jumpCut + 0.45 * clamp01(1 - v.y / T.jumpSpeed); }
      if (this.jumpBuf > 0 && p.alive && !p.dashing && (b.grounded || (b.airTime < T.coyote && !this.jumped))) { this.jumpBuf = 0; this.jumped = this.jumpHeld = true; v.y = T.jumpSpeed; b.grounded = false; if (p.sliding) this._slideEnd(); ctx.events.emit('player:jump', { pos: b.pos.clone() }); } else if (this.jumpBuf > 0 && p.alive && !p.dashing) this._airJump();
      this._height(dt, I, act); if (!p.dashing) v.y -= CONFIG.gravity * dt;
    });
    if (p.plate) { if (b.grounded) this._tread(dt, was); return; } /* off it: from here on it is a floor or a fall like any other */ this.lastPlat = b.platform; this.airRef.set(0, 0, 0); if (b.grounded) { this.jumped = false; this._steer(mx, my); }
  }
  /** What is down has changed. A slide or a dash that runs into a corner goes on round it; nobody slides or dashes through a fall. */
  replant({ plate, falls, rebase }) { const { p } = this; if (p.sliding) { rebase(this.slideDir); if (falls) this._slideEnd(); } if (p.dashing) { if (falls) { p.dashing = false; this.dashCd = T.dash.gap; } else rebase(this.dashDir); } this.airRef.set(0, 0, 0); this.pushT = 0; if (plate) this.mantle = null; }
  /** Boots on steel that holds them. */
  _tread(dt, was) {
    const { p, ctx } = this, b = p.body, v = p.into(_v.copy(b.vel)), sp = Math.hypot(v.x, v.z), surface = (p.surface = 'plating'); this.lastPlat = b.platform; if (!was) { this.jumped = false; if (b.landSpeed > 1.2) { ctx.events.emit('player:land', { speed: b.landSpeed, surface, pos: b.pos.clone() }); p.onLand?.(b.landSpeed); } if (ctx.input.down('slide') && sp > T.slide.minSpeed + 0.6 && p.alive && !p.sliding && !p.dashing) this.slideBuf = 0.1; this.phase = Math.PI * 0.15; }
    this._steps(dt, sp, surface);
  }

  /** Wind, jets and risers. Crouching holds against a good part of it, a dash against all of it; whoever is blown out of a lane in the air keeps what it gave them. */
  _blow(dt) {
    const { p, ctx } = this, b = p.body, A = ctx.physics.draughts, was = p.blown; if (!A.list.length) return void b.push.copy(p.wash); _w.copy(b.push); const { lift, by } = A.at(b.pos, b.height, b.push), k = p.dashing ? 0 : p.crouched || p.sliding ? GUST.crouch : b.grounded ? 1 : 1.1; b.push.multiplyScalar(k); p.blown = by && k > 0 ? by.kind : null; if (p.blown) { const q = (p.lastBlown ??= { kind: '', t: 0 }); q.kind = p.blown; q.t = ctx.time.now; }
    if (lift > 0) { if (b.vel.y < lift) b.vel.y = Math.min(lift, Math.max(b.vel.y, -4) + 75 * dt); b.grounded = false; this.jumped = false; if (p.sliding) this._slideEnd(); }
    if (!b.grounded && !p.dashing && b.push.lengthSq() < 0.01 && _w.lengthSq() > 1) { _w.multiplyScalar(0.7); b.vel.x += _w.x; b.vel.z += _w.z; this.airRef.x += _w.x; this.airRef.z += _w.z; }
    b.push.add(p.wash); // running water, on top of it: a dash does not get out of that, only through it
    if (p.blown !== was) ctx.events.emit('player:blown', { on: !!p.blown, kind: p.blown ?? was, speed: by?.speed ?? 0, dir: by ? by.platform.dirToWorld(by.dir, new Vector3()) : null });
  }

  /** Remember the vehicle's own velocity at take-off: air control is relative to it. */
  _leave() { const P = this.lastPlat; if (P?.enabled) P.velocityAt(this.p.body.pos, this.airRef); else this.airRef.set(0, 0, 0); this.airRef.add(this.p.body.beltVel); /* off a conveyor belt */ this.airRef.y = 0; }

  // ── water
  /** On the surface, at arm's length from everything. The body floats by itself (player.buoy); this is only the way along. */
  _swim(dt) {
    const { p } = this, b = p.body, sp = WASH.stroke * this.wishLen; p.sprinting = false; p.targetSpeed = sp; const dx = this.wish.x * sp - b.vel.x, dz = this.wish.z * sp - b.vel.z, d = Math.hypot(dx, dz), a = T.swim.accel * dt, k = d > a ? a / d : 1; b.vel.x += dx * k; b.vel.z += dz * k; b.grounded = false; b.airTime = 0;
  }
  /** Rungs in a wall, up to the quay, from the bed or from the water: near them and going at them. */
  _rung() {
    const { p, ctx } = this, b = p.body; if (ctx.convoy.train !== 8 && ctx.convoy.train !== 9 && ctx.convoy.train !== 12) return false; if (this.wishLen > 0.3) _d.copy(this.wish); else _d.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
    for (const P of ctx.physics.platforms) {
      if (!P.enabled || !(P.def.pounds || P.def.sheets || P.def.coils)) continue; P.toLocal(b.pos, _l); for (const m of (P.rungs ??= P.markersOf('rung'))) {
        const ix = -Math.sin(m.ry), iz = -Math.cos(m.ry); if (Math.hypot(_l.x - m.pos.x, _l.z - m.pos.z) > 1 || _l.y < m.pos.y - 1 || _l.y > m.top - 0.4 || _d.x * ix + _d.z * iz < 0.45) continue; const L = this.ledge; L.platform = P; L.height = m.top - _l.y; L.low = false; L.clear = P.position.y + m.top + 0.05;
        P.toWorld(L.target.set(m.pos.x + ix * 1.1, m.top + 0.02, m.pos.z + iz * 1.1), L.target); P.toWorld(L.point.set(m.pos.x + ix * 0.42, m.top, m.pos.z + iz * 0.42), L.point); if (ctx.physics.overlapsCapsule(L.target, b.radius, T.stand, 0.05)) continue; this._mantleStart(_q.set(ix, 0, iz).clone(), 0.25 + L.height / T.swim.climb); return true;
      }
    } return false;
  }

  // ── running and air control
  _run(dt, mx, my) {
    const { p, ctx } = this, b = p.body, W = ctx.weapons, I = ctx.input, ads = W?.current?.ads ?? 0;
    p.sprinting = I.down('sprint') && my > 0.35 && Math.abs(mx) <= my * 1.3 && !p.crouched && p.alive && !(W?.blocksSprint) && ads < 0.3 && this.wishLen > 0.6 && !p.wading;
    let speed = p.crouched ? T.crouch + (T.adsCrouch - T.crouch) * ads : p.sprinting ? T.sprint : T.walk + (T.ads - T.walk) * ads; speed *= (W?.moveScale ?? 1) * (my < -0.1 ? T.back : 1) * this.wishLen; speed = mod(ctx, 'player.speed', speed); if (p.wading) speed *= WASH.slow; else if (!p.insulated && p.inPan !== 'dry') speed *= VOLT.walk; p.targetSpeed = speed;
    if (b.grounded) {
      const tx = this.wish.x * speed, tz = this.wish.z * speed, dx = tx - b.vel.x, dz = tz - b.vel.z, dist = Math.hypot(dx, dz); if (dist < 1e-5) return;
      const cur = Math.hypot(b.vel.x, b.vel.z), over = cur > speed + (p.onIce ? 0 : 0.4) && this.wishLen > 0 && (b.vel.x * this.wish.x + b.vel.z * this.wish.z) > cur * 0.6; let a = this.wishLen > 0 ? (over ? T.overspeed : T.accel) : T.stop; if (this.knockT > 0) a *= 0.22;
      if (p.onIce) a *= this.wishLen > 0 && !over ? T.ice.accel : T.ice.stop; const step = Math.min(dist, p.onIce ? a * dt : Math.max(a * dt, dist * (1 - Math.exp(-7 * dt)))); b.vel.x += (dx / dist) * step; b.vel.z += (dz / dist) * step;
    } else {
      const rx = b.vel.x - this.airRef.x, rz = b.vel.z - this.airRef.z, cur = Math.hypot(rx, rz); let vx = rx, vz = rz;
      if (this.wishLen > 0) {
        const want = Math.max(speed, T.walk * this.wishLen), along = rx * this.wish.x + rz * this.wish.z, add = clamp(want - along, 0, T.airAccel * dt); vx += this.wish.x * add; vz += this.wish.z * add;
        const n = Math.hypot(vx, vz), cap = Math.max(cur, want); if (n > cap) { vx *= cap / n; vz *= cap / n; }
      } else if (p.footing !== 'ice') { const k = Math.exp(-T.airDrag * dt); vx *= k; vz *= k; }
      b.vel.x = vx + this.airRef.x; b.vel.z = vz + this.airRef.z;
    }
  }

  _jump(I) {
    const { p, ctx } = this, b = p.body;
    if (this.jumped && this.jumpHeld && !I.down('jump')) { this.jumpHeld = false; if (b.vel.y > 2.5) b.vel.y *= T.jumpCut + 0.45 * clamp01(1 - b.vel.y / T.jumpSpeed); }
    if (p.swimming) { if (p.alive && (this.jumpBuf > 0 || I.down('jump')) && !p.dashing && (this._rung() || this._ledgeAhead(true))) this.jumpBuf = 0; return; }
    if (this.jumpBuf <= 0 || !p.alive || p.dashing) return; const can = b.grounded || (b.airTime < T.coyote && !this.jumped); if (!can) return void this._airJump();
    if (this._rung() || this._ledgeAhead(true)) return; // jump into a ledge: climb it
    this.jumpBuf = 0; this.jumped = this.jumpHeld = true; b.vel.y = T.jumpSpeed; b.grounded = false; if (p.sliding) this._slideEnd(true);
    ctx.events.emit('player:jump', { pos: b.pos.clone() });
  }

  /** Another jump in mid-air, for those who hold the upgrade. */
  _airJump() {
    const { p, ctx } = this, b = p.body; if (b.grounded || this.airJumps >= mod(ctx, 'player.airJumps', 0)) return; this.airJumps++; this.jumpBuf = 0; this.jumped = this.jumpHeld = true; b.vel.y = Math.max(b.vel.y, T.jumpSpeed); if (p.sliding) this._slideEnd();
    ctx.events.emit('player:jump', { pos: b.pos.clone(), air: true });
  }

  // ── slide and crouch
  _slideStart() {
    const { p, ctx } = this, b = p.body, sp = Math.hypot(b.vel.x, b.vel.z); if (sp < 0.5) return false; this.slideBuf = 0; p.sliding = true; p.crouched = false; p.sprinting = false; this.slideT = 0; b.height = T.low;
    const top = this.slideAge < T.slide.fatigue ? T.slide.repeat : T.slide.speed, k = Math.max(sp, top) / sp; b.vel.x *= k; b.vel.z *= k; this.slideDir = _d.set(b.vel.x, 0, b.vel.z).normalize().clone();
    ctx.events.emit('player:slide', { on: true, surface: p.plate ? 'plating' : b.groundCollider?.surface ?? 'metal', pos: b.pos.clone(), dir: this._world(this.slideDir) }); return true;
  }
  _slide(dt) {
    const { p } = this, b = p.body, ice = p.onIce; this.slideT += dt; if (ice) { if (!this.ctx.input.down('slide')) return this._slideEnd(); this.slideT = Math.min(this.slideT, T.slide.hold); /* off the ice it starts to count again */ } let sp = Math.hypot(b.vel.x, b.vel.z); if (sp < 1e-3) return this._slideEnd();
    // Steer a little towards the input, or towards the view when only pushing forward.
    let ang = Math.atan2(b.vel.x, b.vel.z); if (this.wishLen > 0.2) { const want = Math.atan2(this.wish.x, this.wish.z); let da = want - ang; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < 2.2) { const s = T.slide.steer * (ice ? T.ice.steer : 1) * dt; ang += clamp(da, -s, s); } }
    if (b.grounded && !ice && this.slideT > T.slide.hold) sp -= T.slide.friction * (this.slideT > T.slide.max ? 2.5 : 1) * dt;
    b.vel.x = Math.sin(ang) * sp; b.vel.z = Math.cos(ang) * sp; this.slideDir.set(Math.sin(ang), 0, Math.cos(ang));
    if (sp < T.slide.end || (!b.grounded && b.airTime > 0.25)) this._slideEnd();
  }
  /** A direction of the player's own frame, for whoever listens. */ _world(d) { const v = d.clone(); return this.p.plate ? this.p.out(v) : v; }
  _slideEnd() { const { p, ctx } = this, b = p.body; if (!p.sliding) return; p.sliding = false; this.slideAge = 0; this.slideCd = T.slide.cooldown; ctx.events.emit('player:slide', { on: false, surface: p.plate ? 'plating' : b.groundCollider?.surface ?? 'metal', pos: b.pos.clone(), dir: this._world(this.slideDir) }); }
  /** Capsule height: low while sliding or crouching, and only tall again when there is room. */
  _height(dt, I, act) {
    const { p, ctx } = this, b = p.body, held = act && I.down('slide'); if (p.swimming) { b.height = T.stand; p.crouched = false; return; }
    if (act && !p.sliding && !p.dashing && !p.wading && !this.tether?.on && b.grounded && this.slideCd <= 0 && this.slideBuf > 0 && Math.hypot(b.vel.x, b.vel.z) > T.slide.minSpeed && this.wishLen > 0) { this._slideStart(); }
    if (p.onIce && held && !p.sliding && !p.dashing && !p.held && !this.tether?.on && this.slideCd <= 0 && Math.hypot(b.vel.x, b.vel.z) > T.slide.minSpeed) this._slideStart(); /* whoever is down already when it begins to carry */
    if (p.sliding) { b.height = T.low; p.crouched = false; return; }
    const wantLow = held && !p.wading && (b.grounded || p.crouched); /* nobody ducks in water up to the chest */
    if (wantLow) { b.height = T.low; p.crouched = true; } else if (b.height < T.stand) { if (p.plate ? blocked(ctx.physics, b.pos, p.up, b.radius, T.stand, 0.02) : ctx.physics.overlapsCapsule(b.pos, b.radius, T.stand, 0.02)) p.crouched = true; else { b.height = T.stand; p.crouched = false; } } else p.crouched = false;
  }

  // ── dash
  _dashStart() {
    const { p, ctx } = this, b = p.body; if (p.dashCharges < 1 || p.dashing || this.dashCd > 0 || (!b.grounded && this.dashAir)) return;
    if (p.held) { p.freeHold('dash'); this.wishLen = Math.min(1, Math.hypot(ctx.input.move.x, ctx.input.move.y)); if (this.wishLen > 0) this.wish.normalize(); } this.dashIce = p.onIce ? Math.min(T.ice.top, Math.hypot(b.vel.x, b.vel.z)) : -1; this.dashBuf = 0; if (p.sliding) this._slideEnd(); this.dashDir.copy(this.wishLen > 0.1 ? this.wish : _d.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw))); p.dashing = true; this.dashT = 0; p.dashCharges--; if (p.dashRecharge >= 1) p.dashRecharge = 0; p.invuln = Math.max(p.invuln, T.dash.invuln); this.dashGround = b.grounded; if (!b.grounded) this.dashAir = true;
    ctx.events.emit('player:dash', { dir: this._world(this.dashDir) }); this.tether?.end('dash');
  }
  _dash(dt) {
    const { p, ctx } = this, b = p.body, D = T.dash, time = D.time * (this.dashIce >= 0 ? T.ice.dash : 1); this.dashT += dt; const k = clamp01(this.dashT / time); let sp = D.speed * (1 - 0.25 * k * k) * (p.swimming ? T.swim.dash : 1); const ref = b.grounded ? _v.set(0, 0, 0) : this.airRef;
    // A dodge on the ground never carries you over an edge; one in the air goes where you point it.
    if (this.dashGround && !p.plate) { _o.copy(b.pos).addScaledVector(this.dashDir, 0.42 + sp * dt); _o.y += 0.45; if (!ctx.physics.raycast(_o, DOWN, 2.0, SOLID)) { sp = 0; this.dashT = time; this.dashIce = -1; } } else if (this.dashGround && b.grounded) { p.out(_t.copy(this.dashDir)); const far = 0.1 + sp * dt; if (!p.plateHolds(_o.copy(b.pos).addScaledVector(_t, far)) && !ctx.physics.raycast(_o.copy(b.pos).addScaledVector(p.up, 0.45), _t, far + b.radius + 0.1, SOLID)) { sp = 0; this.dashT = time; } }
    b.vel.x = this.dashDir.x * sp + ref.x; b.vel.z = this.dashDir.z * sp + ref.z; b.vel.y = b.grounded ? -1.5 : approach(b.vel.y, 0, 60 * dt);
    if (this.dashT >= time) { p.dashing = false; this.dashCd = D.gap; const ex = Math.min(sp, p.swimming ? WASH.stroke : this.wishLen > 0 ? Math.max(D.exit, this.dashIce) : 3); b.vel.x = this.dashDir.x * ex + ref.x; b.vel.z = this.dashDir.z * ex + ref.z; if (b.grounded) b.vel.y = 0; }
  }

  // ── leaps between vehicles
  /** If a jump would just miss a deck, bend it by a few centimetres per tick so that it does not. */
  _leapAssist(dt) {
    const { p, ctx } = this, b = p.body, g = CONFIG.gravity; this.assist = 0; if (!this.jumped && !this.dashAir) return; const h = Math.hypot(b.vel.x, b.vel.z); if (h < 2.5 && this.wishLen < 0.3) return;
    let best = 9, bt = 0, bP = null;
    for (const P of ctx.physics.platforms) {
      if (!P.enabled) continue; const lim = P === this.lastPlat ? T.leap.missSame : T.leap.miss; P.toLocal(b.pos, _l); P.velocityAt(b.pos, _v); _lv.subVectors(b.vel, _v); P.dirToLocal(_lv, _s).multiplyScalar(_lv.length());
      if (_l.x < P.bounds.min.x - 12 || _l.x > P.bounds.max.x + 12 || _l.z < P.bounds.min.z - 12 || _l.z > P.bounds.max.z + 12) continue;
      for (const c of P.colliders) {
        if (!LANDING.has(c.kind) || !c.enabled) continue; const top = c.aabb.max.y, dy = _l.y - top; if (dy < -1.5) continue;
        const disc = _s.y * _s.y + 2 * g * dy, t = disc > 0 ? clamp((_s.y + Math.sqrt(disc)) / g, 0.06, 1.6) : 0.12, ix = Math.min(T.leap.inset, c.half.x), iz = Math.min(T.leap.inset, c.half.z);
        const qx = _l.x + _s.x * t, qz = _l.z + _s.z * t, nx = clamp(qx, c.aabb.min.x + ix, c.aabb.max.x - ix), nz = clamp(qz, c.aabb.min.z + iz, c.aabb.max.z - iz), mx = nx - qx, mz = nz - qz, miss = Math.hypot(mx, mz);
        if (miss < 0.02) return; // already on course for a deck
        if (miss < lim && miss < best) { best = miss; bt = t; bP = P; _m.set(mx, 0, mz); }
      }
    }
    if (!bP) return; bP.dirToWorld(_m, _t); const toward = (b.vel.x - this.airRef.x) * _t.x + (b.vel.z - this.airRef.z) * _t.z, push = this.wish.x * _t.x + this.wish.z * _t.z; if (this.wishLen > 0.2 ? push < -0.35 : toward < 0) return;
    const a = Math.min(T.leap.accel, (2 * best) / (bt * bt)); b.vel.x += _t.x * a * dt; b.vel.z += _t.z * a * dt; this.assist = a; this.airRef.x += _t.x * a * dt; this.airRef.z += _t.z * a * dt;
  }

  // ── mantle
  /** Look for a ledge in front. force: the player pressed jump, so be generous. Starts the climb and returns true if one is found. */
  _ledgeAhead(force) {
    const { p, ctx } = this, b = p.body, M = T.mantle, ph = ctx.physics, air = !b.grounded;
    if (this.wishLen > 0.3) _d.copy(this.wish); else if (air && Math.hypot(b.vel.x - this.airRef.x, b.vel.z - this.airRef.z) > 1.5) _d.set(b.vel.x - this.airRef.x, 0, b.vel.z - this.airRef.z).normalize(); else return false;
    const facing = -Math.sin(p.yaw) * _d.x - Math.cos(p.yaw) * _d.z; if (facing < (air ? 0.25 : 0.55)) return false;
    const lo = p.swimming ? 0.9 : air ? M.airMin : M.min, hi = p.swimming ? p.water.depth + WASH.out : air ? M.airMax : M.max, reach = air ? [0.46, 0.68, 0.92] : force ? [0.46, 0.7] : [0.46]; const rise = b.vel.y > 0 ? (b.vel.y * b.vel.y) / (2 * CONFIG.gravity) : 0;
    for (const d of reach) {
      _o.copy(b.pos).addScaledVector(_d, d); _o.y = b.pos.y + hi + 0.3; const hit = ph.raycast(_o, DOWN, hi + 0.3 - lo, SOLID); if (!hit || hit.normal.y < 0.8 || !hit.platform || (hit.collider?.tags.includes('dynamic') && hit.collider.kind !== 'fall' && hit.collider.kind !== 'cell' && hit.collider.kind !== 'ice')) continue; /* out of a hole, over its edge; a heap of fallen roof is there to be climbed, and so is a limp gas cell */
      const h = hit.point.y - b.pos.y; if (h < lo || h > hi || (air && rise > h + 0.04)) continue; const kind = hit.collider?.kind; if (kind === 'gantry' || kind === 'load') continue;
      // What is behind the edge? A block to stand on, a kerb in front of a deck, or a thin rail.
      _o.addScaledVector(_d, 0.34); _o.y = hit.point.y + 0.3; const in2 = ph.raycast(_o, DOWN, 1.7, SOLID), drop = in2 ? hit.point.y - in2.point.y : 9, L = this.ledge;
      if (drop > 0.4) { if (!air || !in2 || in2.platform !== hit.platform || drop > 1.35 || in2.normal.y < 0.8) continue; if (ph.raycast(_q.copy(b.pos).setY(b.pos.y + 0.3), DOWN, 2.4, SOLID)) continue; } // only climb over a rail from outside
      L.platform = hit.platform; L.point.copy(hit.point); L.height = h; L.clear = hit.point.y + 0.03; if (Math.abs(drop) < 0.06) L.target.copy(hit.point).addScaledVector(_d, 0.16); else L.target.copy(in2.point); L.target.y += 0.015;
      L.low = ph.overlapsCapsule(L.target, b.radius, T.stand, 0.03); if (L.low && ph.overlapsCapsule(L.target, b.radius, T.low, 0.03)) continue;
      _q.set(b.pos.x, L.clear, b.pos.z).addScaledVector(_d, -0.06); if (ph.overlapsCapsule(_q, b.radius * 0.9, T.low, 0.05)) continue; // room to rise
      this._mantleStart(_d); return true;
    }
    return false;
  }
  _tryMantle(dt, I) {
    const { p, ctx } = this, b = p.body, W = ctx.weapons;
    if (p.swimming) { let at = false; for (const w of b.walls) if (w.normal.x * this.wish.x + w.normal.z * this.wish.z < -0.6) at = true; this.stroke = at && this.wishLen > 0.5 ? this.stroke + dt : 0; if (this.stroke > T.swim.push) { this.stroke = 0; if (!this._rung()) this._ledgeAhead(true); } return; }
    if (!b.grounded) { this.pushT = 0; if (b.airTime > 0.06 && b.vel.y < 5.6) this._ledgeAhead(false); return; }
    let into = null; if (this.wishLen > 0.5 && !p.crouched && !p.sliding) for (const w of b.walls) if (w.normal.x * this.wish.x + w.normal.z * this.wish.z < -0.75) { into = w.collider; break; }
    if (!into) { this.pushT = 0; return; } this.pushT += dt; const busy = (W?.current?.ads ?? 0) > 0.2 || I.down('fire');
    const hide = into.kind === 'cover' || into.kind === 'bulwark' ? T.mantle.pushCover : 0; // running up to cover is usually meant to hide behind it
    if (!busy && this.pushT > (p.sprinting ? T.mantle.pushSprint : T.mantle.push) + hide) { this.pushT = -0.15; if (!this._rung()) this._ledgeAhead(false); }
  }
  /** dur: seconds; default by the height (a climb up rungs says its own). */
  _mantleStart(dir, dur = 0) {
    const { p, ctx } = this, b = p.body, L = this.ledge, P = L.platform; if (p.sliding) this._slideEnd(); this.jumpBuf = 0; b.belt = null; b.beltVel.set(0, 0, 0); p.mantling = true; p.sprinting = false;
    this.mantle = { platform: P, from: P.toLocal(b.pos), to: P.toLocal(L.target), clear: P.toLocal(_q.copy(L.target).setY(L.clear)).y, hand: P.toLocal(L.point).clone(), dir: P.dirToLocal(dir).clone(), t: 0, /** Up rungs: hand over hand at one pace, and over the edge at the end. */ rung: dur > 0, dur: dur || clamp(0.2 + 0.17 * L.height, 0.24, 0.5), height: L.height, low: L.low, speed: Math.min(6.5, Math.max(3.2, Math.hypot(b.vel.x, b.vel.z) * 0.8)) };
    if (P !== this.lastPlat) this.airP = P; ctx.events.emit('player:mantle', { height: L.height });
  }
  _mantle(dt) {
    const { p } = this, b = p.body, m = this.mantle, P = m.platform; m.t += dt / m.dur; if (!P.enabled) { this.mantle = null; p.mantling = false; return; } const k = clamp01(m.t), up = m.rung ? clamp01(k * 1.12) : ease.outCubic(clamp01(k * 1.35)), fw = m.rung ? ease.inOutQuad(clamp01((k - 0.88) / 0.12)) : ease.inOutQuad(clamp01((k - 0.28) / 0.72)), dn = ease.inQuad(clamp01((k - 0.7) / 0.3));
    _l.set(m.from.x + (m.to.x - m.from.x) * fw, m.from.y + (m.clear - m.from.y) * up, m.from.z + (m.to.z - m.from.z) * fw); _l.y += (m.to.y - m.clear) * dn; P.toWorld(_l, b.pos); p.yaw += P.yawDelta; b.height = T.low; b.stepOffset = 0;
    if (k >= 1) {
      this.mantle = null; p.mantling = false; P.toWorld(m.to, b.pos); P.dirToWorld(m.dir, _d); const go = this.wishLen > 0.1 ? m.speed : 0.5; b.vel.set(_d.x * go, 0, _d.z * go); b.platform = P; b.grounded = true; b.airTime = 0; b.height = m.low ? T.low : T.stand; p.crouched = m.low; this._arrive(P, 1.5, b);
    }
  }

  // ── contact with the ground
  _arrive(P, speed, b) { const from = this.lastPlat; this.lastPlat = P; if (P && from && from !== P) this.ctx.events.emit('player:leap', { from: from.id, to: P.id, fromPlatform: from, toPlatform: P }); }
  _grounded(dt, was, vy) {
    const { p, ctx } = this, b = p.body; let surface = b.groundCollider?.surface ?? (b.onSalt ? 'salt' : 'metal'); const sp = Math.hypot(b.vel.x, b.vel.z); if (p.water.depth > 0.05) surface = 'water'; else if (p.footing) surface = p.footing;
    if (!was) { this.jumped = false; const v = Math.max(b.landSpeed, 0); if (v > 1.2 || b.airTime > 0.2) { ctx.events.emit('player:land', { speed: v, surface, pos: b.pos.clone() }); p.onLand?.(v); } if (b.platform) this._arrive(b.platform, v, b); if (ctx.input.down('slide') && sp > T.slide.minSpeed + 0.6 && p.alive && !p.sliding && !p.dashing) this.slideBuf = 0.1; this.phase = Math.PI * 0.15; }
    else if (b.platform && b.platform !== this.lastPlat) this._arrive(b.platform, 0, b);
    p.surface = surface;
    this._steps(dt, sp, surface);
    if ((this.safeT -= dt) <= 0 && b.platform && !p.sliding && !p.dashing) { this.safeT = T.safeEvery; this._markSafe(b); }
  }
  /** Footsteps: stride length grows with speed. */
  _steps(dt, sp, surface) {
    const { p, ctx } = this, b = p.body; if (!p.sliding && !p.dashing && sp > 0.7 && !(p.onIce && !this.wishLen)) { const stride = 0.92 + 0.19 * sp, before = this.phase; this.phase += (Math.PI * sp * dt) / stride; if (Math.floor(before / Math.PI) !== Math.floor(this.phase / Math.PI)) { this.foot ^= 1; ctx.events.emit('player:step', { surface, foot: this.foot, speed: sp, pos: b.pos.clone(), platform: b.platform }); p.onStep?.(this.foot, sp); } if (this.phase > Math.PI * 200) this.phase -= Math.PI * 200; }
  }
  /** Keep a respawn point well inside a deck, never at its edge. */
  _markSafe(b) {
    const P = b.platform, c = b.groundCollider; if (!P || (P.def?.noNav && !P.def.skiff) || c?.tags.includes('dynamic') || c?.kind === 'rail' || c?.kind === 'belt' || !safeAboard(this.ctx, P, c, b.pos)) return;
    P.toLocal(b.pos, _l); for (const k of P.colliders) if ((k.kind === 'slag' || k.kind === 'press' || (k.kind === 'pan' && !k.def.pan /* those of the electric works are safeAboard's business */)) && Math.abs(_l.x - k.center.x) < k.half.x + 0.7 && Math.abs(_l.z - k.center.z) < k.half.z + 0.7) return; // nobody should be brought back into slag, a brine pan or under a hammer (nor onto a ropeway bucket: noNav)
    for (let i = 0; i < 4; i++) { _o.copy(b.pos); _o.x += i === 0 ? 0.75 : i === 1 ? -0.75 : 0; _o.z += i === 2 ? 0.75 : i === 3 ? -0.75 : 0; _o.y += 0.6; const h = this.ctx.physics.raycast(_o, DOWN, 1.15, SOLID); if (!h || h.platform !== P) return; }
    const s = (this.p.lastSafe ??= { platform: P, local: new Vector3(), yaw: 0 }); s.platform = P; P.toLocal(b.pos, s.local); s.yaw = this.p.yaw;
  }

  /** Past the palings of the electric works or the walls of the minster, which nobody can get over: put back at once, and it costs nothing. */
  _offField() { const { p, ctx } = this, s = p.lastSafe, P = s?.platform?.enabled && s.platform.def.train === ctx.convoy.train ? s.platform : ctx.convoy.trainCars()[0], m = P === s?.platform ? null : P.markersOf('checkpoint')[0]; p.teleport(P.toWorld(m ? m.pos : s.local, _w).setY(_w.y + 0.03), m ? m.ry : s.yaw, 0); }

  // ── the salt
  _saltStart() {
    const { p, ctx } = this, b = p.body; if (p.sliding) this._slideEnd(); p.dashing = false; ctx.events.emit('player:salt', { pos: b.pos.clone() }); this.tumble = { t: 0, faded: false, seed: Math.random() * 10 }; p.tumbling = true; b.platform = null; b.grounded = false; b.height = T.low; b.vel.y = 3.4; b.vel.x *= 0.7; b.vel.z = b.vel.z * 0.4 + ctx.convoy.speed * 0.45;
    p.damage(T.salt.damage, { type: 'fall', amount: T.salt.damage, unavoidable: true, dir: new Vector3(0, -1, 0) });
  }
  /** Swept away behind the convoy. Living players come back to the last safe spot after a fade. */
  _tumble(dt) {
    const { p, ctx } = this, b = p.body, m = this.tumble; m.t += dt; b.vel.z = approach(b.vel.z, ctx.convoy.speed * 0.96, 34 * dt); b.vel.x *= Math.exp(-1.2 * dt); b.vel.y -= CONFIG.gravity * dt; const vy = b.vel.y; ctx.physics.moveBody(b, dt); if (b.onSalt && vy < -2.4) b.vel.y = -vy * 0.36; b.platform = null;
    if (!p.alive) return; if (!m.faded && m.t > T.salt.fadeAt) { m.faded = true; ctx.ui?.fade?.(1, 0.28); }
    if (m.t >= T.salt.tumble) { this.tumble = null; p.tumbling = false; const s = p.lastSafe; if (s && this.inReach(s.platform, s.local)) { p.teleport(s.platform.toWorld(s.local, _w).setY(_w.y + 0.03), s.yaw, 0); this.lastPlat = s.platform; p.invuln = 1.2; } else p.die({ type: 'fall' }); ctx.ui?.fade?.(0, 0.55); }
  }
  /** Can the player still get anywhere from there? A severed car counts while another vehicle is close alongside. */
  inReach(P, local) {
    if (!P?.enabled || P.object3D.visible === false) return false; if (!P.vehicle?.severed) return true; const bx = (Q, a) => [Q.position.x + Q.bounds.min.x, Q.position.x + Q.bounds.max.x, Q.position.z + Q.bounds.min.z, Q.position.z + Q.bounds.max.z][a];
    for (const Q of this.ctx.physics.platforms) { if (Q === P || !Q.enabled || Q.vehicle?.severed) continue; const gx = Math.max(0, bx(Q, 0) - bx(P, 1), bx(P, 0) - bx(Q, 1)), gz = Math.max(0, bx(Q, 2) - bx(P, 3), bx(P, 2) - bx(Q, 3)); if (Math.hypot(gx, gz) < 7.5) return true; } return false;
  }
}
