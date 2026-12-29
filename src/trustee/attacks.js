// What it does with the pond and whoever is on it: the charge down a lane with the share, seals that hold one's feet, a wall of rime out of the spray bar, glaze over the bank, the cold snap, the floes, a ring of seals with one gap, and the share swung round on its beams.
// Everything is a generator for the boss module's script runner, and cleans up after itself when it is stopped half way.
import { Vector3 } from 'three';
import { clamp, ease, lerp, wrapPi } from '../core/math.js';
import { BANK, CELL, GRID, ICE_Y, KIOSKS, PLINTH, POND, ROOM, SHEET, WALL as EDGE } from './arena.js';
import { HULL, PACE, SHARE } from './drive.js';
import { BOOM } from './rig.js';
import { WALL } from './walls.js';

const _w = new Vector3(), _u = new Vector3(), UP = new Vector3(0, 1, 0);
/** The charge: half the width of what hits, how far over the edge of a bank the share comes, seconds before the start from which the lane stands still, how long it is stuck, how long two runners hang clear. */ export const CHARGE = { half: 2.35, over: 2.4, still: 0.9, stuck: 2, lift: 3 };
/** Seals: radius, how long they hold, seconds in the air. */ export const SEAL = { r: 1.6, hold: 3, fly: 0.8 };
/** Glaze over a bank: how far to either side, how long it lies. */ export const GLAZE = { half: 3.6, seconds: 12 };
/** The cold snap: how long one has, m/s of the front, how far it goes, how long it holds, how high over the ice it starts. */ export const SNAP = { warn: 2.6, speed: 26, reach: 46, hold: 3, y: 1.4 };
/** Floes: how long they are dark, how long there is water. */ export const FLOE = { warn: 1.2, open: 7 };
/** The share swung round: how far out its end is, what is under the machine itself (stand clear of it), radians a second, how much of a turn; low (jump it) and high (get under it). */ export const SWING = { r: SHARE + BOOM, hub: 7, w: 1.6, arc: 4.4, lead: 1.95, low: 0.55, high: 1.2, still: 0.9 };

