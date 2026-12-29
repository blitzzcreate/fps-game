// What the crane does with everything else: the jib laid level and swept along a quay, tags that stick and burn, the grab brought down on its own deck or swung across it, a ring of tags with one gap, and the deck filled with water and let go down one side.
// Everything is a generator for the boss module's script runner, and cleans up after itself when it is stopped half way.
import { Vector3 } from 'three';
import { clamp, damp, ease, lerp } from '../core/math.js';
import { AXIS, EDGE, FLOOR, HULL, WALL } from './arena.js';
import { glide } from './lots.js';
import { JIB } from './rig.js';
export { lot } from './lots.js';

const _w = new Vector3(), _u = new Vector3(), UP = new Vector3(0, 1, 0);
/** The jib along a quay: metres to either side of the player, how thick it is, how high its underside goes (slide under it), m/s, how long before the blow the mark stands still. */ export const SWEEP = { half: 9, thick: 0.6, high: 1.2, speed: 15, still: 0.9 };
/** The grab swung across the deck: how wide; low (jump it), high (get under it). */ export const SWING = { half: 9, w: 2.6, low: 0.55, high: 1.2, speed: 14, still: 0.9 };
/** The grab brought down. */ export const SLAM = { r: 2, over: 6, still: 0.9, drop: 0.24 };
/** Tags: radius of the fire, how long it burns, seconds between two burns, metres a second. */ export const TAG = { r: 1.7, hot: 3, every: 0.5, fly: 0.9 };
/** Water on the deck: how deep, seconds to fill, how long each side runs, the two lanes [x0, z0, x1, z1]. */ export const FLOOD = { deep: 1, fill: 1.6, run: 1.5, lanes: { l: [-7.9, -3.9, 0, 14.8], r: [0, -3.9, 7.9, 14.8] } };

