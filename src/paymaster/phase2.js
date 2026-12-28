// Phase 2, "Deductions": it climbs an arcade, tears line e down, goes over to the other roof and works along it: it takes buckets off line f and throws them, fires down, and linemen come in along the line.
// The four knees are armoured except for four seconds after it has reached for the cable or thrown, or for good once a load of salt has cracked one. Line f passes right beside that roof.
import { Vector3 } from 'three';
import { clamp, ease, lerp } from '../core/math.js';
import { EAVES, FLOOR, INK, ROOF } from './arena.js';
import { charge, climb, lane, leap, notice, prowl, stamp, strafe } from './attacks.js';

const _v = new Vector3(), _w = new Vector3();
/** Seconds the knees lie open. */ const OPEN = 4; /** Where line f runs beside the right roof. */ const POST = 'roof_r2', CABLE_X = 13.9;

export function* phase2(b, fresh) {
  const { walker: W } = b; b.setPhase(2); b.targetParts = b.kneesLeft(); if (!fresh) { b.stagger(true, 'seals'); yield 1.6; b.stagger(false); }
  const main = b.script.run(deductions(b)), aid = b.script.run(clerk(b)); try { while (b.kneesLeft().length) { b.shock = false; yield () => b.shock || !b.kneesLeft().length; if (b.shock && !b.climbing && b.kneesLeft().length) { b.stagger(true, 'salt'); b.rig.lift.kick(-5); b.rig.roll.kick(b.ctx.rng.sign()); b.glow.lampT = 0.4; yield 1.4; b.glow.lampT = 1; b.stagger(false); } } yield () => !b.climbing; } finally { main.stop(); aid.stop(); b.busy = false; }
  // The last knee: it cannot hold itself up there.
  b.targetParts = []; if (W.tier === 'roof') { yield* walkTo(b, W.pos.x < 0 ? (W.pos.z > 0 ? 'roof_l3' : 'roof_l4') : W.pos.z < 6 ? 'roof_r3' : 'roof_r4', 5.5); yield* leap(b, { fall: true }); } else { b.stagger(true, 'fall'); b.rig.lift.kick(-9); b.sound('paymaster_fall', { pos: b.center, volume: 1 }); yield 0.6; } b.stagger(true, 'fall'); // stays down: phase 3 takes it from here
}
/** Go to a node of this tier and wait until it is there. */
export function* walkTo(b, name, max = null) { const W = b.walker, seat = W.max; if (max) W.max = max; b.own = true; try { yield () => !b.stand && !b.staggered; W.go(name); let t = 0; while (W.at?.name !== name || !W.still) { t += yield; if (b.staggered) { W.stop(); continue; } if (W.still) W.go(name); if (t > 40) break; } } finally { W.max = seat; b.own = false; } }
/** Walk somewhere and fire on the way. */
function* march(b, name, max) { const guns = b.script.run((function* () { for (;;) { yield b.gap(0.9); if (b.staggered || b.climbing || !b.alive) continue; yield* strafe(b, { guns: b.sees() ? 2 : 1 }); } })()); try { yield* walkTo(b, name, max); } finally { guns.stop(); } }

