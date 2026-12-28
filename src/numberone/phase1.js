// Phase 1, "Standing order": the cowl is shut and nothing gets through. The shearer runs up and down behind it and throws cut salt at the player, a boom strikes along lit lanes, the gate belt brings robots in.
// Three pumps drive it, each under a bay of roof. A fall on one breaks it; or shoot it while its lid is up, for 3 s after the shearer has passed that end of the face.
import { Vector3 } from 'three';
import { FLOOR, G1, ROOF } from './arena.js';
import { clamp } from '../core/math.js';
import { strike } from './booms.js';
import { BLOCKS, RAIL } from './rig.js';

const _w = new Vector3(), UP = new Vector3(0, 1, 0);
/** Radius in which a block hurts; how it falls out of the roof (seconds, m/s2); how long one thrown by the shearer flies. */ export const BURST = 2.1, FALL = 0.62, G = 24, FLY = 1.1; const HALF = 0.65;

export function* phase1(b) {
  b.setPhase(1); b.targetParts = b.pumpsLeft(); for (const k of b.pumpsLeft()) b.rig.pumps[k].vT = 9; b.rig.drumT = 6; b.main(true, 0.6); b.signal('pit_boss_1', [3]); yield 1.4; for (const k of b.pumpsLeft()) b.lock(k, false); b.convoyBelt(1);
  const jobs = [b.script.run(cutter(b)), b.script.run(agenda(b)), b.script.run(foreman(b)), b.script.run(crew(b))]; try { yield () => b.pumpsLeft().length === 0; } finally { for (const j of jobs) j.stop(); b.unlockAll(); }
}
/** Up and down the face. At the left end pump 1 opens, at the right end 2 and 3 in turn; an end whose pump is scrap opens one of the others. */
function* cutter(b) {
  const S = b.rig.shearer; let side = -1, turn = 0; for (;;) {
    S.goal = side * RAIL; S.max = 6.6 + b.lost * 0.4; yield () => Math.abs(S.x - S.goal) < 0.5; b.rig.jolt.kick(1.5);
    const left = b.pumpsLeft(), mine = left.filter((k) => (side < 0 ? k === 'pump_1' : k !== 'pump_1')), pool = mine.length ? mine : left; if (pool.length) b.openPump(pool[turn++ % pool.length]); side = -side; yield 1;
  }
}
function* agenda(b) {
  const list = [() => blocks(b, { count: 2 + (b.lost > 0) }), () => strike(b), () => blocks(b, { count: 3 }), () => strike(b)];
  for (let i = 0; ; i++) { yield* list[i % list.length](); if (b.temper > 0 && i % 2) yield* blocks(b, { count: 1 + b.temper }); yield b.gap(i ? 1.3 - 0.2 * b.lost : 1.4); }
}
/** It learns: from the first broken pump on it locks the props over the others and lets them go for a few seconds, one bay at a time. */
function* foreman(b) {
  yield () => b.lost > 0; const D = b.ctx.difficulty; let last = null;
  for (;;) {
    const n = b.lost, left = b.pumpsLeft(); for (const k of left) b.lock(k, true); let t = 0; const T = (n > 1 ? 18 : 15) * Math.min(1.1, Math.max(1, D.tempo)); while (t < T && b.lost === n) t += yield;
    const pick = left.find((k) => k !== last && b.pumps[k].alive) ?? left[0]; last = pick; if (!pick || b.lost !== n) continue; b.lock(pick, false); t = 0; while (t < 7 / Math.min(1.1, D.tempo) && b.lost === n) t += yield;
  }
}
/** Robots: in on the gate belt, which it sets back when the player has reversed it; shotfirers and hewers once it has lost a pump. */
function* crew(b) {
  yield b.gap(6); for (let i = 0; ; i++) {
    if (b.count() < 3) { if (b.lost > 0 && i % 2 && b.count('shotfirer') < 1) b.call('shotfirer'); else if (b.lost > 1 && b.count('hewer') < 1) b.call('hewer'); else yield* feed(b); }
    const n = b.lost; let t = 0; while (t < b.gap(14) && b.lost === n) t += yield; yield b.gap(2);
  }
}
/** The gate belt runs in, with somebody on it. Reverse it and they go to the breaker; for ten seconds after that it leaves the switch alone. */
export function* feed(b, { type = 'drudge', count = 2 } = {}) {
  yield () => b.script.now - b.reversed > 10; b.convoyBelt(-1); b.tell('feed', 'telegraph', 1.6, b.arena.world(0, FLOOR + 1, 30)); yield 1.6; for (let i = 0; i < count && b.beltDir() < 0; i++) { b.call(type, { belt: true }); yield 1.3; } b.tell('feed', 'end', 0, b.arena.world(0, FLOOR + 1, 30));
}