// ── the charge
/** It turns to the player, the lane lies on the ice, stands still for 0.9 s, and then it comes. It cannot stop on ice: into a bank, and there it sticks, with two runners clear of the ice. */
export function* charge(b, { warn = 2, amount = 30, wait = 4 } = {}) {
  const { arena: A, drive: D, rig } = b, L = {}; let mark = null, hum = null, wake = null; const aim = () => { const l = A.player(), d = Math.hypot(l.x - D.x, l.z - D.z) || 1; L.ux = (l.x - D.x) / d; L.uz = (l.z - D.z) / d; L.d = d; L.run = A.run(D.x, D.z, L.ux, L.uz, HULL[1]); };
  const good = () => { const w = A.where(); if (w === 'water' || w === 'far') return false; aim(); const l = A.player(), out = Math.max(0, Math.abs(l.x) - POND[0], Math.abs(l.z) - POND[1]), slack = w === 'kiosk' ? 3.6 : out > 0 ? out / Math.max(0.3, Math.abs(l.x) > POND[0] ? Math.abs(L.ux) : Math.abs(L.uz)) + 0.6 : 0; return L.d > 9 && L.d < 40 && L.run > 11 && L.run + slack > L.d; };
  for (let t = 0; !good(); ) { if ((t += yield) > wait) { yield* seal(b, { count: 2 }); return; } }
  try {
    const T = b.windup(warn); D.still(26); const ends = () => { const to = L.run + CHARGE.over, y = ICE_Y; return [D.x + L.ux * 3, D.z + L.uz * 3, D.x + L.ux * to, D.z + L.uz * to, y]; }, info = () => { const [x0, z0, x1, z1] = ends(); return { from: A.world(x0, ICE_Y, z0), to: A.world(x1, ICE_Y, z1), run: L.run / PACE.charge + 0.3, still: CHARGE.still, width: CHARGE.half * 2 }; };
    aim(); mark = A.strip(...ends(), CHARGE.half * 2, T); b.tell('charge', 'telegraph', T, A.world(D.x, ICE_Y, D.z), info()); rig.share.target = 0.3; b.sound('trustee_servo', { node: rig.loc.center, volume: 0.9 });
    for (let t = 0; t < T; ) { t += yield; if (t < T - CHARGE.still) { aim(); const [x0, z0, x1, z1] = ends(); mark?.set?.({ from: A.world(x0, ICE_Y + 0.04, z0), to: A.world(x1, ICE_Y + 0.04, z1) }); } else { D.vx = D.vz = 0; rig.pitch.target = -0.03; } D.turn = Math.atan2(-L.ux, -L.uz); }
    rig.share.target = 0; rig.pitch.target = 0.02; const run = info().run; b.tell('charge', 'start', run, A.world(D.x, ICE_Y, D.z), info()); hum = b.hum('trustee_charge', { node: rig.loc.share, volume: 1, loop: false }); wake = b.loop('plough_wake', { node: rig.loc.share, dir: new Vector3(L.ux, 0, L.uz), width: 4.4, scale: 1 });
    D.mode = 'own'; D.yaw = Math.atan2(-L.ux, -L.uz); D.w = 0; let v = 4, hit = false, bank = false, struck = false; const goal = L.run - HULL[0];
    for (let s = 0, t = 0; !bank && t < 5; ) {
      const dt = yield; t += dt; v = Math.min(PACE.charge, v + 46 * dt); const x = D.x, z = D.z; s += v * dt; D.vx = L.ux * v; D.vz = L.uz * v; D.x += D.vx * dt; D.z += D.vz * dt; D.fit(); bank = s >= goal - 0.05 || Math.hypot(D.x - x, D.z - z) < v * dt * 0.5;
      if (!hit) { hit = ram(b, amount, bank ? SHARE + CHARGE.over : SHARE + 0.7); struck ||= hit; } mow(b);
    }
    mark && A.drop(mark); mark = null; b.end(wake); wake = null; D.vx = D.vz = 0; D.still(8); const at = A.world(D.x + L.ux * SHARE, ICE_Y + 0.4, D.z + L.uz * SHARE); b.tell('charge', 'end', 0, at, { bank: true, hit: struck }); b.fx('bank_slam', { pos: at, scale: 1.2, normal: _w.set(-L.ux, 0.6, -L.uz).normalize().clone(), platform: A.G }); b.sound('trustee_bank', { pos: at, volume: 1 }); b.ctx.cameraRig.shake(0.5, { pos: at, radius: 30 }); rig.jolt.kick(-7); rig.pitch.target = -0.05;
    yield 0.2; const side = b.phase === 1 ? b.flank() : 0, f = Math.sqrt(b.ctx.difficulty.tempo); if (side) yield* b.slew(side); b.hang(side, CHARGE.lift); yield CHARGE.stuck / f; if (side) yield () => !b.left(1).some((q) => q.open); rig.level();
    /* and out of it again, backwards */ D.mode = 'own'; for (let t = 0; t < 0.8; ) { const dt = yield; t += dt; const k = 7 * Math.sin((Math.PI * t) / 0.8); D.vx = -L.ux * k; D.vz = -L.uz * k; D.x += D.vx * dt; D.z += D.vz * dt; D.fit(); }
  } finally { A.drop(mark); b.end(wake); if (hum) b.end(hum); rig.level(); rig.share.target = 0; if (D.mode === 'own') D.still(); }
}
/** Whoever is in front of the share, or under it, now. */
export function ram(b, amount, ahead = SHARE + 0.6, back = -2) {
  const { arena: A, drive: D } = b, l = A.player(), [u, f] = D.from(l.x, l.z); if (Math.abs(u) > CHARGE.half + 0.3 || f < back || f > ahead || l.y > ICE_Y + 2.4 || l.y < ICE_Y - 0.6) return false; if (!A.onPond(l.x, l.z) && l.y > BANK + 1.2) return false;
  const s = (Math.sign(u) || 1) * 7; return A.strike(amount, { dir: _w.set(D.fx, 0.2, D.fz), push: _u.set(D.fx * 7 - D.fz * s, 4, D.fz * 7 + D.fx * s), weapon: 'trustee_plough' });
}
/** Its own walls and its own people do not stop it. */
export function mow(b, amount = 160) { const { arena: A, drive: D } = b; for (const w of b.walls.list) if (w.on) { const [u, f] = D.from(w.x, w.z); if (Math.abs(u) < 3.4 && Math.abs(f) < SHARE + 0.6) b.walls.drop(w); } b.crush((e) => { const [u, f] = D.from(e.x, e.z); return Math.abs(u) < CHARGE.half + 0.2 && f > -2 && f < SHARE + 0.5 && e.y < ICE_Y + 3; }, amount, 'trustee_plough'); void A; }

