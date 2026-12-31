// Phase 3, "No cure": back on its falls, with everything that was on the deck and in the sea round about hanging on it, and its generator running away. The ship's coils fire by themselves, one after the other.
// It cannot hold any more. After two things it has to put something down, turns up its face, and for five seconds there is nothing round the pole in the middle. The square plates on the forward legs of the gantry (leg_1, leg_2) cut its magnet at once: what it was holding comes down on it, and it is open for longer; then they are spent for a while.
import { Vector3 } from 'three';
import { DECK, MID, ROOM } from './arena.js';
import { PACE } from './drive.js';
import { chain, land, rivet, sweep } from './attacks.js';

/** Seconds the core is open after its patterns, and after a plate; how long the plates are dead at first, and after each use; seconds between two coils, and how long one of them runs. */ export const SPEND = { pattern: 5, cut: 6.5, first: 5, again: 14, coil: 5, run: 3 };

export function* phase3(b, fresh) {
  const { drive: D, rig, arena: A, ctx } = b; b.setPhase(3); b.plate = 'dead'; const g = b.script.run(guard(b)), o = b.script.run(overload(b));
  if (!fresh) { b.stagger(true); const pos = rig.at('center').clone(); b.boom(pos, 'medium', 5); rig.jolt.kick(-9); ctx.cameraRig.shake(0.5, { pos, radius: 60 }); D.still(); yield 0.6; aloft(b); /* its own keepers are steel as well: they go with the rest */ ctx.enemies.killAll?.('lift'); D.raise(A.keel.low, 3); D.to(...MID, 4); yield 1.6; b.stagger(false); b.supply(true); } else { D.put(...MID, A.keel.low); aloft(b); rig.legs = rig.legsT = 0; yield 0.6; } b.shock = false;
  try {
    for (let round = 0; ; round++) {
      b.shock = false; const job = b.script.run(pattern(b, round)); try { yield () => job.done || b.shock; } finally { job.stop(); b.busy = false; } const hit = b.shock; if (hit) yield* cut(b); yield* open(b, { seconds: hit ? SPEND.cut : SPEND.pattern, cause: hit ? 'cut' : 'overload' }); if (!b.part('core').alive) return;
      if (b.about < 1 + (round > 1)) b.call('brasshand'); yield b.gap(0.8);
    }
  } finally { g.stop(); o.stop(); b.plate = 'dead'; }
}
/** Up on its falls, the leg that is left folded, and everything that is loose comes to it. */
export function aloft(b) { const { drive: D, rig } = b; D.legs = false; D.held = false; for (const f of D.feet) { f.held = false; f.pin = null; } rig.legsT = 0; b.sound('lift_salvage', { node: rig.loc.center, volume: 1 }); rig.junk.forEach((q, i) => { if (q.mode === 'gone') { const a = i * 0.9; q.p.set(D.x + Math.sin(a) * 24, i % 2 ? DECK + 1 : -3, D.z + Math.cos(a) * 24); q.s = 1; } q.mode = 'coat'; q.v = 0; }); }
/** The plates: dead at first, then lit until one has been used, or until it is open anyway. */
function* guard(b) { const D = Math.min(1.1, Math.max(1, b.ctx.difficulty.tempo)); yield SPEND.first * D; for (;;) { yield () => !b.staggered; b.plate = 'ready'; b.used = false; yield () => b.used || b.staggered; b.plate = 'dead'; const long = b.used; yield () => !b.staggered; if (long) yield SPEND.again * D; } }
/** The deck coils, by themselves and in turn, but not while it is open: they would carry every shot off. */
function* overload(b) { const { arena: A } = b; yield 3; for (let i = 0; ; i++) { yield () => !b.staggered; const c = A.coils[[0, 3, 1, 2][i % 4]]; A.works.coils?.fire?.(ROOM, c.id, 'lift', { warn: 1.2, seconds: SPEND.run }); yield b.gap(SPEND.coil); } }
/** Two things a round; one more when it is losing patience. In between it drifts. */
function* pattern(b, round) {
  const { drive: D } = b, list = [(q) => sweep(q, { dir: 1 }), rivet, chain, rivet, (q) => sweep(q, { dir: -1 }), volley]; for (let i = 0; i < 2; i++) { yield* list[(round * 2 + i) % list.length](b); const a = b.ctx.rng.next() * 6.28; D.to(MID[0] + Math.sin(a) * 5, MID[1] + Math.cos(a) * 5, PACE.hang * 0.6); yield b.gap(0.4); } if (b.temper > 0) { yield* rivet(b); yield b.gap(0.4); }
}
/** Two fans, one behind the other. */ function* volley(b) { yield* rivet(b); yield 0.2; yield* rivet(b, { warn: 1.2 }); }
/** Its magnet is cut. Everything it holds hangs in the air for as long as it takes to notice, and comes down on it. */
function* cut(b) {
  const { rig, ctx, drive: D, arena: A } = b, at = rig.at('center').clone(), list = rig.junk; b.stagger(true, SPEND.cut); b.used = true; D.still(); rig.arm = null; b.still(); b.glow.windT = 0; ctx.cameraRig.shake(0.45, { pos: at, radius: 60 }); ctx.game.slowmo?.(0.45, 0.35); b.sound('lift_drop', { pos: at, volume: 1 });
  const from = list.map((q) => { q.mode = 'free'; return q.p.clone(); }), to = list.map((_, i) => { const a = i * 2.4, r = 2.9 + 1.4 * ((i * 0.37) % 1); return [D.x + Math.sin(a) * r, DECK + 0.45, D.z + Math.cos(a) * r]; }); for (let t = 0; t < 0.5; ) { t = Math.min(0.5, t + (yield)); const u = t / 0.5; list.forEach((q, i) => { q.p.set(from[i].x + (to[i][0] - from[i].x) * u, from[i].y + (to[i][1] - from[i].y) * u * u, from[i].z + (to[i][2] - from[i].z) * u); q.spin += q.w * 0.08; }); } land(b, D.x, DECK, D.z, 4.4, 'lift_drop', 0, false); rig.jolt.kick(-12); b.fx('lift_strip', { pos: at, normal: new Vector3(0, 1, 0), scale: 1.8, platform: A.G });
}