/** Blocks of cut salt onto lit circles, one after another. Keep moving. They stay where they fell, as cover, until the next phase. */
export function* blocks(b, { count = 3, x, z, warn = null, gap = 0.75 } = {}) {
  const live = new Set(); try { for (let i = 0; i < count; i++) { live.add(b.script.run(block(b, warn ?? b.windup(i ? 1.55 : 1.75), { x, z }))); yield gap; } yield () => [...live].every((j) => j.done); } finally { for (const j of live) j.stop(); b.tell('blocks', 'end', 0, b.arena.world(0, FLOOR, 0)); }
}
/** One block, T seconds from now. With x and z it is aimed there; otherwise at where it believes the player is, until the block leaves. From the shearer, over the cowl; where a pillar or a low roof is in the way a slab comes off the roof instead. */
export function* block(b, T, { x, z, y, amount = 22, quiet = false, slab = false, keep = true } = {}) {
  const { arena: A } = b; let X = 0, Yy = 0, Z = 0, shot = null, thrown = false; const pick = () => { const l = b.seen(); X = A.clampX(x ?? l.x); Z = A.clampZ(z ?? l.z); Yy = y ?? A.ground(X, Z, x === undefined ? l.y : G1 + 4); }; pick(); let mark = A.circle(X, Yy, Z, BURST, T);
  const arc = () => { const m = b.rig.here('mouth', _w); return !slab && A.room(X, Yy, Z) > 7 && A.open(m.x, m.z, X, Z, 0.5) && Math.hypot(X - m.x, Z - m.z) > 5 && propsClear(A, m.x, m.z, X, Z); };
  try {
    if (!quiet) { b.tell('blocks', 'telegraph', T, A.world(X, Yy, Z)); b.lamps.aim('crown', X, Yy + 0.5, Z); }
    for (let t = 0; t < T; ) {
      t += yield; const left = T - t; if (x === undefined && !shot && !thrown && left > 0.7) { pick(); mark?.set?.({ pos: A.world(X, Yy + 0.03, Z) }); if (!quiet) b.lamps.aim('crown', X, Yy + 0.5, Z); }
      if (!shot && !thrown && left <= FLY && left > 0.75 && arc()) { shot = throwBlock(b, X, Yy, Z, left, amount, quiet, keep); thrown = true; } if (!shot && !thrown && left <= FALL) { shot = dropSlab(b, X, Yy, Z, left, amount, quiet, keep); thrown = true; }
    }
    let t = 0; while (shot?.alive && t < 0.35) t += yield; if (shot?.alive) { shot.alive = false; land(b, X, Yy, Z, amount, quiet, keep); }
  } finally { A.drop(mark); if (shot?.alive) shot.alive = false; if (!quiet) b.lamps.aim('crown'); }
}
/** Beside the king prop, which stands right in front of the middle of the rail. */ const past = (x, to) => (Math.abs(x) < 1 ? (to < 0 ? -1 : 1) : x);
/** No prop stands in the line of a throw. */ const propsClear = (A, ax, az, bx, bz) => { ax = past(ax, bx); const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); return !A.G.colliders.some((c) => { if (c.kind !== 'prop' || !c.enabled) return false; const x = c.center.x - ax, z = c.center.z - az, f = (x * dx + z * dz) / L; return f > 0 && f < L - 0.3 && Math.abs(x * dz - z * dx) / L < 0.42; }); };
/** Wherever the thing comes down: at its mark it hurts; if a prop or a robot was in the way it only breaks. */
const onHit = (b, x, y, z, amount, quiet, keep) => (hit, p) => { const l = b.arena.G.toLocal(p.pos.clone()); if (Math.hypot(l.x - x, l.z - z) < 1.6 && Math.abs(l.y - y) < 2.2) land(b, x, y, z, amount, quiet, keep); else b.fx('block_land', { pos: p.pos, scale: 0.6, normal: UP.clone(), platform: b.arena.G }); };
/** The shearer throws one so that it lands in T seconds. */
export function throwBlock(b, x, y, z, T, amount, quiet = false, keep = true) {
  const { arena: A, rig } = b, from = rig.here('mouth', new Vector3()), g = 13; from.x = past(from.x, x); const vel = new Vector3((x - from.x) / T, (y + 0.3 - from.y) / T + 0.5 * g * T, (z - from.z) / T); rig.spout.kick(-7); rig.jolt.kick(2); b.sound('numberone_block', { pos: rig.at('mouth'), volume: 0.9 }); b.fx('drum_sparks', { pos: rig.at('mouth'), scale: 0.8 });
  return b.ctx.combat.spawnProjectile({ kind: 'block', pos: A.world(from.x, from.y, from.z), vel, gravity: g, damage: 0, radius: 0.12, life: 4, team: 'enemy', source: 'numberone', onHit: onHit(b, x, y, z, amount, quiet, keep) });
}
/** A slab comes off the roof over a place. */
export function dropSlab(b, x, y, z, T, amount, quiet = false, keep = true) {
  const { arena: A, ctx } = b, h = clamp(A.room(x, y, z) - 0.35, 1, ROOF - 0.6), v = Math.max(0, h / T - 0.5 * G * T); if (!quiet || ctx.rng.next() < 0.3) b.sound('roof_tick', { pos: A.world(x, y + h, z), volume: 0.8 });
  return ctx.combat.spawnProjectile({ kind: 'block', pos: A.world(x, y + h, z), vel: _w.set(0, -v, 0), gravity: G, damage: 0, radius: 0.12, life: 3, team: 'enemy', source: 'numberone', data: { slab: true }, onHit: onHit(b, x, y, z, amount, quiet, keep) });
}
export function land(b, x, y, z, amount = 22, quiet = false, keep = true) {
  const { arena: A, ctx } = b, at = A.world(x, y + 0.1, z); if (!quiet) b.tell('blocks', 'start', 0, at); b.fx('block_land', { pos: at, scale: quiet ? 0.7 : 1, normal: UP.clone(), platform: A.G }); ctx.cameraRig.shake(0.2, { pos: at, radius: 14 }); if (!(amount > 0) || !b.active || b.dying) return;
  const l = A.player(), d = Math.hypot(l.x - x, l.z - z); if (d < BURST + 0.05 && l.y - y < 1.7 && y - l.y < 1.9 && (d < 1 || A.sees(_w.copy(at).setY(at.y + 0.7)))) A.strike(amount, { dir: _w.set(l.x - x, 0.4, l.z - z), push: new Vector3(l.x - x, 0, l.z - z).normalize().multiplyScalar(4).setY(2.5), weapon: 'numberone_block', point: at }); b.crush((e) => Math.hypot(e.x - x, e.z - z) < BURST && Math.abs(e.y - y) < 2.4, 70, 'numberone_block'); if (keep) stay(b, x, y, z);
}

