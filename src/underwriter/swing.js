// What the balance does on the trim deck: a pan sets a block down on a marked circle, a pan or a bare hook is swung along a lane, wax falls and stays hot, the lantern throws slugs of wax in a fan, the ship's own cells are let out against the player.
// Everything is a generator for the boss module's script runner, and cleans up after itself when it is stopped half way.
import { Vector3 } from 'three';
import { clamp, damp, ease, lerp } from '../core/math.js';
import { DRUMS, FLOOR, G1, ROOM } from './arena.js';
import { broadside } from './broadside.js';
import { ARM, BLOCKS, PIVOT } from './rig.js';

const _w = new Vector3(), _u = new Vector3(), UP = new Vector3(0, 1, 0);
/** Radius in which a block hurts; how it falls out of the pan (seconds, m/s2); how high over the mark the pan stands. */ export const BURST = 2, FALL = 0.6, G = 26, OVER = 6.2;
/** Half sizes of a block that lies there as cover. */ export const HALF = [0.75, 0.575, 0.75];
/** A lane: half its length, its width with a pan and with the bare hook, how high above the floor the underside goes (slide under it), how high the hook goes when it is dragged (jump it), m/s, how long before the blow the mark stands still. */ export const LANE = { half: 9, w: 3.4, hook: 2.8, high: 1.2, low: 0.55, speed: 15, still: 0.9 };
/** Wax: radius of a circle, how long it stays hot, seconds between two burns. */ export const POOL = { r: 1.9, hot: 3, every: 0.5 };
/** Slugs: m/s, metres between two of a fan where the player is, how thick. */ export const SLUG = { v: 26, gap: 2.3, r: 0.12 };

/** A pan that can be sent somewhere: not lost, not lying on the deck. Rather not the one that went last. */
export const panFor = (b, x = 0, only = null) => { const l = (only ? [only] : b.lastArm === 'l' ? ['r', 'l'] : ['l', 'r']).filter((s) => !b.rig.arms[s].bare && !b.tipped[s]); return l[0] ?? null; };

