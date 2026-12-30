// Phase 3, "Enforcement": the storm breaks, it rains, and every pan is wet and stays so. It does everything at once, in patterns with one safe place, and after each it has to take charge again: 5 s with the switchboard swung open and the main fuse out on its slide.
// The amber plate of its own earthing link, one on either flank, puts it to earth for a moment: at any other time that staggers it at once, for 6.5 s. Afterwards the plate is dead for a while.
import { Vector3 } from 'three';
import { bolt, fix, ring, strike, sweep } from './attacks.js';
import { pair } from './phase1.js';

/** Seconds the fuse lies open after a pattern, and after the plate; how long the plate is dead at first, and after each use. */ export const SPEND = { pattern: 5, earth: 6.5, first: 5, again: 13 };

export function* phase3(b, fresh) {
  b.setPhase(3); b.unlock(); b.plate = 'dead'; b.stand(); b.crystal.clear(false); b.rain(true); if (!fresh) { b.stagger(true); b.sound('charge_servo', { node: b.rig.loc.center, volume: 1 }); yield 1.8; b.stagger(false); } else yield 0.6; b.shock = false; const g = b.script.run(guard(b));
  try {
    for (let round = 0; ; round++) {
      b.shock = false; const job = b.script.run(pattern(b, round)); try { yield () => job.done || b.shock; } finally { job.stop(); } const hit = b.shock; if (hit) yield* earth(b); yield* open(b, { seconds: hit ? SPEND.earth : SPEND.pattern, cause: hit ? 'link' : 'pattern' }); if (!b.part('fuse').alive) return;
      if (b.count() < 1 + (round > 1)) b.call('jumper'); yield b.gap(0.8);
    }
  } finally { g.stop(); b.plate = 'dead'; }
}
/** The plate: dead at first, then lit until it has been used, or until it is taking charge anyway. */
function* guard(b) { const D = Math.min(1.1, Math.max(1, b.ctx.difficulty.tempo)); yield SPEND.first * D; for (;;) { yield () => !b.staggered; b.plate = 'ready'; b.used = false; yield () => b.used || b.staggered; b.plate = 'dead'; const long = b.used; yield () => !b.staggered; if (long) yield SPEND.again * D; } }
/** Two things a round, one more when it is losing patience. */
function* pattern(b, round) { const list = [(q) => rounds(q, 'spiral'), ring, storm, (q) => rounds(q, 'across'), ring, (q) => rounds(q, 'counter')]; for (let i = 0; i < 2; i++) { yield* list[(round * 2 + i) % list.length](b); yield b.gap(0.4); } if (b.temper > 0) { yield* strike(b, { count: 1 + b.temper }); yield b.gap(0.4); } }
/** The pans go round, and fixing and lightning come down on the boards that are left. */
function* rounds(b, kind) { yield* pair(b, sweep(b, { kind }), (function* () { yield* fix(b, { count: 1, hold: 1.5 }); yield 0.6; yield* strike(b, { count: 2, gap: 1.1 }); })(), 2.2); }
/** The cloud itself, and it fires into it. */ function* storm(b) { yield* strike(b, { count: 4 }); yield* bolt(b); }
/** To earth through its own link. */
function* earth(b) { const { rig, ctx } = b, at = rig.at('center').clone(); b.stagger(true, SPEND.earth); b.used = true; rig.jolt.kick(-9); rig.needle.kick(-16); b.fx('link_earth', { pos: rig.at(`link_${b.linked}`).clone(), normal: new Vector3(b.linked === 1 ? -1 : 1, 0, 0), scale: 1.4, platform: b.arena.G }); ctx.cameraRig.shake(0.45, { pos: at, radius: 60 }); ctx.game.slowmo?.(0.45, 0.35); yield 0.35; }

/** It takes charge again: the board on the player's side swings open and the fuse comes out. Ends early once a third of it has been shot away. */
export function* open(b, { seconds = SPEND.pattern, cause = 'pattern' } = {}) {
  const { rig, ctx, arena: A } = b, W = seconds / Math.sqrt(ctx.difficulty.tempo), d = b.part('fuse'); b.pierced = false; b.floorLeft = Math.ceil((d.hp / d.max) * 3 - 1e-6) - 1; let hum = null, arc = null;
  try {
    b.stagger(true, W); const l = A.player(), face = b.drive.from(l.x, l.z)[1] < 0 ? -1 : 1; rig.turn(face); b.sound('charge_recharge', { node: rig.loc.fuse_c, volume: 1 }); hum = b.hum('charge_fuse_loop', { node: rig.loc.fuse_c, volume: 0.9 }); arc = b.loop('fuse_arc', { node: rig.loc.fuse_c, scale: 1 }); rig.doors[face > 0 ? 0 : 1].target = 1; yield 0.4; rig.slide.target = 1; b.glow.fuseT = 0.7; yield 0.3; b.setOpen(d, true, W, { cause, face }); const t0 = b.script.now; yield () => b.pierced || b.script.now - t0 > W;
    if (b.pierced) { const at = rig.at('fuse').clone(), n = 3 - Math.round((d.hp / d.max) * 3); b.setOpen(d, false); ctx.game.hitstop?.(90); ctx.game.slowmo?.(0.35, 0.45); b.glow.fuse = 4; b.boom(at, 'medium', 5); b.fx('spark_shower', { pos: at, scale: 2 }); rig.jolt.kick(-7); if (d.hp > 0.01) { b.tellPart(`fuse_${n}`, at); b.supply(true); yield 1.5; } }
  } finally { b.setOpen(d, false); b.end(hum); b.end(arc); b.glow.fuseT = 0; if (d.hp > 0.01 && !b.dying) { rig.slide.target = 0; for (const s of rig.doors) s.target = 0; b.stagger(false); } }
}