/** A block stays as cover: only on the open floor, clear of belts, props, pumps, other blocks and the way in. The oldest goes when there are too many. */
export function stay(b, x, y, z) {
  const { arena: A, rig } = b, S = b.stones; if (b.phase !== 1 || Math.abs(y - FLOOR) > 0.25 || Math.abs(x) < 2.2 || z < -24 || z > 28 || Math.abs(x) > 16.4 || A.inPillar(x, z, 1.9)) return false;
  for (const c of A.G.colliders) if (c.enabled && c.solid && ['prop', 'pump', 'tub', 'crib', 'switchbox', 'fall'].includes(c.kind) && Math.hypot(Math.max(0, Math.abs(x - c.center.x) - c.half.x), Math.max(0, Math.abs(z - c.center.z) - c.half.z)) < HALF + 1.2) return false;
  let s = S.find((q) => !q.on) ?? S.reduce((p, q) => (q.at < p.at ? q : p)); for (const q of S) if (q.on && Math.hypot(q.x - x, q.z - z) < 3.2) s = q; if (!A.clearOf(x, z, HALF * 1.42, FLOOR + HALF * 2)) return false;
  Object.assign(s, { on: true, at: b.script.now, x, z }); const c = s.collider; c.center.set(x, FLOOR + HALF, z); c.half.set(HALF, HALF, HALF); c.enabled = true; c.refresh(); A.G.refreshBounds(); rig.block(S.indexOf(s) + 1, true, x, FLOOR + HALF - 0.03, z, ((Math.round(x * 7 + z * 3) % 7) - 3) * 0.05); return true;
}
/** All of them crumble. */
export function sweepStones(b, quiet = false) { b.stones.forEach((s, i) => { if (!s.on) return; s.on = false; s.collider.enabled = false; b.rig.block(i + 1, false); if (!quiet) b.fx('fall_slump', { pos: b.arena.world(s.x, FLOOR + 0.3, s.z), scale: 0.5, platform: b.arena.G }); }); if (b.stones.length) b.arena.G.refreshBounds(); }
export const makeStones = (b) => Array.from({ length: BLOCKS }, (_, i) => ({ on: false, at: 0, x: 0, z: 0, collider: b.arena.G.addCollider({ name: `numberone_block_${i + 1}`, kind: 'crib', surface: 'rocksalt', c: [0, FLOOR + HALF, 0], s: [HALF * 2, HALF * 2, HALF * 2], tags: ['dynamic'], enabled: false }) }));
