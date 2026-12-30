// What it does with the crossing and whoever is in it: runs its gutters to take the floor away, throws writs that skim over the slabs, stamps its seal on a bay, draws tribute to itself, whirls with two of its chains thrown out, and rains writs all round with one gap.
// The water it uses is the minster's own (ctx.convoyArt.spouts): what a stream does to salt and to the player is the core's business. Everything is a generator for the boss module's script runner, and cleans up after itself when it is stopped half way.
import { Vector3 } from 'three';
import { STAGES } from '../core/melt.js';
import { MELT } from '../world/layout.js';
import { CRYPT, FLOOR, MID, ROOM } from './arena.js';
import { HULL, PACE } from './drive.js';
import { WHIPS } from './rig.js';

const _w = new Vector3(), _u = new Vector3();
/** Seconds between the ring and its water, and how long the water runs. */ export const RUN = { warn: MELT.warnBy, seconds: MELT.run };
/** A writ: m/s, half its width, how high it skims (one can jump it), metres between two lines where the player stands, how long the lines stand still before it comes, what it costs, how many. */ export const WRIT = { v: 17, r: 0.3, y: 0.55, gap: 1.75, still: 0.6, amount: 16, lines: 5 };
/** The seal: its ring, how long it takes to fall, what it costs, how long it stands there. */ export const SEAL = { r: 6.4, fall: 0.45, amount: 34, stay: 3.4 };
/** Tribute: the pull in m/s and for how long (six metres), what it costs to have been brought all the way. */ export const TRIBUTE = { warn: 1, v: 5.4, seconds: 1.15, amount: 14 };
/** The coronation: radians a second, how much of a turn before the first chain comes, how often both come round, what is above the low one and under the high one. */ export const SWEEP = { w: 2.1, turns: 2, low: 0.5, high: 1.3, amount: 28 };
/** Writs out of the air: radius, what one costs. */ export const HAIL = { r: 1.75, amount: 18 };

// ── the gutters
/** Everything of the crossing that can be run now. */ const free = (b) => b.works.spouts.list.filter((q) => q.platform === ROOM && q.state === 'ready' && !q.locked);
/** How far a ring is from a place, from its edge. */ export const fromRing = (q, x, z) => Math.hypot(q.def.ring[0] - x, q.def.ring[1] - z) - q.def.ring[2];
/** It never wets itself: not while it hangs under a gutter, nor stands in its ring. */ const own = (b, q) => fromRing(q, b.drive.gx, b.drive.gz) < 7.4 || fromRing(q, b.drive.x, b.drive.z) < 7.4;
/** Water onto the player, or onto the slab they stand on, or else onto the floor nearest to them. */
export function* drench(b, { spout = null } = {}) {
  const { arena: A, works: W } = b; if (A.where() === 'far') { yield 0.4; return; } const l = A.player(), bay = A.bay(l.x, l.z, 0.4), list = free(b).filter((q) => !own(b, q) && !A.melt.reach(ROOM, q.id).loads.length); /* and it does not bring its own saints down: that is for whoever stands under it to think of */ let q = spout ? W.spouts.get(ROOM, spout) : null;
  const slabs = (s) => A.melt.reach(ROOM, s.id).stones.includes(bay?.id); q ??= list.filter((s) => fromRing(s, l.x, l.z) < 0.6).sort((x, y) => fromRing(x, l.x, l.z) - fromRing(y, l.x, l.z))[0] ?? (bay && list.find(slabs)) ?? list.filter((s) => fromRing(s, l.x, l.z) < 16).sort((x, y) => fromRing(x, l.x, l.z) - fromRing(y, l.x, l.z))[0]; if (!q) { yield 0.2; return false; }
  const pos = A.world(q.def.ring[0], FLOOR, q.def.ring[1]); if (!W.spouts.run(ROOM, q.id, 'crown', { warn: RUN.warn, seconds: RUN.seconds })) { yield 0.2; return false; }
  b.tell('drench', 'telegraph', RUN.warn, pos, { spout: q.id, radius: q.def.ring[2] }); b.flare = Math.max(b.flare, 0.8); b.rig.wheel += 0.6; yield RUN.warn; b.tell('drench', 'start', RUN.seconds, pos, { spout: q.id }); yield 1.2; b.tell('drench', 'end', 0, pos, { spout: q.id }); return true;
}