// ── the jib along a quay
/** Down comes the jib, the fly lies level across the whole quay at 1.2 m, and along it goes. Slide or crouch under it, be out of the lane, or be down the steps. */
export function* sweep(b, { dir = null, half = SWEEP.half, warn = 1.9, amount = 26 } = {}) {
  const { rig, arena: A } = b; if (A.where() !== 'quay') { yield* tag(b, { count: 2 }); return; } const l0 = A.player().clone(), Q = A.quay(l0), side = Q === 'l' || Q === 'r', q = Q === 'l' || Q === 'f' ? -1 : 1, mid = q * (side ? (EDGE[0] + WALL[0]) / 2 : (EDGE[1] + WALL[1]) / 2), look = A.P.forward ?? UP;
  // Coordinate along the quay is u; m is the one across it. From in front of the player: a thing that comes from behind is seen by nobody.
  const D = dir ?? (-Math.sign(side ? look.z : look.x) || 1), end = side ? EDGE[1] - 0.6 : WALL[0] - 0.5; let u0 = 0, u1 = 0, mark = [], hum = null, wake = null, M = l0.x; const pick = () => { const l = A.player(); if (A.away() || A.quay(l) !== Q) return; const u = side ? l.z : l.x; M = side ? l.x : l.z; const go = (e) => { let d = 0; while (d < half && Math.abs(u + e * (d + 0.5)) < end && A.clearAt(side ? M : u + e * (d + 0.5), side ? u + e * (d + 0.5) : M, 0.5)) d += 0.5; return d; }; u0 = u - D * go(-D); u1 = u + D * go(D); };
  const place = (u, m) => (side ? [m, u] : [u, m]), spot = (u, m) => { const [x, z] = place(u, m); return A.world(x, FLOOR, z); }, aim = (u) => { const [x, z] = place(u, mid), [a] = rig.polar(x, z), c = side ? Math.abs(Math.sin(a)) : Math.abs(Math.cos(a)), far = side ? WALL[0] : WALL[1] - q * AXIS[1]; return [a, Math.min((far - 0.3) / c, 45)]; };
  const edges = side ? [q * (EDGE[0] + 0.35), q * (WALL[0] - 0.3)] : [q * (EDGE[1] + 0.35), q * (WALL[1] - 0.3)], lines = (f) => edges.forEach((m, i) => { const [x0, z0] = place(u0, m), [x1, z1] = place(u1, m); f(i, x0, z0, x1, z1); });
  try {
    pick(); const T = b.windup(warn), RUN = () => Math.max(0.4, Math.abs(u1 - u0) / SWEEP.speed), info = () => ({ low: false, height: SWEEP.high, from: spot(u0, M), to: spot(u1, M), run: RUN(), still: SWEEP.still, quay: Q }), Y = FLOOR + SWEEP.high + 0.42; lines((i, ...s) => (mark[i] = A.strip(...s, FLOOR, 0.35, T + RUN())));
    b.tell('sweep', 'telegraph', T, spot((u0 + u1) / 2, M), info()); const s0 = { ...rig.tip }; rig.grab.own = false;
    for (let t = 0; t < T; ) {
      t += yield; if (t < T - SWEEP.still) { pick(); lines((i, x0, z0, x1, z1) => mark[i]?.set?.({ from: A.world(x0, FLOOR + 0.03, z0), to: A.world(x1, FLOOR + 0.03, z1) })); }
      const [a, r] = aim(u0 - D * 1.5), k = ease.inOutQuad(clamp(t / (T - 0.15), 0, 1)), k2 = ease.inQuad(clamp((t - T + 0.5) / 0.5, 0, 1)), da = Math.atan2(Math.sin(a - s0.a), Math.cos(a - s0.a)); Object.assign(rig.tip, { a: s0.a + da * k, r: lerp(s0.r, r, k), y: lerp(lerp(s0.y, Y + 5, k), Y, k2), phi: lerp(s0.phi, 0, k), v: 0, fixed: true }); rig.grab.hang = lerp(9, 2.4, k);
    }
    const run = RUN(); b.tell('sweep', 'start', run, spot(u0, M), info()); hum = b.hum('receiver_slew_loop', { node: rig.loc.knuckle, volume: 0.9 }); wake = b.loop('jib_wake', { node: rig.get('fly'), dir: new Vector3(side ? 0 : D, 0, side ? D : 0), width: 8, scale: 1 }); let hit = false;
    for (let t = 0; t < run; ) {
      t += yield; const u = lerp(u0, u1, Math.min(1, t / run)), [a, r] = aim(u); rig.level(a, r, Y); const l = A.player(), dx = l.x - AXIS[0], dz = l.z - AXIS[1], sa = Math.sin(a), ca = Math.cos(a), along = dx * sa + dz * ca, off = Math.abs(dx * ca - dz * sa), R = SWEEP.thick / 2 + 0.6;
      if (!hit && off < R && along > r - JIB.fly - 1 && along < r + 0.4 && l.y + A.P.body.height > FLOOR + SWEEP.high && l.y > FLOOR - 0.6 && l.y < FLOOR + SWEEP.high + 0.9) hit = A.strike(amount, { dir: _w.set(side ? 0 : D, 0.2, side ? D : 0), push: _u.set(side ? 0 : D * 6, 3.2, side ? D * 6 : 0), weapon: 'receiver_sweep' });
      b.crush((e) => { const ex = e.x - AXIS[0], ez = e.z - AXIS[1], f = ex * sa + ez * ca; return Math.abs(ex * ca - ez * sa) < 0.9 && f > r - JIB.fly - 1 && f < r + 0.4 && Math.abs(e.y - FLOOR - 1.2) < 1.1; }, 120, 'receiver_sweep');
    }
  } finally { for (const m of mark) A.drop(m); b.end(hum); b.end(wake); rig.idle(); b.tell('sweep', 'end', 0, b.eyes); } yield 0.5;
}