// ── seals
/** Dies out of the press, down onto lit circles: whoever stands there is held by the feet for three seconds. A dash breaks it. */
export function* seal(b, { count = 2, x, z, gap = 0.55, hold = SEAL.hold } = {}) { const live = new Set(); try { for (let i = 0; i < count; i++) { live.add(b.script.run(stamp(b, b.windup(i ? 1.3 : 1.5), { x, z, hold }))); yield gap; } yield () => [...live].every((j) => j.done); } finally { for (const j of live) j.stop(); b.tell('seal', 'end', 0, b.eyes); } }
/** One of them, T seconds from now. With x and z it is aimed there; otherwise at the player until it is in the air. */
export function* stamp(b, T, { x, y, z, amount = 12, r = SEAL.r, hold = SEAL.hold, quiet = false } = {}) {
  const { arena: A, rig } = b; let X = 0, Y = 0, Z = 0, shot = null, done = false; const pick = () => { const l = A.player(); X = A.clampX(x ?? l.x); Z = A.clampZ(z ?? l.z); Y = y ?? A.ground(X, Z, x === undefined ? l.y : BANK + 0.4); }; if (x === undefined && A.where() === 'far') return; pick(); const mark = A.circle(X, Y, Z, r, T);
  try {
    if (!quiet) b.tell('seal', 'telegraph', T, A.world(X, Y, Z));
    for (let t = 0; t < T; ) {
      t += yield; const left = T - t; if (x === undefined && !shot && left > SEAL.fly - 0.1) { if (A.where() === 'far') return; pick(); mark?.set?.({ pos: A.world(X, Y + 0.04, Z) }); }
      if (!done && left <= SEAL.fly) { done = true; const f = rig.here('die', new Vector3()), g = 9; b.press(); if (!quiet) b.sound('trustee_seal_fire', { node: rig.loc.die, volume: 0.9 }); shot = b.ctx.combat.spawnProjectile({ kind: 'stamp', pos: A.world(f.x, f.y, f.z), vel: _w.set((X - f.x) / left, (Y + 0.1 - f.y) / left + 0.5 * g * left, (Z - f.z) / left), gravity: g, damage: 0, radius: 0.05, life: left, team: 'enemy', source: 'trustee', data: { slug: true } }); /* it goes over whatever stands in the way */ shot.radius = 0; }
    }
    if (shot) shot.alive = false; land(b, X, Y, Z, r, amount, hold, quiet);
  } finally { A.drop(mark); if (shot?.alive) shot.alive = false; }
}
function land(b, x, y, z, r, amount, hold, quiet) {
  const { arena: A } = b, at = A.world(x, y + 0.03, z), wet = !!A.hole(x, z); if (!quiet) b.tell('seal', 'start', wet ? 0 : hold, at, { radius: r }); if (!b.active || b.dying) return; const l = A.player(), near = Math.hypot(l.x - x, l.z - z) < r + 0.05 && l.y - y < 1.4 && y - l.y < 1.6; let what = wet ? 'water' : 'floor';
  if (wet) b.fx('impact_water', { pos: at, scale: 1, normal: UP.clone(), platform: A.G }); else { b.mark(x, y, z); b.fx('stamp_mark', { pos: at, normal: UP.clone(), radius: r * 0.6, platform: A.G }); }
  if (near && A.strike(amount, { dir: _w.set(l.x - x, 0.6, l.z - z), weapon: 'trustee_seal', type: 'cold', point: at }) && !wet && A.grip(hold, 'seal')) { what = 'player'; b.fx('seal_hold', { pos: A.P.body.pos, seconds: hold, platform: A.G }); }
  b.crush((e) => Math.hypot(e.x - x, e.z - z) < r && Math.abs(e.y - y - 0.9) < 1.6, 30, 'trustee_seal'); b.ctx.events.emit('trustee:seal', { id: ++b.sealed, pos: at.clone(), what });
}
/** Seals all round the player, circle beside circle, and one gap. */
export function* ring(b, { seed = null } = {}) {
  const { arena: A, ctx } = b, w = A.where(); if (w === 'far' || w === 'water' || w === 'stage') { yield* seal(b, { count: 2 }); return; } const l = A.player().clone(), T = b.windup(2.4), S = 3, R = 1.75, cells = [], jobs = [], body = A.P.body, base = A.ground(l.x, l.z, l.y);
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = l.x + (i + (j & 1 ? 0.5 : 0)) * S, z = l.z + j * S * 0.87, d = Math.hypot(x - l.x, z - l.z); if (d > S * 2.7 || Math.abs(x) > EDGE[0] || Math.abs(z) > EDGE[1] || A.hole(x, z)) continue; const [u, f] = b.drive.from(x, z); if (Math.abs(u) < 3 && Math.abs(f) < 7) continue; const y = A.ground(x, z, l.y + 0.4); if (Math.abs(y - base) > 1.4) continue; cells.push({ x, y, z, d }); }
  // The gap: near, with room to stand and nothing in between, and where the player is looking if there is one there.
  const eye = A.world(l.x, l.y + 0.7, l.z), fit = cells.filter((c) => c.d > 1.4 && c.d < S * 1.6 && Math.abs(c.y - base) < 0.45 && A.clearAt(c.x, c.z, 0.4) && !ctx.physics.overlapsCapsule(A.world(c.x, c.y + 0.04, c.z, _u), body.radius + 0.1, 1.8, 0.03) && ctx.physics.clearLine(eye, A.world(c.x, c.y + 0.9, c.z))), look = A.P.forward, seen = look ? fit.filter((c) => ((c.x - l.x) * look.x + (c.z - l.z) * look.z) / c.d > 0.45) : [], from = seen.length ? seen : fit, safe = from[Math.floor((seed ?? ctx.rng.next()) * from.length) % (from.length || 1)] ?? { x: l.x, y: base, z: l.z }, gap = A.world(safe.x, safe.y ?? base, safe.z);
  b.tell('ring', 'telegraph', T, gap, { gap: gap.clone() }); b.sound('trustee_seal_fire', { node: b.rig.loc.die, volume: 1 });
  try { for (const c of cells) if (Math.hypot(c.x - safe.x, c.z - safe.z) > R + 0.5) jobs.push(b.script.run(stamp(b, T + Math.min(0.4, c.d * 0.04), { x: c.x, y: c.y, z: c.z, r: R, quiet: true, amount: 20, hold: 1.5 }))); yield T; b.tell('ring', 'start', 1, gap, { gap: gap.clone() }); yield () => jobs.every((j) => j.done); yield 0.6; } finally { for (const j of jobs) j.stop(); b.tell('ring', 'end', 0, gap); }
}

