// Phase 3, "Final notice": on the ground and lame, the door torn off. It drags itself after the player and pays out: a fan of slugs that sweeps the square with one gap to stand in, a beam from the lamp ring,
// steam from the grates, bailiffs. After each pay-out it has run dry for five seconds and the drum lies open. A load of salt from line f staggers it at once.
import { Vector3 } from 'three';
import { clamp, lerp } from '../core/math.js';
import { FLOOR, INK } from './arena.js';
import { notice, prowl, stamp, strafe } from './attacks.js';
import { slug } from './hazards.js';
import { swatter } from './phase1.js';

const _v = new Vector3(), _w = new Vector3(), _d = new Vector3();
export function* phase3(b, fresh) {
  const { rig, ctx } = b; b.setPhase(3); b.targetParts = []; b.lame(); b.stagger(true, 'fall'); if (!fresh) yield 1.4; b.tearDoor(); rig.pitch.kick(1.6); b.loop('steam_jet', { node: rig.loc.back, scale: 0.8 }); b.glow.drumT = 0.8; rig.drumV = 2; yield fresh ? 0.3 : 1.1; b.stagger(false); b.shock = false;
  const jobs = [b.script.run(prowl(b, { near: 10 })), b.script.run(swatter(b))]; try {
    for (let round = 0; ; round++) {
      b.shock = false; b.busy = true; const job = b.script.run(pattern(b, round)); try { yield () => job.done || b.shock; } finally { job.stop(); } const hit = b.shock; if (hit) { rig.lift.kick(-6); rig.roll.kick(ctx.rng.sign() * 1.4); ctx.cameraRig.shake(0.5, { pos: b.center, radius: 50 }); ctx.game.slowmo?.(0.45, 0.3); }
      yield* dry(b, { seconds: hit ? 6.5 : 5, cause: hit ? 'salt' : 'dry' }); b.busy = false; if (b.coreLeft <= 0) return; if (round > 0) yield* notice(b, { line: null, call: b.count('bailiff') + b.count('bulwark') < 1 ? 'bailiff' : null }); yield b.gap(2.4); yield () => !b.busy;
    }
  } finally { for (const j of jobs) j.stop(); b.busy = false; }
}
/** What comes before it runs dry. */
function* pattern(b, round) {
  yield b.gap(0.6); /* it comes round until it has the player in sight */ for (let t = 0; t < 4.5 && !b.sees(); ) t += yield; yield* beam(b); yield b.gap(0.8); const l = b.arena.player(); if (Math.hypot(l.x - b.rig.pos.x, l.z - b.rig.pos.z) < 7 && b.arena.where() !== 'bucket') { yield* stamp(b); yield b.gap(0.7); } else { yield* strafe(b, { guns: 2 }); yield b.gap(0.7); }
  if (round % 2) steam(b); if (round > 1 || b.temper > 0) { yield* beam(b); yield b.gap(0.7); } yield* payout(b, { steamed: round > 0 });
}
/** Grates go off round the player, never where the gap is. */
export function steam(b, { count = 4, keep = null } = {}) { const V = b.ctx.convoyArt?.vents, l = b.arena.player(), P = b.arena.G; if (!V?.burst) return; const list = P.markersOf('vent').map((m) => [m, Math.hypot(m.pos.x - l.x, m.pos.z - l.z)]).filter(([m]) => !keep || keep(m.pos.x, m.pos.z)).sort((a, c) => a[1] - c[1]).slice(0, count + b.temper); list.forEach(([m], i) => b.script.run((function* () { yield i * 0.35; V.burst('square', m.name, { warn: Math.max(1.1, b.windup(1.2)), seconds: 1.6 }); })())); }

