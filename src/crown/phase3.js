// Phase 3, "In abeyance": everything goes. The roof is off (stones.deluge), every slab that is still there melts six times as fast, and what is left to stand on is the granite between them and the crypt. It is a bare iron frame with salt running off it.
// It whirls, it rains writs, and after two such things it has to go back to the altar to put itself together: five seconds in which there is nothing round the empty middle. The amber plates of the last two awnings (dais_1, dais_2) bring the lead cloth down on it and stop it at once, for longer; then they are spent for a while.
import { Vector3 } from 'three';
import { ALTAR, FACE, MID } from './arena.js';
import { coronation, drench, hail, land, pair, writ } from './attacks.js';

/** Seconds the vacancy is open after its patterns, and after a plate; how long the plates are dead at first, and after each use. */ export const SPEND = { pattern: 5, cloth: 6.5, first: 5, again: 14 };

export function* phase3(b, fresh) {
  const { drive: D, rig } = b; b.setPhase(3); b.unlock(); /* the plates that were left go with the rest */ for (const q of b.left(2)) { b.setOpen(q, false); b.lose(q, true); } b.plate = 'dead'; b.look = null; const g = b.script.run(guard(b)); b.roof(false);
  if (!fresh) { b.stagger(true); rig.strip(); b.fx('crown_run_off', { pos: rig.at('center').clone(), node: rig.loc.center, seconds: 2.4, scale: 1.4, platform: b.arena.G }); b.boom(rig.at('center').clone(), 'medium', 5); yield 1.6; b.stagger(false); b.supply(true); } else { D.put(...MID, 0); yield 0.6; } b.shock = false; const drip = b.loop('crown_run_off', { node: rig.loc.center, scale: 0.6, platform: b.arena.G });
  try {
    for (let round = 0; ; round++) {
      b.shock = false; const job = b.script.run(pattern(b, round)); try { yield () => job.done || b.shock; } finally { job.stop(); b.busy = false; } const hit = b.shock; if (hit) yield* cloth(b); yield* open(b, { seconds: hit ? SPEND.cloth : SPEND.pattern, cause: hit ? 'cloth' : 'altar' }); if (!b.part('vacancy').alive) return;
      if (b.about < 1 + (round > 1)) b.call('verger'); yield b.gap(0.8);
    }
  } finally { g.stop(); b.end(drip); b.plate = 'dead'; }
}
/** The plates: dead at first, then lit until one has been used, or until it is open anyway. */
function* guard(b) { const D = Math.min(1.1, Math.max(1, b.ctx.difficulty.tempo)); yield SPEND.first * D; for (;;) { yield () => !b.staggered; b.plate = 'ready'; b.used = false; yield () => b.used || b.staggered; b.plate = 'dead'; const long = b.used; yield () => !b.staggered; if (long) yield SPEND.again * D; } }
/** Two things a round, then back to the altar; one more when it is losing patience. */
function* pattern(b, round) {
  const list = [(q) => coronation(q, { dir: 1 }), hail, volley, (q) => coronation(q, { dir: -1 }), hail, (q) => pair(q, drench(q), hail(q), 0.4)]; for (let i = 0; i < 2; i++) { yield* list[(round * 2 + i) % list.length](b); yield b.gap(0.4); } if (b.temper > 0) { yield* writ(b); yield b.gap(0.4); }
  b.tell('home', 'start', 2, b.arena.world(ALTAR[0], 0.6, ALTAR[1])); yield* land(b, ALTAR[0], ALTAR[1], { high: 4.5, speed: 12 }); b.drive.raise(ALTAR[2], 3); b.drive.look = FACE;
}
/** Two fans, one behind the other. */ function* volley(b) { yield* writ(b); yield 0.3; yield* writ(b, { warn: 1.3 }); }
/** The lead cloth comes down on it, wherever it is. */
function* cloth(b) { const { rig, ctx, drive: D } = b, at = rig.at('center').clone(); b.stagger(true, SPEND.cloth); b.used = true; D.still(); D.spin = 0; if (D.keel > 0.6) D.drop(0.45); rig.draped = 1; rig.jolt.kick(-10); b.fx('awning_out', { pos: rig.at('orb').clone(), node: rig.loc.center, scale: 1.4, platform: b.arena.G }); b.sound('crown_canopy_sag', { pos: at, volume: 1 }); ctx.cameraRig.shake(0.45, { pos: at, radius: 60 }); ctx.game.slowmo?.(0.45, 0.35); yield 0.5; }

/** It puts itself together, and there is nothing round the middle. Ends early once a third of it has been shot away. */
export function* open(b, { seconds = SPEND.pattern, cause = 'altar' } = {}) {
  const { rig, ctx, arena: A } = b, W = seconds / Math.sqrt(ctx.difficulty.tempo), d = b.part('vacancy'); b.pierced = false; b.floorLeft = Math.ceil((d.hp / d.max) * 3 - 1e-6) - 1; let hum = null, glow = null;
  try {
    b.stagger(true, W); hum = b.hum('crown_vacancy_loop', { node: rig.loc.vacancy, volume: 0.9 }); glow = b.loop('vacancy_glow', { node: rig.loc.vacancy, scale: 1 }); b.glow.coreT = 1; yield 0.5; b.setOpen(d, true, W, { cause }); const t0 = b.script.now; yield () => b.pierced || b.script.now - t0 > W;
    if (b.pierced) { const at = rig.at('vacancy').clone(), n = 3 - Math.round((d.hp / d.max) * 3); b.setOpen(d, false); ctx.game.hitstop?.(90); ctx.game.slowmo?.(0.35, 0.45); b.glow.core = 3; b.boom(at, 'medium', 5); b.fx('gild_flake', { pos: at, scale: 2, platform: A.G }); rig.jolt.kick(-8); if (d.hp > 0.01) { b.tellPart(`vacancy_${n}`, at); b.supply(true); yield 1.5; } }
  } finally { b.setOpen(d, false); b.end(hum); b.end(glow); b.glow.coreT = 0.2; rig.draped = 0; if (d.hp > 0.01 && !b.dying) b.stagger(false); }
}