// ── rime and glaze
/** The spray bar lays a wall behind it as it goes. */
export function* wall(b, { count = 6 } = {}) {
  const { arena: A, drive: D, rig } = b, T = b.windup(1); let spray = null; const at = () => A.world(...((p) => [p[0], ICE_Y, p[1]])(D.spot(0, 7.6)));
  try {
    b.tell('wall', 'telegraph', T, at()); rig.spray.target = 1; yield T; b.tell('wall', 'start', count * 0.3, at()); b.sound('trustee_wall', { node: rig.loc.nozzle, volume: 1 }); spray = b.loop('spray_fan', { node: rig.loc.nozzle, dir: new Vector3(0, 0, 1), scale: 1.2 }); let lx = 1e9, lz = 1e9, n = 0;
    for (let t = 0; n < count && t < 5; ) { t += yield; const [x, z] = D.spot(0, 7.8); if (Math.hypot(x - lx, z - lz) < WALL.l) continue; lx = x; lz = z; n++; if (!A.onPond(x, z, -1.6) || A.onPlinth(x, z, 1.7) || A.hole(x, z)) continue; b.walls.raise(x, z, D.yaw + Math.PI / 2, WALL.seconds); }
  } finally { b.end(spray); rig.spray.target = 0; b.tell('wall', 'end', 0, b.eyes); }
}
/** Brine over the bank where the player stands: twelve seconds of ice under their feet. */
export function* glaze(b) {
  const { arena: A, rig } = b, w = A.where(); if (w !== 'bank') { yield* seal(b, { count: 2 }); return; } const l = A.player(), H = GLAZE.half, q = Math.abs(l.x) > POND[0] ? ['x', Math.sign(l.x)] : ['z', Math.sign(l.z)], inner = q[0] === 'x' ? POND[0] : POND[1], outer = q[0] === 'x' ? EDGE[0] : EDGE[1], along = clamp(q[0] === 'x' ? l.z : l.x, -(q[0] === 'x' ? EDGE[1] : EDGE[0]) + H, (q[0] === 'x' ? EDGE[1] : EDGE[0]) - H), mid = (q[1] * (inner + outer)) / 2, [x, z] = q[0] === 'x' ? [mid, along] : [along, mid], half = q[0] === 'x' ? [(outer - inner) / 2, H] : [H, (outer - inner) / 2], T = b.windup(1.4), at = A.world(x, BANK, z); let mark = null, spray = null;
  try { mark = q[0] === 'x' ? A.strip(x - half[0], z, x + half[0], z, BANK, half[1] * 2, T) : A.strip(x, z - half[1], x, z + half[1], BANK, half[0] * 2, T); b.tell('glaze', 'telegraph', T, at, { rect: [x - half[0], z - half[1], x + half[0], z + half[1]] }); spray = b.loop('spray_fan', { node: rig.loc.nozzle, dir: at.clone().sub(b.center).normalize(), scale: 1.6 }); rig.spray.target = 1; yield T; b.tell('glaze', 'start', GLAZE.seconds, at, { rect: [x - half[0], z - half[1], x + half[0], z + half[1]] }); b.sound('trustee_glaze', { pos: at, volume: 1 }); b.glazed(x, z, ...half, GLAZE.seconds); b.fx('freeze_front', { from: A.world(x - half[0], BANK + 0.03, z), to: A.world(x + half[0], BANK + 0.03, z), seconds: 0.5, width: half[1] * 2, platform: A.G }); } finally { A.drop(mark); b.end(spray); rig.spray.target = 0; b.tell('glaze', 'end', 0, at); }
}