// ── writs
/** A fan of gold discs. They come down in front of the player and skim over the floor at the height of a shin: stand between two lines, get behind something, or jump. */
export function* writ(b, { lines = WRIT.lines, warn = 1.5 } = {}) {
  const { arena: A, drive: D } = b, w = A.where(); if (w === 'far') { yield 0.4; return; } if (w === 'crypt') { yield* hail(b, { rings: 1 }); return; }
  const T = b.windup(warn), marks = [], L = Array.from({ length: lines }, () => ({ x0: 0, z0: 0, x1: 0, z1: 0 })); let ux = 0, uz = 1;
  /** Where each line comes down, and where it is going. */ const aim = () => { const l = A.player(), dx = l.x - D.x, dz = l.z - D.z, d = Math.max(1, Math.hypot(dx, dz)), m = Math.atan2(dx, dz), s = Math.min(0.42, WRIT.gap / Math.max(5, d)); ux = dx / d; uz = dz / d; L.forEach((e, i) => { const a = m + (i - (lines - 1) / 2) * s, sx = Math.sin(a), sz = Math.cos(a), n = Math.max(d - 8, D.keel > 2 ? 2 : HULL.r + 0.5), f = Math.max(n + 5, d + 6); Object.assign(e, { x0: D.x + sx * n, z0: D.z + sz * n, x1: D.x + sx * f, z1: D.z + sz * f, sx, sz }); }); };
  try {
    aim(); for (const e of L) marks.push(A.strip(e.x0, e.z0, e.x1, e.z1, FLOOR, WRIT.r * 2 + 0.1, T)); const at = () => A.world(L[lines >> 1].x1, FLOOR, L[lines >> 1].z1); b.tell('writ', 'telegraph', T, at(), { still: WRIT.still, lines: L.map((e) => ({ from: A.world(e.x0, FLOOR, e.z0), to: A.world(e.x1, FLOOR, e.z1) })) }); b.look = 'player';
    for (let t = 0; t < T; ) { t += yield; b.flare = Math.max(b.flare, (0.6 * t) / T); if (t < T - WRIT.still) { aim(); L.forEach((e, i) => marks[i]?.set?.({ from: A.world(e.x0, FLOOR + 0.04, e.z0), to: A.world(e.x1, FLOOR + 0.04, e.z1) })); } }
    const y0 = FLOOR + D.keel + 2.86, from = A.world(D.x + ux * 6.6, y0, D.z + uz * 6.6); b.tell('writ', 'start', 0.8, at()); b.ctx.events.emit('crown:writ', { pos: from.clone(), to: at(), lines }); b.sound('crown_writ', { pos: from, volume: 1 }); b.flare = 1.4; const jobs = L.map((e) => b.script.run(disc(b, [D.x + e.sx * 6.6, y0, D.z + e.sz * 6.6], e))); yield 0.5; void jobs;
  } finally { for (const m of marks) A.drop(m); b.tell('writ', 'end', 0, b.eyes); }
}
/** One disc: down to where its line begins, then along it. */
function* disc(b, [x, y, z], e) {
  const { arena: A, ctx } = b, Y = FLOOR + WRIT.y, drop = Math.hypot(e.x0 - x, Y + 0.55 - y, e.z0 - z), t0 = drop / (WRIT.v * 1.5), vel = _u.set((e.x0 - x) / t0, (Y + 0.55 - y) / t0, (e.z0 - z) / t0).clone(), G = A.G, turn = (v) => { const n = v.length(); return G.dirToWorld(v, v).setLength(n); }; let gone = false;
  const p = ctx.combat.spawnProjectile({ kind: 'writ', pos: A.world(x, y, z), vel: turn(vel), damage: 0, radius: WRIT.r, life: t0 + 4, team: 'enemy', source: 'crown', data: { slug: true }, onHit: (h) => { gone = true; if (h?.target === ctx.player.target) A.strike(WRIT.amount, { dir: _w.set(e.sx, 0.15, e.sz), point: h.point, weapon: 'crown_writ', push: _u.set(e.sx * 3, 1.5, e.sz * 3) }); else if (h && !h.target) b.fx('writ_cut', { pos: h.point, normal: h.normal, scale: 0.7 }); } }); if (!p) return;
  yield t0; if (gone || !p.alive) return; p.pos.copy(A.world(e.x0, Y, e.z0)); p.vel.copy(turn(_u.set(e.sx * WRIT.v, 0, e.sz * WRIT.v))); yield 60 / WRIT.v; p.alive = false;
}