// ── blocks
/** Ten tonnes at a time onto lit circles. Keep moving. They stay where they are put, as cover, until the last phase. After each the pan hangs open for a moment. */
export function* block(b, { count = 1, side = null, x, z, gap = 0.55, open = 3 } = {}) {
  const live = new Set(); try { for (let i = 0; i < count; i++) { live.add(b.script.run(one(b, { side, x, z, T: b.windup(i ? 1.55 : 1.8), open }))); yield () => !b.rig.arms.l.own && !b.rig.arms.r.own; yield b.gap(gap); } yield () => [...live].every((j) => j.done); } finally { for (const j of live) j.stop(); }
}
function* one(b, { side, x, z, T, open }) {
  const { arena: A, rig } = b, s = panFor(b, 0, side); if (!s) return; const h = rig.arms[s]; b.lastArm = s; let X = 0, Yy = 0, Z = 0, shot = null, mark = null; const pick = () => { const l = A.player(); X = A.clampX(x ?? l.x); Z = A.clampZ(z ?? l.z); Yy = A.ground(X, Z, x === undefined ? l.y : G1 + 4); }; pick();
  if (A.where() === 'skiff' || A.where() === 'over') return; if (A.room(X, Yy, Z) < 5) { yield* stamp(b, { count: 1 }); return; } /* there is a gallery over it: wax gets through a grating */
  try {
    h.own = true; mark = A.circle(X, Yy, Z, BURST, T); b.tell('block', 'telegraph', T, A.world(X, Yy, Z), { side: s }); b.sound('writer_servo', { node: rig.get(`yoke_${s}`), volume: 0.8 }); const p0 = h.p.clone();
    for (let t = 0; t < T; ) {
      t += yield; const left = T - t; if (x === undefined && left > 0.7) { pick(); if (A.away()) return; mark?.set?.({ pos: A.world(X, Yy + 0.03, Z) }); }
      rig.face(s, X, Z, 2); const k = ease.inOutQuad(clamp(t / (T - 0.75), 0, 1)); h.p.set(lerp(p0.x, X, k), lerp(p0.y, Yy + OVER, k) + Math.sin(k * Math.PI) * 1.2, lerp(p0.z, Z, k)); if (left <= FALL && !shot) { shot = drop(b, X, Yy, Z, left); h.own = false; h.vel.set(0, 5, 0); h.home(); }
    }
    let t = 0; while (shot?.alive && t < 0.35) t += yield; if (shot?.alive) { shot.alive = false; land(b, X, Yy, Z); } if (open) b.openPan(s, open);
  } finally { A.drop(mark); if (shot?.alive) shot.alive = false; if (!b.tipped[s]) h.own = false; /* else the ship has hold of it */ b.tell('block', 'end', 0, A.world(X, Yy, Z), { side: s }); }
}
function drop(b, x, y, z, T) {
  const { arena: A } = b, h = OVER - 0.5, v = Math.max(0, h / T - 0.5 * G * T); b.sound('writer_block', { pos: A.world(x, y + h, z), volume: 0.9 }); b.fx('ballast_drop', { pos: A.world(x, y + h, z), scale: 0.6 });
  return b.ctx.combat.spawnProjectile({ kind: 'saltblock', pos: A.world(x, y + h, z), vel: _w.set(0, -v, 0), gravity: G, damage: 0, radius: 0.12, life: 3, team: 'enemy', source: 'underwriter', onHit: (hit, p) => { const l = A.G.toLocal(p.pos.clone()); if (Math.abs(l.y - y) < 2.4) land(b, x, y, z); else b.fx('block_burst', { pos: p.pos, scale: 0.7, normal: UP.clone(), platform: A.G }); } });
}
export function land(b, x, y, z, amount = 28) {
  const { arena: A, ctx } = b, at = A.world(x, y + 0.1, z); b.tell('block', 'start', 0, at); b.fx('pan_slam', { pos: at, scale: 0.7, normal: UP.clone(), platform: A.G }); ctx.cameraRig.shake(0.3, { pos: at, radius: 18 }); if (!b.active || b.dying) return;
  const l = A.player(), d = Math.hypot(l.x - x, l.z - z); if (d < BURST + 0.05 && l.y - y < 1.7 && y - l.y < 1.9) A.strike(amount, { dir: _w.set(l.x - x, 0.4, l.z - z), push: _u.set(l.x - x, 0, l.z - z).normalize().multiplyScalar(4).setY(2.5), weapon: 'underwriter_block', point: at }); b.crush((e) => Math.hypot(e.x - x, e.z - z) < BURST && Math.abs(e.y - y) < 2.4, 120, 'underwriter_block'); stay(b, x, y, z);
}
/** A block stays as cover: only on the open deck, clear of lanes, landings, pans, other blocks and the drums, and never round anybody. The oldest goes when there are too many. */
export function stay(b, x, y, z) {
  const { arena: A, rig } = b, S = b.stones, [hx, hy, hz] = HALF; if (b.phase !== 1 || Math.abs(y - FLOOR) > 0.25 || Math.abs(x) > 17.4 || z < -29 || z > 31 || !A.clearAt(x, z, FLOOR, 1.6) || (Math.abs(x) > 12.5 && z > 2 && z < 12)) return false;
  for (const [, c] of Object.values(DRUMS)) if (Math.abs(z - c) < 3.1) return false; for (const q of [-1, 1]) if (Math.abs(x - q * ARM) < 3.2 && Math.abs(z - PIVOT.z) < 3.2) return false;
  for (const c of A.G.colliders) if (c.enabled && c.solid && ['saltblock', 'ladder', 'pillar', 'valvebox'].includes(c.kind) && !c.name.startsWith('underwriter_') && Math.hypot(Math.max(0, Math.abs(x - c.center.x) - c.half.x), Math.max(0, Math.abs(z - c.center.z) - c.half.z)) < 1.9) return false;
  let s = S.find((q) => !q.on) ?? S.reduce((p, q) => (q.at < p.at ? q : p)); for (const q of S) if (q.on && Math.hypot(q.x - x, q.z - z) < 3) s = q; if (!A.clearOf(x, z, hx, hz, FLOOR + hy * 2)) return false;
  Object.assign(s, { on: true, at: b.script.now, x, z }); const c = s.collider; c.center.set(x, FLOOR + hy, z); c.enabled = true; c.refresh(); A.G.refreshBounds(); rig.block(S.indexOf(s) + 1, true, x, FLOOR + hy, z, ((Math.round(x * 7 + z * 3) % 7) - 3) * 0.02); return true;
}
export const makeStones = (b) => Array.from({ length: BLOCKS }, (_, i) => ({ on: false, at: 0, x: 0, z: 0, collider: b.arena.G.addCollider({ name: `underwriter_block_${i + 1}`, kind: 'saltblock', surface: 'rocksalt', c: [0, FLOOR + HALF[1], 0], s: HALF.map((v) => v * 2), tags: ['dynamic'], enabled: false }) }));
/** All of them crumble. */
export function sweepStones(b, quiet = false) { b.stones.forEach((s, i) => { if (!s.on) return; s.on = false; s.collider.enabled = false; b.rig.block(i + 1, false); if (!quiet) b.fx('block_burst', { pos: b.arena.world(s.x, FLOOR + 0.5, s.z), scale: 0.8, platform: b.arena.G }); }); if (b.stones.length) b.arena.G.refreshBounds(); }

