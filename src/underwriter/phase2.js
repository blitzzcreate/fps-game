// Phase 2, "Deductions": lighter by two pans, it opens the four belly doors to return all its ballast at once. Lark comes up at the side, the player steps on, and she flies round the bow and under it.
// A door opens when the skiff comes round to it: 3.5 s, or for good once the jet of the flank cell beside it has blown its leaves off. Meanwhile the bare beam is swung out over her deck, and wax comes down in fans.
import { Vector3 } from 'three';
import { broadside, deckBeam, rake } from './broadside.js';
import { home, lark, orbiting } from './ferry.js';
import { NORMAL, jointAt } from './rig.js';

/** How long a door stands open; m/s with a door ahead, without one. */ export const OPEN = 3.5, SLOW = 4.2, FAST = 10;
const _d = new Vector3();

export function* phase2(b, fresh) {
  const { rig } = b; b.setPhase(2); b.targetParts = []; b.unlockAll(); rig.square(0.6); rig.sway = 1; b.stagger(true); if (!fresh) yield 1.4; b.stagger(false); rig.slide.target = 1;
  const S = b.arena.skiff; if (!S) { for (const k of b.doorsLeft()) b._loseDoor(k); return; }
  const jobs = [b.script.run(lark(b)), b.script.run(doors(b)), b.script.run(guns(b)), b.script.run(crew(b))]; b.targetParts = b.doorsLeft();
  try { yield () => b.doorsLeft().length === 0; } finally { for (const j of jobs) j.stop(); rig.slide.target = 0; rig.square(0.6); rig.tilt.goal = 0; for (const a of Object.values(rig.arms)) a.home(); }
  b.targetParts = []; b.stagger(true); rig.jolt.kick(-4); b.ctx.game.slowmo?.(0.4, 0.4); yield 1; b.stagger(false); yield* home(b);
}
/** From where on her way can a door be seen from the skiff? [{k, from, to}] in metres along the orbit; worked out once. */
export function windows(b) {
  const r = b.arena.skiff.routes.find((q) => q.id === 'orbit'), G = b.arena.G, L = r.way.length, out = []; for (const k of Object.keys(b.doors)) { const c = new Vector3(...jointAt(k)), n = new Vector3(Math.sign(c.x) * NORMAL[0], NORMAL[1], 0), good = (s) => { G.toLocal(r.way.at(s, _d), _d); _d.y += 1.66; _d.sub(c); const d = _d.length(); return d < 27 && _d.dot(n) / d > 0.34 && _d.y < Math.hypot(_d.x, _d.z) * 0.6; /* not so far below her that the plates are in the way */ }; let best = null, s0 = null; for (let s = 0; s < L * 2; s += 1) { if (good(s)) s0 ??= s; else { if (s0 !== null && s0 > 0 && (!best || s - s0 > best.to - best.from + 0.5)) best = { k, from: s0 % L, to: (s0 % L) + s - s0 }; s0 = null; } } out.push(best ?? { k, from: 0, to: 20 }); } return { L, list: out };
}
/** Metres until the skiff is in a window (0: in it), and how much of it is left then. */
const ahead = (w, s, L) => { for (const o of [0, L]) if (s + o >= w.from && s + o < w.to) return [0, w.to - s - o]; return [(((w.from - s) % L) + L) % L, w.to - w.from]; };

function* doors(b) {
  const W = (b.windows ??= windows(b)), S = b.arena.skiff, last = {};
  for (;;) {
    yield; if (!orbiting(b)) continue; let near = Infinity, slow = false;
    for (const w of W.list) { const r = b.doors[w.k]; if (!r.alive) continue; const [m, left] = ahead(w, S.s, W.L); near = Math.min(near, m); if (m < 5) slow = true; if (m === 0 && !(r.open > 0) && left > 7 && b.script.now - (last[w.k] ?? -99) > OPEN + 2.2) { last[w.k] = b.script.now; b.script.run(door(b, w.k)); } }
    S.pace(slow ? SLOW : FAST);
  }
}
/** One door: its lamp, a moment, then it opens and lets a block go. */
export function* door(b, k, { warn = 0.7 } = {}) {
  const r = b.doors[k], { rig, arena: A } = b; if (!r?.alive || r.busy) return; r.busy = true; const pos = rig.at(k).clone(); try {
    b.tell('doors', 'telegraph', warn, pos, { door: k }); yield warn; if (!r.alive) return; b.openDoor(k, OPEN); const T = OPEN / Math.min(1, b.ctx.difficulty.tempo); b.tell('doors', 'start', T, pos, { door: k }); yield 0.9;
    // Returned to Basin Nine: it is only seen to fall.
    if (r.alive) { const c = jointAt(k), s = Math.sign(c[0]); b.ctx.combat.spawnProjectile({ kind: 'saltblock', pos: A.world(c[0] + s * 1.2, c[1] - 1.6, c[2]), vel: _d.set(s * 0.6, -3, 0), gravity: 12, damage: 0, radius: 0.3, life: 9, team: 'enemy', source: 'underwriter', data: { ballast: true } }); b.fx('ballast_drop', { pos, scale: 1 }); } yield Math.max(0, T - 0.9);
  } finally { r.busy = false; b.tell('doors', 'end', 0, pos, { door: k }); }
}
/** What it does about the skiff: fans of wax from beside the doors or from the end of the beam, and the beam itself while she is high enough. Somebody left behind on the deck is driven to the rail. */
function* guns(b) {
  yield b.gap(2.5); const A = b.arena; for (let i = 0; ; i++) {
    if (orbiting(b)) { const y = A.G.toLocal(A.skiff.pos, _d).y; if (y > -16 && i % 2 === 0) yield* deckBeam(b); else yield* broadside(b); yield b.gap(1.7 - 0.15 * (4 - b.doorsLeft().length)); }
    else if (b.left > 20) { yield* rake(b); yield b.gap(5); } else yield 0.25;
  }
}
/** Wasps follow her round. */
function* crew(b) { yield b.gap(6); for (;;) { if (orbiting(b) && b.count() < (b.doorsLeft().length < 3 ? 2 : 1)) b.call('wasp', { marker: `bow_air_${1 + b.ctx.rng.int(0, 1)}`, intro: 'fly' }); yield b.gap(11); } }
/** Is the player on the skiff, on her way round? */ export const riding = orbiting;
