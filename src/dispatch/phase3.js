// Phase 3, "Last departure": the shutters are torn off and the cabin comes down its mast. It runs all three roads at once, sweeps a beam from the lamp ring and calls couplers.
// After each pattern it is out of breath: the arms lift and the core is open. A wagon into the spur of road j, or a tank wagon going up beside the tower, staggers it at once.
import { Vector3 } from 'three';
import { clamp, ease, lerp } from '../core/math.js';
import { FLOOR, VIOLET } from './arena.js';
import { DOWN } from './rig.js';
import { arcs, wagons } from './phase1.js';

const _v = new Vector3(), _w = new Vector3(), _e = new Vector3(), _p = new Vector3();

export function* phase3(b, fresh) {
  const { rig, ctx } = b; b.setPhase(3); b.targetParts = []; b.stagger(true); if (!fresh) yield 0.8; for (const i of [1, 2, 3]) { b.tearShutter(i); if (!fresh) yield 0.55; } ctx.convoyArt?.matins?.depart?.(240); b.glow.roomT = 1.1; b.glow.coreT = 0.7; rig.cabin.max = 2.6; rig.cabin.goal = DOWN; const smoke = b.loop('smoke_column', { node: rig.loc.stack, scale: 0.8 });
  if (!fresh) yield () => rig.cabin.d > DOWN - 0.15; else rig.lower(DOWN); b.stagger(false); b.shock = false; rig.nod.kick(0.25); ctx.cameraRig.shake(0.3, { pos: rig.at('under', _v), radius: 50 }); void smoke;
  for (let round = 0; ; round++) {
    b.shock = false; const job = b.script.run(pattern(b, round)); try { yield () => job.done || b.shock; } finally { job.stop(); } const hit = b.shock; if (hit) yield* reel(b); yield* overheat(b, { seconds: hit ? 6.5 : 5, cause: hit ? 'shock' : 'heat' }); if (b.coreLeft <= 0) return; if (round > 0 && b.count('coupler') < 1) b.call('coupler', { away: true }) ?? b.call('drudge', { away: true }); yield b.gap(1.2);
  }
}
/** One departure: every road at once, then the beam over what is left. */
function* pattern(b, round) {
  const kinds = ['g', 'h', 'j'], n = Math.min(3, 1 + round), tank = b.ctx.rng.next() < 0.5 || round === 0;
  for (let i = 0; i < n; i++) {
    b.points(b.ctx.rng.pick(['g', 'h']), 1); /* one road takes its spur: look at the lamps */ yield 0.4; const w = b.script.run(allThree(b, kinds, tank && i === 0)); try { yield b.gap(2.8); if (i % 2 === 0) yield* beam(b); else yield* arcs(b, { count: 3 }); yield () => w.done; } finally { w.stop(); } if (b.temper > 0) yield* beam(b); if (i < n - 1) yield b.gap(0.9);
  }
}
function* allThree(b, roads, tank) {
  const free = roads.filter((r) => !b.busy(r)); if (!free.length) return; const T = b.windup(2.2); b.tell('wagons', 'telegraph', T, b.arena.world(0, 1, 2), { roads: free }); b.signal(true); try { for (const r of free) b.send(r, { kind: tank && r === 'j' ? 'tank' : b.ctx.rng.pick(['box', 'hopper', 'flat']), speed: 10, warn: T }); yield T; b.tell('wagons', 'start', 3, b.arena.world(0, 1, 2), { roads: free }); yield 2; } finally { b.signal(false); b.tell('wagons', 'end', 0, null, { roads: free }); }
}