// ── lanes
/** Something heavy on a rod is swung along a lit lane through where the player is. With a pan, or `high`: its underside passes at 1.2 m, slide or crouch under it. `low` (only the bare hook): dragged a hand above the floor, jump it. Or step off the lane, or be on another level. */
export function* sweep(b, { side = null, axis = null, dir = null, low = false, name = 'sweep', half = LANE.half, warn = 1.75, amount = 26 } = {}) {
  const { rig, arena: A } = b, s = side ?? panFor(b) ?? (b.lastArm === 'l' ? 'r' : 'l'), h = rig.arms[s], w0 = A.where(); if (w0 === 'over' || b.tipped[s]) return; if (w0 === 'skiff' || w0 === 'ledge') { yield* stamp(b, { count: 2 }); return; }
  const W = h.bare ? LANE.hook : LANE.w, l0 = A.player().clone(), Y0 = w0 === 'gallery' ? G1 : FLOOR, pad = Y0 > FLOOR ? 0.3 : W / 2 - 0.5, len = (x, z, ux, uz) => [A.run(x, z, -ux, -uz, Y0, half, pad), A.run(x, z, ux, uz, Y0, half, pad)], a = new Vector3(), c = new Vector3(), look = A.P.forward ?? UP; let q = dir, mark = [], along = axis, trail = null, hum = null; b.lastArm = s;
  if (!along) { const [p, r] = len(l0.x, l0.z, 1, 0), [t, u] = len(l0.x, l0.z, 0, 1); along = Math.min(p + r, 8) + (Math.abs(look.x) > Math.abs(look.z) ? 1 : 0) > Math.min(t + u, 8) + (Math.abs(look.x) > Math.abs(look.z) ? 0 : 1) ? 'x' : 'z'; } /* down the line of sight, and from in front: a lane right across one's feet is seen by nobody */ q ??= -Math.sign(along === 'x' ? look.x : look.z) || 1; const D = new Vector3(along === 'x' ? q : 0, 0, along === 'x' ? 0 : q), H = low ? 0.12 : LANE.high;
  const pick = () => { const l = A.player(), [n, f] = len(l.x, l.z, D.x, D.z); a.set(l.x - D.x * n, Y0, l.z - D.z * n); c.set(l.x + D.x * f, Y0, l.z + D.z * f); };
  // What is dragged along the floor is a filled lane, what goes over one's head is its two edges.
  const lines = () => (low ? [0] : [-1, 1]).map((e) => [e * (W / 2 - 0.15) * D.z, e * (W / 2 - 0.15) * D.x]), wide = low ? W : 0.3;
  try {
    pick(); const T = b.windup(warn), RUN = Math.max(0.4, a.distanceTo(c) / LANE.speed), info = () => ({ side: s, low, height: low ? LANE.low : LANE.high, from: A.world(a.x, Y0, a.z), to: A.world(c.x, Y0, c.z), run: RUN, still: LANE.still }), L = lines(); mark = L.map(([ox, oz]) => A.strip(a.x + ox, a.z + oz, c.x + ox, c.z + oz, Y0, wide, T + RUN));
    b.tell(name, 'telegraph', T, A.world((a.x + c.x) / 2, Y0, (a.z + c.z) / 2), info()); b.sound('writer_servo', { node: rig.get(`yoke_${s}`), volume: 0.9 }); h.own = true; const p0 = h.p.clone();
    for (let t = 0; t < T; ) {
      t += yield; if (A.away()) return; if (t < T - LANE.still) { pick(); L.forEach(([ox, oz], i) => mark[i]?.set?.({ from: A.world(a.x + ox, Y0 + 0.03, a.z + oz), to: A.world(c.x + ox, Y0 + 0.03, c.z + oz) })); }
      rig.face(s, a.x, a.z, 2); const k = ease.inOutQuad(clamp(t / (T - 0.3), 0, 1)), k2 = ease.inQuad(clamp((t - T + 0.4) / 0.4, 0, 1)); h.p.set(lerp(p0.x, a.x - D.x * 1.5, k), lerp(lerp(p0.y, Y0 + 4.2, k), Y0 + H, k2), lerp(p0.z, a.z - D.z * 1.5, k));
    }
    const p1 = h.p.clone(); b.tell(name, 'start', RUN, A.world(a.x, Y0, a.z), info()); hum = b.hum('writer_beam_loop', { node: rig.get(`yoke_${s}`), volume: 0.9 }); trail = b.loop('beam_wake', { pos: A.world(a.x, Y0 + H, a.z), dir: D.clone(), width: W, scale: 1 }); rig.face(s, c.x, c.z, 3); let hit = false, hop = 0;
    for (let t = 0; t < RUN; ) {
      const dt = yield; t += dt; const u = Math.min(1, t / RUN), px = lerp(p1.x, c.x, u), pz = lerp(p1.z, c.z, u); if (low) { const g = A.ground(px, pz, Y0 + 2.2); hop = damp(hop, g > Y0 + 0.3 ? Math.min(2, g - Y0 + 0.2) : 0, 26, dt); } h.p.set(px, Y0 + H + hop, pz); trail?.set?.({ pos: A.world(px, Y0 + H + hop, pz) });
      const l = A.player(), dx = l.x - px, dz = l.z - pz, f = dx * D.x + dz * D.z, sd = Math.abs(dx * D.z - dz * D.x), top = l.y + A.P.body.height; if (!hit && f > -1 && f < 1.1 && sd < W / 2 + 0.2 && l.y > Y0 - 1.3 && (low ? l.y < Y0 + LANE.low : top > Y0 + LANE.high && l.y < Y0 + LANE.high + 1.5)) hit = A.strike(amount, { dir: _w.set(D.x, 0.2, D.z), push: _u.set(D.x * 6, 3.4, D.z * 6), weapon: name === 'beam' ? 'underwriter_beam' : 'underwriter_sweep' });
      b.crush((e) => Math.hypot(e.x - px, e.z - pz) < W / 2 && Math.abs(e.y - Y0 - 0.9) < 1.6, 120, 'underwriter_sweep');
    }
    b.tell(name, 'end', 0, A.world(c.x, Y0, c.z), { side: s }); for (const m of mark) A.drop(m); mark = []; b.end(trail); b.end(hum); h.own = false; h.home(); yield 0.5;
  } finally { for (const m of mark) A.drop(m); b.end(trail); b.end(hum); if (!b.tipped[s]) { h.own = false; h.home(); } }
}