// ── the seal
/** It lets itself go onto a marked bay, and takes the slab there with it; or onto a crossing of the granite, if that is where the player stands, and then the four slabs round it are a stage nearer to going. rise: how high it goes first. In the first phase the ribs nearest to the player are bare while it stands there, in the second its nearest plate has lost its gilt with the blow. */
export function* seal(b, { bay = null, then = null } = {}) {
  const { arena: A, drive: D, rig, ctx } = b; if (A.where() === 'far') { yield 0.4; return; } const l0 = A.player(), T = b.windup(1.9), near = A.near(l0.x, l0.z), cross = bay ? null : A.rail.find(([u, v]) => Math.hypot(u - l0.x, v - l0.z) < Math.hypot(near.x - l0.x, near.z - l0.z)), q = bay ? A.bays.find((k) => k.id === bay) : cross ? { id: null, x: cross[0], z: cross[1], box: [cross[0] - 1, cross[1] - 1, cross[0] + 1, cross[1] + 1] } : near, [x, z] = [q.x, q.z], pos = A.world(x, FLOOR, z), marks = []; b.busy = true;
  try {
    if (A.where() === 'crypt') marks.push(A.circle(x, CRYPT, z, 4.6, T)); b.tell('seal', 'telegraph', T, pos, { bay: q.id, radius: SEAL.r }); ctx.events.emit('crown:seal', { stage: 'warn', pos: pos.clone(), bay: q.id, time: T }); b.sound('crown_seal_warn', { pos, volume: 1 }); marks.push(b.loop('seal_mark', { pos, radius: SEAL.r, seconds: T, platform: A.G }));
    const far = Math.hypot(D.x - x, D.z - z); D.raise(Math.max(D.keel < 1 ? 5 : D.keel, 5), 9); D.to(x, z, Math.max(PACE.hang, (far / (T - SEAL.fall)) * 2.4)); yield T - SEAL.fall; const k = Math.min(1, D.left); D.x += (x - D.x) * k; D.z += (z - D.z) * k; const x0 = D.x, z0 = D.z; D.still(); D.drop(SEAL.fall); for (let t = 0; t < SEAL.fall; ) { t += yield; const u = Math.min(1, t / SEAL.fall); D.x = x0 + (x - x0) * u; D.z = z0 + (z - z0) * u; } D.x = D.gx = x; D.z = D.gz = z; D.vx = D.vz = 0; for (const m of marks.splice(0)) { b.end(m); A.drop(m); }
    b.fx('seal_land', { pos, radius: SEAL.r, platform: A.G, normal: new Vector3(0, 1, 0) }); b.sound('crown_seal', { pos, volume: 1 }); ctx.cameraRig.shake(0.5, { pos, radius: 45 }); rig.jolt.kick(-10); b.flare = 1.6; b.tell('seal', 'start', SEAL.stay, pos, { bay: q.id }); ctx.events.emit('crown:seal', { stage: 'land', pos: pos.clone(), bay: q.id, time: SEAL.stay });
    const l = A.player(), d = Math.hypot(l.x - x, l.z - z), box = q.box, under = l.y < FLOOR - 1.7; if (b.active && !b.dying && (under ? l.x > box[0] && l.x < box[2] && l.z > box[1] && l.z < box[3] && A.holds(x, z) : d < SEAL.r + 0.1 && l.y < FLOOR + 2.6)) A.strike(SEAL.amount, { dir: _w.set(l.x - x, 0.6, l.z - z), weapon: 'crown_seal', push: under ? null : _u.set(((l.x - x) / (d || 1)) * 8, 4, ((l.z - z) / (d || 1)) * 8), point: pos });
    b.crush((e) => Math.hypot(e.x - x, e.z - z) < SEAL.r && Math.abs(e.y - FLOOR) < 3, 400, 'crown_seal'); if (q.id) b.works.stones.set(ROOM, q.id, 'gone', { seconds: 0.3, by: 'crown' }); else for (const k of A.bays) if (Math.hypot(k.x - x, k.z - z) < 8) { const s = STAGES.indexOf(A.melt.stone(ROOM, k.id).stage); if (s < 3) b.works.stones.set(ROOM, k.id, STAGES[s + 1], { seconds: 0.3, by: 'crown' }); } if (then) yield* then(q); else yield 1;
  } finally { for (const m of marks) { b.end(m); A.drop(m); } D.fall = false; b.busy = false; b.tell('seal', 'end', 0, pos, { bay: q.id }); }
}

