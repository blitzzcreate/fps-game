// The foredeck, the Lift, and what is let go. SKELETON of the ground job (see lodestar.js). The lift module runs its own phases, crews and patterns and announces them with `lift:*`; this script answers with music, the marker and checkpoints, as with the Crown.
// Local z runs from 34 (door, x 0, 15 m up on the stage) to -34. Deck coils m_c1..4 at +-14, 19 and +-14, -15; the square plates on the gantry legs leg_1|2 at +-22.9, -20.4; the bed of the anchor at 0, -27.6.
import { Vector3 } from 'three';
import { GUNS } from './common.js'; import { standInLift } from '../standin.js';
import { aimPlate, further, LD, lost, onShip, plateOf, ripe, supplies } from './lodestar.js';

const ROOM = 'magnethouse', COILS = ['m_c1', 'm_c2', 'm_c3', 'm_c4'];
const begin = (m, phase) => { const B = m.ctx.lift; if (B?.active && B.phase === phase) return; m._try(() => B?.start?.(phase), 'lift start'); if (!B?.active) m.detach(standInLift(m, phase), 'lift stand-in'); else if (B.standin) B.auto = 24; /* the stand-in comes apart by itself in the end */ };
const inFight = (m, id, cp, yaw = 0) => { onShip(m, id); m.put(ROOM, cp, yaw, 6); const p = m.ctx.convoy.get(ROOM).marker(cp).pos; supplies(m, ROOM, [['health', p.x + 1.4, LD, p.z]]); };
/** One phase: listen, keep the marker on what can be shot, until the next one or its end. */
function* phase(m, n, id, music, { bare, text, idle }) {
  const e = m.ctx.events, sig = { phase: n, dying: false, open: new Map() }, off = [e.on('lift:phase', (p) => (sig.phase = Math.max(sig.phase, p.phase))), e.on('lift:dying', () => (sig.dying = true)), e.on('lift:dead', () => (sig.dying = true)), e.on('lift:open', ({ name, on, pos }) => { if (on === false) sig.open.delete(name); else sig.open.set(name, pos?.clone?.() ?? null); })];
  try {
    further(m, id); m.music(music, 1.5); begin(m, n); m.ctx.ui?.bossBar?.({ name: 'THE LIFT', show: true, boss: 'lift' }); const P = m.ctx.convoy.get(ROOM), where = (name) => m._try(() => m.ctx.lift?.rig?.at?.(name, new Vector3()), 'part of the Lift') ?? sig.open.get(name) ?? P.markerWorld(name);
    const pick = () => { const o = [...sig.open.keys()].find((k) => bare.test(k)); if (o) return `open ${o}`; if (n === 3) return 'leg'; const l = COILS.filter((k) => ripe(m, ROOM, k)).sort((a, b) => plateOf(m, ROOM, 'coil', a).pos.distanceTo(m.local(ROOM)) - plateOf(m, ROOM, 'coil', b).pos.distanceTo(m.local(ROOM))); return l.length ? `coil ${l[0]}` : 'none'; };
    m.go(function* () { for (;;) { const w = pick(), [k, name] = w.split(' '); if (k === 'open') m.aim(text, [ROOM, P.toLocal(where(name), new Vector3()).toArray()], { kind: 'mark', label: 'The Lift' }); else if (k === 'coil') aimPlate(m, ROOM, 'coil', name, idle); else if (k === 'leg') m.aim(idle, [ROOM, m.local(ROOM).x < 0 ? 'leg_1' : 'leg_2'], { kind: 'mark', label: 'Cut-out' }); else m.aim('Keep off its hook'); const end = m.now + 2; yield () => pick() !== w || m.now > end; yield 0.1; } }, 'lift guide');
    yield () => sig.phase > n || sig.dying;
  } finally { for (const f of off) f(); }
}

export const lift = { id: 'lift', chapter: 50, name: 'The Lift', line: 'Safe with us', biome: 'sea', weapons: GUNS, setup(m) { inFight(m, 'lift', 'cp_lift'); }, *play(m) { yield* phase(m, 1, 'lift', 'lift_1', { bare: /wreck/, text: 'Shoot where its coat is off', idle: 'Pull its coat off with a coil' }); } };
export const lift2 = { id: 'lift_2', chapter: 50, name: 'Under way', biome: 'sea', weapons: GUNS, setup(m) { inFight(m, 'lift_2', 'cp_lift_2', -45); }, *play(m) { yield* phase(m, 2, 'lift_2', 'lift_2', { bare: /foot/, text: 'Shoot the foot that is held', idle: 'Hold a foot with a deck coil' }); } };
export const lift3 = { id: 'lift_3', chapter: 50, name: 'No cure', biome: 'sea', weapons: GUNS, setup(m) { inFight(m, 'lift_3', 'cp_lift_3', 145); }, *play(m) { yield* phase(m, 3, 'lift_3', 'lift_3', { bare: /core/, text: 'Shoot the core', idle: 'Cut its magnet: the plates on the gantry' }); } };

/** The buoy goes back, the compass points north again, and breakfast is on the skiff. The end of the second campaign. */
export const letgo = {
  id: 'letgo', chapter: 50, name: 'Letting go', biome: 'sea', weapons: GUNS, stops: true,
  setup(m) { onShip(m, 'letgo'); m._try(() => m.ctx.lift?.wreck?.(), 'wreck'); m.put(ROOM, [7.6, LD, -21], 35); },
  *play(m, how) {
    const { ctx } = m; m.aim('', null); ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => ctx.enemies.killAll?.()); m.music('letgo', 2); yield () => !lost(m); if (!how.fresh) yield* m.until(() => !ctx.lift?.dying, 14); m.deviation(0, 6);
    if (m.cine.letgo) yield* m.cine.letgo(); else yield 3; m.music('victory', 3); m.progress.finish(m.stats, true); ctx.game.setState('victory');
  },
};
