// What it does to whoever is on the deck: throws rivets in fans, drops what it holds on a ring, drags its anchor round on its chain, fishes steel out of the sea through the player, takes the plating from under their feet or has the ship's own coils fetch scrap past them, and swings its whole coat round at two heights.
// Coils, plating and the scrap in the pens are the ship's own (ctx.convoyArt.coils). Everything is a generator for the boss module's script runner, and cleans up after itself when it is stopped half way.
import { Vector3 } from 'three';
import { DECK, MID, ROOM, STAGE } from './arena.js';
import { PACE } from './drive.js';
import { JUNK } from './rig.js';

const _w = new Vector3(), _u = new Vector3(), UP = new Vector3(0, 1, 0), TAU = Math.PI * 2;
/** A fan of rivets: how many lines, metres between two of them where the player stands, how long they stand still before it comes, rivets to a line and seconds between two, m/s, radius, what one fan costs (once). */ export const RIVET = { lines: 5, gap: 1.8, still: 0.6, burst: 3, every: 0.09, v: 30, r: 0.22, amount: 14 };
/** What it drops: the ring, how long that is there, how long the steel falls, what it costs. */ export const DROP = { r: 3.5, warn: 1.7, fall: 0.55, amount: 34 };
/** The anchor on its chain: radians a second, how much of a turn, up to where it catches one's feet, what it costs. */ export const CHAIN = { w: 1.9, turns: 1.2, top: 0.42, amount: 26 };
/** Salvage: seconds of warning, m/s, half as wide as a lane is, how many lanes, what a piece costs. */ export const SALVAGE = { warn: 1, v: 17, r: 0.85, lanes: 5, amount: 35 };
/** The sweep: radians a second, turns, how far the high half is behind the low one (the rest of the turn is the gap), up to where the low one reaches (somebody who only taps the key hops 0.47 m, and that is meant to be enough) and how far down the high one does, what each costs. */ export const SWEEP = { w: 1.9, turns: 2, apart: 2.5, low: 0.42, high: 1.3, amount: 28 };
/** Seconds of warning before plating lets go, and before a coil that it fires itself. */ export const PLATE = { warn: 1, fire: 1.2 };

// ── rivets
/** Where they come from, section space: the gun beside its cab; and as long as the bow of a steamer hangs before that, the torn rim under the bow, which is full of them, on the side of the player. */
function muzzle(b, l, out) { const D = b.drive; if (b.phase !== 1) return b.rig.here('gun', out); const x = l.x - D.x, z = l.z - D.z, r = Math.hypot(x, z) || 1, k = Math.min(3, r); return out.set(D.x + (x / r) * k, DECK + D.keel - 0.7, D.z + (z / r) * k); }
/** Five lines, one through the player; they follow for a while and then stand still. Stand between two. On plating the lines lie on the wall. */
export function* rivet(b, { lines = RIVET.lines, warn = 1.4 } = {}) {
  const { arena: A } = b; if (A.where() === 'far') { yield 0.4; return; } const T = b.windup(warn), marks = [], L = Array.from({ length: lines }, () => ({ p: new Vector3(), a: new Vector3(), b: new Vector3() })), N = new Vector3(), d = new Vector3(), s = new Vector3(), feet = new Vector3();
  const aim = () => {
    const l = A.player(), plate = A.P.plate; if (plate) N.fromArray(plate.def.normal); else N.copy(UP); feet.copy(l); if (!plate) feet.y = A.ground(l.x, l.z) + (l.y > DECK + 1.5 && l.z < 28 ? l.y - DECK : 0); const from = muzzle(b, l, _w); d.subVectors(feet, from); d.addScaledVector(N, -d.dot(N)); if (d.length() < 1.5) d.set(0, -1, 0).addScaledVector(N, N.y); if (d.lengthSq() < 0.01) d.set(0, 0, 1); d.normalize(); s.crossVectors(N, d);
    L.forEach((e, i) => { e.p.copy(feet).addScaledVector(s, (i - (lines - 1) / 2) * RIVET.gap); e.a.copy(e.p).addScaledVector(d, -4.5).addScaledVector(N, 0.05); e.b.copy(e.p).addScaledVector(d, 2.2).addScaledVector(N, 0.05); });
  };
  try {
    aim(); for (const e of L) marks.push(A.line(e.a.toArray(), e.b.toArray(), RIVET.r * 2 + 0.12, T, N)); const at = () => A.world(...L[lines >> 1].p.toArray()); b.tell('rivet', 'telegraph', T, at(), { still: RIVET.still, side: s.clone(), gap: RIVET.gap }); b.cab = 'player';
    for (let t = 0; t < T; ) { t += yield; b.flare = Math.max(b.flare, (0.7 * t) / T); if (t < T - RIVET.still) { aim(); L.forEach((e, i) => marks[i]?.set?.({ from: A.world(...e.a.toArray()), to: A.world(...e.b.toArray()), normal: N.clone() })); } }
    b.tell('rivet', 'start', RIVET.burst * RIVET.every + 0.4, at()); const hit = { on: false }; for (let k = 0; k < RIVET.burst; k++) { const from = A.world(...muzzle(b, A.player(), _w).toArray()); b.sound('lift_rivet', { pos: from, volume: 0.9 }); b.flare = 1.3; b.rig.jolt.kick(-1); for (const e of L) shot(b, from, A.world(...e.p.clone().addScaledVector(N, 0.95).toArray()), hit); yield RIVET.every; } yield 0.4;
  } finally { for (const m of marks) A.drop(m); b.tell('rivet', 'end', 0, b.eyes); }
}
function shot(b, from, to, hit) {
  const { arena: A, ctx } = b, dir = to.clone().sub(from).normalize(); ctx.combat.spawnProjectile({ kind: 'rivet', pos: from, vel: dir.clone().multiplyScalar(RIVET.v), damage: 0, radius: RIVET.r, life: 2.5, team: 'enemy', source: 'lift', data: { boss: true }, onHit: (h) => { if (h?.target === ctx.player.target && !hit.on) hit.on = A.strike(RIVET.amount, { dir, point: h.point, weapon: 'lift_rivet', type: 'bullet' }); } });
}