// ── tribute
/** A line of gold to the player, and they are drawn along it; a dash breaks it, and so does anything solid between. */
export function* tribute(b) {
  const { arena: A, drive: D, ctx } = b; if (A.where() !== 'floor') { yield 0.4; return; } const T = b.windup(TRIBUTE.warn), l = A.player(); let mark = null, grip = null, cut = false; const from = () => { const p = A.player(), d = Math.hypot(p.x - D.x, p.z - D.z) || 1; return [D.x + ((p.x - D.x) / d) * 6.5, D.z + ((p.z - D.z) / d) * 6.5]; }, sees = () => { const p = A.player(), [x, z] = from(); return A.sees(p.x, p.y + 1.2, p.z, x, FLOOR + 1.6, z); };
  const say = (stage, time = 0) => { const pos = b.eyes.clone(); b.tell('tribute', stage === 'warn' ? 'telegraph' : stage === 'pull' ? 'start' : 'end', time, pos); ctx.events.emit('crown:tribute', { stage, pos, time }); };
  try {
    const [x, z] = from(); mark = A.strip(x, z, l.x, l.z, FLOOR, 0.7, T); say('warn', T); b.look = 'player'; b.sound('crown_tribute', { node: b.rig.loc.eyes, volume: 1 }); let line = null;
    try {
      for (let t = 0; t < T; ) { t += yield; const p = A.player(), [u, v] = from(); mark?.set?.({ from: A.world(u, FLOOR + 0.04, v), to: A.world(p.x, FLOOR + 0.04, p.z) }); if (A.where() !== 'floor') return; } A.drop(mark); mark = null;
      if (!sees() || A.safe()) { say('miss'); return; } const start = A.player().clone(), d0 = Math.hypot(start.x - D.x, start.z - D.z); say('pull', TRIBUTE.seconds); b.flare = 1.2; { const [u, v] = from(); line = b.loop('tribute_line', { pos: ctx.player.body.pos.clone(), to: A.world(u, FLOOR, v), width: 1.6, seconds: TRIBUTE.seconds, platform: A.G }); } grip = ctx.player.tether?.({ from: (o) => A.world(D.x, FLOOR, D.z, o), speed: TRIBUTE.v, seconds: TRIBUTE.seconds, by: 'crown', onBreak: (why) => { if (why !== 'time') cut = true; } });
      for (let t = 0; t < TRIBUTE.seconds; ) { t += yield; const p = A.player(); if (ctx.player.dashing) cut = true; if (cut || !ctx.player.alive || p.y < FLOOR - 1.7) return; if (Math.hypot(p.x - D.x, p.z - D.z) < 6.9) break; }
      const p = A.player(), d = Math.hypot(p.x - D.x, p.z - D.z); if (!cut && (d0 - d > 3 || d < 7.2)) A.strike(TRIBUTE.amount, { dir: _w.set(p.x - D.x, 0.3, p.z - D.z), weapon: 'crown_tribute' });
    } finally { b.end(line); }
  } finally { A.drop(mark); if (!cut) grip?.release?.(); say('end'); }
}