/** The pay-out: three sweeps of slugs over a wide fan. Marked lanes show where; the one that is missing is the gap. */
export const FAN = { half: 1.15, gap: 1.75, sweeps: 3, time: 1.0 };
export function* payout(b, { side = null, steamed = false } = {}) {
  const { rig, arena: A, ctx } = b, T = b.windup(1.9), marks = [], S = { a: 0, d: 10, g: 0, w: 0.2 }; b.stand = true; const N = 11, s = side ?? ctx.rng.sign(); const from = () => rig.here('core', _d);
  const set = () => { const o = from(), l = A.player(), dx = l.x - o.x, dz = l.z - o.z; S.x = o.x; S.z = o.z; S.a = Math.atan2(dx, dz); S.d = clamp(Math.hypot(dx, dz), 4, 60); S.y = A.ground(); S.w = clamp(FAN.gap / S.d, 0.05, 0.42); S.g = S.a + s * clamp(4.6 / S.d, 0.16, 0.62); };
  /** Marks between the edges of the fan and the gap. */ const lanes = () => { const out = [], put = (a0, a1, n) => { for (let i = 0; i < n; i++) { const a = lerp(a0, a1, (i + 0.5) / n), r = Math.max(S.d + 3, 12), q = (((a1 - a0) / n) * S.d) * 0.6; out.push({ from: A.world(S.x + Math.sin(a) * 4, FLOOR + 0.03, S.z + Math.cos(a) * 4), to: A.world(S.x + Math.sin(a) * r, FLOOR + 0.03, S.z + Math.cos(a) * r), width: clamp(q, 0.4, 3) }); } }; const n1 = Math.max(1, Math.round((N * (S.g - S.w - S.a + FAN.half)) / (2 * FAN.half - 2 * S.w))); put(S.a - FAN.half, S.g - S.w, n1); put(S.g + S.w, S.a + FAN.half, Math.max(1, N - n1)); return out.slice(0, N); };
  try {
    set(); for (const q of lanes()) marks.push(A._keep(ctx.fx.spawn('telegraph_strip', { ...q, time: T, life: T, normal: new Vector3(0, 1, 0), platform: A.G, color: INK }))); b.tell('payout', 'telegraph', T, b.center); b.glow.chase = 1; rig.hatch.target = 1; b.glow.drumT = 1.6; let tick = 0;
    for (let t = 0; t < T; ) { const dt = yield; t += dt; rig.drumV = 2 + 16 * (t / T); if (t < 0.7) { set(); if ((tick += dt) > 0.06) { tick = 0; const q = lanes(); marks.forEach((m, i) => m?.set?.(q[i] ?? q.at(-1))); } } } S.y = Math.max(S.y, A.ground());
    if (steamed) steam(b, { count: 3, keep: (x, z) => { const a = Math.atan2(x - S.x, z - S.z); return Math.abs(a - S.g) * Math.hypot(x - S.x, z - S.z) > 4; } }); for (const m of marks) A.drop(m); marks.length = 0; const RUN = FAN.sweeps * FAN.time; b.tell('payout', 'start', RUN, b.center, { gap: A.world(S.x + Math.sin(S.g) * S.d, S.y, S.z + Math.cos(S.g) * S.d) }); let n = 0, y = S.y;
    for (let t = 0; t < RUN; ) { // slugs come at even angles whatever the frame rate; they aim at the height the player stands at
      t += yield; const step = 0.052, k = Math.floor((Math.min(t, RUN) / FAN.time) * ((2 * FAN.half) / step)); if (n < k) { y = A.where() === 'bucket' ? A.player().y : A.ground(); } const o = rig.at('core', _w).clone(), l = A.player(), d = clamp(Math.hypot(l.x - S.x, l.z - S.z), 3.5, 60);
      for (; n < k; n++) { const m = (2 * FAN.half) / step, i = Math.floor(n / m), u = (n % m) / m, a = S.a + (i % 2 ? 1 : -1) * s * FAN.half * (1 - 2 * u) * -1; if (Math.abs(a - S.g) < S.w) continue; const to = A.world(S.x + Math.sin(a) * d, y + 0.95, S.z + Math.cos(a) * d); slug(b, o.clone().addScaledVector(_v.subVectors(to, o).normalize(), 1.2), to, { speed: 24, damage: 11, scale: 1.4 }); if (n % 4 === 0) b.fx('muzzle_coin', { pos: rig.at('payhatch', _v), node: rig.loc.core, scale: 1.4 }); } rig.pitch.x += Math.sin(t * 40) * 0.0015;
    }
  } finally { for (const m of marks) A.drop(m); b.glow.chase = 0; rig.hatch.target = 0; b.glow.drumT = 0.8; rig.drumV = 2; b.stand = false; b.tell('payout', 'end', 0); }
}