/** It has to put something down: its face comes up, and there is nothing round the pole. Ends early once a third of it has been shot away. */
export function* open(b, { seconds = SPEND.pattern, cause = 'overload' } = {}) {
  const { rig, ctx, arena: A, drive: D } = b, W = seconds / Math.sqrt(ctx.difficulty.tempo), d = b.part('core'); b.pierced = false; b.floorLeft = Math.ceil((d.hp / d.max) * 3 - 1e-6) - 1; let hum = null, glow = null;
  try {
    b.stagger(true, W); b.still(); D.still(); b.face = true; D.turn = 3.2; rig.tipT = rig.poleT = 1; D.raise(A.keel.tip, 4); /* what it holds goes down round it, for the time being */ rig.junk.forEach((q, i) => { if (q.mode === 'free') return; q.mode = 'free'; const a = i * 2.4, r = 3.2 + 1.2 * ((i * 0.37) % 1), p0 = q.p.clone(), p1 = [D.x + Math.sin(a) * r, DECK + 0.45, D.z + Math.cos(a) * r]; b.script.run((function* () { for (let t = 0; t < 0.45; ) { t = Math.min(0.45, t + (yield)); if (q.mode !== 'free') return; const u = t / 0.45; q.p.set(p0.x + (p1[0] - p0.x) * u, p0.y + (p1[1] - p0.y) * u * u, p0.z + (p1[2] - p0.z) * u); } })()); });
    hum = b.hum('lift_core_loop', { node: rig.loc.core, volume: 0.9 }); glow = b.loop('lift_core_glow', { node: rig.loc.core, scale: 1 }); b.glow.coreT = 1; yield 0.55; b.setOpen(d, true, W, { cause }); const t0 = b.script.now; yield () => b.pierced || b.script.now - t0 > W;
    if (b.pierced) { const at = rig.at('core').clone(), n = 3 - Math.round((d.hp / d.max) * 3); b.setOpen(d, false); ctx.game.hitstop?.(90); ctx.game.slowmo?.(0.35, 0.45); b.glow.core = 3; b.boom(at, 'medium', 5); rig.jolt.kick(-8); if (d.hp > 0.01) { b.tellPart(`core_${n}`, at); b.supply(true); yield 1.5; } }
  } finally { b.setOpen(d, false); b.end(hum); b.end(glow); b.glow.coreT = 0.15; b.glow.windT = 0.35; b.face = false; D.turn = 0.9; if (d.hp > 0.01 && !b.dying) { rig.tipT = rig.poleT = 0; D.raise(A.keel.low, 4); for (const q of rig.junk) if (q.mode === 'free') { q.mode = 'coat'; q.v = 0; } b.stagger(false); } }
}
