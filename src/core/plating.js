// The player on plating (part twelve, section 24 of docs/ARCHITECTURE.md): steel bulkheads and deckheads that are floors while their coil is on. Shared by the real player and its stand-in, so that both mean the same by it.
// How it works: everything a player does is done in a frame of their own, in which y is up. On a floor that frame is the world. On plating it is turned (`player.frame`, world from frame), so yaw and pitch, the stick, speeds and gravity mean what they always mean; only the body is moved by moveOn() below instead of physics.moveBody().
//   - A plate is stepped onto by going at it: feet on the ground or in the air, wall or deckhead, from a floor or from another plate. It is left by going at a floor, by going over its edge (onto what lies round the corner if one can stand there, else one falls), by a jump that goes too far, or because its coil lets go.
//   - A change turns the view with the body about the shortest way, so whoever walked at a wall walks on up it. Yaw and pitch belong to the new frame at once; the camera, `player.forward` and the eye come round in MAGNET.turn.
//   - body.pos is always the feet, on whatever they stand. "Above the feet" is along player.up: heads and middles are asked with p.eyePos and p.target.aimPoint(), never by adding to y.
import { Quaternion, Vector3 } from 'three'; import { MAGNET } from '../world/layout.js';
const Y = new Vector3(0, 1, 0), SUB = 1 / 120, SKIN = 0.012, STILL = new Quaternion();
const _a = new Vector3(), _b = new Vector3(), _n = new Vector3(), _w = new Vector3(), _c = new Vector3(), _f = new Vector3(), _q = new Quaternion(), _r = new Quaternion(), _s = new Quaternion(), _m = new Vector3(), _u = new Vector3();
/** Nothing of a plate counts further off than this many metres: whoever jumps higher is off it. */ const HIGH = 3.4;
/** Seconds between two changes of what is down, so that a corner does not flicker. */ const REST = 0.22;
/** Over an edge something may stand in the way: then so much to one side, metres. */ const ASIDE = [0, 0.35, -0.35, 0.7, -0.7];
/** How square one has to go at something to step onto it. */ const AT = 0.4;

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
 * Gives a player p: `plate` (the record of the plating they are on, or null), `up`, `down` (unit vectors), `frame` (world from their own frame; its y is `up`), `turning` (1 when the view has just begun to come round, 0 when it is there), and
 *   plateTick(dt, wish): call it before anything else moves the body, with the way they want to go in the world (length 0..1). True while the body is on plating: then move it in the frame (see `ride`).
 *   ride(dt, drive): one tick on plating. drive(vel) changes the speed as on a floor: vel is body.vel in the frame, y up, gravity and jump included.
 *   plateLook(q): turn a rotation given in the frame into the world's, the view coming round included. plateEye(v): the same for the place of the eye. into(v), out(v): a direction from the world into the frame and back.
 *   plateDrop(): off it at once, without falling anywhere (a teleport, a mount, a reset).
 * Emits `player:plate {on, plate (id), platform (id), normal, pos, by: 'step' | 'edge' | 'off' | 'jump' | 'floor'}`. on({up}): the player module's own word for a change (sliding, mantling, ...).
 */
