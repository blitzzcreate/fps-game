// Phase 3, "Last shift": the cowl is gone, the shearer stands in the middle and the drum turns in the open. Everything at once, in patterns with one safe place; after each it chokes for 5 s and the drum lies open to fire.
// The king prop holds the bay over the drum. Its plate, hit at any other time, staggers it at once: 6.5 s. It sets the prop again afterwards.
// The main flickers: it goes out while the drum is choked (the drum gives light then) and is always on during a pattern, because rows of falling roof cannot be read in the dark.
import { Vector3 } from 'three';
import { FLOOR, FRONT } from './arena.js';
import { BURST, block, blocks, sweepStones } from './phase1.js';

const _v = new Vector3(), _w = new Vector3();
/** Bays of the room from the back to the machine. */ const ROWS = [['f1', 'f4', 'f7', 'f10'], ['f13', 'p3'], ['f2', 'f5', 'f8', 'f11'], ['p1', 'p2'], ['f3', 'f6', 'f9', 'f12']], ALL = ROWS.flat();

export function* phase3(b, fresh) {
  const { rig } = b; b.setPhase(3); b.targetParts = []; b.stagger(true); b.lock('k', true); if (!fresh) yield 0.5; b.signal('pit_boss_3', [9], { count: false }); b.main(true, 0.8); sweepStones(b, true); rig.shearer.goal = 0; rig.drumT = 9; b.lamps.all(1); yield fresh ? 0.6 : 1.4; b.uncowl(); if (!fresh) yield 1.6; b.raise(b.fallen(), true); b.convoyBelt(1, 10); b.stagger(false); b.shock = false;
  const plate = b.script.run(king(b)); try {
    for (let round = 0; ; round++) {
      b.shock = false; const job = b.script.run(pattern(b, round)); try { yield () => job.done || b.shock; } finally { job.stop(); } const hit = b.shock; if (hit) yield* reel(b); yield* choke(b, { seconds: hit ? 6.5 : 5, cause: hit ? 'roof' : 'pattern' }); if (b.drumLeft <= 0) return;
      if (round > 0 && b.count('hewer') < 1) b.call('hewer'); else if (b.count() < 2) b.call('drudge'); yield b.gap(0.9);
    }
  } finally { plate.stop(); }
}
/** The plate of the king prop: locked at first, then free, until the bay has been dropped. When the choke is over it puts the prop back up, very neatly, and holds it locked for a while. */
function* king(b) { yield 5 / Math.min(1.1, b.ctx.difficulty.tempo); for (;;) { b.kingFree = true; if (!b.staggered) b.lock('k', false); yield () => b.bay('k')?.state === 'down' && !b.staggered; b.kingFree = false; b.raise(['k']); b.lock('k', true); yield 13 * Math.min(1.15, Math.max(1, b.ctx.difficulty.tempo)); yield () => !b.staggered; } }
/** Two things a round, three when it is losing patience. */
function* pattern(b, round) { const list = [rows, fan, volley, fan]; for (let i = 0; i < 2; i++) { yield* list[(round + i) % list.length](b); yield b.gap(0.5); } if (b.temper > 0) { yield* blocks(b, { count: 1 + b.temper }); yield b.gap(0.4); } }
export function* volley(b) { yield* blocks(b, { count: 4, gap: 0.6 }); }