// ── tags
/** Green tags out of the lantern onto lit circles: they hurt as they stick, and burn for three seconds. In the water they go out. */
export function* tag(b, { count = 3, x, z, gap = 0.5, hot = TAG.hot } = {}) {
  const live = new Set(); try { for (let i = 0; i < count; i++) { live.add(b.script.run(stick(b, b.windup(i ? 1.25 : 1.45), { x, z, hot }))); yield gap; } yield () => [...live].every((j) => j.done); } finally { for (const j of live) j.stop(); b.tell('tag', 'end', 0, b.eyes); }
}
/** One of them, T seconds from now. With x and z it is aimed there; otherwise at the player until it is in the air. */
export function* stick(b, T, { x, y, z, amount = 14, hot = TAG.hot, quiet = false } = {}) {
  const { arena: A, rig } = b, w = A.where(); let X = 0, Yy = 0, Z = 0, shot = null; const pick = () => { const l = A.player(); X = A.clampX(x ?? l.x); Z = A.clampZ(z ?? l.z); Yy = y ?? A.ground(X, Z, x === undefined ? l.y : FLOOR); }; if (x === undefined && (w === 'over' || w === 'under' || w === 'house')) return; pick(); const mark = A.circle(X, Yy, Z, TAG.r, T);
  try {
    if (!quiet) b.tell('tag', 'telegraph', T, A.world(X, Yy, Z)); let done = false;
    for (let t = 0; t < T; ) {
      t += yield; const left = T - t; if (x === undefined && !shot && left > TAG.fly - 0.1) { if (A.away()) return; pick(); mark?.set?.({ pos: A.world(X, Yy + 0.03, Z) }); }
      if (!done && left <= TAG.fly) { done = true; const f = rig.here('eyes', new Vector3()), g = 6; b.flare = 1; if (!quiet) b.sound('receiver_tag', { node: rig.loc.eyes, volume: 0.9 }); shot = b.ctx.combat.spawnProjectile({ kind: 'tag', pos: A.world(f.x, f.y, f.z), vel: _w.set((X - f.x) / left, (Yy + 0.1 - f.y) / left + 0.5 * g * left, (Z - f.z) / left), gravity: g, damage: 0, radius: 0.05, life: left, team: 'enemy', source: 'receiver', ignore: b.targets.hull, data: { slug: true } }); }
    }
    if (shot) shot.alive = false; burn(b, X, Yy, Z, amount, hot, quiet);
  } finally { A.drop(mark); if (shot?.alive) shot.alive = false; }
}
function burn(b, x, y, z, amount, hot, quiet) {
  const { arena: A } = b, at = A.world(x, y + 0.05, z), wet = A.wet(x, y, z) || b.awash > 0.4; if (!quiet) b.tell('tag', 'start', wet ? 0 : hot, at, { radius: TAG.r }); if (!b.active || b.dying) return; const l = A.player(); if (wet) b.fx('impact_water', { pos: at, scale: 1, normal: UP.clone(), platform: A.G });
  if (Math.hypot(l.x - x, l.z - z) < TAG.r + 0.05 && l.y - y < 1.7 && y - l.y < 2) A.strike(amount, { dir: _w.set(l.x - x, 0.6, l.z - z), weapon: 'receiver_tag', type: 'fire', point: at }); b.crush((e) => Math.hypot(e.x - x, e.z - z) < TAG.r && Math.abs(e.y - y) < 2.2, 40, 'receiver_tag');
  if (hot > 0 && !wet) { const h = b.loop('tag_burn', { pos: at, radius: TAG.r, normal: UP.clone(), time: hot, life: hot + 0.5, platform: A.G }); b.pools.push({ x, y, z, t: hot, next: 0.45, h }); }
}
/** Called every tick: whoever stands in a burning tag is burnt twice a second. */
export function pools(b, dt) {
  const P = b.pools, A = b.arena; for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t -= dt; p.next -= dt; if (b.awash > 0.4 && A.onHull(p)) p.t = 0; if (p.next <= 0 && p.t > 0) { p.next = TAG.every; const l = A.player(); if (Math.hypot(l.x - p.x, l.z - p.z) < TAG.r - 0.1 && l.y - p.y < 0.35 && p.y - l.y < 0.6) A.strike(5, { dir: UP, weapon: 'receiver_tag', type: 'fire', point: A.P.body.pos }); } if (p.t <= 0) { P.splice(i, 1); b.end(p.h); } }
}
/** Tags all round the player, circle beside circle, and one gap. */
export function* ring(b, { seed = null } = {}) {
  const { arena: A, ctx } = b, w = A.where(); if (w !== 'deck' && w !== 'quay') { yield* tag(b, { count: 2 }); return; } const l = A.player().clone(), T = b.windup(2.3), S = 3, cells = [], jobs = [], body = A.P.body, eye = A.world(l.x, FLOOR + 0.5, l.z);
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = l.x + (i + (j & 1 ? 0.5 : 0)) * S, z = l.z + j * S * 0.87, d = Math.hypot(x - l.x, z - l.z); if (d > S * 2.7 || !A.clearAt(x, z, 0.1)) continue; const y = A.ground(x, z, FLOOR + 0.9); if (Math.abs(y - FLOOR) > 1.4) continue; cells.push({ x, y, z, d }); }
  // The gap: near, with room to stand and nothing in between, and where the player is looking if there is one there.
  const fit = cells.filter((c) => c.d > 1.4 && c.d < S * 1.6 && Math.abs(c.y - FLOOR) < 0.2 && !ctx.physics.overlapsCapsule(A.world(c.x, c.y + 0.03, c.z, _u), body.radius + 0.1, 1.8, 0.02) && ctx.physics.clearLine(eye, A.world(c.x, c.y + 0.5, c.z))), look = A.P.forward, seen = look ? fit.filter((c) => ((c.x - l.x) * look.x + (c.z - l.z) * look.z) / c.d > 0.45) : [], from = seen.length ? seen : fit, safe = from[Math.floor((seed ?? ctx.rng.next()) * from.length) % (from.length || 1)] ?? { x: l.x, z: l.z }, gap = A.world(safe.x, FLOOR, safe.z);
  b.tell('ring', 'telegraph', T, gap, { gap: gap.clone() }); b.sound('receiver_tag', { node: b.rig.loc.eyes, volume: 1 });
  try { for (const c of cells) if (Math.hypot(c.x - safe.x, c.z - safe.z) > TAG.r + 0.5) jobs.push(b.script.run(stick(b, T + Math.min(0.4, c.d * 0.04), { x: c.x, y: c.y, z: c.z, quiet: true, hot: 0.9, amount: 22 }))); yield T; b.tell('ring', 'start', 1, gap, { gap: gap.clone() }); yield () => jobs.every((j) => j.done); yield 0.9; } finally { for (const j of jobs) j.stop(); b.tell('ring', 'end', 0, gap); }
}