/** The lamp ring: a marked lane from its feet to past the player, then the beam comes up it. Step out of the lane, get behind something, or dash. */
export function* beam(b) {
  const { rig, arena: A, ctx } = b, T = b.windup(1.5), RUN = 0.95, L = {}, HALF = 1.35; let mark = null, ray = null, struck = false; b.stand = true;
  const pick = () => { const l = A.player(), o = rig.here('eyes', _d); L.x = o.x; L.z = o.z; L.y = A.ground(); const dx = l.x - o.x, dz = l.z - o.z, d = Math.hypot(dx, dz) || 1; L.dx = dx / d; L.dz = dz / d; L.r0 = Math.min(3, d * 0.4); L.r1 = d + 9; }, spot = (r, out) => A.world(L.x + L.dx * r, L.y + 0.04, L.z + L.dz * r, out);
  try {
    pick(); const lane = () => ({ from: spot(L.r0, new Vector3()), to: spot(L.r1, new Vector3()) }); mark = A._keep(ctx.fx.spawn('telegraph_strip', { ...lane(), width: HALF * 2, time: T, life: T, normal: new Vector3(0, 1, 0), platform: A.G, color: INK })); b.tell('beam', 'telegraph', T, rig.at('eyes', _v)); b.glow.chase = 1; b.face = () => Math.atan2(-L.dx, -L.dz);
    for (let t = 0; t < T; ) { t += yield; b.glow.lampT = 1 + 1.8 * (t / T); if (t < T - 0.5) { pick(); mark?.set?.(lane()); } } A.drop(mark); mark = null; b.tell('beam', 'start', RUN, rig.at('eyes', _v)); const to = new Vector3(), eye = new Vector3(), dir = new Vector3(); ray = b.loop('beam', { from: rig.at('eyes').clone(), to: spot(L.r0, to).clone(), width: 0.5, color: [1, 3, 17], hit: true });
    for (let t = 0; t < RUN; ) {
      const before = lerp(L.r0, L.r1, t / RUN); t += yield; const r = lerp(L.r0, L.r1, Math.min(1, t / RUN)); spot(r, to); rig.at('eyes', eye); const h = ctx.physics.raycast(eye, dir.subVectors(to, eye).normalize(), eye.distanceTo(to) - 0.15); ray?.set?.({ from: eye.clone(), to: (h ? h.point : to).clone() });
      const l = A.player(), px = l.x - L.x, pz = l.z - L.z, along = px * L.dx + pz * L.dz, off = Math.abs(px * L.dz - pz * L.dx); if (!struck && off < HALF * 0.7 + 0.3 && along > before - 1.1 && along < r + 0.5 && l.y < L.y + 2.4 && A.sees(eye)) struck = A.strike(26, { dir: _w.set(L.dx, 0.2, L.dz), weapon: 'paymaster_beam', type: 'fire' });
      b.crush((e) => { const ex = e.x - L.x, ez = e.z - L.z, q = ex * L.dx + ez * L.dz; return Math.abs(ex * L.dz - ez * L.dx) < HALF && q > before - 0.8 && q < r + 0.5; }, 90, 'paymaster_beam');
    }
  } finally { A.drop(mark); b.end(ray); b.glow.chase = 0; b.glow.lampT = 1; b.face = null; b.stand = false; b.tell('beam', 'end', 0, rig.at('eyes', _v)); }
}

/** Nothing left to pay with: it sags, the drum stands still and can be shot. Ends early once a third of it has gone. */
export function* dry(b, { seconds = 5, cause = 'dry' } = {}) {
  const { rig, ctx } = b, W = seconds / Math.sqrt(ctx.difficulty.tempo), steam_ = b.loop('steam_jet', { node: rig.loc.drum_c, scale: 0.9 }); b.pierced = false; b.floor = Math.ceil(b.coreLeft * 3 - 1e-6) - 1; b.turn = 2.2;
  try {
    b.stagger(true, cause); b.targetParts = ['core']; rig.drumV = 0.4; b.glow.drumT = 1.3; b.glow.lampT = 0.35; rig.lift.target = b.stoop - 0.45; rig.pitch.target = 0.07; b.tell('dry', 'start', W, rig.at('drum_c', _v)); yield 0.2; b.open = true; const t0 = b.script.now; yield () => b.pierced || b.script.now - t0 > W;
    if (b.pierced) { const at = rig.at('drum_c').clone(), n = 3 - Math.round(b.coreLeft * 3); b.open = false; ctx.game.hitstop?.(90); ctx.game.slowmo?.(0.35, 0.45); b.glow.drum = 4; b.boom(at, 'medium', 5); b.fx('spark_shower', { pos: at, scale: 2 }); rig.pitch.kick(2); if (b.coreLeft > 0) { b.part(`core_${n}`, at); b.supply(true); yield 1.5; } }
  } finally { b.open = false; b.targetParts = []; b.turn = null; b.glow.drumT = 0.8; b.glow.lampT = 1; rig.drumV = 2; rig.lift.target = b.stoop; rig.pitch.target = 0; b.end(steam_); b.stagger(false); b.tell('dry', 'end', 0, rig.at('drum_c', _v)); }
}