function* deductions(b) {
  const { walker: W, rig } = b, R = b.ctx.convoyArt?.ropeway, line = R?.lines?.find?.((l) => l.platform === 'square' && l.id === 'e'); b.pace(2.6);
  if (line?.state !== 'down') { // up on the left first, for line e
    const step = W.pos.x > 0 && W.pos.z < 0 ? 'step_2' : 'step_1'; if (W.tier === 'floor') { yield* march(b, step, 3.6); yield () => !b.staggered; yield* climb(b); } if (rig.pos.x < 0) { yield* march(b, 'roof_l2', 3.4); yield* tear(b); yield* rest(b, OPEN); yield* walkTo(b, 'roof_l3', 3.2); yield () => !b.staggered; yield* leap(b); }
  }
  if (W.tier === 'floor') { yield* march(b, 'step_4', 4); yield () => !b.staggered; yield* climb(b); }
  for (let i = 0; ; i++) {
    yield* march(b, POST, 3.2); yield () => !b.staggered; yield* toss(b); yield* rest(b, OPEN); if (b.temper > 0) { yield* toss(b); yield* rest(b, OPEN); }
    // Along the roof and back, with whatever suits.
    const walk = b.script.run(prowl(b, { only: ['roof_r1', 'roof_r2', 'roof_r3', 'roof_r4'], near: 14 })); try { for (let n = 0; n < 2; n++) { yield b.gap(0.8); yield () => !b.staggered; yield* above(b); } } finally { walk.stop(); b.stand = false; }
  }
}
function* above(b) { const w = b.arena.where(), run = lane(b); if (run && w.startsWith('roof')) yield* charge(b, { run }); else if (w.startsWith('under') && w.endsWith(b.rig.pos.x < 0 ? 'l' : 'r')) yield* stamp(b, { how: 'plaster' }); else yield* strafe(b, { guns: 2 }); }
/** Off balance after a reach: all knees show. It shuffles off along the roof, turned half aside, so that more than two can be seen. */
function* rest(b, s) {
  const W = b.walker, sx = Math.sign(b.rig.pos.x), yaw = (sx * Math.PI) / 2 + 0.55 * b.ctx.rng.sign(), seat = W.max, T = s / Math.min(1, b.ctx.difficulty.tempo); b.openKnees(s); b.own = true; b.face = () => yaw; W.max = 1.3; W.go(sx < 0 ? 'roof_l3' : 'roof_r3');
  try { for (let t = 0; t < T; ) { t += yield; if (!b.kneesLeft().length) return; } } finally { W.max = seat; b.own = false; b.face = null; W.stop(); }
}
function* clerk(b) { yield b.gap(16); for (let i = 0; ; i++) { yield () => !b.stand && !b.staggered && !b.climbing; yield* notice(b, { line: null, call: b.count('lineman') + b.count('drudge') < 2 ? 'lineman' : null }); yield b.gap(20); } }

/** Both forelegs up at line e, a pull, and the cable parts at the pylon: every bucket on it comes down on a marked circle. */
export function* tear(b) {
  const { rig, arena: A, ctx } = b, s = Math.sign(rig.pos.x), yaw = (s * Math.PI) / 2, R = ctx.convoyArt?.ropeway, T = b.windup(1.7), z = rig.pos.z, L = R?.lines?.find?.((l) => l.platform === 'square' && l.id === 'e'), to = new Vector3(s * CABLE_X, 9, z); if (L?.at) A.G.toLocal(L.at(L.nearest(b.pos)), to); b.stand = true; b.face = () => yaw; b.turn = 3; const fs = [rig.foot('fl'), rig.foot('fr')];
  try {
    b.tell('swat', 'telegraph', T, A.world(to.x, to.y, to.z), { line: 'e' }); const from = fs.map((f) => { f.own = true; f.hand = f.p.clone(); return f.p.clone(); }); rig.pitch.target = 0.3; rig.lift.target = 0.6;
    for (let t = 0; t < T; ) { t += yield; const u = ease.inOutQuad(Math.min(1, t / (T * 0.6))), pull = t > T * 0.7 ? Math.sin((t - T * 0.7) * 26) * 0.16 : 0; fs.forEach((f, i) => { f.hand.lerpVectors(from[i], _v.set(to.x, to.y - 0.1 + pull, to.z + (i ? -0.8 : 0.8) * s), u); }); }
    b.tell('swat', 'start', 0.4, A.world(to.x, to.y, to.z), { line: 'e' }); R?.cut?.('square', 'e', 3); rig.pitch.target = -0.1; rig.pitch.kick(-2); ctx.cameraRig.shake(0.5, { pos: b.center, radius: 60 }); fs.forEach((f, i) => f.hand.set(to.x + s * 2.2, ROOF + 0.4, to.z + (i ? -2 : 2) * s)); yield 0.3;
  } finally { b.stand = false; b.face = b.turn = null; rig.pitch.target = 0; rig.lift.target = 0; for (const f of fs) { f.hand = null; f.own = false; } b.tell('swat', 'end', 0, null, { line: 'e' }); }
}

