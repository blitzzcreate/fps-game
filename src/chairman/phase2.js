// Phase 2, "Restructuring": the floor comes apart. The inner bays sink to a pit along the table, whose halves slide out; the outer ones rise to walls. The hands come for the player.
// Four housings, a wrist and an elbow on each hand: open for 4 s after the hand has stuck in the floor, and for good once a car has been dropped on it in a hoistway.
import { FLOOR } from './arena.js';
import { canisters } from './phase1.js';
import { handFor, inReach, pen, press, reach } from './hands.js';

export function* phase2(b, fresh) {
  const { rig, ctx } = b; b.setPhase(2); b.targetParts = []; b.stagger(true); if (!fresh) { rig.recline.kick(-0.8); yield 1.2; } rig.slats.target = 1; b.sound('chairman_open', { node: rig.loc.center, volume: 0.6 }); b.tell('rearrange', 'telegraph', 1, b.arena.world(0, FLOOR, 4)); b.floor.open(true); b.floor.plan(0); yield fresh ? 1 : 1.8; b.stagger(false); b.targetParts = b.housingsLeft(); b.glow.toolT.pen = b.glow.toolT.press = 0.2;
  const jobs = [b.script.run(restructure(b)), b.script.run(staff(b))]; try { yield () => b.housingsLeft().length === 0; } finally { for (const j of jobs) j.stop(); }
  b.targetParts = []; b.stagger(true); rig.recline.kick(-1); ctx.game.slowmo?.(0.4, 0.4); yield 1.6; b.floor.settle(1); b.floor.open(false); yield 1.8; b.stagger(false);
}
/** Can he reach after whoever rides this hoist? Not while its car lies in the pit. */ const grabs = (b, h) => !!h && (h.state === 'running' || h.state === 'held') && !!handFor(b, h.id);
/** Whoever rides has the floor. Otherwise the hands take turns; the one that can get at the player goes first. */
function* restructure(b) {
  const { arena: A, rig } = b; let last = 'press', plan = 0; yield b.gap(0.6);
  for (let i = 1; ; i++) {
    const ride = A.riding(); if (grabs(b, ride) && (yield* reach(b, { hoist: ride.id }))) { yield b.gap(0.8); continue; } if (i % 5 === 0) { yield* rearrange(b, ++plan); yield b.gap(0.5); }
    const l = A.player(), y = A.footing(), free = (q) => !rig.hands[q].dead && inReach(b, q, l.x, y) && !(q === 'press' && (l.z < -29 || A.room(l.x, y, l.z) < 3)), other = last === 'pen' ? 'press' : 'pen', k = free(other) ? other : free(last) ? last : !rig.hands.pen.dead ? 'pen' : 'press'; last = k;
    // While a hand is stuck in the floor the tubes keep the player moving.
    // Somebody who steps onto a hoist meanwhile interrupts all that: he lets go of the floor and reaches for them.
    const n = 1 + (b.temper > 0) + (b.housingsLeft().length < 3), jobs = [b.script.run(k === 'pen' ? pen(b) : free('press') ? press(b) : post(b)), b.script.run((function* () { yield b.windup(1.7) + 1.8; yield* canisters(b, { count: n, gap: 0.9 }); })())]; let aboard = 0;
    try { while (jobs.some((j) => !j.done) && aboard < 0.8) { const dt = yield, r = A.riding(); aboard = grabs(b, r) ? aboard + dt : 0; } } finally { for (const j of jobs) j.stop(); } if (aboard < 0.8) yield b.gap(0.7);
  }
}
/** Only the press is left, and the player is where it cannot get: it bangs on the nearest place it can, and sticks there just the same. */
function* post(b) { const l = b.arena.player(); yield* press(b, { x: l.x < -4 ? -4 : l.x < 0 ? 5 : Math.min(14.5, l.x), z: l.z }); }
export function* rearrange(b, i = 1) { const at = b.arena.world(0, FLOOR, 4); b.tell('rearrange', 'telegraph', 1, at); b.slap('l'); b.slap('r'); b.floor.plan(i); yield 1; b.tell('rearrange', 'start', 1, at); yield 1; b.tell('rearrange', 'end', 0, at); }
function* staff(b) { yield b.gap(12); for (;;) { if (b.count() < 2) { if (b.count('registrar') < 1 && b.housingsLeft().length < 3) b.registrar(); else b.usher(); } yield b.gap(20); } }