// ── the coronation
/** It whirls in the middle with two of its chains thrown out to the walls: one at the ankles, opposite to it one at the head. Jump the one, get under the other; behind either there is half a turn of nothing. Down in the crypt they go over one, and a pier or anything solid stops them for whoever is behind it. */
export function* coronation(b, { dir = 1, turns = SWEEP.turns } = {}) {
  const { arena: A, drive: D, rig, ctx } = b, T = b.windup(1.9), W = SWEEP.w * Math.min(1.12, Math.sqrt(ctx.difficulty.tempo)), marks = []; b.busy = true; let hum = null; const arms = WHIPS.map((w) => ({ ...w, a0: (w.i * Math.PI) / 2 + Math.PI / 4, low: w.y < 1, hit: 0, last: 0, line: null }));
  /** Bearing of an arm in the crossing. */ const at = (w) => w.a0 + D.yaw, off = (a, p) => { const d = (p - a) * dir; return ((d % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); }; // how far it still has to go to get there
  try {
    if (Math.hypot(D.x - MID[0], D.z - MID[1]) > 0.6 || D.keel > 0.5) yield* land(b, ...MID); D.still(); const l = A.player(); /* the low one comes first, and from far enough */ const p0 = Math.atan2(l.x - MID[0], l.z - MID[1]); D.look = p0 - dir * 2.3 - arms[0].a0; for (let t = 0; t < 1.6 && Math.abs(Math.sin((D.yaw - D.look) / 2)) > 0.08; ) { t += yield; D.w = Math.sign(Math.sin(D.look - D.yaw)) * 2.6; }
    D.look = D.yaw; for (const w of arms) { const a = at(w), x = Math.sin(a), z = Math.cos(a), r = A.reach(x, z); marks.push(A.strip(MID[0] + x * 6.4, MID[1] + z * 6.4, MID[0] + x * r, MID[1] + z * r, FLOOR, w.low ? 0.45 : 1.5, T)); } b.tell('coronation', 'telegraph', T, b.eyes, { dir, omega: W, arms: arms.map((w) => ({ low: w.low, angle: at(w) })) }); rig.whipT = 1; b.sound('crown_sweep', { node: rig.loc.center, volume: 1 }); yield T; for (const m of marks.splice(0)) A.drop(m); const RUN = (turns * 2 * Math.PI) / W;
    /** The line under each chain goes round with it on the floor: that is what one times a jump by. */ const under = (w) => { const a = at(w), x = Math.sin(a), z = Math.cos(a), r = A.reach(x, z); return [MID[0] + x * 6.4, MID[1] + z * 6.4, MID[0] + x * r, MID[1] + z * r]; };
    hum = b.hum('crown_chain_loop', { node: rig.loc.center, volume: 1 }); for (const w of arms) { w.last = at(w); w.line = A.strip(...under(w), FLOOR, w.low ? 0.45 : 1.5, RUN + 1); }
    D.spin = W * dir; b.tell('coronation', 'start', RUN, b.eyes, { dir, omega: W, arms: arms.map((w) => ({ low: w.low, angle: at(w) })) });
    for (let turn = 0; turn < turns * 2 * Math.PI; ) {
      const dt = yield; turn += Math.abs(D.w) * dt; const p = A.player(), px = p.x - MID[0], pz = p.z - MID[1], P = Math.atan2(px, pz), r = Math.hypot(px, pz);
      for (const w of arms) {
        const [x0, z0, x1, z1] = under(w); w.line?.set?.({ from: A.world(x0, FLOOR + 0.04, z0), to: A.world(x1, FLOOR + 0.04, z1) }); const now = at(w), gap = off(w.last, P), went = off(w.last, now); w.last = now; if (went > 1) continue; const in_ = gap <= went + 0.16 / Math.max(6, r); if (!in_ || r < 6.2 || r > A.reach(Math.sin(P), Math.cos(P)) + 0.4 || b.script.now - w.hit < 0.8) continue; const feet = p.y - FLOOR, top = feet + A.P.body.height; if (feet < -1 || (w.low ? feet > SWEEP.low : top < SWEEP.high || feet > 2.2)) continue;
        const ux = Math.sin(P), uz = Math.cos(P); if (!A.sees(p.x, FLOOR + w.y + 0.15, p.z, MID[0] + ux * 6.6, FLOOR + w.y + 0.15, MID[1] + uz * 6.6)) continue; w.hit = b.script.now; A.strike(SWEEP.amount, { dir: _w.set(uz * dir, 0.2, -ux * dir), push: _u.set(uz * dir * 7, 3.5, -ux * dir * 7), weapon: 'crown_sweep' });
      }
      b.crush((e) => { const R = Math.hypot(e.x - MID[0], e.z - MID[1]), P = Math.atan2(e.x - MID[0], e.z - MID[1]); return R > 6 && R < 24 && e.y > FLOOR && arms.some((w) => off(at(w), P) > 6.1); }, 120, 'crown_sweep');
    }
  } finally { for (const m of marks) A.drop(m); for (const w of arms) A.drop(w.line); b.end(hum); rig.whipT = 0; D.spin = 0; D.look = D.yaw; b.busy = false; b.tell('coronation', 'end', 0, b.eyes); } yield 0.4;
}
/** Through the air to a place, and down on it; its ring is on the floor before it comes. It hurts nobody: whoever is there is put aside. */
export function* land(b, x, z, { high = 5, speed = 11 } = {}) { const { arena: A, drive: D } = b, far = Math.hypot(D.x - x, D.z - z), T = 0.7 + Math.max(far / speed, 0.5) + 0.5, mark = A.circle(x, FLOOR, z, HULL.r + 0.2, T); try { D.raise(Math.max(high, Math.min(D.keel, 7)), 9); yield 0.35; D.to(x, z, speed); const t0 = b.script.now; yield () => D.left < 0.35 || b.script.now - t0 > 6; D.drop(0.5); yield 0.5; D.put(x, z, 0); b.rig.jolt.kick(-6); b.sound('crown_step', { pos: A.world(x, FLOOR, z), volume: 1 }); b.ctx.cameraRig.shake(0.2, { pos: A.world(x, FLOOR, z), radius: 30 }); b.crush((e) => Math.hypot(e.x - x, e.z - z) < HULL.r && Math.abs(e.y - FLOOR) < 3, 200, 'crown_seal'); } finally { A.drop(mark); D.fall = false; } }

// ── writs out of the air
/** They come down all round the player, circle beside circle, and one gap. In the crypt only where the floor above has gone. */
export function* hail(b, { seed = null, rings = 2 } = {}) {
  const { arena: A, ctx } = b, w = A.where(); if (w === 'far') { yield 0.4; return; } const l = A.player().clone(), Y = w === 'crypt' ? CRYPT : FLOOR, T = b.windup(2.4), S = 3, R = HAIL.r, cells = [], jobs = [], open = (x, z) => (w === 'crypt' ? !A.holds(x, z) : true);
  // The gap: near, with floor that can be walked on all the way there, and where the player is looking if there is one there.
  const fit = []; for (let i = 0; i < 24; i++) for (const r of [3.2, 4.4]) { const a = (i * Math.PI) / 12, x = l.x + Math.sin(a) * r, z = l.z + Math.cos(a) * r; if (!A.in(x, z, 0.3) || Math.hypot(x - b.drive.x, z - b.drive.z) < HULL.r + 1.2) continue; let ok = true; for (let k = 1; k <= 8 && ok; k++) ok = A.clearAt(l.x + ((x - l.x) * k) / 8, l.z + ((z - l.z) * k) / 8, 0.45, Y); if (ok) fit.push({ x, z, a }); }
  const look = A.P.forward, seen = look ? fit.filter((c) => Math.sin(c.a) * look.x + Math.cos(c.a) * look.z > 0.45) : [], from = seen.length ? seen : fit, safe = from[Math.floor((seed ?? ctx.rng.next()) * from.length) % (from.length || 1)] ?? { x: l.x, z: l.z }, gap = A.world(safe.x, Y, safe.z);
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = l.x + (i + (j & 1 ? 0.5 : 0)) * S, z = l.z + j * S * 0.87, d = Math.hypot(x - l.x, z - l.z); if (d > S * (rings + 0.7) || !A.in(x, z, -0.6) || Math.hypot(x - b.drive.x, z - b.drive.z) < HULL.r + 0.8 || Math.hypot(x - safe.x, z - safe.z) < R + 0.5 || !open(x, z)) continue; if (Y === FLOOR && !A.holds(x, z) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => A.holds(x + p * R, z + q * R))) continue; cells.push({ x, z, d }); }
  if (Math.hypot(safe.x - l.x, safe.z - l.z) > R + 0.5 && !cells.some((c) => c.d < 0.1) && open(l.x, l.z)) cells.push({ x: l.x, z: l.z, d: 0 });
  b.tell('hail', 'telegraph', T, gap, { gap: gap.clone() }); b.flare = 0.9; try { for (const c of cells) jobs.push(b.script.run(fall(b, T + Math.min(0.4, c.d * 0.04), c.x, Y, c.z))); yield T; b.flare = 1.4; b.sound('crown_writ', { pos: gap, volume: 1 }); b.tell('hail', 'start', 1, gap, { gap: gap.clone() }); yield () => jobs.every((j) => j.done); yield 0.4; } finally { for (const j of jobs) j.stop(); b.tell('hail', 'end', 0, gap); }
}
function* fall(b, T, x, y, z) {
  const { arena: A, ctx } = b, mark = A.circle(x, y, z, HAIL.r, T); let p = null; try {
    yield T - 0.5; p = ctx.combat.spawnProjectile({ kind: 'writ', pos: A.world(x, FLOOR + 14, z), vel: new Vector3(0, (y - FLOOR - 14) / 0.5, 0), damage: 0, radius: 0.05, life: 0.5, team: 'enemy', source: 'crown', data: { slug: true, flat: true } }); if (p) p.radius = 0; yield 0.5; const l = A.player(), at = A.world(x, y + 0.03, z);
    if (b.active && !b.dying && Math.hypot(l.x - x, l.z - z) < HAIL.r + 0.05 && Math.abs(l.y - y) < 2.2) A.strike(HAIL.amount, { dir: _w.set(l.x - x, 0.5, l.z - z), weapon: 'crown_writ', point: at }); b.fx('writ_cut', { pos: at, normal: new Vector3(0, 1, 0), scale: 1, platform: A.G }); b.crush((e) => Math.hypot(e.x - x, e.z - z) < HAIL.r && Math.abs(e.y - y - 1) < 2.4, 60, 'crown_writ');
  } finally { A.drop(mark); if (p) p.alive = false; }
}
/** Two things at once. */
export function* pair(b, one, two, after = 0.7) { const job = b.script.run((function* () { yield after; yield* two; })()); try { yield* one; yield () => job.done; } finally { job.stop(); } }