/** The beam: a marked patch across the player's place, swept from one side to the other. Run out of it, get behind something, or dash through. */
export function* beam(b, { side = null } = {}) {
  const { rig, arena: A, ctx } = b; const l = A.player(); rig.here('eyes', _e); const far0 = Math.hypot(l.x, l.z - _e.z); if (l.z < _e.z + 2.5 || far0 < 4.5) { yield* arcs(b, { count: 3 }); return; }
  const marks = [], N = 6, HALF = 4.6, P = {}, s = side ?? (l.x > 6 ? 1 : l.x < -6 ? -1 : ctx.rng.sign()); let ray = null, hum = null, cd = 0, tele = 0;
  const pick = () => { const q = A.player(); P.x = 0; P.z = _e.z; P.a = Math.atan2(q.x, q.z - _e.z); P.r = clamp(Math.hypot(q.x, q.z - _e.z) + 1, 5.5, 66); P.w = Math.min(0.85, HALF / P.r); P.near = P.r * 0.72 - 0.8; P.far = P.r + 1.6; };
  const spot = (a, r) => A.world(P.x + Math.sin(a) * r, 0, P.z + Math.cos(a) * r), slice = (i) => { const a = P.a + P.w * (((i + 0.5) / N) * 2 - 1); return { from: spot(a, P.near), to: spot(a, P.far), width: ((2 * P.w * P.r) / N) * 0.86 }; };
  try {
    pick(); const T = b.windup(1.7), RUN = 1.75; b.violet(1); b.glow.chase = 1; b.anger(1); for (let i = 0; i < N; i++) { const q = slice(i), full = T + RUN * ((s > 0 ? i : N - 1 - i) + 0.5) / N /* the marks fill up in the order in which the beam will come */, m = A._keep(ctx.fx.spawn('telegraph_strip', { ...q, time: full, life: full, normal: new Vector3(0, 1, 0), platform: A.G, color: VIOLET })); marks.push(m); }
    b.tell('beam', 'telegraph', T, rig.at('eyes', _v)); hum = b.hum('dispatch_beam_loop', { node: rig.loc.eyes, volume: 0.35 });
    for (let t = 0; t < T; ) { const dt = yield; t += dt; if (t < T - 1) { pick(); if ((tele += dt) > 0.05) { tele = 0; marks.forEach((m, i) => m.set(slice(i))); } } b.glow.lampT = 1 + 1.6 * (t / T); }
    b.tell('beam', 'start', RUN, rig.at('eyes', _v)); hum.set?.({ volume: 1 }); const aim = new Vector3(), a0 = P.a - s * P.w, a1 = P.a + s * P.w; let a = a0; const seat = rig.head.target; rig.head.target = () => aim; rig.head.speed = 14; spot(a, P.r).add(_w.set(0, 0.05, 0)); aim.copy(spot(a, P.r)); ray = b.loop('beam', { from: rig.at('eyes').clone(), to: aim.clone(), width: 0.34, color: [9, 6, 16], hit: true }); let sizzle = 0;
    try {
      for (let t = 0; t < RUN; ) {
        const dt = yield; t += dt; cd -= dt; sizzle -= dt; const before = a; a = lerp(a0, a1, Math.min(1, t / RUN)); aim.copy(spot(a, P.r)); const eye = rig.at('eyes', _v), block = ctx.physics.raycast(eye, _p.subVectors(aim, eye).normalize(), eye.distanceTo(aim) - 0.1); ray.set?.({ from: eye.clone(), to: block ? block.point.clone() : aim.clone() }); if (sizzle < 0) { sizzle = 0.1; b.fx('wire_arc', { from: (block?.point ?? aim).clone(), to: spot(a + b.ctx.rng.range(-0.05, 0.05), P.r + 1).add(_w.set(0, 0.1, 0)), life: 0.15, scale: 0.5 }); }
        const q = A.player(), pa = Math.atan2(q.x - P.x, q.z - P.z), pr = Math.hypot(q.x - P.x, q.z - P.z), reach = 0.55 / Math.max(2, pr); if (cd <= 0 && A.inside() && pr > P.near && pr < P.far && pa > Math.min(before, a) - reach && pa < Math.max(before, a) + reach && b.sees(eye) && A.strike(26, { dir: _w.subVectors(ctx.player.eyePos, eye), weapon: 'dispatch_beam', type: 'shock' })) cd = 1.2;
        b.crush((e) => { const ea = Math.atan2(e.x - P.x, e.z - P.z), er = Math.hypot(e.x - P.x, e.z - P.z); return er > P.near && er < P.far && Math.abs(ea - a) < 0.6 / er; }, 50, 'dispatch_beam');
      }
    } finally { rig.head.target = seat; rig.head.speed = 5; }
  } finally { for (const m of marks) A.drop(m); b.end(ray); b.end(hum); b.violet(0); b.glow.chase = 0; b.glow.lampT = 1; b.anger(0); b.tell('beam', 'end', 0, rig.at('eyes', _v)); }
}

/** A wagon has gone into its foot. */
function* reel(b) { const { rig, ctx } = b, at = rig.at('eyes').clone(); b.stagger(true); rig.nod.kick(0.9); rig.lean.kick(ctx.rng.sign() * 0.5); rig.heave.kick(-2.4); b.fx('spark_shower', { pos: at, scale: 2 }); ctx.cameraRig.shake(0.5, { pos: at, radius: 60 }); ctx.game.slowmo?.(0.45, 0.35); rig.moodT = -1; yield 0.35; }

/** Out of breath: the arms go up and the core lies open. Ends early once a third of it has been shot away. */
export function* overheat(b, { seconds = 5 } = {}) {
  const { rig } = b, W = seconds / Math.sqrt(b.ctx.difficulty.tempo), steam = [b.loop('steam_jet', { node: rig.loc.eyes, scale: 1.2 }), b.loop('smoke_column', { node: rig.loc.win_l, scale: 0.6 })]; b.pierced = false; b.floor = Math.ceil(b.coreLeft * 3 - 1e-6) - 1;
  try {
    rig.brow.target = 1; rig.moodT = -0.6; b.glow.coreT = 2.2; b.glow.lampT = 0.35; b.stagger(true); b.targetParts = ['core']; b.tell('overheat', 'start', W, rig.at('core_c', _v)); yield 0.2; b.open = true; const t0 = b.script.now; yield () => b.pierced || b.script.now - t0 > W;
    if (b.pierced) { const at = rig.at('core_c').clone(), n = 3 - Math.round(b.coreLeft * 3); b.open = false; b.ctx.game.hitstop?.(90); b.ctx.game.slowmo?.(0.35, 0.45); b.glow.core = 4; b.boom(at, 'medium', 5); b.fx('spark_shower', { pos: at, scale: 2 }); rig.nod.kick(-0.9); rig.lean.kick(n % 2 ? 0.5 : -0.5); if (b.coreLeft > 0) { b.part(`core_${n}`, at); b.supply(true); yield 1.5; } }
  } finally { b.open = false; b.targetParts = []; rig.brow.target = 0; rig.moodT = 0; b.glow.coreT = 0.7; b.glow.lampT = 1; for (const h of steam) b.end(h); b.stagger(false); b.tell('overheat', 'end', 0, rig.at('core_c', _v)); }
}
export { FLOOR, ease };
