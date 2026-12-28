// The two hands: the pen draws a line across a level, the press comes down on a marked circle, and either reaches into a hoistway after whoever rides there. After each blow the tool sticks for a moment.
import { Vector3 } from 'three';
import { clamp, damp, ease, lerp } from '../core/math.js';
import { BOXZ, CEIL, DAIS, FLOOR, G1, GAL, HOIST } from './arena.js';
import { canisters } from './phase1.js';
import { reachAt } from './rig.js';

const _v = new Vector3(), _w = new Vector3(), UP = new Vector3(0, 1, 0);
/** Radius of the press's mark; the width of the pen's line and how high its wave stands; seconds a hand sticks in the floor. */ export const DIE = 2.6, LINE = { w: 2.4, h: 0.55 }, STUCK = 4;

/** Can this hand get at a place? */
export const inReach = (b, k, x, y) => { const h = b.rig.hands[k]; return !h.dead && Math.abs(x - h.x) < reachAt(k, y); };
/** Send a hand somewhere quickly. */ const send = (h, x, y, z, max = 15) => { h.goal.set(x, y, z); h.max = max; };

/** The pen takes the minutes: it scribbles on the end of the table while there is nothing else for it to do. */
export function* scribble(b) {
  const h = b.rig.hands.pen; try {
    for (;;) {
      h.max = 5; h.goal.set(-1.9, DAIS + 0.7, -14.8); h.yawT = -0.5; yield 1.6;
      for (let i = 0; i < 3; i++) { for (let t = 0; t < 2.2; ) { t += yield; h.max = 8; h.goal.set(-1.9 + 3.6 * (t / 2.2), DAIS + 0.04 + Math.abs(Math.sin(t * 13)) * 0.05, -14.8 + 0.5 * i + Math.sin(t * 17) * 0.16); } h.goal.set(-1.9, DAIS + 0.7, -14.4 + 0.5 * i); yield 0.7; }
      h.goal.set(-3.5, 5.2, -14); yield 2.5;
    }
  } finally { h.home(); }
}

/** A hand has struck and is stuck: its housings lie open for a while. Returns when it has worked itself loose. */
export function* stick(b, k, seconds = STUCK) { const h = b.rig.hands[k], T = b.openHand(k, seconds); for (let t = 0; t < T && !h.dead; ) { t += yield; h.shake = t > T - 1 ? 1.6 : 0.35; } }

/** The seal press: it follows the player, stops, and comes down on the marked circle. */
export function* press(b, { x, z, stuck = b.phase === 2 ? STUCK : 1 } = {}) {
  const { rig, arena: A, ctx } = b, h = rig.hands.press, q = A.player(), y0 = A.footing(); if (h.dead || (x === undefined && (A.riding() || !inReach(b, 'press', q.x, y0) || q.z < -29 || A.room(q.x, y0, q.z) < 3))) { yield* canisters(b, { count: 3 }); return; } let mark = null, X = 0, Y = 0, Z = 0;
  const pick = () => { const l = A.player(), v = ctx.player.body.vel, f = reachAt('press', y0); X = clamp(A.clampX(x ?? l.x + v.x * 0.25), h.x - f, h.x + f); Z = clamp(z ?? l.z + v.z * 0.25, -28.5, 36.4); Y = A.ground(X, Z, x === undefined ? Math.max(l.y, FLOOR) : FLOOR + 1.5); }, up = () => Math.min(4.4, CEIL - 3.6 - Y);
  try {
    const T = b.windup(1.6); pick(); mark = A.circle(X, Y, Z, DIE, T + 0.26); b.tell('press', 'telegraph', T + 0.26, A.world(X, Y, Z)); b.sound('chairman_servo', { node: rig.loc.die, volume: 0.9 }); b.glow.toolT.press = 1; h.yawT = 0;
    for (let t = 0; t < T; ) { t += yield; if (t < T - 0.62) { pick(); mark?.set?.({ pos: A.world(X, Y + 0.03, Z) }); } send(h, X, Y + up() + (t > T - 0.3 ? 0.35 : 0), Z, 17); }
    h.own = true; const p = h.p.clone(); for (let t = 0; t < 0.26; ) { t += yield; const k = ease.inQuad(Math.min(1, t / 0.26)); h.p.set(lerp(p.x, X, Math.min(1, k * 2)), lerp(p.y, Y, k), lerp(p.z, Z, Math.min(1, k * 2))); }
    A.drop(mark); mark = null; const at = A.world(X, Y + 0.05, Z); b.tell('press', 'start', stuck, at); b.fx('seal_stamp', { pos: at, radius: DIE, normal: UP.clone(), platform: A.G }); ctx.cameraRig.shake(0.5, { pos: at, radius: 26 }); b.glow.tool.press = 3; const l = A.player().clone(), d = Math.hypot(l.x - X, l.z - Z);
    if (d < DIE && Math.abs(l.y - Y) < 1.6) A.strike(30 * (1 - 0.3 * (d / DIE)), { dir: _w.set(l.x - X, 0.2, l.z - Z), push: new Vector3(l.x - X, 0, l.z - Z).normalize().multiplyScalar(7).setY(4), weapon: 'chairman_press' }); A.clearOf(X, Z, 1.05, Y + 1.5); b.crush((e) => Math.hypot(e.x - X, e.z - Z) < DIE && Math.abs(e.y - Y) < 2.2, 200, 'chairman_press');
    b.glow.toolT.press = 0.2; if (stuck > 2) yield* stick(b, 'press', stuck); else yield stuck; b.tell('press', 'end', 0, at);
  } finally { A.drop(mark); h.own = false; b.glow.toolT.press = 0.2; if (!h.dead) h.home(); }
}