// ── wax
/** Wax out of the kettle onto lit circles: it hurts as it lands, and stays hot for a while. */
export function* stamp(b, { count = 2, x, z, gap = 0.5, hot = POOL.hot } = {}) {
  const live = new Set(); try { for (let i = 0; i < count; i++) { live.add(b.script.run(drip(b, b.windup(i ? 1.3 : 1.5), { x, z, hot }))); yield gap; } yield () => [...live].every((j) => j.done); } finally { for (const j of live) j.stop(); b.tell('stamp', 'end', 0, b.arena.world(0, FLOOR, 0)); }
}
/** One circle, T seconds from now. With x and z it is aimed there; otherwise at the player until the wax is in the air. */
export function* drip(b, T, { x, y, z, amount = 18, hot = POOL.hot, quiet = false } = {}) {
  const { arena: A, rig } = b; let X = 0, Yy = 0, Z = 0, shot = null; const pick = () => { const l = A.player(); X = A.clampX(x ?? l.x); Z = A.clampZ(z ?? l.z); Yy = y ?? A.ground(X, Z, x === undefined ? l.y : G1 + 4); }; if (x === undefined && ['skiff', 'over'].includes(A.where())) return; pick(); const mark = A.circle(X, Yy, Z, POOL.r, T), FLY = Math.min(0.9, T - 0.1);
  try {
    if (!quiet) b.tell('stamp', 'telegraph', T, A.world(X, Yy, Z)); let done = false;
    for (let t = 0; t < T; ) {
      t += yield; const left = T - t; if (x === undefined && !shot && left > FLY - 0.15) { if (A.away()) return; pick(); mark?.set?.({ pos: A.world(X, Yy + 0.03, Z) }); }
      if (!shot && !done && left <= FLY) { done = true; if (!quiet || b.ctx.rng.next() < 0.5) { const f = rig.here('wax', new Vector3()), g = 14; shot = b.ctx.combat.spawnProjectile({ kind: 'wax', pos: A.world(f.x, f.y, f.z), vel: _w.set((X - f.x) / left, (Yy + 0.1 - f.y) / left + 0.5 * g * left, (Z - f.z) / left), gravity: g, damage: 0, radius: 0.05, life: left, team: 'enemy', source: 'underwriter', ignore: b.targets.hull, data: { blob: true } }); } }
    }
    if (shot) shot.alive = false; splash(b, X, Yy, Z, amount, hot, quiet);
  } finally { A.drop(mark); if (shot?.alive) shot.alive = false; }
}
function splash(b, x, y, z, amount, hot, quiet) {
  const { arena: A } = b, at = A.world(x, y + 0.05, z); if (!quiet) b.tell('stamp', 'start', hot, at); b.fx('wax_stamp', { pos: at, radius: POOL.r, normal: UP.clone(), platform: A.G }); if (!b.active || b.dying) return; const l = A.player();
  if (Math.hypot(l.x - x, l.z - z) < POOL.r + 0.05 && Math.abs(l.y - y) < 1.7) A.strike(amount, { dir: _w.set(l.x - x, 0.6, l.z - z), weapon: 'underwriter_stamp', type: 'fire', point: at }); b.crush((e) => Math.hypot(e.x - x, e.z - z) < POOL.r && Math.abs(e.y - y) < 2.2, 40, 'underwriter_stamp');
  if (hot > 0) { const h = b.loop('wax_pool', { pos: at, radius: POOL.r, normal: UP.clone(), time: hot, life: hot + 1.5, platform: A.G }); b.pools.push({ x, y, z, t: hot, next: 0.45, h }); if (!quiet) b.sound('writer_wax_hiss', { pos: at, volume: 0.7 }); }
}
/** Called every tick: whoever stands in hot wax is burnt twice a second. */
export function pools(b, dt) {
  const P = b.pools, A = b.arena; for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t -= dt; p.next -= dt; if (p.next <= 0) { p.next = POOL.every; const l = A.player(); if (Math.hypot(l.x - p.x, l.z - p.z) < POOL.r - 0.1 && l.y - p.y < 0.35 && p.y - l.y < 0.6) A.strike(6, { dir: UP, weapon: 'underwriter_wax', type: 'fire', point: A.P.body.pos }); } if (p.t <= 0) { P.splice(i, 1); b.fxs.delete(p.h); /* the effect skins over and goes by itself */ } }
}

