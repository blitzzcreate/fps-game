// The two booms: a head driven along a lit lane, a head dragged low across a level, and a head sunk into a pillar, after which the bays round it come down and it is stuck for a moment.
import { Vector3 } from 'three';
import { clamp, damp, ease, lerp } from '../core/math.js';
import { FLOOR, G1, PILLARS } from './arena.js';
import { blocks } from './phase1.js';
import { LMAX, SLEW } from './rig.js';

const _w = new Vector3();
/** The lane of a blow: half its length, its width, and its width without the lamp. The line of a sweep, and how high the head goes. Seconds a head is stuck in a pillar. */ export const LANE = { half: 5.5, w: 2.4, blind: 3.4 }, SWEEP = { half: 8, w: 2.4, h: 0.55 }, STUCK = 4;
/** Where a boom goes into a pillar: the bay over its arm, where the knuckle is then, where the picks bite, and the bays it brings down. */
export const CUTS = {
  l: [{ pillar: 'l3', over: 'f6', k: [-3.6, 5.2, -11.6], p: [-6.6, 3.9, -10.6], fall: ['p1', 'f3', 'f5'] }, { pillar: 'l2', over: 'f5', k: [-3, 5.4, 1.6], p: [-6.6, 3.8, 3], fall: ['p1', 'f13', 'f2', 'f4'] }],
  r: [{ pillar: 'r3', over: 'f9', k: [3.6, 5.2, -11.6], p: [6.6, 3.9, -10.6], fall: ['p2', 'f12', 'f8'] }, { pillar: 'r2', over: 'f8', k: [3, 5.4, 1.6], p: [6.6, 3.8, 3], fall: ['p2', 'p3', 'f11', 'f7'] }],
};

const live = (b, k) => !b.rig.booms[k].dead;
/** Can this boom get its head to a place: near enough, and no pillar in the way? */
export const inReach = (b, k, x, z, pad = 0.55) => { const S = SLEW[k]; return live(b, k) && Math.hypot(x - S.x, z - S.z) < LMAX + 1 && Math.hypot(x - S.x, z - S.z) > 4 && b.arena.open(S.x, S.z + 0.6, x, z, pad); };
/** The boom that can get at a place, rather not the one that went last. */
export const boomFor = (b, x, z, only = null) => { const l = (only ? [only] : b.lastBoom === 'l' ? ['r', 'l'] : ['l', 'r']).filter((k) => inReach(b, k, x, z)); return l[0] ?? null; };
/** Without its lamp a boom strikes slower and wider. */ const blind = (b, k) => !b.lamps.by[`lamp_${k}`].alive;