// ── the cold snap
/** Everything it has, at once, from the middle outwards. Whoever it can see is held and hurt: be behind something. */
export function* snap(b, { warn = SNAP.warn, amount = 25 } = {}) {
  const { arena: A, ctx, rig } = b, T = Math.max(1.8, warn / Math.sqrt(ctx.difficulty.tempo)), at = A.world(b.drive.x, ICE_Y + SNAP.y, b.drive.z); let fx = null;
  try {
    b.tell('snap', 'telegraph', T, at); ctx.events.emit('trustee:snap', { stage: 'warn', time: T, pos: at.clone() }); fx = b.loop('drum_frost', { node: rig.loc.header_c, scale: 1.6, seconds: T }); for (let t = 0; t < T; ) { t += yield; b.chill = t / T; }
    b.chill = 0; b.flare = 2; b.press(); rig.jolt.kick(-8); b.tell('snap', 'start', SNAP.reach / SNAP.speed, at); ctx.events.emit('trustee:snap', { stage: 'blow', time: SNAP.reach / SNAP.speed, pos: at.clone(), radius: SNAP.reach }); b.fx('cold_snap', { pos: at, radius: SNAP.reach, seconds: SNAP.reach / SNAP.speed, platform: A.G }); ctx.cameraRig.shake(0.4, { pos: at, radius: 60 }); let hit = false;
    for (let r = 4; r < SNAP.reach; ) { r += SNAP.speed * (yield); if (hit) continue; const l = A.player(), d = Math.hypot(l.x - b.drive.x, l.z - b.drive.z); if (d > r || d < r - 6) continue; hit = true; if (b.sees()) { if (A.strike(amount, { dir: _w.set(l.x, 0.1, l.z), weapon: 'trustee_snap', type: 'cold' })) A.grip(SNAP.hold, 'snap'); } }
  } finally { b.chill = 0; b.end(fx); b.tell('snap', 'end', 0, at); }
}