/** It waits for the next full bucket on line f, lifts it off the cable and throws it. The circle follows the player until just before it lets go. */
export function* toss(b, { bucket = null } = {}) {
  const { rig, arena: A, ctx, tub } = b, s = Math.sign(rig.pos.x), yaw = (s * Math.PI) / 2, R = ctx.convoyArt?.ropeway; b.stand = true; b.face = () => yaw; b.turn = 3; let f = rig.foot('fr'), mark = null, q = bucket; const z = rig.pos.z, l = new Vector3(), coming = () => R?.buckets?.find?.((k) => { if (k.platform !== 'square' || k.line?.id !== 'f' || !k.full || k.state !== 'riding') return false; A.G.toLocal(k.pos, l); return l.x > 12 && l.z > z - 6 && l.z < z + 1; });
  try {
    b.tell('throw', 'telegraph', 1, A.world(s * CABLE_X, 8, z)); rig.pitch.target = 0.1; const from = f.p.clone(); f.own = true; f.hand = f.p.clone(); const ready = _w.set(s * 15, ROOF + 2.2, z).clone(); let t = 0;
    while (!q && t < 5.4) { t += yield; f.hand.lerpVectors(from, ready, ease.outQuad(Math.min(1, t / 0.7))); q = coming(); }
    if (q) { const near = f.hand.clone(); for (let u = 0; u < 0.45; ) { u += yield; A.G.toLocal(q.pos, l); l.y -= 2.5; f.hand.lerpVectors(near, l, ease.inOutQuad(Math.min(1, u / 0.45))); if (!q.full) break; } }
    if (q && (!q.full || q.state !== 'riding')) { yield 0.5; return; } // the player was quicker: that load has gone down beside its knees
    if (q) { b.mine.add(q); if (R.take) R.take(q); else R.release?.(q, 'paymaster'); } tub.hold(f.hand); b.fx('sparks', { pos: A.world(f.hand.x, f.hand.y + 0.4, f.hand.z), scale: 1.6 });
    // Back over the shoulder.
    const T = b.windup(1.25), grab = f.hand.clone(), top = rig.spot(0.9, -0.9, new Vector3()).setY(rig.pos.y + 7.4), P = new Vector3(), pick = () => { const p = A.player(), v = A.velocity(_v); P.set(clamp(p.x + v.x * 0.35, -21, 21), A.ground(), clamp(p.z + v.z * 0.35, -36, 37)); }; pick(); mark = A.circle(P.x, P.y + 0.03, P.z, 2.6, T + 0.8, { color: INK }); rig.pitch.target = 0.26; b.face = () => Math.atan2(-(P.x - rig.pos.x), -(P.z - rig.pos.z)); b.tell('throw', 'telegraph', T + 0.8, A.world(P.x, P.y, P.z));
    for (t = 0; t < T; ) { t += yield; if (t < T - 0.4) { pick(); mark?.set?.({ pos: A.world(P.x, P.y + 0.03, P.z) }); } f.hand.lerpVectors(grab, top, ease.inOutQuad(Math.min(1, t / (T * 0.7)))); tub.hold(_v.copy(f.p).setY(f.p.y + 0.8), -0.3 * (t / T)); }
    b.tell('throw', 'start', 0.8, A.world(P.x, P.y, P.z)); const a = new Vector3().copy(f.p).setY(f.p.y + 0.8), F = rig.spot(0.6, -4, new Vector3()); f.hand.set(F.x, rig.pos.y + 4, F.z); rig.pitch.target = -0.16; rig.pitch.kick(-2.6); rig.lift.kick(-1); b.openKnees(0.9);
    for (t = 0; t < 0.8; ) { t += yield; const u = Math.min(1, t / 0.8); _v.lerpVectors(a, P, u); _v.y = lerp(a.y, P.y + 0.6, u) + 9 * u * (1 - u) * 0.62; tub.hold(_v, u * 7); if (t > 0.3) f.hand = null; }
    A.drop(mark); mark = null; tub.free(); const at = A.world(P.x, P.y, P.z), p = A.player(), d = Math.hypot(p.x - P.x, p.z - P.z), near = d < 2.6 && Math.abs(p.y - P.y) < 1.8; b.tell('throw', 'end', 0, at); b.fx('bucket_crash', { pos: at, scale: 1, platform: A.G }); b.fx('debris_metal', { pos: at, scale: 1.8 }); ctx.cameraRig.shake(0.45, { pos: at, radius: 26 });
    if (R?.dump) { R.dump('square', at, { by: 'paymaster' }); } else if (near) A.strike(32, { dir: _w.set(p.x - P.x, 0.2, p.z - P.z), weapon: 'salt', push: new Vector3(p.x - P.x, 0, p.z - P.z).normalize().multiplyScalar(6).setY(4) });
  } finally { A.drop(mark); tub.free(); b.stand = false; b.face = b.turn = null; f.hand = null; f.own = false; rig.pitch.target = 0; rig.lift.target = 0; }
}
export { EAVES, FLOOR };