/** The roof comes down across the room, row after row, and between the bays in slabs. One place is left standing: a bay near the player, or a gap in the marks where there is none. */
export function* rows(b, { seed = null } = {}) {
  const { arena: A, ctx } = b; b.raise(b.fallen(), true); yield 0.35;
  const l = b.seen().clone(), Y0 = A.footing(), T = b.windup(2.5), floor = Y0 < FLOOR + 0.8 && l.z < 31, S = 3.7, mid = (n) => { const [x0, z0, x1, z1] = b.bay(n).rect; return [(x0 + x1) / 2, (z0 + z1) / 2]; }, jobs = [], cells = [], pump = (n) => n[0] === 'p' && b.pumps[`pump_${n[1]}`].alive;
  // The bay that stays up: near, but not where the player stands already, on this level, with nothing in between.
  const near = floor ? ALL.filter((n) => b.bay(n)?.state === 'up' && !pump(n) && !A.G.colliders.some((c) => c.enabled && c.kind === 'fall' && Math.hypot(c.center.x - mid(n)[0], c.center.z - mid(n)[1]) < 1.5)).map((n) => ({ n, x: mid(n)[0], z: mid(n)[1], d: Math.hypot(mid(n)[0] - l.x, mid(n)[1] - l.z) })).filter((q) => q.d < 9.5 && Math.hypot(Math.max(0, Math.abs(l.x - q.x) - 1.7), Math.max(0, Math.abs(l.z - q.z) - 1.7)) > BURST + 0.4 && A.open(l.x, l.z, q.x, q.z, 0.5)).sort((p, q) => p.d - q.d) : [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = l.x + (i + (j & 1 ? 0.5 : 0)) * S, z = l.z + j * S * 0.87, d = Math.hypot(x - l.x, z - l.z); if (d > S * 2.7 || !A.clearAt(x, z, Y0, 0.5)) continue; const y = A.ground(x, z, Y0 + 0.8); if (Math.abs(y - Y0) > 1.4) continue; cells.push({ x, y, z, d }); }
  let safe = near[Math.floor((seed ?? ctx.rng.next()) * Math.min(2, near.length))] ?? null; if (!safe) { const q = cells.filter((c) => c.d > 1.5 && c.d < S * 1.5 && Math.abs(c.y - Y0) < 0.4); safe = q[Math.floor((seed ?? ctx.rng.next()) * q.length) % (q.length || 1)] ?? { x: l.x, z: l.z + 60 }; }
  const bay = !!safe.n, pos = A.world(safe.x, Y0, safe.z), free = (x, z) => (bay ? Math.hypot(Math.max(0, Math.abs(x - safe.x) - 1.7), Math.max(0, Math.abs(z - safe.z) - 1.7)) < BURST + 0.3 : Math.hypot(x - safe.x, z - safe.z) < BURST + 0.55), under = (x, z) => ALL.some((n) => n !== safe.n && b.bay(n)?.state === 'up' && b.bay(n).rect[0] < x && b.bay(n).rect[2] > x && b.bay(n).rect[1] < z && b.bay(n).rect[3] > z);
  b.tell('rows', 'telegraph', T, pos, { gap: pos.clone(), bay: safe.n ?? null }); b.signal('lower', [2]); b.lamps.aim('crown', safe.x, Y0 + 0.5, safe.z);
  try {
    // A bay that would come down on a safe place that is no bay stays up as well.
    const over = (n) => { const [x0, z0, x1, z1] = b.bay(n).rect; return !bay && Math.hypot(Math.max(x0 - safe.x, 0, safe.x - x1), Math.max(z0 - safe.z, 0, safe.z - z1)) < 1; };
    for (const c of cells) if (!free(c.x, c.z) && !(floor && under(c.x, c.z))) jobs.push(b.script.run(block(b, T + Math.min(0.5, c.d * 0.05), { x: c.x, y: c.y, z: c.z, quiet: true, slab: true, keep: false }))); ROWS.forEach((r, i) => { for (const n of r) if (n !== safe.n && !over(n)) b.release(n, T + i * 0.22); });
    yield T; b.tell('rows', 'start', 1.2, pos, { gap: pos.clone() }); b.rig.step.a.kick(3); b.rig.step.b.kick(-3); yield () => jobs.every((j) => j.done); yield 1.2;
  } finally { for (const j of jobs) j.stop(); b.lamps.aim('crown'); b.tell('rows', 'end', 0, pos); }
}