// ── the grab
/** Down it comes on lit circles, on its own deck if that is where the player is. Keep moving; and an engine that stands too close to one of them gets its governor knocked open. */
export function* grab(b, { count = 2, x, z, gap = 0.45, amount = 26 } = {}) {
  const { arena: A, rig } = b, G = rig.grab; try {
    for (let i = 0; i < count; i++) {
      const w = A.where(); if (x === undefined && ['over', 'under', 'house'].includes(w)) { yield 0.4; continue; } let X = 0, Yy = 0, Z = 0; const pick = () => { const l = A.player(); X = A.clampX(x ?? l.x); Z = A.clampZ(z ?? l.z); Yy = A.ground(X, Z, x === undefined ? l.y : FLOOR); if (Yy > FLOOR + 0.5 && Yy < FLOOR + 2.2) Yy = FLOOR; }; pick(); const T = b.windup(i ? 1.35 : 1.6), mark = A.circle(X, Yy, Z, SLAM.r, T);
      try {
        b.tell('grab', 'telegraph', T, A.world(X, Yy, Z)); G.own = true; rig.jaw.target = 1.4; const p0 = G.p.clone(); for (let t = 0; t < T; ) { t += yield; const left = T - t; if (x === undefined && left > SLAM.still && !A.away()) { pick(); mark?.set?.({ pos: A.world(X, Yy + 0.03, Z) }); } rig.over(X, Z, 21, 3); if (left > SLAM.drop) glide(b, p0, X, Yy + SLAM.over, Z, ease.inOutQuad(Math.min(1, t / (T - SLAM.drop - 0.1))), 2); else G.p.set(X, Yy + SLAM.over * (Math.max(0, left) / SLAM.drop), Z); }
        A.drop(mark); G.p.set(X, Yy, Z); rig.jaw.target = 0; slam(b, X, Yy, Z, amount); yield 0.35; const up = G.p.clone(); for (let t = 0; t < 0.4; ) { t += yield; G.p.set(up.x, up.y + SLAM.over * 0.7 * ease.inOutQuad(Math.min(1, t / 0.4)), up.z); }
      } finally { A.drop(mark); } if (i < count - 1) yield b.gap(gap);
    }
  } finally { G.own = false; rig.idle(); rig.jaw.target = 0; b.tell('grab', 'end', 0, b.eyes); }
}
function slam(b, x, y, z, amount) {
  const { arena: A, ctx } = b, at = A.world(x, y + 0.05, z), wet = A.wet(x, y, z); b.tell('grab', 'start', 0.3, at); b.fx(wet ? 'impact_water' : 'grab_slam', { pos: at, scale: wet ? 2.4 : 1, normal: UP.clone(), platform: A.G }); ctx.cameraRig.shake(0.35, { pos: at, radius: 22 }); b.rig.jolt.kick(-3); if (!b.active || b.dying) return; const l = A.player();
  if (Math.hypot(l.x - x, l.z - z) < SLAM.r + 0.05 && l.y - y < 1.8 && y - l.y < 1.9) A.strike(amount, { dir: _w.set(l.x - x, 0.4, l.z - z), push: _u.set(l.x - x, 0, l.z - z).normalize().multiplyScalar(5).setY(2.6), weapon: 'receiver_grab', point: at }); b.crush((e) => Math.hypot(e.x - x, e.z - z) < SLAM.r && Math.abs(e.y - y) < 2.4, 140, 'receiver_grab'); b.jar(x, z);
}
/** Swung across the deck on its ropes, low and high in turn: jump the one, go under the other. */
export function* swing(b, { first = null, count = 2, ...o } = {}) { let low = first === null ? b.ctx.rng.next() < 0.5 : first === 'low'; for (let i = 0; i < count; i++) { yield* pass(b, { ...o, low, warn: i ? 1.5 : 1.7 }); low = !low; } }
function* pass(b, { axis = null, dir = null, low = false, half = SWING.half, warn = 1.7, amount = 26 } = {}) {
  const { rig, arena: A } = b, G = rig.grab, w0 = A.where(); if (w0 === 'over') return; if (w0 !== 'deck' && w0 !== 'quay') { yield* tag(b, { count: 2 }); return; }
  const W = SWING.w, pad = 0.75, tall = low ? 1.3 : 1.75, l0 = A.player().clone(), len = (x, z, ux, uz) => [A.run(x, z, -ux, -uz, half, pad, tall), A.run(x, z, ux, uz, half, pad, tall)], a = new Vector3(), c = new Vector3(), look = A.P.forward ?? UP; let along = axis, mark = [], wake = null, hum = null;
  if (!along) { const s = (ux, uz) => { const [p, r] = len(l0.x, l0.z, ux, uz); return Math.min(p + r, 9); }; along = s(1, 0) + (Math.abs(look.x) > Math.abs(look.z) ? 1 : 0) > s(0, 1) + (Math.abs(look.x) > Math.abs(look.z) ? 0 : 1) ? 'x' : 'z'; } const q = dir ?? (-Math.sign(along === 'x' ? look.x : look.z) || 1), D = new Vector3(along === 'x' ? q : 0, 0, along === 'x' ? 0 : q), H = low ? 0.1 : SWING.high;
  const pick = () => { const l = A.player(), [n, f] = len(l.x, l.z, D.x, D.z); a.set(l.x - D.x * n, FLOOR, l.z - D.z * n); c.set(l.x + D.x * f, FLOOR, l.z + D.z * f); }, L = (low ? [0] : [-1, 1]).map((e) => [e * (W / 2 - 0.15) * D.z, e * (W / 2 - 0.15) * D.x]), wide = low ? W : 0.3;
  try {
    pick(); const T = b.windup(warn), run = () => Math.max(0.35, a.distanceTo(c) / SWING.speed), info = () => ({ low, swing: true, height: low ? SWING.low : SWING.high, from: A.world(a.x, FLOOR, a.z), to: A.world(c.x, FLOOR, c.z), run: run(), still: SWING.still }), mid = () => A.world((a.x + c.x) / 2, FLOOR, (a.z + c.z) / 2); mark = L.map(([ox, oz]) => A.strip(a.x + ox, a.z + oz, c.x + ox, c.z + oz, FLOOR, wide, T + run()));
    b.tell('grab', 'telegraph', T, mid(), info()); G.own = true; rig.jaw.target = low ? 1.7 : 0; const p0 = G.p.clone();
    for (let t = 0; t < T; ) {
      t += yield; if (A.away()) return; if (t < T - SWING.still) { pick(); L.forEach(([ox, oz], i) => mark[i]?.set?.({ from: A.world(a.x + ox, FLOOR + 0.03, a.z + oz), to: A.world(c.x + ox, FLOOR + 0.03, c.z + oz) })); }
      rig.over((a.x + c.x) / 2, (a.z + c.z) / 2, 20, 3); const k = ease.inOutQuad(clamp(t / (T - 0.3), 0, 1)), k2 = ease.inQuad(clamp((t - T + 0.4) / 0.4, 0, 1)); G.p.set(lerp(p0.x, a.x - D.x * 0.8, k), lerp(lerp(p0.y, FLOOR + 4.5, k), FLOOR + H, k2), lerp(p0.z, a.z - D.z * 0.8, k));
    }
    const p1 = G.p.clone(), RUN = run(); b.tell('grab', 'start', RUN, A.world(a.x, FLOOR, a.z), info()); hum = b.hum('receiver_slew_loop', { node: rig.get('grab'), volume: 0.9 }); wake = b.loop('jib_wake', { node: rig.get('grab'), dir: D.clone(), width: W, scale: 0.6 }); let hit = false, hop = 0;
    for (let t = 0; t < RUN; ) {
      const dt = yield; t += dt; const u = Math.min(1, t / RUN), px = lerp(p1.x, c.x, u), pz = lerp(p1.z, c.z, u); if (low) { const g = A.ground(px, pz, FLOOR + 2.2); hop = damp(hop, g > FLOOR + 0.3 ? Math.min(2, g - FLOOR + 0.2) : 0, 26, dt); } G.p.set(px, FLOOR + H + hop, pz);
      const l = A.player(), dx = l.x - px, dz = l.z - pz, f = dx * D.x + dz * D.z, sd = Math.abs(dx * D.z - dz * D.x), top = l.y + A.P.body.height; if (!hit && f > -1 && f < 1.1 && sd < W / 2 + 0.2 && l.y > FLOOR - 1.3 && (low ? l.y < FLOOR + SWING.low : top > FLOOR + SWING.high && l.y < FLOOR + SWING.high + 1.5)) hit = A.strike(amount, { dir: _w.set(D.x, 0.2, D.z), push: _u.set(D.x * 6, 3.4, D.z * 6), weapon: 'receiver_grab' });
      b.crush((e) => Math.hypot(e.x - px, e.z - pz) < W / 2 && Math.abs(e.y - FLOOR - 0.9) < 1.6, 120, 'receiver_grab');
    }
    b.tell('grab', 'end', 0, A.world(c.x, FLOOR, c.z)); for (const m of mark) A.drop(m); mark = []; b.end(wake); b.end(hum); const p2 = G.p.clone(); for (let t = 0; t < 0.45; ) { t += yield; G.p.set(p2.x + D.x * t * 5, p2.y + 9 * t, p2.z + D.z * t * 5); }
  } finally { for (const m of mark) A.drop(m); b.end(wake); b.end(hum); G.own = false; rig.idle(); rig.jaw.target = 0; }
}