// ── what it holds, let go
/** A ring where the player stands; it goes there, and lets go. then: what follows while it is empty. */
export function* drop(b, { then = null } = {}) {
  const { arena: A, drive: D, rig, ctx } = b; if (A.where() === 'far') { yield 0.4; return; } const l = A.player().clone(), y = A.ground(l.x, l.z), T = b.windup(DROP.warn), x = l.x, z = l.z, pos = A.world(x, y, z), marks = [], list = rig.junk.slice(0, 6); let let_ = false; b.busy = true;
  try {
    b.tell('drop', 'telegraph', T, pos, { radius: DROP.r }); ctx.events.emit('lift:drop', { stage: 'warn', pos: pos.clone(), radius: DROP.r, time: T }); b.sound('lift_drop_warn', { pos, volume: 1 }); marks.push(A.circle(x, y, z, DROP.r, T), b.loop('lift_drop_mark', { pos, radius: DROP.r, seconds: T, platform: A.G })); const R = A.rail, gx = Math.max(R.x[0], Math.min(R.x[1], x)), gz = Math.max(R.z[0], Math.min(R.z[1], z)); D.to(gx, gz, Math.max(PACE.hang, (Math.hypot(gx - D.x, gz - D.z) / (T - DROP.fall)) * 1.9)); for (const q of list) if (q.mode !== 'face') q.mode = 'face'; yield T - DROP.fall;
    let_ = true; b.sound('lift_drop', { node: rig.loc.center, volume: 0.8 }); rig.jolt.kick(5); const from = list.map((q) => { q.mode = 'free'; return q.p.clone(); }), to = list.map((_, i) => { const a = i * 1.05 + 0.4, r = i ? 1 + 1.3 * ((i * 0.37) % 1) : 0; return [x + Math.sin(a) * r, y + 0.5, z + Math.cos(a) * r]; }); for (let t = 0; t < DROP.fall; ) { t = Math.min(DROP.fall, t + (yield)); const u = t / DROP.fall; list.forEach((q, i) => { q.p.set(from[i].x + (to[i][0] - from[i].x) * u, from[i].y + (to[i][1] - from[i].y) * u * u, from[i].z + (to[i][2] - from[i].z) * u); q.spin += q.w * 0.08; }); }
    land(b, x, y, z, DROP.r, 'lift_drop', DROP.amount); for (const m of marks.splice(0)) { b.end(m); A.drop(m); } b.tell('drop', 'start', 1, pos, { radius: DROP.r }); if (then) yield* then(pos); else yield 0.8;
  } finally { for (const m of marks) { b.end(m); A.drop(m); } b.busy = false; if (let_) for (const q of list) if (q.mode === 'free') { q.mode = 'face'; q.v = 0; } b.tell('drop', 'end', 0, pos); }
}
/** Steel comes down on a ring. */
export function land(b, x, y, z, r, weapon, amount, hurts = true) {
  const { arena: A, ctx } = b, pos = A.world(x, y, z); b.fx('lift_drop_land', { pos, radius: r, platform: A.G, normal: UP.clone() }); b.sound('scrap_clang', { pos, volume: 1 }); ctx.cameraRig.shake(0.4, { pos, radius: 38 }); ctx.events.emit('lift:drop', { stage: 'land', pos: pos.clone(), radius: r }); const l = A.player(), d = Math.hypot(l.x - x, l.z - z);
  if (hurts && b.active && !b.dying && d < r + 0.1 && l.y > y - 0.6 && l.y < y + 2.4) A.strike(amount, { dir: _w.set(l.x - x, 0.6, l.z - z), weapon, push: _u.set(((l.x - x) / (d || 1)) * 7, 4, ((l.z - z) / (d || 1)) * 7), point: pos }); b.crush((e) => Math.hypot(e.x - x, e.z - z) < r && Math.abs(e.y - y - 1) < 2.6, 260, weapon);
}

