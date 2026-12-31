// The player on plating (part twelve, section 24 of docs/ARCHITECTURE.md): steel bulkheads and deckheads that are floors while their coil is on. Shared by the real player and its stand-in, so that both mean the same by it.
// How it works: everything a player does is done in a frame of their own, in which y is up. On a floor that frame is the world. On plating it is turned (`player.frame`, world from frame), so yaw and pitch, the stick, speeds and gravity mean what they always mean; only the body is moved by moveOn() below instead of physics.moveBody().
//   - A plate is stepped onto by going at it: feet on the ground or in the air, wall or deckhead, from a floor or from another plate. It is left by going at a floor, by going over its edge (onto what lies round the corner if one can stand there, else one falls), by a jump that goes too far, or because its coil lets go.
//   - Stepping from one floor to another turns the view with the body about the shortest way, so whoever walked at a wall walks on up it, at the speed they had. Falling off, and going onto a deckhead head first, keeps the eyes on what they were on and only rolls the head level: a shot that was lined up still is. Yaw and pitch belong to the new frame at once; the camera, `player.forward` and the eye come round in MAGNET.turn (a half turn takes a little longer).
//   - Walking off an edge with a live plate under it goes on down that plate; running or jumping off it does not. Brushing past a wall that is on is not going at it: that takes either a straight look at it or a moment's push.
//   - body.pos is always the feet, on whatever they stand. "Above the feet" is along player.up: heads and middles are asked with p.eyePos and p.target.aimPoint(), never by adding to y.
import { Quaternion, Vector3 } from 'three'; import { MAGNET } from '../world/layout.js';
const Y = new Vector3(0, 1, 0), SUB = 1 / 120, SKIN = 0.012;
const _a = new Vector3(), _b = new Vector3(), _n = new Vector3(), _w = new Vector3(), _c = new Vector3(), _f = new Vector3(), _q = new Quaternion(), _r = new Quaternion(), _s = new Quaternion(), _m = new Vector3(), _u = new Vector3();
/** Nothing of a plate counts further off than this many metres: whoever jumps higher is off it. */ const HIGH = 3.4;
/** Seconds between two changes of what is down, so that a corner does not flicker. */ const REST = 0.22;
/** Over an edge something may stand in the way: then so much to one side, metres. */ const ASIDE = [0, 0.35, -0.35, 0.7, -0.7];
/** How square one has to go at something to step onto it; from SQUARE on at once, below that after PRESS seconds of it. */ const AT = 0.4, SQUARE = 0.8, PRESS = 0.12;
/** Below the edge by so much one stands after going round an outside corner, and faster than that (m/s) one runs off it instead. */ const DOWNED = 0.46, RUN = 6.6;
/** Nobody comes off a plate looking steeper than this, radians: straight up a wall is straight up into the sky. */ const STEEP = 1.1;
/** Whoever steps onto a wall looks a little down along it, radians: level is straight up into the air there, and the edge they are going for would be under the picture. */ const GLANCE = -0.24;
/** A half turn takes so much longer than a quarter. */ const LONG = 1.7;