/** The pen: a marked line across the level the player is on. The nib runs along it with a wave of ink before it: jump it, step off the line, or be on another level. Then it is stuck in the floor. */
export function* pen(b, { axis = null, dir = null } = {}) {
  const { rig, arena: A, ctx } = b, h = rig.hands.pen; if (h.dead || A.riding()) { yield* canisters(b, { count: 3 }); return; }
  let mark = null, trail = null; const a = new Vector3(), c = new Vector3(), at = A.where(), y0 = A.footing(), Y = Math.max(FLOOR, y0), side = Math.sign(A.player().x) || 1, off = at !== 'floor', along = axis ?? (off ? 'z' : ctx.rng.next() < 0.5 ? 'x' : 'z'), far = h.x + reachAt('pen', Y) - 0.4, s = dir ?? ctx.rng.sign(), HALF = 8;
  const pick = () => {
    const l = A.player(); let lo, hi; if (along === 'x') { lo = off ? (side < 0 ? -21 : GAL + 0.6) : -15.4; hi = Math.min(far, off ? (side < 0 ? -GAL - 0.6 : 21) : 15.4); if (hi - lo < 4) lo = hi - 4; } else { lo = at === 'box' ? BOXZ[0] + 0.5 : -23; hi = at === 'box' ? BOXZ[1] - 0.5 : off ? 29 : 32; }
    const m = clamp(along === 'x' ? l.x : l.z, lo, hi), p = clamp(m - HALF, lo, Math.max(lo, hi - 2 * HALF)), q = Math.min(hi, p + 2 * HALF), from = s > 0 ? p : q, to = s > 0 ? q : p; if (along === 'x') { a.set(from, Y, A.clampZ(l.z)); c.set(to, Y, a.z); } else { a.set(clamp(l.x, -21, far), Y, from); c.set(a.x, Y, to); }
  };
  try {
    const T = b.windup(1.7); pick(); mark = A.strip(a.x, a.z, c.x, c.z, Y, LINE.w, T + 0.9); const RUN = Math.max(0.35, a.distanceTo(c) / 15), D = new Vector3().subVectors(c, a).normalize(), line = () => ({ from: A.world(a.x, Y, a.z), to: A.world(c.x, Y, c.z), run: RUN }); b.tell('pen', 'telegraph', T, A.world((a.x + c.x) / 2, Y, (a.z + c.z) / 2), line()); b.sound('chairman_servo', { node: rig.loc.nib, volume: 0.9 }); b.glow.toolT.pen = 1.2; h.yawT = Math.atan2(D.x, D.z);
    for (let t = 0; t < T; ) { t += yield; if (t < T - 0.6) { pick(); mark?.set?.({ from: A.world(a.x, Y + 0.03, a.z), to: A.world(c.x, Y + 0.03, c.z) }); } send(h, a.x, Y + lerp(Math.min(2.2, CEIL - 3.8 - Y), 0.05, clamp((t - T + 0.45) / 0.45, 0, 1)), a.z, 19); }
    h.own = true; h.tiltT = 0.25; b.tell('pen', 'start', RUN, A.world(a.x, Y, a.z), line()); trail = b.loop('pen_sweep', { from: A.world(a.x, Y + 0.04, a.z), to: A.world(c.x, Y + 0.04, c.z), pos: A.world(a.x, Y, a.z), dir: D.clone(), width: LINE.w, time: RUN, normal: UP.clone(), platform: A.G }); let hit = false, hop = 0; const p0 = h.p.clone();
    for (let t = 0; t < RUN; ) {
      const dt = yield; t += dt; const u = Math.min(1, t / RUN), w = Math.min(1, t / 0.08), px = lerp(a.x, c.x, u), pz = lerp(a.z, c.z, u), g = A.ground(px, pz, Y + 2.2); hop = damp(hop, g > Y + 0.3 ? Math.min(2.4, g - Y + 0.4) : 0, 24, dt); h.p.set(lerp(p0.x, px, w), Y + 0.05 + hop, lerp(p0.z, pz, w)); trail?.set?.({ pos: A.world(px, Y + 0.05, pz), progress: u });
      // The wave stands a metre either side of the nib, up to LINE.h above the level it runs on.
      const l = A.player(), dx = l.x - px, dz = l.z - pz, f = dx * D.x + dz * D.z, sd = Math.abs(dx * D.z - dz * D.x); if (!hit && f > -0.9 && f < 1.1 && sd < LINE.w / 2 + 0.2 && l.y < Y + LINE.h && l.y + ctx.player.body.height > Y + 0.12 && l.y > Y - 1.3) hit = A.strike(24, { dir: _w.set(D.x, 0.2, D.z), push: new Vector3(D.x * 6, 3.4, D.z * 6), weapon: 'chairman_pen' });
      b.crush((e) => Math.hypot(e.x - px, e.z - pz) < 1.4 && Math.abs(e.y - Y - 0.9) < 1.6, 90, 'chairman_pen');
    }
    A.drop(mark); mark = null; b.end(trail); trail = null; const e = A.world(c.x, Y, c.z); h.tiltT = -0.2; b.fx('ink_splash', { pos: e, scale: 1.4, normal: UP.clone(), platform: A.G }); b.fx('sparks', { pos: e, scale: 1.4 }); ctx.cameraRig.shake(0.2, { pos: e, radius: 20 }); b.tell('pen', 'end', 0, e); b.glow.toolT.pen = 0.2; if (b.phase === 2) yield* stick(b, 'pen'); else yield 0.8;
  } finally { A.drop(mark); b.end(trail); h.own = false; h.tiltT = 0; b.glow.toolT.pen = 0.2; if (!h.dead) h.home(); }
}