// ── the chain, and the sweep: arms that go round
/** Turns a set of arms round it once they have been marked. arms: [{a0 (bearing), low}], r0: where they begin. draw(arm, bearing) shows one. */
function* whirl(b, arms, { name, w, turns, T, r0, top, bottom, amount, weapon, dir, draw, time }) {
  const { arena: A, drive: D } = b, X = D.x, Z = D.z, ends = (a) => { const x = Math.sin(a), z = Math.cos(a), r = A.reach(X, Z, x, z); return [X + x * r0, Z + z * r0, X + x * r, Z + z * r, r]; }, marks = []; let at = 0; const off = (a, p) => { const d = (p - a) * dir; return ((d % TAU) + TAU) % TAU; }, say = () => ({ dir, omega: w, arms: arms.map((q) => ({ low: q.low, angle: q.a0 + at * dir })), x: X, z: Z });
  try {
    for (const q of arms) { const [x0, z0, x1, z1] = ends(q.a0); marks.push(A.strip(x0, z0, x1, z1, DECK, q.low ? 0.5 : 1.5, T)); } b.tell(name, 'telegraph', T, b.eyes, say()); for (let t = 0; t < T; ) { t += yield; for (const q of arms) draw?.(q, q.a0, Math.min(1, t / T), ends(q.a0)); } for (const m of marks.splice(0)) A.drop(m);
    const RUN = (turns * TAU) / w; for (const q of arms) { q.last = q.a0; q.hit = -9; const [x0, z0, x1, z1] = ends(q.a0); q.line = A.strip(x0, z0, x1, z1, DECK, q.low ? 0.5 : 1.5, RUN + 1); } b.tell(name, 'start', RUN, b.eyes, say()); let v = 0;
    while (at < turns * TAU) {
      const dt = yield; v = Math.min(w, v + w * 2.5 * dt); at += v * dt; b.arms = { ...say(), v }; const p = A.player(), px = p.x - X, pz = p.z - Z, P = Math.atan2(px, pz), r = Math.hypot(px, pz), feet = p.y - DECK, head = feet + A.P.body.height;
      for (const q of arms) {
        const a = q.a0 + at * dir, E = ends(a); draw?.(q, a, 1, E); q.line?.set?.({ from: A.world(E[0], DECK + 0.05, E[1]), to: A.world(E[2], DECK + 0.05, E[3]) }); const gap = off(q.last, P), went = off(q.last, a); q.last = a; if (went > 1 || gap > went + 0.16 / Math.max(3, r) || r < r0 - 0.2 || r > A.reach(X, Z, Math.sin(P), Math.cos(P)) + 0.5 || b.script.now - q.hit < 0.8 || A.P.plate || feet < -1 || (q.low ? feet > top : head < bottom || feet > 2.2)) continue;
        const ux = Math.sin(P), uz = Math.cos(P), y = DECK + (q.low ? 0.4 : 1.7); if (!A.sees(p.x, y, p.z, X + ux * (r0 + 0.3), y, Z + uz * (r0 + 0.3))) continue; q.hit = b.script.now; A.strike(amount, { dir: _w.set(uz * dir, 0.2, -ux * dir), push: _u.set(uz * dir * 7, 3.5, -ux * dir * 7), weapon });
      }
      b.crush((e) => { const R = Math.hypot(e.x - X, e.z - Z), Q = Math.atan2(e.x - X, e.z - Z); return R > r0 && R < 22 && e.y > DECK && e.y < DECK + 3 && arms.some((q) => off(q.a0 + at * dir, Q) > 6.1); }, 120, weapon);
    }
  } finally { for (const m of marks) A.drop(m); for (const q of arms) A.drop(q.line); b.arms = null; b.tell(name, 'end', 0, b.eyes); } void time;
}
/** The anchor goes round on its chain, once and a bit, at the ankles. Jump it. Something solid stops it for whoever is behind. */
export function* chain(b, { dir = b.ctx.rng.next() < 0.5 ? 1 : -1, turns = CHAIN.turns } = {}) {
  const { arena: A, drive: D, rig, ctx } = b; if (A.where() === 'far') { yield 0.4; return; } b.busy = true; D.still(); const T = b.windup(1.7), hang = D.keel > 3; let hum = null;
  try { yield () => Math.hypot(D.vx, D.vz) < 0.4; const l = A.player(), a0 = Math.atan2(l.x - D.x, l.z - D.z) - dir * 2.5, r0 = hang ? 1.6 : 4.2; b.sound('lift_chain', { node: rig.loc.center, volume: 1 }); hum = b.hum('lift_gantry_loop', { node: rig.loc.center, volume: 0.9 }); rig.jolt.kick(3); rig.arm = { x: D.x, z: D.z, a: a0, r0, len: A.reach(D.x, D.z, Math.sin(a0), Math.cos(a0)), y: DECK + 0.3, y0: DECK + D.keel + 0.2 }; const show = b.loop('lift_chain', { node: rig.loc.anchor, platform: A.G }); try { yield* whirl(b, [{ a0, low: true }], { name: 'chain', w: CHAIN.w * Math.min(1.12, Math.sqrt(ctx.difficulty.tempo)), turns, T, r0, top: CHAIN.top, amount: CHAIN.amount, weapon: 'lift_chain', dir, draw: (q, a, k, E) => { Object.assign(rig.arm, { a, len: E[4], y0: DECK + D.keel + 0.2 }); } }); } finally { b.end(show); } }
  finally { b.end(hum); rig.arm = null; b.busy = false; } yield 0.4;
}
/** Everything it has on it, thrown out in two halves and swung round: one at the ankles, one at the head, and then a long gap. */
export function* sweep(b, { dir = 1, turns = SWEEP.turns } = {}) {
  const { arena: A, drive: D, rig, ctx } = b; if (A.where() === 'far') { yield 0.4; return; } b.busy = true; D.still(); const T = b.windup(1.9), r0 = 3.4; let hum = null;
  try {
    D.raise(A.keel.swing, 5); const t0 = b.script.now; yield () => (Math.hypot(D.vx, D.vz) < 0.4 && D.keel < A.keel.swing + 0.3) || b.script.now - t0 > 2.5; const l = A.player(), a0 = Math.atan2(l.x - D.x, l.z - D.z) - dir * 2.3, half = JUNK / 2; b.sound('lift_sweep', { node: rig.loc.center, volume: 1 }); hum = b.hum('lift_gantry_loop', { node: rig.loc.center, volume: 1 }); rig.jolt.kick(-4); const show = b.loop('lift_sweep', { node: rig.loc.center, platform: A.G }), was = rig.junk.map((q) => { q.mode = 'free'; return q.p.clone(); });
    try { yield* whirl(b, [{ a0, low: true }, { a0: a0 - dir * SWEEP.apart, low: false }], { name: 'sweep', w: SWEEP.w * Math.min(1.12, Math.sqrt(ctx.difficulty.tempo)), turns, T, r0, top: SWEEP.low, bottom: SWEEP.high, amount: SWEEP.amount, weapon: 'lift_sweep', dir, draw: (q, a, k, E) => { const e = k * k * (3 - 2 * k), n0 = q.low ? 0 : half; for (let i = 0; i < half; i++) { const o = rig.junk[n0 + i], r = r0 + 0.8 + ((E[4] - r0 - 1.4) * i) / (half - 1); _w.set(D.x + Math.sin(a) * r, DECK + (q.low ? 0.35 : 2.0), D.z + Math.cos(a) * r); o.p.lerpVectors(was[n0 + i], _w, e); o.spin += o.w * 0.03 * k; } } }); } finally { b.end(show); }
  } finally { b.end(hum); for (const q of rig.junk) if (q.mode === 'free') { q.mode = 'coat'; q.v = 0; } if (b.phase === 3 && !b.dying) D.raise(A.keel.low, 4); b.busy = false; } yield 0.4;
}