/** Deepest contact of a capsule that stands at `pos` along `up`: calls hit(platform, collider, normal (world), depth) for everything it is in. Return true from it to look again from where the body is now. */
function contacts(physics, pos, up, radius, height, hit) {
  for (const P of physics.platforms) {
    if (!P.enabled) continue; const ends = () => { _a.copy(pos).addScaledVector(up, radius).applyMatrix4(P.inv); _b.copy(pos).addScaledVector(up, Math.max(height - radius, radius)).applyMatrix4(P.inv); }; ends(); const { min, max } = P.bounds, k = radius + SKIN; if (Math.max(_a.x, _b.x) + k < min.x || Math.min(_a.x, _b.x) - k > max.x || Math.max(_a.y, _b.y) + k < min.y || Math.min(_a.y, _b.y) - k > max.y || Math.max(_a.z, _b.z) + k < min.z || Math.min(_a.z, _b.z) - k > max.z) continue;
    for (const c of P.colliders) { if (!c.enabled || !c.solid) continue; const q = c.aabb; if (Math.max(_a.x, _b.x) + k < q.min.x || Math.min(_a.x, _b.x) - k > q.max.x || Math.max(_a.y, _b.y) + k < q.min.y || Math.min(_a.y, _b.y) - k > q.max.y || Math.max(_a.z, _b.z) + k < q.min.z || Math.min(_a.z, _b.z) - k > q.max.z) continue; const pen = radius - physics._capsule(c, _a, _b, _n); if (pen <= -SKIN) continue; if (hit(P, c, _w.copy(_n).transformDirection(P.matrix), pen)) ends(); }
  }
}
/** Would a capsule that stands at `pos` along `up` be inside something by more than `slop`? */
export function blocked(physics, pos, up, radius, height, slop = 0.03) { let bad = false; contacts(physics, pos, up, radius, height, (P, c, n, pen) => { if (pen > slop) bad = true; return false; }); return bad; }
/** Move a body whose down is not the world's, by dt: body.vel is in the world, body.pos the feet. Fills grounded, groundCollider, groundNormal, walls, landSpeed and airTime like moveBody(). For things that stand still only. */
export function moveOn(physics, body, up, dt) {
  body.walls.length = 0; body.stepOffset = 0; body.landSpeed = 0; body.carryYaw = 0; body.onSalt = false; if (dt <= 0) return body; const was = body.grounded, fall = -body.vel.dot(up), steps = Math.max(1, Math.ceil(dt / SUB - 1e-6)), h = dt / steps; let ground = null, plat = null, on = false;
  for (let s = 0; s < steps; s++) {
    body.pos.addScaledVector(body.vel, h); on = false;
    for (let it = 0; it < 4; it++) {
      let any = false; contacts(physics, body.pos, up, body.radius, body.height, (P, c, n, pen) => {
        const flat = n.dot(up); if (flat > 0.65 && body.vel.dot(n) < 0.25) { on = true; ground = c; plat = P; body.groundNormal.copy(n); } if (pen <= 1e-6) return false; body.pos.addScaledVector(n, pen); any = true; const vn = body.vel.dot(n); if (vn < 0) body.vel.addScaledVector(n, -vn);
        if (flat < 0.5 && body.walls.length < 6 && !body.walls.some((w) => w.collider === c)) body.walls.push({ normal: n.clone(), collider: c, platform: P }); return true;
      }); if (!any) break;
    }
  }
  if (!on && was && body.vel.dot(up) <= 0.01) { const r = physics.raycast(_m.copy(body.pos).addScaledVector(up, 0.3), _u.copy(up).negate(), 0.3 + body.snap, { solidOnly: true, salt: false }); if (r && r.normal.dot(up) > 0.65 && r.collider) { const d = r.distance - 0.3; if (d > -0.02) { body.pos.addScaledVector(up, -d); on = true; ground = r.collider; plat = r.platform; body.groundNormal.copy(r.normal); const v = body.vel.dot(up); body.vel.addScaledVector(up, -v); } } }
  if (on) { if (!was) body.landSpeed = Math.max(0, fall); body.airTime = 0; } else body.airTime += dt; body.grounded = on; body.groundCollider = on ? ground : null; if (on) body.platform = plat; return body;
}