/** The lantern flares and throws slugs of wax down lit lines that fan out through where the player is. Stand between two lines, or behind something. */
export function* fan(b, { shots = 3, lines = 5 } = {}) {
  const { arena: A, rig } = b, w = A.where(); if (w === 'over') return; if (w === 'skiff') { yield* broadside(b); return; }
  const from = rig.here('eyes', new Vector3()), T = b.windup(1.4), ends = Array.from({ length: lines }, () => new Vector3()), marks = []; let Yy = 0;
  const aim = () => { const l = A.player(), dx = l.x - from.x, dz = l.z - from.z, d = Math.max(3, Math.hypot(dx, dz)); Yy = A.ground(l.x, l.z, l.y); const m = Math.atan2(dx, dz), s = Math.min(0.5, SLUG.gap / d); ends.forEach((e, i) => { const a = m + (i - (lines - 1) / 2) * s; e.set(from.x + Math.sin(a) * d, Yy + 1.1, from.z + Math.cos(a) * d); }); return d; };
  /** The last seven metres of a line, on the floor. */ const mark = (e) => { const dx = e.x - from.x, dz = e.z - from.z, d = Math.hypot(dx, dz) || 1, k = Math.min(4.5, d - 1) / d; return [e.x - dx * k, e.z - dz * k, e.x + (dx / d) * 2.5, e.z + (dz / d) * 2.5]; };
  try {
    aim(); for (const e of ends) { const m = mark(e); marks.push(A.strip(...m, Yy, 0.5, T + shots * 0.16)); } b.tell('fan', 'telegraph', T, A.world(ends[lines >> 1].x, Yy, ends[lines >> 1].z), { lines: ends.map((e) => A.world(e.x, e.y, e.z)) }); b.flare = 1; rig.head.look = clamp(Math.atan2(ends[lines >> 1].x - from.x, ends[lines >> 1].z - from.z), -2.6, 2.6);
    for (let t = 0; t < T; ) { t += yield; if (A.away()) return; if (t < T - 0.6) { aim(); ends.forEach((e, i) => { const m = mark(e); marks[i]?.set?.({ from: A.world(m[0], Yy + 0.03, m[1]), to: A.world(m[2], Yy + 0.03, m[3]) }); }); } }
    b.tell('fan', 'start', shots * 0.16, A.world(ends[lines >> 1].x, Yy, ends[lines >> 1].z)); for (let k = 0; k < shots; k++) { for (const e of ends) slug(b, A.world(from.x, from.y, from.z), A.world(e.x, e.y, e.z), 9); yield 0.16; } yield 0.5;
  } finally { for (const m of marks) A.drop(m); b.flare = 0; b.tell('fan', 'end', 0, b.center); }
}
/** One slug of wax from a to b (world). ride: it is aimed at something on the skiff, and goes along with her (carry() in broadside.js). */
export function slug(b, from, to, damage = 9, ride = false) {
  const vel = _w.subVectors(to, from).setLength(SLUG.v); return b.ctx.combat.spawnProjectile({ kind: 'wax', pos: from, vel, damage: 0, radius: SLUG.r, life: 4, team: 'enemy', source: 'underwriter', ignore: b.targets.hull, data: { slug: true, ride }, onHit: (hit) => { if (hit?.target === b.ctx.player.target) b.arena.strike(damage, { dir: vel.clone(), point: hit.point, weapon: 'underwriter_wax', type: 'fire' }); } });
}

