// Phase 3, "Discharge": it can make no more cold, only spend what it has stored, and does everything at once, in patterns with one safe place. After each it has to recharge: 5 s with the press run up, the shutters in its tail back and the charge drum open to fire.
// The amber plate of its own defrost valve on its flank sends hot gas through its works: at any other time that staggers it at once, for 6.5 s. Afterwards the plate is dead for a while.
import { wrapPi } from '../core/math.js';
import { floe, ring, seal, swing } from './attacks.js';

/** Seconds the drum lies open after a pattern, and after the plate; how long the plate is dead at first, and after each use. */ export const SPEND = { pattern: 5, defrost: 6.5, first: 5, again: 13 };

export function* phase3(b, fresh) {
  const { drive: D } = b; b.setPhase(3); b.stagger(true); b.unlock(); b.plate = 'dead'; b.custody(false); if (Math.hypot(D.x, D.z) > 0.5) D.put(0, 0, Math.PI / 2); D.still(30); if (!fresh) { b.sound('trustee_servo', { node: b.rig.loc.center, volume: 1 }); yield 1.8; } else yield 0.6; b.stagger(false); b.shock = false; const g = b.script.run(guard(b));
  try {
    for (let round = 0; ; round++) {
      b.shock = false; const job = b.script.run(pattern(b, round)); try { yield () => job.done || b.shock; } finally { job.stop(); } const hit = b.shock; if (hit) yield* thaw(b); yield* open(b, { seconds: hit ? SPEND.defrost : SPEND.pattern, cause: hit ? 'defrost' : 'pattern' }); if (!b.part('drum').alive) return;
      if (b.count() < 1 + (round > 1)) b.call('packer'); yield b.gap(0.8);
    }
  } finally { g.stop(); b.plate = 'dead'; }
}
/** The plate: dead at first, then lit until it has been used, or until it is recharging anyway. */
function* guard(b) { const D = Math.min(1.1, Math.max(1, b.ctx.difficulty.tempo)); yield SPEND.first * D; for (;;) { yield () => !b.staggered; b.plate = 'ready'; b.used = false; yield () => b.used || b.staggered; b.plate = 'dead'; const long = b.used; yield () => !b.staggered; if (long) yield SPEND.again * D; } }
/** Two things a round, three when it is losing patience. */
function* pattern(b, round) { const list = [breakup, swing, ring, both]; b.show(); for (let i = 0; i < 2; i++) { yield* list[(round * 2 + i + (round >> 1)) % list.length](b); b.show(); yield b.gap(0.4); } if (b.temper > 0) { yield* seal(b, { count: 1 + b.temper }); yield b.gap(0.4); } }
/** The pond comes apart, and seals come down on what is left of it. */ function* breakup(b) { const job = b.script.run((function* () { yield 1.9; yield* seal(b, { count: 2, gap: 0.9 }); })()); try { yield* floe(b, { count: 7 }); yield () => job.done; } finally { job.stop(); } }
/** The far floes go while the share comes round. */ function* both(b) { yield* floe(b, { count: 4 }); yield* swing(b); }
/** Hot gas through cold pipes. */
function* thaw(b) { const { rig, ctx } = b, at = rig.at('center').clone(); b.stagger(true, SPEND.defrost); b.used = true; rig.jolt.kick(-8); b.fx('defrost_steam', { pos: at, scale: 1.8, platform: b.arena.G }); ctx.cameraRig.shake(0.45, { pos: at, radius: 60 }); ctx.game.slowmo?.(0.45, 0.35); yield 0.35; }

/** It recharges: round it comes until its tail is to the player, the shutters fold back. Ends early once a third of the drum has been shot away. */
export function* open(b, { seconds = SPEND.pattern, cause = 'pattern' } = {}) {
  const { rig, ctx, drive: D, arena: A } = b, W = seconds / Math.sqrt(ctx.difficulty.tempo), d = b.part('drum'); b.pierced = false; b.floorLeft = Math.ceil((d.hp / d.max) * 3 - 1e-6) - 1; let hum = null, frost = null;
  try {
    b.stagger(true, W); const l = A.player(), tail = Math.atan2(l.x - D.x, l.z - D.z), off = wrapPi(tail - D.yaw); D.still(30); D.turn = Math.abs(off) > 0.5 ? wrapPi(tail - Math.sign(off) * 0.4) : D.yaw; rig.screw.target = -0.35; b.sound('trustee_recharge', { node: rig.loc.drum_c, volume: 1 }); hum = b.hum('trustee_drum_loop', { node: rig.loc.drum_c, volume: 0.9 }); frost = b.loop('drum_frost', { node: rig.loc.drum_c, scale: 1 }); for (let t = 0; t < 1.6 && Math.abs(wrapPi(D.turn - D.yaw)) > 0.15; ) t += yield; rig.shut.target = 1; yield 0.3; b.setOpen(d, true, W, { cause }); const t0 = b.script.now; yield () => b.pierced || b.script.now - t0 > W;
    if (b.pierced) { const at = rig.at('drum_c').clone(), n = 3 - Math.round((d.hp / d.max) * 3); b.setOpen(d, false); ctx.game.hitstop?.(90); ctx.game.slowmo?.(0.35, 0.45); b.glow.drum = 4; b.boom(at, 'medium', 5); b.fx('spark_shower', { pos: at, scale: 2 }); rig.jolt.kick(-7); if (d.hp > 0.01) { b.tellPart(`drum_${n}`, at); b.supply(true); yield 1.5; } }
  } finally { b.setOpen(d, false); b.end(hum); b.end(frost); D.turn = null; rig.screw.target = 0; if (d.hp > 0.01 && !b.dying) { rig.shut.target = 0; b.stagger(false); } }
}