/** A blow along a lane that its lamp lights: the head comes down at the near end and is driven through to the far one. Step out of the lane. */
export function* strike(b, { boom = null, x, z } = {}) {
  const { rig, arena: A, ctx } = b, q0 = b.seen(), k = boomFor(b, x ?? q0.x, z ?? q0.z, boom); if (!k || (x === undefined && A.where() === 'neck')) { yield* blocks(b, { count: 2 }); return; }
  const h = rig.booms[k], S = SLEW[k], W = blind(b, k) ? LANE.blind : LANE.w, a = new Vector3(), c = new Vector3(), D = new Vector3(); let Y = 0, mark = null; b.lastBoom = k;
  const pick = () => { const l = b.seen(), px = x ?? l.x, pz = z ?? l.z; if (!inReach(b, k, px, pz, 0.3)) return; Y = Math.max(FLOOR, l.y > G1 - 1.2 && Math.abs(px) > 17 ? G1 : FLOOR); D.set(px - S.x, 0, pz - S.z).normalize(); const f = A.run(px, pz, D.x, D.z, Y, LANE.half, 0.3), n = A.run(px, pz, -D.x, -D.z, Y, LANE.half, 0.3); a.set(px - D.x * n, Y, pz - D.z * n); c.set(px + D.x * f, Y, pz + D.z * f); };
  try {
    const T = b.windup(1.6) * (blind(b, k) ? 1.35 : 1), RUN = 0.36; pick(); mark = A.strip(a.x, a.z, c.x, c.z, Y, W, T + RUN); b.tell('strike', 'telegraph', T, A.world((a.x + c.x) / 2, Y, (a.z + c.z) / 2), { boom: k, from: A.world(a.x, Y, a.z), to: A.world(c.x, Y, c.z) }); b.sound('numberone_servo', { node: rig.get(`knuckle_${k}`), volume: 0.9 }); h.spinT = 6;
    for (let t = 0; t < T; ) { t += yield; if (t < T - 0.7) { pick(); mark?.set?.({ from: A.world(a.x, Y + 0.03, a.z), to: A.world(c.x, Y + 0.03, c.z) }); } b.lamps.aim(`lamp_${k}`, (a.x + c.x) / 2, Y + 0.4, (a.z + c.z) / 2); h.send(a.x - D.x * 1.2, Y + 3.4 + (t > T - 0.3 ? 0.6 : 0), a.z - D.z * 1.2, D.x * 0.35, -0.85, D.z * 0.35, 34); }
    h.own = true; const p0 = h.p.clone(), A0 = A.world(a.x, Y, a.z); b.tell('strike', 'start', RUN, A0, { boom: k }); let hit = false, down = false; const L = Math.max(0.1, a.distanceTo(c));
    for (let t = 0; t < RUN; ) {
      t += yield; const u = clamp(t / 0.1, 0, 1), v = clamp((t - 0.08) / (RUN - 0.08), 0, 1), px = lerp(a.x, c.x, v), pz = lerp(a.z, c.z, v); h.p.set(lerp(p0.x, px, u), lerp(p0.y, Y + 0.15, ease.inQuad(u)), lerp(p0.z, pz, u)); if (u >= 1 && !down) { down = true; ctx.cameraRig.shake(0.45, { pos: A0, radius: 26 }); b.fx('debris_metal', { pos: A0, scale: 1.2 }); b.fx('dust_land', { pos: A0, scale: 2.4 }); }
      const l = A.player(), dx = l.x - a.x, dz = l.z - a.z, f = dx * D.x + dz * D.z, sd = Math.abs(dx * D.z - dz * D.x); if (!hit && u >= 1 && f > -0.5 && f < L + 0.5 && Math.abs(f - v * L) < 1.6 && sd < W / 2 + 0.15 && l.y < Y + 2.4 && l.y > Y - 1.2) hit = A.strike(28, { dir: _w.set(D.x, 0.2, D.z), push: new Vector3(D.x * 6 + D.z * 3, 4, D.z * 6 - D.x * 3), weapon: 'numberone_boom' });
      b.crush((e) => Math.hypot(e.x - px, e.z - pz) < 1.5 && Math.abs(e.y - Y - 0.9) < 1.8, 200, 'numberone_boom');
    }
    A.drop(mark); mark = null; h.shake = 1.5; const E = A.world(c.x, Y, c.z); b.fx('sparks', { pos: E, scale: 1.6 }); b.tell('strike', 'end', 0, E, { boom: k }); h.own = false; h.goal.copy(h.p); yield 0.7;
  } finally { A.drop(mark); h.own = false; b.lamps.aim(`lamp_${k}`); if (!h.dead) h.home(); }
}