// ── gas
/** It lets the ship's own cells out against the player, one lane after the other, with the whistle and the lit lane of the cells as warning. Step out of the lane. The two that blow across its own lantern it leaves alone, unless somebody stands in the nearer one. */
export function* vents(b, { count = 2, ids = null } = {}) {
  const { arena: A } = b, C = b.cells; if (!C?.vent) { yield* stamp(b, { count: 2 }); return; }
  for (let i = 0; i < count; i++) {
    if (A.away() || b.ctx.time.now < A.peace) { yield 0.5; continue; } const l = A.player(), off = (id) => { const r = C.get(ROOM, id).lane.rect; return Math.max(0, r[1] - l.z, l.z - r[3]); }, list = (ids ?? ['c1', 'c2', ...(off('c4') < 0.5 ? ['c4'] : [])]).filter((id) => C.get(ROOM, id)?.state === 'full').sort((p, q) => off(p) - off(q)), id = list[0]; if (!id) { yield* stamp(b, { count: 2 }); return; }
    const c = C.get(ROOM, id), r = c.lane.rect, T = b.windup(1.2), pos = A.world((r[0] + r[2]) / 2, FLOOR, (r[1] + r[3]) / 2); const was = c.locked; if (was) C.lock(ROOM, id, false); b.mine = id; const ok = C.vent(ROOM, id, 'enemy', { warn: T }); if (was) C.lock(ROOM, id, true); if (!ok) { b.mine = null; continue; }
    b.tell('vents', 'telegraph', T, pos, { cell: id, rect: r }); yield T; b.tell('vents', 'start', 1.8, pos, { cell: id, rect: r }); yield 1.2; b.mine = null; b.tell('vents', 'end', 0, pos, { cell: id });
  }
}