/** The drum throws salt down lit lanes that fan out from it, all but one. Stand in the gap, or behind a pillar. */ export const SPRAY = { w: 2.4, from: 2.4, max: 62 };
export function* fan(b, { side = null } = {}) {
  const { arena: A, rig, ctx } = b, l = b.seen(), dx = l.x, dz = l.z - FRONT, far = Math.hypot(dx, dz); if (l.y > FLOOR + 1.6 || l.z > 30 || far < 5 || !A.open(0, FRONT, l.x, l.z, 0.3)) { yield* blocks(b, { count: 4 }); return; }
  const mid = Math.atan2(dx, dz), s = Math.min(0.5, 4.2 / far), q = side ?? (Math.abs(mid + s) < Math.abs(mid - s) ? 1 : -1), T = b.windup(2), lanes = [], marks = [];
  for (let i = -4; i <= 4; i++) { const a = mid + i * s; if (i === q || Math.abs(a) > 1.35) continue; const ux = Math.sin(a), uz = Math.cos(a), x0 = ux * SPRAY.from, z0 = FRONT + uz * SPRAY.from + 1.2; let L = 0; while (L < SPRAY.max && !A.inPillar(x0 + ux * L, z0 + uz * L, 0.2) && Math.abs(x0 + ux * L) < 17 && z0 + uz * L < 31) L += 0.5; if (L > 2) lanes.push({ x0, z0, ux, uz, L }); }
  const g = mid + q * s, gap = A.world(Math.sin(g) * far, FLOOR, FRONT + Math.cos(g) * far), pos = A.world(l.x, FLOOR, l.z), mouth = rig.at('drum_c').clone(); let saw = null;
  try {
    for (const n of lanes) marks.push(A.strip(n.x0, n.z0, n.x0 + n.ux * n.L, n.z0 + n.uz * n.L, FLOOR, SPRAY.w, T + 0.5)); b.tell('fan', 'telegraph', T, pos, { gap }); b.lamps.aim('crown', l.x, FLOOR, l.z); rig.drumT = 20; saw = b.hum('numberone_cut_loop', { node: rig.loc.drum_c, volume: 0.8 }); yield T;
    b.tell('fan', 'start', 0.5, pos, { gap }); rig.jolt.kick(4); ctx.cameraRig.shake(0.35, { pos: mouth, radius: 60 }); for (const n of lanes) b.fx('chip_spray', { pos: mouth, dir: new Vector3(n.ux, 0.02, n.uz), to: A.world(n.x0 + n.ux * n.L, FLOOR + 0.6, n.z0 + n.uz * n.L), length: n.L, width: SPRAY.w, scale: 2 }); let hit = false;
    for (let t = 0; t < 0.5; ) { t += yield; const p = A.player(); if (!hit && p.y < FLOOR + 2.2) for (const n of lanes) { const x = p.x - n.x0, z = p.z - n.z0, f = x * n.ux + z * n.uz; if (f > -1 && f < Math.min(n.L, t * 170) && Math.abs(x * n.uz - z * n.ux) < SPRAY.w / 2 + 0.15) { hit = A.strike(24, { dir: _w.set(n.ux, 0.2, n.uz), push: new Vector3(n.ux * 6, 3, n.uz * 6), weapon: 'numberone_spray' }); break; } } for (const n of lanes) b.crush((e) => Math.abs((e.x - n.x0) * n.uz - (e.z - n.z0) * n.ux) < 1.3 && (e.x - n.x0) * n.ux + (e.z - n.z0) * n.uz < n.L && (e.x - n.x0) * n.ux + (e.z - n.z0) * n.uz > 0 && e.y < FLOOR + 2.4, 60, 'numberone_spray'); }
  } finally { for (const m of marks) A.drop(m); b.end(saw); rig.drumT = 9; b.lamps.aim('crown'); b.tell('fan', 'end', 0, pos); }
}

/** The bay under the roof over the drum has come down on it. */
function* reel(b) { const { rig, ctx } = b, at = rig.at('drum_c').clone(); b.stagger(true); rig.drumV = 1; rig.jolt.kick(-7); rig.bell.kick(6); b.fx('spark_shower', { pos: at, scale: 1.8 }); ctx.cameraRig.shake(0.5, { pos: at, radius: 60 }); ctx.game.slowmo?.(0.45, 0.35); yield 0.35; }

/** Choked: the drum jams, its picks glow, the main dips, and it lies open to fire. Ends early once a third of it has been shot away. */
export function* choke(b, { seconds = 5, cause = 'pattern' } = {}) {
  const { rig, ctx } = b, W = seconds / Math.sqrt(ctx.difficulty.tempo), smoke = b.loop('drum_choke', { node: rig.loc.drum_c, scale: 1 }), flag = (on, time) => ctx.events.emit('numberone:open', { name: 'drum', on, time, pos: rig.at('drum_c').clone() }); b.pierced = false; b.floorLeft = Math.ceil(b.drumLeft * 3 - 1e-6) - 1; if (b.bay('k')?.state === 'up') b.lock('k', true); // (nobody wastes it by shooting past it)
  try {
    b.stagger(true); rig.drumT = 0.25; b.lamps.all(0.12); b.glow.drumT = 1.5; b.main(false, 0.35); b.targetParts = ['drum']; b.sound('numberone_choke', { node: rig.loc.drum_c, volume: 1 }); b.tell('choke', 'start', W, rig.at('drum_c', _v), { cause }); yield 0.2; b.open = true; flag(true, W); const t0 = b.script.now; yield () => b.pierced || b.script.now - t0 > W;
    if (b.pierced) { const at = rig.at('drum_c').clone(), n = 3 - Math.round(b.drumLeft * 3); b.open = false; ctx.game.hitstop?.(90); ctx.game.slowmo?.(0.35, 0.45); b.glow.drum = 4; b.boom(at, 'medium', 5); b.fx('spark_shower', { pos: at, scale: 2 }); rig.jolt.kick(-6); if (b.drumLeft > 0) { b.part(`drum_${n}`, at); b.supply(true); yield 1.5; } }
  } finally { b.open = false; b.targetParts = []; flag(false, 0); rig.drumT = 9; b.lamps.all(1); b.glow.drumT = 0.35; if (b.drumLeft > 0 && !b.dying) b.main(true, 0.4); b.end(smoke); b.stagger(false); if (b.kingFree && b.bay('k')?.state === 'up') b.lock('k', false); b.tell('choke', 'end', 0, rig.at('drum_c', _v)); }
}