// ── the pond comes apart
const cell = (i, j) => [-POND[0] + i * CELL[0], -POND[1] + j * CELL[1], -POND[0] + (i + 1) * CELL[0], -POND[1] + (j + 1) * CELL[1]];
/** Floes that go dark and then go: always the one the player stands on, never the two under itself, and always one left beside theirs. */
export function* floe(b, { count = 6, seconds = FLOE.open, seed = null } = {}) {
  const { arena: A, ctx } = b, l = A.player(), I = clamp(Math.floor((l.x + POND[0]) / CELL[0]), 0, GRID[0] - 1), J = clamp(Math.floor((l.z + POND[1]) / CELL[1]), 0, GRID[1] - 1), mine = A.onPond(l.x, l.z), rnd = () => seed ?? ctx.rng.next(), free = []; for (let i = 0; i < GRID[0]; i++) for (let j = 0; j < GRID[1]; j++) { const c = cell(i, j); if (j === 2 && (i === 1 || i === 2)) continue; if (A.hole((c[0] + c[2]) / 2, (c[1] + c[3]) / 2)) continue; free.push({ i, j, c, own: mine && i === I && j === J, k: rnd() }); }
  // The one to go to: the neighbour whose edge is nearest.
  let safe = null; if (mine) { let best = 1e9; for (const f of free) { if (f.own) continue; const dx = Math.max(f.c[0] - l.x, l.x - f.c[2], 0), dz = Math.max(f.c[1] - l.z, l.z - f.c[3], 0), d = Math.hypot(dx, dz); if (d < best) { best = d; safe = f; } } for (const [i, j] of [[1, 2], [2, 2]]) { const c = cell(i, j), d = Math.hypot(Math.max(c[0] - l.x, l.x - c[2], 0), Math.max(c[1] - l.z, l.z - c[3], 0)); if (d < best) { best = d; safe = null; } } }
  const go = [...free.filter((f) => f.own), ...free.filter((f) => !f.own && f !== safe).sort((p, q) => p.k - q.k)].slice(0, Math.min(count, Math.max(1, free.length - 6))), T = FLOE.warn, pos = go[0] ? A.world((go[0].c[0] + go[0].c[2]) / 2, ICE_Y, (go[0].c[1] + go[0].c[3]) / 2) : b.eyes.clone(); if (!go.length) { yield 0.3; return; }
  b.tell('floe', 'telegraph', T, pos, { cells: go.map((f) => f.c) }); b.press(); ctx.events.emit('trustee:floe', { cells: go.map((f) => [...f.c]), time: T }); b.cut = true; for (const f of go) ctx.convoyArt?.sheets?.hole?.(ROOM, SHEET, { rect: f.c }, { seconds, by: 'trustee', warn: T });
  yield T; b.tell('floe', 'start', seconds, pos, { cells: go.map((f) => f.c) }); b.sound('trustee_floe', { pos, volume: 1 }); ctx.cameraRig.shake(0.3, { pos, radius: 50 }); yield 0.6; b.tell('floe', 'end', 0, pos);
}