// ── salvage
/** Steel comes up out of the sea behind the player and goes to it, in five straight lanes. Out of the lane, then. then: what follows while all of it hangs on it. */
export function* salvage(b, { then = null } = {}) {
  const { arena: A, drive: D, rig, ctx } = b, where = A.where(); if (where === 'far' || where === 'stage') { yield* rivet(b); return; } const T = b.windup(SALVAGE.warn), l = A.player().clone(), n = SALVAGE.lanes, marks = [], y = where === 'plating' ? l.y : DECK + 1.05, a0 = Math.atan2(l.x - D.x, l.z - D.z), d = Math.max(4, Math.hypot(l.x - D.x, l.z - D.z)), pos = A.world(l.x, DECK, l.z), list = rig.junk.slice(-n), lanes = list.map((q, i) => { const a = a0 + ((i - (n >> 1)) * 3.6) / Math.max(6, d), x = Math.sin(a), z = Math.cos(a), far = A.reach(D.x, D.z, x, z, 60), r = Math.min(far - 0.2, d + 2.6), /* behind the player is the tower and not the sea: then it comes off that */ tower = D.z + z * far > 32.6, [e0, e1] = tower ? [far - 0.9, far - 0.9] : [far + 5, far + 2.5]; return { q, a, x, z, r, tower, P: [[D.x + x * e0, tower ? DECK + 12.6 : -5, D.z + z * e0], [D.x + x * e1, DECK + 6.4, D.z + z * e1], [D.x + x * r, i === n >> 1 ? y : DECK + 1.05, D.z + z * r], [D.x + x * 2.6, DECK + 1.3 + Math.max(0, D.keel - 1.4), D.z + z * 2.6]] }; }), line = []; let ran = false;
  const say = (stage, time = 0) => ctx.events.emit('lift:salvage', { stage, pos: pos.clone(), time });
  try {
    b.tell('salvage', 'telegraph', T, pos, { side: new Vector3(Math.cos(a0), 0, -Math.sin(a0)), width: SALVAGE.r * 2 }); say('warn', T); b.sound('lift_salvage', { node: rig.loc.center, volume: 1 }); b.pull = 1; for (const e of lanes) { marks.push(A.strip(e.P[2][0], e.P[2][2], e.P[3][0], e.P[3][2], DECK, SALVAGE.r * 2, T + 1.8)); line.push(b.loop('lift_salvage_line', { pos: A.world(...e.P[2]), from: A.world(...e.P[2]), to: A.world(...e.P[3]), seconds: T + 0.6, platform: A.G })); }
    /* up over the side while the lanes are drawn, and they hang there for an instant */ for (const e of lanes) { e.q.mode = 'free'; e.q.p.set(...e.P[0]); e.q.s = e.tower ? 0.02 : 1; if (!e.tower) b.fx('sea_spray', { pos: A.world(e.P[0][0], -3.4, e.P[0][2]), scale: 1, platform: A.G }); } for (let t = 0; t < T; ) { t = Math.min(T, t + (yield)); const u = Math.min(1, t / (T * 0.8)), k = 1 - (1 - u) ** 2; for (const e of lanes) { e.q.p.set(e.P[0][0] + (e.P[1][0] - e.P[0][0]) * k, e.P[0][1] + (e.P[1][1] - e.P[0][1]) * k, e.P[0][2] + (e.P[1][2] - e.P[0][2]) * k); e.q.spin += e.q.w * 0.03; } }
    ran = true; b.tell('salvage', 'start', 1.4, pos); say('fly'); let hit = false; const legs = lanes.map((e) => { const L = [0, 1].map((k) => Math.hypot(...[0, 1, 2].map((c) => e.P[k + 2][c] - e.P[k + 1][c]))); return { e, L, s: 0 }; });
    while (legs.some((g) => !g.done)) { const dt = yield; for (const g of legs) { if (g.done) continue; const { e, L } = g; g.s += SALVAGE.v * dt; const k = g.s < L[0] ? 0 : 1, u = Math.min(1, (g.s - (k ? L[0] : 0)) / L[k]), p = e.q.p; for (const c of [0, 1, 2]) p.setComponent(c, e.P[k + 1][c] + (e.P[k + 2][c] - e.P[k + 1][c]) * u); e.q.spin += e.q.w * dt * 3; const me = A.player(), cy = me.y + 0.9; if (!hit && b.active && Math.hypot(me.x - p.x, me.z - p.z) < SALVAGE.r + 0.35 && Math.abs(cy - p.y) < 1.5) hit = A.strike(SALVAGE.amount, { dir: _w.set(-e.x, 0.15, -e.z), push: _u.set(-e.x * 7, 3, -e.z * 7), weapon: 'lift_salvage' }); b.crush((r) => Math.hypot(r.x - p.x, r.z - p.z) < 1.4 && Math.abs(r.y - p.y) < 2, 260, 'lift_salvage'); if (g.s >= L[0] + L[1]) { g.done = true; e.q.mode = 'coat'; rig.jolt.kick(-3); b.sound('scrap_clang', { pos: A.world(...p.toArray()), volume: 0.8 }); } } }
    for (const m of marks.splice(0)) A.drop(m); say('held'); ctx.cameraRig.shake(0.3, { pos: b.center, radius: 40 }); if (then) yield* then(pos); else yield 1;
  } finally { b.pull = 0; for (const m of marks) A.drop(m); for (const h of line) b.end(h); if (b.phase !== 3) for (const e of lanes) if (e.q.mode !== 'gone') toss(b, e.q); void ran; b.tell('salvage', 'end', 0, pos); }
}
/** Not worth keeping: a piece goes back over the side. */
export function toss(b, q) { const D = b.drive, dx = q.p.x - D.x, dz = q.p.z - D.z, side = dx >= 0 ? 1 : -1, v = [side * 15, 9, dz * 1.2]; if (!b.active) { q.mode = 'gone'; return; } q.mode = 'free'; b.script.run((function* () { try { for (let t = 0; t < 2.4 && q.p.y > -5; ) { const dt = yield; t += dt; v[1] -= 16 * dt; q.p.x += v[0] * dt; q.p.y += v[1] * dt; q.p.z += v[2] * dt; q.spin += q.w * dt * 2; } if (Math.abs(q.p.x) > 26) b.fx('sea_spray', { pos: b.arena.world(q.p.x, -3.4, q.p.z), scale: 1, platform: b.arena.G }); } finally { if (q.mode === 'free') q.mode = 'gone'; } })()); }