/** The head is dragged along a lit strip a hand above the ground: jump it, step off the strip, or be on another level. */
export function* sweep(b, { boom = null, axis = null, dir = null } = {}) {
  const { rig, arena: A, ctx } = b, q0 = b.seen(), k = boomFor(b, q0.x, q0.z, boom); if (!k || A.where() === 'neck') { yield* blocks(b, { count: 2 }); return; }
  const h = rig.booms[k], a = new Vector3(), c = new Vector3(), Y0 = q0.y > G1 - 1.2 && Math.abs(q0.x) > 17 ? G1 : FLOOR, W = blind(b, k) ? LANE.blind : SWEEP.w, s = dir ?? ctx.rng.sign(), len = (x, z, ux, uz) => [A.run(x, z, -ux, -uz, Y0, SWEEP.half, 1), A.run(x, z, ux, uz, Y0, SWEEP.half, 1)]; let mark = null, trail = null, along = axis; b.lastBoom = k;
  if (!along) { const [p, q] = len(q0.x, q0.z, 1, 0), [r, t] = len(q0.x, q0.z, 0, 1); along = Math.min(p + q, 14) + 0.5 * ctx.rng.next() > Math.min(r + t, 14) ? 'x' : 'z'; }
  const D = new Vector3(along === 'x' ? s : 0, 0, along === 'x' ? 0 : s), pick = () => { const l = b.seen(); if (!inReach(b, k, l.x, l.z, 0.3)) return; const [n, f] = len(l.x, l.z, D.x, D.z); a.set(l.x - D.x * n, Y0, l.z - D.z * n); c.set(l.x + D.x * f, Y0, l.z + D.z * f); };
  try {
    pick(); const T = b.windup(1.7) * (blind(b, k) ? 1.35 : 1), RUN = Math.max(0.35, a.distanceTo(c) / 14), line = () => ({ boom: k, from: A.world(a.x, Y0, a.z), to: A.world(c.x, Y0, c.z), run: RUN }); mark = A.strip(a.x, a.z, c.x, c.z, Y0, W, T + RUN); b.tell('sweep', 'telegraph', T, A.world((a.x + c.x) / 2, Y0, (a.z + c.z) / 2), line()); b.sound('numberone_servo', { node: rig.get(`knuckle_${k}`), volume: 0.9 }); h.spinT = 9;
    for (let t = 0; t < T; ) { t += yield; if (t < T - 0.6) { pick(); mark?.set?.({ from: A.world(a.x, Y0 + 0.03, a.z), to: A.world(c.x, Y0 + 0.03, c.z) }); } b.lamps.aim(`lamp_${k}`, (a.x + c.x) / 2, Y0 + 0.3, (a.z + c.z) / 2); h.send(a.x, Y0 + lerp(2.6, 0.25, clamp((t - T + 0.45) / 0.45, 0, 1)), a.z, D.x * 0.3, -0.9, D.z * 0.3 - 0.05, 34); }
    h.own = true; const p0 = h.p.clone(); b.tell('sweep', 'start', RUN, A.world(a.x, Y0, a.z), line()); trail = b.loop('drum_sparks', { pos: A.world(a.x, Y0 + 0.1, a.z), dir: D.clone(), scale: 1 }); let hit = false, hop = 0;
    for (let t = 0; t < RUN; ) {
      const dt = yield; t += dt; const u = Math.min(1, t / RUN), w = Math.min(1, t / 0.08), px = lerp(a.x, c.x, u), pz = lerp(a.z, c.z, u), g = A.ground(px, pz, Y0 + 2.2); hop = damp(hop, g > Y0 + 0.3 ? Math.min(2.4, g - Y0 + 0.4) : 0, 24, dt); h.p.set(lerp(p0.x, px, w), Y0 + 0.2 + hop, lerp(p0.z, pz, w)); trail?.set?.({ pos: A.world(px, Y0 + 0.1 + hop, pz) });
      const l = A.player(), dx = l.x - px, dz = l.z - pz, f = dx * D.x + dz * D.z, sd = Math.abs(dx * D.z - dz * D.x); if (!hit && f > -0.9 && f < 1.1 && sd < W / 2 + 0.2 && l.y < Y0 + SWEEP.h && l.y > Y0 - 1.3) hit = A.strike(24, { dir: _w.set(D.x, 0.2, D.z), push: new Vector3(D.x * 6, 3.4, D.z * 6), weapon: 'numberone_sweep' });
      b.crush((e) => Math.hypot(e.x - px, e.z - pz) < 1.4 && Math.abs(e.y - Y0 - 0.9) < 1.6, 120, 'numberone_sweep');
    }
    A.drop(mark); mark = null; b.end(trail); trail = null; b.fx('sparks', { pos: A.world(c.x, Y0, c.z), scale: 1.4 }); b.tell('sweep', 'end', 0, A.world(c.x, Y0, c.z), { boom: k }); h.own = false; h.goal.copy(h.p); yield 0.6;
  } finally { A.drop(mark); b.end(trail); h.own = false; b.lamps.aim(`lamp_${k}`); if (!h.dead) h.home(); }
}