/** Which hand gets into this hoistway: the one whose rail is on that side; for the middle one, the one that has been hurt more. */
export function handFor(b, id) { const [x] = HOIST[id], far = (k) => Math.abs(b.rig.hands[k].x - x) * 1e4 + b.handLeft(k); return ['pen', 'press'].filter((k) => inReach(b, k, x, FLOOR + 1)).sort((p, q) => far(p) - far(q))[0] ?? null; }
/** Somebody rides a hoist: he stops it and reaches into the hoistway, under the car. When the mark has filled he knocks the rider off, and the hand stays in there for a while. Drop the car meanwhile, and it falls on the hand. */
export function* reach(b, { hoist: id = 'g' } = {}) {
  const { rig, arena: A, ctx } = b, H = ctx.convoyArt.hoists, k = handFor(b, id), e = H?.list?.find((q) => q.platform === 'boardroom' && q.id === id); if (!k || !e?.car || (e.state !== 'running' && e.state !== 'held')) return false;
  const h = rig.hands[k], [x, z] = HOIST[id], T = b.windup(1.9), STAY = 5 / Math.min(1, ctx.difficulty.tempo), P = ctx.player.body.platform, on = P === e.weight?.vehicle ? e.weight : e.car, l = A.G.toLocal(on.pos.clone()), under = A.G.toLocal(e.car.pos.clone()).y - 0.5, y = clamp(under - 2.9, FLOOR + 0.7, 3.4), out = -Math.sign(x) || (l.x < -1 ? -1 : 1); let mark = null, late = false;
  try {
    H.hold?.('boardroom', id, T + STAY); mark = A.circle(l.x, l.y, l.z, 1.5, T); b.tell('reach', 'telegraph', T, A.world(l.x, l.y, l.z), { hoist: id, hand: k }); b.sound('chairman_servo', { node: rig.loc[k === 'pen' ? 'nib' : 'die'], volume: 1 }); rig.head.speed = 8; h.yawT = k === 'pen' ? Math.PI / 2 : 0;
    for (let t = 0; t < T; ) { t += yield; send(h, lerp(h.x, x, clamp(t / 0.8, 0, 1)), y, z, 19); if (t > 0.8 && !late) b.inShaft = { id, hand: k }; if (e.state === 'fallen' && !late) { late = true; A.drop(mark); mark = null; } if (h.dead || (late && !b.inShaft)) return true; }
    A.drop(mark); mark = null; if (!late) {
      const p = ctx.player.body.platform, q = A.player(), up = A.world(l.x, l.y, l.z); b.tell('reach', 'start', STAY, up, { hoist: id, hand: k }); ctx.cameraRig.shake(0.3, { pos: up, radius: 16 }); b.fx('sparks', { pos: up, scale: 2 }); h.shake = 2;
      if (p && (p === e.car?.vehicle || p === e.weight?.vehicle) && Math.hypot(q.x - l.x, q.z - l.z) < 1.9) A.strike(22, { dir: _v.set(out, 0.3, 0.6), push: new Vector3(out * 6, 4, id === 'j' ? 5 : 2), weapon: 'chairman_reach' });
    }
    b.openHand(k, STAY); for (let t = 0; t < STAY && !h.dead && b.inShaft; ) { t += yield; h.shake = Math.max(h.shake, 0.4); send(h, x, y, z, 12); } b.tell('reach', 'end', 0, A.world(x, y, z), { hoist: id, hand: k }); return true;
  } finally { A.drop(mark); b.inShaft = null; rig.head.speed = 4; if (!h.dead) h.home(); }
}