// ── the ship's own coils
/** Somebody stands on its plating: it switches that off, and they fall. Otherwise it switches a coil on where it wants the scrap to go: past the player. Not the one it stands on. */
export function* plating(b) {
  const { arena: A, ctx } = b, W = A.works.coils, q = ctx.player.plate, say = (stage, id, pos, time = 0) => ctx.events.emit('lift:plating', { stage, plating: id, pos: pos.clone(), time }); if (!W || A.where() === 'far') { yield 0.4; return; } let marks = [];
  if (q?.coil) { const T = b.windup(PLATE.warn), pos = ctx.player.body.pos.clone(), id = q.plating ?? q.def.id, coil = q.coil.coil ?? q.def.coil; try { marks = A.frame(q, T); b.tell('plating', 'telegraph', T, pos, { plating: id }); say('warn', id, pos, T); b.sound('coil_ping', { pos, volume: 1 }); yield T; b.tell('plating', 'start', 0.4, pos, { plating: id }); if (A.coil(coil)?.state === 'on') W.cut(ROOM, coil, 'lift'); say('off', id, pos); yield 0.4; } finally { for (const m of marks) A.drop(m); b.tell('plating', 'end', 0, pos, { plating: id }); } return; }
  const l = A.player(), c = A.coils.filter((k) => A.coil(k.id)?.state === 'off' && (b.phase !== 2 || !b.stands(k))).sort((m, n) => Math.hypot(m.x - l.x, m.z - l.z) - Math.hypot(n.x - l.x, n.z - l.z))[0]; if (!c || !W.fire(ROOM, c.id, 'lift', { warn: PLATE.fire, seconds: 3.5 })) { yield 0.2; return; } const id = A.G.def.plating.find((k) => k.coil === c.id)?.id ?? null, pos = A.world(c.x, c.y, c.z); b.tell('plating', 'telegraph', PLATE.fire, pos, { coil: c.id }); yield PLATE.fire; b.tell('plating', 'start', 3.5, pos, { coil: c.id }); say('on', id, pos, 3.5); yield 0.8; b.tell('plating', 'end', 0, pos, { coil: c.id });
}
/** Two things at once. */
export function* pair(b, one, two, after = 0.7) { const job = b.script.run((function* () { yield after; yield* two; })()); try { yield* one; yield () => job.done; } finally { job.stop(); } }
export { MID, STAGE };