/** Robbing: the boom goes out to a pillar and sinks its head into it. Two bays round the pillar come down one after the other, and the head is stuck: both housings of that boom lie open. The bay over its own arm it leaves alone; that one is for the player. */
export function* rob(b, { boom = 'l', cut = null } = {}) {
  const { rig, arena: A, ctx } = b, h = rig.booms[boom]; if (h.dead) return; const l = b.seen(), list = CUTS[boom], up = (q) => b.bay(q.over)?.state === 'up', dist = (q) => Math.hypot(PILLARS[q.pillar][0] - l.x, PILLARS[q.pillar][1] - l.z), C = cut !== null ? list[cut] : [...list].sort((p, q) => up(q) - up(p) || dist(p) - dist(q))[0];
  const [px, py, pz] = C.p, [kx, ky, kz] = C.k, dir = new Vector3(px - kx, py - ky, pz - kz).normalize(), side = Math.sign(px); let hum = null; b.lastBoom = boom; if (!up(C)) b.raise([C.over]);
  try {
    // Out to the pillar, its own lamp on the place.
    const T = b.windup(1.9), at = A.world(px, py, pz), fall = C.fall.filter((n) => b.bay(n)?.state === 'up').sort((p, q) => b.bayDist(p, l) - b.bayDist(q, l)).slice(0, 2); b.tell('rob', 'telegraph', T, at, { boom, pillar: C.pillar, over: C.over, bays: fall }); b.sound('numberone_servo', { node: rig.get(`knuckle_${boom}`), volume: 1 }); h.spinT = 9; b.lamps.aim(`lamp_${boom}`, px, py, pz);
    for (let t = 0; t < T; ) { t += yield; const m = clamp(t / (T - 0.25), 0, 1), back = t > T - 0.3 ? 1.6 : 1.1; h.send(lerp(h.p.x, px - dir.x * back, m), py - dir.y * back, pz - dir.z * back, dir.x, dir.y, dir.z, 40); }
    h.own = true; const p0 = h.p.clone(); for (let t = 0; t < 0.22; ) { t += yield; const u = Math.min(1, t / 0.22); h.p.lerpVectors(p0, _w.set(px + side * 0.9, py + dir.y * 0.4, pz + dir.z * 0.4), ease.inQuad(u)); h.a.lerp(dir, 0.3).normalize(); h.aim.copy(dir); }
    // In. It cuts, the bays begin to go, and it cannot get out again.
    ctx.cameraRig.shake(0.35, { pos: at, radius: 40 }); b.fx('fall_cut', { pos: at, scale: 1.6, platform: A.G }); b.fx('debris_metal', { pos: at, scale: 1.2 }); hum = b.loop('drum_sparks', { pos: at, dir: dir.clone().negate(), scale: 1.2 }); const T2 = b.openBoom(boom, STUCK); b.stuck[boom] = C.over; b.tell('rob', 'start', T2, at, { boom, pillar: C.pillar, over: C.over, bays: fall }); if (fall.length) b.signal('lower', [2]);
    fall.forEach((n, i) => b.script.run((function* () { if (i) yield 1.1; b.release(n, 1.6); })()));
    const pinned = () => { const s = b.bay(C.over)?.state; return s === 'warn' || s === 'falling'; }; for (let t = 0; (t < T2 || pinned()) && !h.dead && b.stuck[boom]; ) { t += yield; h.shake = t > T2 - 1 ? 1.6 : 0.4; h.spinT = t < 0.9 ? 9 : 0.4; } b.tell('rob', 'end', 0, at, { boom, pillar: C.pillar });
  } finally { b.end(hum); b.stuck[boom] = null; h.own = false; b.lamps.aim(`lamp_${boom}`); if (!h.dead) h.home(); }
}