/**
 * Gives a player p: `plate` (the record of the plating they are on, or null), `up`, `down` (unit vectors), `frame` (world from their own frame; its y is `up`), `turning` (1 when the view has just begun to come round, 0 when it is there), `letgo` (0..1: how near the plate underfoot is to letting go by itself; 0 while nothing is known of it), and
 *   plateTick(dt, wish): call it before anything else moves the body, with the way they want to go in the world (length 0..1). True while the body is on plating: then move it in the frame (see `ride`).
 *   ride(dt, drive): one tick on plating. drive(vel) changes the speed as on a floor: vel is body.vel in the frame, y up, gravity and jump included.
 *   plateLook(q): turn a rotation given in the frame into the world's, the view coming round included. plateSwing(v): the same for an offset of the head. plateEye(v): the same for the place of the eye. into(v), out(v): a direction from the world into the frame and back.
 *   plateHolds(pos): would somebody whose feet get to pos (world) still have something under them, on this plate, the next one or round the corner?
 *   plateOff(by = 'knock', seconds = 0.6): off it, as when its coil goes, and not back onto one for so long. False if they are on none.
 *   plateDrop(): off it at once, without falling anywhere (a teleport, a mount, a reset).
 * Emits `player:plate {on, plate (id), platform (id), normal, pos, by: 'step' | 'edge' | 'off' | 'jump' | 'floor' | 'knock'}`.
 * eye(): metres from the feet to the eye just now. changed({up, plate, was, by, falls, rebase(v)}): the player module's own word for a change (sliding, mantling, ...); rebase turns a direction of the old frame into the same one of the new.
 */