export function addPlating(ctx, p, { changed = () => {}, stand = 1.8 } = {}) {
  const ph = ctx.physics, M = ph.magnet, b = p.body, emit = (e) => ctx.events.emit('player:plate', e); let rest = 0, t = 1; /** What is left of the last turn when it began: the view then, seen from the view it goes to; and how far the eye was from where it goes. */ const residue = new Quaternion(), shift = new Vector3();
  p.plate = null; p.up = new Vector3(0, 1, 0); p.down = new Vector3(0, -1, 0); p.frame = new Quaternion(); const inv = new Quaternion(), now = new Quaternion();
  p.wishing = new Vector3(); const ease = () => { const k = 1 - Math.min(1, t); return k * k * (3 - 2 * k); }; Object.defineProperty(p, 'turning', { get: ease, configurable: true });
  p.into = (v) => v.applyQuaternion(inv); p.out = (v) => v.applyQuaternion(p.frame);
  p.plateLook = (q) => { q.premultiply(p.frame); if (t < 1) q.premultiply(_r.copy(STILL).slerp(residue, ease())); return q; };
  p.plateEye = (v) => (t < 1 ? v.addScaledVector(shift, ease()) : v);
  /** The view with yaw and pitch as they are, in the world. */ const view = (q) => { _s.setFromAxisAngle(Y, p.yaw); q.setFromAxisAngle(_u.set(1, 0, 0), p.pitch).premultiply(_s); return p.plateLook(q); };
  const put = (up) => { p.up.copy(up); p.down.copy(up).negate(); if (up.y > 0.999) p.frame.identity(); else if (up.y < -0.999) p.frame.setFromAxisAngle(_u.set(1, 0, 0), Math.PI); else p.frame.setFromUnitVectors(Y, up); inv.copy(p.frame).invert(); };
  /** From one down to another. The feet are moved by whoever calls this. */
  const turn = (up) => {
    view(now); const d = p.up.dot(up); if (d < -0.999) { _f.set(0, 0, -1).applyQuaternion(now).addScaledVector(p.up, -_f.dot(p.up)); if (_f.lengthSq() < 1e-4) _f.set(1, 0, 0).applyQuaternion(now); _q.setFromAxisAngle(_f.normalize(), Math.PI); } /* over on one side: whoever looks ahead goes on looking there */ else _q.setFromUnitVectors(p.up, up);
    put(up); _r.copy(_q).multiply(now); _f.set(0, 0, -1).applyQuaternion(_r); p.into(_f); const flat = Math.hypot(_f.x, _f.z); if (flat < 0.05) { /* straight up or down: the way is where the head points */ _c.set(0, 1, 0).applyQuaternion(_r); p.into(_c).multiplyScalar(_f.y < 0 ? 1 : -1); p.yaw = Math.atan2(-_c.x, -_c.z); } else p.yaw = Math.atan2(-_f.x, -_f.z); p.pitch = Math.atan2(_f.y, flat);
    t = 1; view(_r); residue.copy(now).multiply(_r.invert()); if (residue.w < 0) residue.set(-residue.x, -residue.y, -residue.z, -residue.w); t = 0; rest = REST;
  };
  const say = (on, q, by) => emit({ on, plate: q.plating, platform: q.platform.id, normal: q.normal.clone(), pos: b.pos.clone(), by });
  const eye2 = new Vector3(), _w2 = new Vector3(), go = (feet, up, plate, by) => { const was = p.plate, old = eye2.copy(b.pos).addScaledVector(p.up, b.height - 0.14); p.plateEye(old); turn(up); b.pos.copy(feet); shift.copy(old).sub(_m.copy(b.pos).addScaledVector(p.up, b.height - 0.14)); p.plate = plate; if (plate) { b.platform = plate.platform; b.belt = null; b.push?.set(0, 0, 0); } changed({ up, plate, was, by }); if (was && was !== plate) say(false, was, by); if (plate && was !== plate) say(true, plate, by); };
  /** A plate that is on and that one goes at: against a wall of it with the feet or in the air, or with the head under it. */
  const next = (wish) => {
    if (rest > 0) return false; for (const coil of M.lit) for (const q of coil.plating) {
      if (q === p.plate || !q.platform.enabled) continue; const n = q.normal, lean = n.dot(p.up); if (lean > 0.5) continue; _m.copy(b.pos).addScaledVector(p.up, lean < -0.5 ? b.height : b.height / 2); if (!M.over(q, _m, 0.02)) continue; const off = M._off(q, _m); if (off < -0.05 || off > (lean < -0.5 ? 0.12 : b.radius + 0.1)) continue; if (lean < -0.5 ? b.grounded || b.vel.dot(p.up) < -0.5 : wish.dot(n) > -AT && !(!b.grounded && wish.lengthSq() < 0.01 && b.vel.dot(n) < -2)) continue;
      const feet = _w2.copy(_m).addScaledVector(n, -off + 0.004); if (blocked(ph, feet, n, b.radius, b.height)) continue; b.vel.addScaledVector(n, -b.vel.dot(n)); go(feet, n, q, 'step'); b.grounded = true; b.airTime = 0; return true;
    } return false;
  };
  /** Back to the world's own down. The middle of the body stays where it is, but for what is in the way. */
  const fall = (by) => { const q = p.plate; if (!q) return; _w2.copy(b.pos).addScaledVector(p.up, b.height / 2).addScaledVector(Y, -b.height / 2); go(_w2, Y, null, by); b.grounded = false; b.platform = null; b.airTime = 0; };
  /** Over the edge of a plate: is there a floor (or another plate) round the corner that one can stand on? */
  const over = () => { const q = p.plate, n = q.normal; if (Math.abs(n.y) > 0.5) return false; _m.copy(b.pos).addScaledVector(n, -0.42); _m.y += 1.15; const h = ph.raycast(_m, _u.set(0, -1, 0), 1.7, { solidOnly: true, salt: false }); if (!h || h.normal.y < 0.8 || !h.platform) return false; _f.crossVectors(n, Y); let ok = false; for (const s of ASIDE) { _w2.copy(h.point).addScaledVector(_f, s); _w2.y += 0.01; if ((ok = !blocked(ph, _w2, Y, b.radius, stand))) break; } if (!ok) return false; const k = Math.max(2.4, b.vel.length() * 0.7); go(_w2, Y, null, 'edge'); b.vel.copy(n).multiplyScalar(-k); b.grounded = true; b.platform = h.platform; return true; };

  p.plateTick = (dt, wish) => {
    p.wishing.copy(wish); rest -= dt; if (t < 1) t = Math.min(1, t + dt / MAGNET.turn); if (!M) return false; const q = p.plate; if (!q) { if (!M.any || !p.alive || p.mounted || p.mantling || ctx.game.cinematic) return false; return next(wish); }
    if (!q.on || !q.platform.enabled) { fall('off'); return false; } if (p.alive) next(wish); return !!p.plate;
  };
  p.ride = (dt, drive) => {
    const v = b.vel, was = b.grounded; p.into(v); drive(v, dt); p.out(v); moveOn(ph, b, p.up, dt); const q = p.plate;
    if (!M.over(q, b.pos)) {
      let other = null; for (const c of M.lit) for (const k of c.plating) if (k !== q && k.normal.dot(q.normal) > 0.99 && M.over(k, b.pos) && Math.abs(M._off(k, b.pos)) < HIGH) other = k; if (other) { const on = b.grounded; go(b.pos.clone(), other.normal, other, 'step'); t = 1; b.grounded = on; return was; }
      if (b.grounded || was || M._off(q, b.pos) < 0.4) { if (!over()) fall('edge'); return was; } if (!M.over(q, b.pos, 0.3)) { if (!over()) fall('jump'); return was; }
    } else if (!b.grounded && M._off(q, b.pos) > HIGH) { fall('jump'); return was; }
    /* at a floor: down again */ for (const w of b.walls) if (w.normal.y > 0.8 && p.wishing.dot(w.normal) < -AT && rest <= 0) { _w2.copy(b.pos).addScaledVector(p.up, b.height / 2); const h = ph.raycast(_w2, _u.set(0, -1, 0), 3, { solidOnly: true, salt: false }); if (!h) break; _w2.copy(h.point); _w2.y += 0.01; _w2.addScaledVector(q.normal, Math.max(0, b.radius + 0.02 - M._off(q, _w2))); if (blocked(ph, _w2, Y, b.radius, stand)) break; go(_w2, Y, null, 'floor'); b.grounded = true; b.platform = w.platform; b.vel.y = 0; break; }
    return was;
  };
  p.plateDrop = () => { const q = p.plate; p.plate = null; put(Y); t = 1; rest = 0; if (q) { changed({ up: Y, plate: null, was: q, by: 'drop' }); say(false, q, 'off'); } };
  return p;
}
