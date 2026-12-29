// Phase 3, "Winding up": no pumps any more, the basin stays full. It does everything at once, in patterns with one safe place. After each it has to pay out rope: 5 s with the doors of the machinery house open and the winding drum open to fire.
// The amber plate of its own ballast tank on the fore deck empties the tank across the house: at any other time that staggers it at once, for 6.5 s. Afterwards the plate is dead for a while.
import { Vector3 } from 'three';
import { FLOOR, HOUSE } from './arena.js';
import { flood, grab, ring, swing, tag } from './works.js';

const _v = new Vector3(), OUT = new Vector3(0, 2.5, 9);
/** Seconds the drum lies open after a pattern, and after the tank; how long the plate of the tank is dead at first, and after each use. */ export const PAY = { pattern: 5, tank: 6.5, first: 5, again: 13 };

export function* phase3(b, fresh) {
  b.setPhase(3); b.stagger(true); b.unlockAll(); b.hold(true); b.lockAll(); if (b.arena.basin?.state !== 'high') b.basinTo('high'); b.tank = 'dead'; if (!fresh) { b.sound('receiver_servo', { node: b.rig.loc.center, volume: 1 }); yield 1.6; } else yield 0.6; b.stagger(false); b.shock = false; const g = b.script.run(guard(b));
  try {
    for (let round = 0; ; round++) {
      b.shock = false; const job = b.script.run(pattern(b, round)); try { yield () => job.done || b.shock; } finally { job.stop(); } const hit = b.shock; if (hit) yield* reel(b); yield* open(b, { seconds: hit ? PAY.tank : PAY.pattern, cause: hit ? 'tank' : 'pattern' }); if (!b.part('drum').alive) return;
      if (round > 0 && b.count('diver') < 1) b.call('diver', { deck: true }); else if (b.count() < 2) b.call('drudge', { deck: true }); yield b.gap(0.8);
    }
  } finally { g.stop(); b.tank = 'dead'; b.unlockAll(); }
}
/** The plate of the tank: dead at first, then lit until it has been used, or until it is paying out anyway. */
function* guard(b) { const D = Math.min(1.1, Math.max(1, b.ctx.difficulty.tempo)); yield PAY.first * D; for (;;) { yield () => !b.staggered; b.tank = 'ready'; b.emptied = false; yield () => b.emptied || b.staggered; b.tank = 'dead'; const long = b.emptied; yield () => !b.staggered; if (long) yield PAY.again * D; } }
/** Two things a round, three when it is losing patience. */
function* pattern(b, round) { const list = [swing, ring, flood, slams]; for (let i = 0; i < 2; i++) { yield* list[(round * 2 + i + (round >> 1)) % list.length](b); yield b.gap(0.3); } if (b.temper > 0) { yield* tag(b, { count: 1 + b.temper }); yield b.gap(0.4); } }
/** The grab and tags at the same time. */ function* slams(b) { const job = b.script.run(tag(b, { count: 2, gap: 1.6 })); try { yield* grab(b, { count: 2 }); yield () => job.done; } finally { job.stop(); } }
/** A tank of cold water across a hot drum. */
function* reel(b) { const { rig, ctx, arena: A } = b, at = rig.at('drum_c').clone(); b.stagger(true); b.emptied = true; rig.jolt.kick(-7); b.fx('scupper_race', { pos: A.world(0, FLOOR + 0.5, 12.6), dir: new Vector3(0, 0, -1), length: 16, width: 4, seconds: 0.9, platform: A.G }); b.fx('steam_burst', { pos: at, scale: 1.8, platform: A.G }); ctx.cameraRig.shake(0.45, { pos: at, radius: 60 }); ctx.game.slowmo?.(0.45, 0.35); yield 0.35; }

/** It pays out: the doors fold back, and the drum runs in the open. Ends early once a third of it has been shot away. Whoever has gone in is put out before the doors shut. */
export function* open(b, { seconds = PAY.pattern, cause = 'pattern' } = {}) {
  const { rig, ctx } = b, W = seconds / Math.sqrt(ctx.difficulty.tempo), d = b.part('drum'); b.pierced = false; b.floorLeft = Math.ceil((d.hp / d.max) * 3 - 1e-6) - 1; let hum = null, spark = null;
  try {
    b.stagger(true); b.doors(true); b.sound('receiver_house_open', { node: rig.loc.house_mouth, volume: 1 }); hum = b.hum('receiver_drum_loop', { node: rig.loc.drum_c, volume: 0.9 }); spark = b.loop('drum_sparks', { node: rig.loc.drum_c, scale: 1 }); rig.spin = -7; rig.grab.hang = 14; yield 0.4; b.setOpen(d, true, W, { cause }); const t0 = b.script.now; yield () => b.pierced || b.script.now - t0 > W;
    if (b.pierced) { const at = rig.at('drum_c').clone(), n = 3 - Math.round((d.hp / d.max) * 3); b.setOpen(d, false); ctx.game.hitstop?.(90); ctx.game.slowmo?.(0.35, 0.45); b.glow.drum = 4; b.boom(at, 'medium', 5); b.fx('spark_shower', { pos: at, scale: 2 }); rig.jolt.kick(-6); if (d.hp > 0.01) { b.tellPart(`drum_${n}`, at); b.supply(true); yield 1.5; } }
  } finally { b.setOpen(d, false); b.end(hum); b.end(spark); rig.spin = 0; rig.grab.hang = 9; if (d.hp > 0.01 && !b.dying) { b.stagger(false); b.shutHouse(); } }
}
/** The end of the rope sweeps the house before the doors shut: it throws people out and does not hurt them. Called every tick until nobody is in the way. */
export function clearHouse(b, dt) {
  const { arena: A } = b, l = A.player(), body = A.P.body; if (!(Math.abs(l.x) < HOUSE.x && l.z > HOUSE.z0 && l.z < HOUSE.z1 + 0.6 && l.y > FLOOR - 1 && l.y < FLOOR + 3.6)) return true;
  b.throwT = (b.throwT ?? 0) - dt; if (b.throwT <= 0 && A.P.alive && !A.away()) { b.throwT = 0.5; A.P.knockback(OUT.clone().setX(-l.x * 0.5)); b.fx('spark_shower', { pos: b.rig.at('drum_c', _v), scale: 0.8 }); if (body.grounded === undefined) return true; } return false;
}