export function addPlating(ctx, p, { changed = () => {}, stand = 1.8, eye = () => p.body.height - 0.14 } = {}) {
  const ph = ctx.physics, M = ph.magnet, b = p.body, emit = (e) => ctx.events.emit('player:plate', e); let rest = 0, press = 0, /** how fast they were just before whatever they went at stopped them, m/s */ pace = 0, t = 1, dur = MAGNET.turn; /** What is left of the last turn when it began, as an axis (world) and an angle: the view then, seen from the view it goes to; and how far the eye was from where it goes. */ const axis = new Vector3(0, 1, 0), shift = new Vector3(); let angle = 0;
  p.plate = null; p.up = new Vector3(0, 1, 0); p.down = new Vector3(0, -1, 0); p.frame = new Quaternion(); p.letgo = 0; const inv = new Quaternion(), now = new Quaternion(), /** The body's own turn at the last change, in the world. */ carry = new Quaternion(), old = new Quaternion();
  p.wishing = new Vector3(); const ease = () => { const k = 1 - Math.min(1, t); return k * k * (3 - 2 * k); }; Object.defineProperty(p, 'turning', { get: ease, configurable: true });
  p.into = (v) => v.applyQuaternion(inv); p.out = (v) => v.applyQuaternion(p.frame);
  p.plateLook = (q) => { q.premultiply(p.frame); if (t < 1) q.premultiply(_r.setFromAxisAngle(axis, angle * ease())); return q; };
  p.plateSwing = (v) => { v.applyQuaternion(p.frame); if (t < 1) v.applyQuaternion(_r.setFromAxisAngle(axis, angle * ease())); return v; };
  p.plateEye = (v) => (t < 1 ? v.addScaledVector(shift, ease()) : v);
  /** The view with yaw and pitch as they are, in the world. */ const view = (q) => { _s.setFromAxisAngle(Y, p.yaw); q.setFromAxisAngle(_u.set(1, 0, 0), p.pitch).premultiply(_s); return p.plateLook(q); };
  const put = (up) => { p.up.copy(up); p.down.copy(up).negate(); if (up.y > 0.999) p.frame.identity(); else if (up.y < -0.999) p.frame.setFromAxisAngle(_u.set(1, 0, 0), Math.PI); else p.frame.setFromUnitVectors(Y, up); inv.copy(p.frame).invert(); };
  /** From one down to another. The feet are moved by whoever calls this. falls: the eyes stay on what they are on. */
  const turn = (up, falls) => {
    view(now); old.copy(p.frame); const half = p.up.dot(up) < -0.999, keep = falls || half; if (keep) carry.identity(); else carry.setFromUnitVectors(p.up, up);
    /* which way over, where both are as short: to the side they are going, else to the right */ _c.set(1, 0, 0).applyQuaternion(now); const side = _c.dot(b.vel) < -0.5 ? -1 : 1;
    put(up); _q.copy(carry).multiply(now); _f.set(0, 0, -1).applyQuaternion(_q); p.into(_f); const flat = Math.hypot(_f.x, _f.z); if (flat < 0.05) { /* straight up or down: the way is where the head points */ _c.set(0, 1, 0).applyQuaternion(_q); p.into(_c).multiplyScalar(_f.y < 0 ? 1 : -1); p.yaw = Math.atan2(-_c.x, -_c.z); } else p.yaw = Math.atan2(-_f.x, -_f.z); p.pitch = Math.atan2(_f.y, flat); if (falls) p.pitch = Math.max(-STEEP, Math.min(STEEP, p.pitch)); else if (!half && Math.abs(up.y) < 0.5 && p.pitch < 0.35) p.pitch = Math.min(p.pitch, GLANCE);
    t = 1; view(_q); _f.set(0, 0, -1).applyQuaternion(_q); _r.copy(now).multiply(_q.invert()); if (_r.w < 0) _r.set(-_r.x, -_r.y, -_r.z, -_r.w);
    angle = 2 * Math.acos(Math.min(1, _r.w)); if (angle < 1e-4) { angle = 0; axis.set(0, 1, 0); } else axis.set(_r.x, _r.y, _r.z).normalize(); if (angle > 2.8 && axis.dot(_f) * side < 0) { axis.negate(); angle = 2 * Math.PI - angle; }
    dur = MAGNET.turn * Math.min(LONG, Math.max(1, angle / (Math.PI / 2))); t = 0; rest = REST; press = 0;
  };
  const rebase = (v) => { v.applyQuaternion(old).applyQuaternion(carry); p.into(v).setY(0); return v.lengthSq() > 1e-6 ? v.normalize() : v.set(0, 0, -1); };
  const say = (on, q, by) => emit({ on, plate: q.plating, platform: q.platform.id, normal: q.normal.clone(), pos: b.pos.clone(), by });
  const eye2 = new Vector3(), _w2 = new Vector3(), _z = new Vector3(), go = (feet, up, plate, by, falls = false) => { const was = p.plate, from = eye2.copy(b.pos).addScaledVector(p.up, eye()); p.plateEye(from); turn(up, falls); b.pos.copy(feet); b.vel.applyQuaternion(carry); shift.copy(from).sub(_m.copy(b.pos).addScaledVector(p.up, eye())); p.plate = plate; p.letgo = 0; if (plate) { b.platform = plate.platform; b.belt = null; b.push?.set(0, 0, 0); } changed({ up, plate, was, by, falls, rebase }); if (was && was !== plate) say(false, was, by); if (plate && was !== plate) say(true, plate, by); };
  /** They stand on it from now on: whatever speed they had towards it or away from it is spent. */ const planted = (P) => { b.vel.addScaledVector(p.up, -b.vel.dot(p.up)); b.grounded = true; b.platform = P; b.airTime = 0; };
  /** And they go on as fast as they came, the way they were going. dir: in the world, before the turn. */ const onward = (dir) => { if (dir.lengthSq() < 0.01) return; _c.copy(dir).normalize().applyQuaternion(carry); _c.addScaledVector(p.up, -_c.dot(p.up)); const k = pace * _c.length() - b.vel.dot(_c.normalize()); if (k > 0) b.vel.addScaledVector(_c, k); };
  /** A plate that is on and that one goes at: against a wall of it with the feet or in the air, or with the head under it. */
  const next = (wish, dt) => {
    if (rest > 0) return false; let near = false; for (const coil of M.lit) for (const q of coil.plating) {
      if (q === p.plate || !q.platform.enabled) continue; const n = q.normal, lean = n.dot(p.up); if (lean > 0.5) continue; const over = lean < -0.5; _m.copy(b.pos).addScaledVector(p.up, over ? b.height : b.height / 2); if (!M.over(q, _m, 0.02)) continue; const off = M._off(q, _m); if (off < -0.05 || off > (over ? 0.12 : b.radius + 0.1)) continue; const at = -wish.dot(n);
      if (over) { if (b.grounded || b.vel.dot(p.up) < -0.5) continue; } else { if (at < AT && !(!b.grounded && wish.lengthSq() < 0.01 && b.vel.dot(n) < -2)) continue; if (b.grounded && at < SQUARE) { near = true; if (press + dt < PRESS) continue; } }
      /* the middle of the body against it, or a little higher or lower where something is in the way */ let ok = false; const feet = _w2; for (const s of over ? [0] : ASIDE) { feet.copy(_m).addScaledVector(n, -off + 0.004).addScaledVector(p.up, s); if ((ok = M.over(q, feet, 0.02) && !blocked(ph, feet, n, b.radius, b.height))) break; } if (!ok) continue; if (over) b.vel.addScaledVector(p.up, -b.vel.dot(p.up)); go(feet, n, q, 'step'); planted(q.platform); if (!over) onward(wish); return true;
    } press = near ? press + dt : 0; return false;
  };
  /** Back to the world's own down. The middle of the body stays where it is, but for what is in the way: a floor or a deckhead that is nearer than half of it, and whatever stands beside it. */
  const fall = (by) => {
    const q = p.plate; if (!q) return; _z.copy(b.pos).addScaledVector(p.up, b.height / 2); const low = ph.raycast(_z, _u.set(0, -1, 0), 1.9, { solidOnly: true, salt: false }), high = ph.raycast(_z, _u.set(0, 1, 0), 1.9, { solidOnly: true, salt: false }), y0 = low ? low.point.y + 0.01 : -Infinity, y1 = high ? high.point.y - 0.01 : Infinity; if (y1 - y0 < b.height) b.height = Math.max(2 * b.radius, Math.min(b.height, 0.95));
    const feet = _w2.copy(_z); feet.y = Math.max(y0, Math.min(_z.y - b.height / 2, y1 - b.height)); for (let i = 0; i < 6; i++) { let any = false; contacts(ph, feet, Y, b.radius, b.height, (P, c, n, pen) => { if (pen < 1e-4) return false; feet.addScaledVector(n, pen + 1e-4); any = true; return true; }); if (!any) break; }
    go(feet, Y, null, by, true); b.grounded = false; b.platform = null; b.airTime = 0;
  };
  /** Over an edge, with the feet at `at`, off something whose normal is n: what is there round the corner? Another plate that is on, or a floor. {feet, up, plate, P} or null. */
  const round = (at, n, q = null) => {
    for (const c of M.lit) for (const k of c.plating) { if (k === q || !k.platform.enabled || Math.abs(k.normal.dot(n)) > 0.1 || k.normal.y < -0.5) continue; const off = M._off(k, at); if (off < -0.1 || off > 0.7) continue; _z.copy(at).addScaledVector(k.normal, 0.004 - off).addScaledVector(n, -DOWNED - Math.max(0, q ? M._off(q, at) : 0)); if (!M.over(k, _z, 0.02) || blocked(ph, _z, k.normal, b.radius, b.height)) continue; return Object.assign(_corner, { up: k.normal, plate: k, P: k.platform }); }
    if (Math.abs(n.y) > 0.5) return null; _m.copy(at).addScaledVector(n, -0.42); _m.y += 1.15; const h = ph.raycast(_m, _u.set(0, -1, 0), 1.7, { solidOnly: true, salt: false }); if (!h || h.normal.y < 0.8 || !h.platform) return null; _f.crossVectors(n, Y); for (const s of ASIDE) { _z.copy(h.point).addScaledVector(_f, s); _z.y += 0.01; if (!blocked(ph, _z, Y, b.radius, stand)) return Object.assign(_corner, { up: Y, plate: null, P: h.platform }); } return null;
  }, _corner = { feet: _z, up: Y, plate: null, P: null };
  const over = () => { const n = _w.copy(p.up).clone(), c = round(b.pos, n, p.plate); if (!c) return false; _w2.copy(c.feet); go(_w2, c.up, c.plate, 'edge'); planted(c.P); /* well onto it, however slowly they went over */ const k = b.vel.dot(n); if (k > -2.4) b.vel.addScaledVector(n, -2.4 - k); return true; };
  const alike = (q, at) => { for (const c of M.lit) for (const k of c.plating) if (k !== q && k.normal.dot(q.normal) > 0.99 && M.over(k, at) && Math.abs(M._off(k, at)) < HIGH) return k; return null; };
  p.plateHolds = (at) => { const q = p.plate; return !q || M.over(q, at) || !!alike(q, at) || !!round(at, p.up, q); };

  /** Is it about to let go? By itself when its coil has run long enough, or because somebody has said so. */ let told = 0; ctx.events.on('lift:plating', (e) => { if (e.stage === 'warn' && p.plate?.plating === e.plating) told = e.time ?? 1; });
  const ending = (q, dt) => { const c = ctx.convoyArt?.coils?.get?.(q.platform.id, q.coil.coil), left = c?.state === 'on' && c.t > 0 ? c.t : Infinity; let k = Math.max(0, 1 - left / MAGNET.blink); if (told > 0) { told -= dt; k = Math.max(k, Math.min(1, 1 - told)); } p.letgo = Math.min(1, k); };

  p.plateTick = (dt, wish) => {
    p.wishing.copy(wish); rest -= dt; pace = Math.max(b.vel.length(), pace - 50 * dt); if (t < 1) t = Math.min(1, t + dt / dur); if (!M) return false; const q = p.plate; if (!q) {
      told = 0; if (!M.any || !p.alive || p.mounted || p.mantling || ctx.game.cinematic) return false; if (next(wish, dt)) return true;
      /* walked over an edge a moment ago, with a live plate under it */ if (rest > 0 || b.grounded || b.airTime > 0.15 || b.vel.y > 0.3 || Math.hypot(b.vel.x, b.vel.z) > RUN) return false; const c = round(b.pos, Y); if (!c?.plate || wish.dot(c.up) < AT) return false; _w2.copy(c.feet); go(_w2, c.up, c.plate, 'edge'); planted(c.P); return true;
    }
    if (!q.on || !q.platform.enabled) { fall('off'); return false; } if (p.alive) next(wish, dt); ending(p.plate, dt); return true;
  };
  p.ride = (dt, drive) => {
    const v = b.vel, was = b.grounded; p.into(v); drive(v, dt); p.out(v); moveOn(ph, b, p.up, dt); const q = p.plate;
    if (!M.over(q, b.pos)) {
      const other = alike(q, b.pos); if (other) { p.plate = other; say(false, q, 'step'); say(true, other, 'step'); return was; }
      if (b.grounded || was || M._off(q, b.pos) < 0.4) { if (!over()) fall('edge'); return was; } if (!M.over(q, b.pos, 0.3)) { if (!over()) fall('jump'); return was; }
    } else if (!b.grounded && M._off(q, b.pos) > HIGH) { fall('jump'); return was; }
    /* at a floor: down again */ for (const w of b.walls) if (w.normal.y > 0.8 && p.wishing.dot(w.normal) < -AT && rest <= 0) { _w2.copy(b.pos).addScaledVector(p.up, b.height / 2); const h = ph.raycast(_w2, _u.set(0, -1, 0), 3, { solidOnly: true, salt: false }); if (!h) break; _w2.copy(h.point); _w2.y += 0.01; _w2.addScaledVector(q.normal, Math.max(0, b.radius + 0.02 - M._off(q, _w2))); if (blocked(ph, _w2, Y, b.radius, stand)) break; go(_w2, Y, null, 'floor'); planted(w.platform); onward(p.wishing); break; }
    return was;
  };
  p.plateOff = (by = 'knock', seconds = 0.6) => { if (!p.plate) return false; fall(by); rest = Math.max(rest, seconds); return true; };
  p.plateDrop = () => { const q = p.plate; p.plate = null; put(Y); t = 1; rest = press = pace = told = p.letgo = 0; if (q) { carry.identity(); old.identity(); changed({ up: Y, plate: null, was: q, by: 'drop', falls: true, rebase }); say(false, q, 'off'); } };
  return p;
}