// ── water on the deck
/** The scuppers shut and the deck fills to the waist; then one side of it is let go, and after that the other. Wade across in time. Whatever stands close by on the side it comes from (an engine) breaks it. */
export function* flood(b, { first = null } = {}) {
  const { arena: A, ctx } = b, W = ctx.physics.waters, w = A.where(); if (w !== 'deck' && !first) { yield* tag(b, { count: 2 }); return; } const l0 = A.player(), order = first ? [first, first === 'l' ? 'r' : 'l'] : l0.x < 0 ? ['l', 'r'] : ['r', 'l'], T = b.windup(2.6);
  const water = W.add({ name: 'harbour/scuppers', platform: A.G, pound: 'scuppers', rects: [[-HULL[0] + 0.1, -HULL[1] + 0.1, HULL[0] - 0.1, HULL[1] - 0.1]], bed: FLOOR, level: FLOOR }), races = Object.fromEntries(Object.entries(FLOOD.lanes).map(([k, rect]) => [k, W.races.add({ name: `harbour/scupper_${k}`, platform: A.G, rect, y0: FLOOR - 0.1, y1: FLOOR + 1.1, dir: [0, 0, 1], gate: 'scuppers' })])); let mark = null, fx = null, from = 0;
  const say = (stage, time, k) => { const r = FLOOD.lanes[k]; b.tell('flood', stage, time, A.world((r[0] + r[2]) / 2, FLOOR, (r[1] + r[3]) / 2), { lane: k, rect: r }); }, level = (v) => { b.awash = v; water.level = FLOOR + v; }; b.water = water;
  try {
    b.sound('receiver_flood', { node: b.rig.loc.center, volume: 1 });
    for (let i = 0; i < 2; i++) {
      const k = order[i], r = FLOOD.lanes[k], wait = i ? b.windup(1.4) : T, race = races[k]; mark = A.strip((r[0] + r[2]) / 2, r[1], (r[0] + r[2]) / 2, r[3], b.awash > 0.5 ? FLOOR + FLOOD.deep : FLOOR, r[2] - r[0] - 0.2, wait + FLOOD.run); say('telegraph', wait, k);
      for (let t = 0; t < wait; ) { const dt = yield; t += dt; if (from < FLOOD.fill) { from += dt; level(FLOOD.deep * ease.inOutQuad(Math.min(1, from / FLOOD.fill))); mark?.set?.({ from: A.world((r[0] + r[2]) / 2, FLOOR + b.awash + 0.04, r[1]), to: A.world((r[0] + r[2]) / 2, FLOOR + b.awash + 0.04, r[3]) }); } }
      race.speed = 9; race.by = 'enemy'; say('start', FLOOD.run, k); b.sound('receiver_scupper', { pos: A.world((r[0] + r[2]) / 2, FLOOR, r[1]), volume: 1 }); fx = b.loop('scupper_race', { pos: A.world((r[0] + r[2]) / 2, FLOOR + b.awash, r[1]), dir: new Vector3(0, 0, 1), length: r[3] - r[1], width: r[2] - r[0], seconds: FLOOD.run, platform: A.G }); let hit = false;
      for (let t = 0; t < FLOOD.run; ) { t += yield; if (i) level(FLOOD.deep * (1 - 0.75 * Math.min(1, t / FLOOD.run))); if (hit || t < 0.12) continue; const l = A.player(); if (l.x > r[0] && l.x < r[2] && l.z > r[1] && l.z < r[3] && l.y < FLOOR + 1 && l.y > FLOOR - 0.5 && !W.races.sheltered(race, A.P.body.pos)) hit = A.strike(20, { dir: _w.set(0, 0.1, 1), weapon: 'receiver_flood', type: 'water' }); }
      race.speed = 0; say('end', 0, k); A.drop(mark); mark = null; b.end(fx); fx = null;
    }
    for (let v = b.awash; v > 0; ) { v -= (yield) * 0.6; level(Math.max(0, v)); }
  } finally { A.drop(mark); b.end(fx); for (const k in races) { races[k].speed = 0; W.races.remove(races[k]); } W.remove(water); b.awash = 0; b.water = null; }
}