// ── the share on its beams
/** Round it goes, low and then back again high: jump the one, get under the other, or be out of its reach. */
export function* swing(b, { first = null, count = 2, dir = null } = {}) {
  const { arena: A, drive: D, rig } = b, w0 = A.where(), l0 = A.player(); if (w0 === 'water' || w0 === 'far' || Math.hypot(l0.x - D.x, l0.z - D.z) > SWING.r + 5) { yield* seal(b, { count: 3 }); return; }
  let low = first === null ? true : first === 'low', q = dir ?? b.ctx.rng.sign(), hub = null, mark = [], hum = null, wake = null; const bear = () => { const l = A.player(); return Math.atan2(-(l.x - D.x), -(l.z - D.z)); };
  const lay = () => { const n = low ? [0] : [-1, 1], e = SWING.w / 2; n.forEach((s, i) => { const [x0, z0] = D.spot(s * e, -SWING.hub), [x1, z1] = D.spot(s * e, -SWING.r - 0.2); if (mark[i]) mark[i].set?.({ from: A.world(x0, ICE_Y + 0.05, z0), to: A.world(x1, ICE_Y + 0.05, z1) }); else mark[i] = A.strip(x0, z0, x1, z1, ICE_Y, low ? SWING.w : 0.3, 30); }); };
  try {
    D.mode = 'own'; D.vx = D.vz = 0;
    for (let i = 0; i < count; i++) {
      const T = b.windup(i ? 1.5 : 2.1), W = 1.65 * Math.min(1.12, b.ctx.difficulty.tempo), y0 = D.yaw, a0 = i ? D.yaw : bear() - q * SWING.lead, turn = i ? 0 : wrapPi(a0 - y0); const info = () => ({ swing: true, low, height: low ? SWING.low : SWING.high, hub: A.world(D.x, ICE_Y, D.z), inner: SWING.hub, reach: SWING.r, dir: q, speed: W, arc: SWING.arc, run: SWING.arc / W, still: SWING.still });
      hub ??= A.circle(D.x, ICE_Y, D.z, SWING.hub, T + (SWING.arc / W) * count + 2); b.tell('swing', 'telegraph', T, A.world(D.x, ICE_Y, D.z), info()); if (!i) b.sound('trustee_servo', { node: rig.loc.center, volume: 1 }); rig.boom.target = BOOM; rig.high.target = low ? 0.05 : 1.55; rig.share.target = 0;
      for (let t = 0; t < T; ) { t += yield; const k = ease.inOutQuad(clamp(t / Math.max(0.6, T - 0.7), 0, 1)); D.yaw = wrapPi(y0 + turn * k); lay(); }
      b.tell('swing', 'start', SWING.arc / W, A.world(D.x, ICE_Y, D.z), info()); hum = b.hum('trustee_swing', { node: rig.loc.share, volume: 1, loop: false }); wake = b.loop('swing_wake', { node: rig.loc.share, dir: new Vector3(q, 0, 0), width: 4, scale: 1 }); let hit = false;
      for (let a = 0; a < SWING.arc; ) {
        const dt = yield, m = W * Math.min(1, 0.3 + a * 3) * dt; a += m; D.yaw = wrapPi(D.yaw + q * m); D.w = q * W; lay(); const l = A.player(), [u, f] = D.from(l.x, l.z), top = l.y + A.P.body.height, body = Math.hypot(u, f) < SWING.hub - 0.35 && Math.abs(u) < HULL[1] + 0.5 && Math.abs(f) < SHARE + 0.3;
        if (!hit && l.y < ICE_Y + 3 && (body || (f > SWING.hub - 0.5 && f < SWING.r + 0.4 && Math.abs(u) < 0.6 && l.y > ICE_Y - 0.6 && (low ? l.y < ICE_Y + SWING.low : top > ICE_Y + SWING.high)))) hit = A.strike(26, { dir: _w.set(-D.fz * -q, 0.2, D.fx * -q), push: _u.set(D.fx * 3 + D.fz * q * 7, 3.6, D.fz * 3 - D.fx * q * 7), weapon: 'trustee_swing' });
        b.crush((e) => { const [eu, ef] = D.from(e.x, e.z); return ef > 0 && ef < SWING.r && Math.abs(eu) < 0.9 && e.y < ICE_Y + 2.4; }, 120, 'trustee_swing');
      }
      b.end(hum); b.end(wake); hum = wake = null; for (const m of mark) A.drop(m); mark = []; b.tell('swing', 'end', 0, A.world(D.x, ICE_Y, D.z)); low = !low; q = -q; D.w = 0; yield 0.1;
    }
  } finally { A.drop(hub); for (const m of mark) A.drop(m); b.end(hum); b.end(wake); rig.boom.target = 0; rig.high.target = 0; D.w = 0; D.still(); b.tell('swing', 'end', 0, b.eyes); }
}
export { cell, lerp, KIOSKS, PLINTH };
