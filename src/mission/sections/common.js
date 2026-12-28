// Shared bits for the campaign scripts.
import { Vector3 } from 'three';
import { D, OD, TD, YD } from '../../world/layout.js';
export { D, OD, TD, YD };
/** Facing (radians) for units that have not noticed anything yet. */
export const DOWN = { ahead: 0, left: Math.PI / 2, right: -Math.PI / 2, back: Math.PI };
/** Beside the right edge of a 14 m wide car with this much air between the edges. */
export const beside = (gap, side = 1, half = 7) => side * (half + gap + 2.6);
/** The two rear cars are long gone. */
export const rearLost = (m) => { m.stage.hide('tail', 'refinery'); };
export const GUNS = ['kestrel', 'anvil', 'longbow'];

// ── Part two ──
/** How far apart the two lines are, centre to centre. The Vesper runs on the right of the Meridian. The dead power line on the salt stands at 87 to 97 m. */
export const LINES_APART = 72;
/** The Meridian as it is in part two, seen from the Vesper: without the cars that were cut loose. */
export const meridianBeside = (m, x = -LINES_APART, z = 0) => m.stage.showGhost(1, x, z, { except: ['tail', 'refinery'] });
/** Fresh start somewhere on the Vesper. */
export const onVesper = (m) => { m.ctx.convoy.setTrain(2); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.biome('char', 0); m.weather('night', 0); quietLadles(m); m.presses('foundry', false); };
/** The ladles run by themselves whenever the Vesper comes on stage. The script decides when. */
export const quietLadles = (m) => { m.ladles('slagcar', false); m.ladles('foundry', false); };

// ── Part three ──
/** The four sections of the yard, in the order they are walked. */
export const YARD = ['throat', 'sorting', 'depot', 'tower'];
/** Nothing rolls and nothing is live until a script says so. */
export const quietYard = (m) => { for (const id of YARD) { m.wagons(id, false); m.live(id, false); } m._try(() => m.ctx.convoyArt.wagons?.clear?.(), 'wagons'); };
/** Fresh start somewhere in the yard: it stands still, it is morning, and the Matins waits outside the right wall. */
export const onYard = (m) => { m.ctx.convoy.setTrain(3); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.biome('yard', 0); m.weather('morning', 0); quietYard(m); m.matins('show', true); };
/** Shut a gate once the player is well through it, so that a fight stays in the section it belongs to. */
export const shutBehind = (m, from, door, to, z) => m.go(function* () { yield m.past(to, z); m.door(from, door, false, 1.4); }, 'gate behind');
/** Objective: throw a set of points. The marker sits on the lever; the plate can be shot as well. */
export const aimPoints = (m, text, platform, id, state = 1) => { const p = m.ctx.convoy.get(platform).def.points.find((x) => x.id === id); m.aim(text, [platform, p.lever], { kind: 'use', label: 'Points', use: () => m._try(() => m.ctx.convoyArt.points?.set?.(platform, id, state, 'player'), 'points') }); };
/** Condition: a set of points lies this way. */
export const lies = (m, platform, id, state = 1) => () => m.ctx.convoyArt.points?.state?.(platform, id) === state;
/** Condition: a wagon sent by the script has left the yard, crashed or been cleared away (true at once if there was none). */
export const rolled = (w) => () => !w || w.state === 'crashed' || w.state === 'gone';
/** The crew of the first lesson: at work on the spur with their backs to the player, there from the start (nobody drops in later). */
export const spurCrew = (m) => { if (!m.spawns.left('ta')) m.wave('ta', 'throat', [['drudge', 'thr_4', { ry: DOWN.ahead, doze: true }], ['drudge', 'thr_5', { ry: DOWN.ahead, doze: true }], ['drudge', 'thr_heavy', { ry: DOWN.ahead, doze: true, min: 1 }]]); };

// ── Part four ──
/** The four sections of Basin Nine, in the order they are walked. */
export const TOWN = ['halt', 'rows', 'works', 'square'];
/** Heights of the low and the high roofs. */
export const R1 = TD + 3.6, R2 = TD + 6.8;
/** Let the ropeway run in one section, or in none. The twelve buckets are shared, so all the others are switched off first. */
export const runLines = (m, id = null) => { for (const t of TOWN) if (t !== id) m.ropeway(t, false); if (id) m.ropeway(id, true); };
/** Steam from the floor of the works and the square only when a script asks for it. */
export const quietTown = (m) => { runLines(m); m.vents('works', false); m.vents('square', false); };
/** Fresh start somewhere in the town: late morning, nobody about, the ropeway running in this section and the boilers as hot as they are by now. */
export const onTown = (m, id, { pressure = 0.1, weather = 'noon' } = {}) => { m.ctx.convoy.setTrain(4); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.biome('town', 0); m.weather(weather, 0); quietTown(m); if (id) m.ropeway(id, true); m.pressure(pressure, 0); };
/**
 * From one section into the next. The gate opens when the player stands in front of it and looks at it: at that moment the buckets of the old section
 * are out of sight behind them and those of the new one behind the gate, which is when they can change over unseen.
 */
export function* passOn(m, from, gate, to, z, text) {
  const facing = () => m.ctx.player.forward.z < -0.25; m.aim(text, [from, `gate_${from}`]); yield m.past(from, z); yield* m.until(facing, 3); runLines(m, to); m.door(from, gate, true, 1.6); m.aim(text, [to, `cp_${to}`]); yield m.on(to);
}
/** The player is riding a bucket. */
export const riding = (m) => () => !!m.ctx.player.body.platform?.def.bucket;
/**
 * Objective: get over something on the ropeway. The marker sits where one steps on, and while the player rides, where one steps off. `over()` ends it.
 * goal.ride tells the test pilots which line it is.
 */
export function* rideAcross(m, platform, line, n, { up, ride: go, over }) {
  const on = `step_${line}_on${n}`, off = `step_${line}_off${n}`, y = m.ctx.convoy.get(platform).marker(on).pos.y, aboard = riding(m), extra = { line, on, off };
  const guide = m.go(function* () { for (;;) { m.aim(up, [platform, on], { ride: extra }); m.hints.offer('ride', { seconds: 30, when: () => m.local(platform).y > y - 0.6 && !aboard() }); yield aboard; m.aim(go, [platform, off], { ride: extra }); yield () => !aboard() && m.ctx.player.body.grounded; } }, 'ride guide');
  yield over; guide.cancel(); m.hints.drop('ride');
}
/** The nearest full bucket whose load would come down within r metres of a world point right now, or null. */
export function bucketOver(m, at, r = 2.2) {
  let best = null, bd = r; for (const b of m.buckets()) { if (!b.full || b.state !== 'riding' || b.pos.y < at.y + 1) continue; const d = Math.hypot(b.pos.x - at.x, b.pos.z - at.z); if (d < bd) { bd = d; best = b; } } return best;
}
/** Keep a line standing still while a full bucket hangs over a spot, for as long as that bucket is full and nothing else has ended it. Returns true if it was tipped. */
export function* overhead(m, platform, line, at, { r = 0.8, seconds = 40, until = () => false } = {}) {
  const b = yield* m.until(() => (until() ? { none: true } : m.buckets(platform, line).find((x) => x.full && x.state === 'riding' && Math.hypot(x.pos.x - at.x, x.pos.z - at.z) < r)), 14); if (!b || b.none) return false;
  const end = m.now + seconds; while (b.full && b.state === 'riding' && !until() && m.now < end) { m.hold(platform, line, 0.7); yield 0.35; } return !b.full;
}
/** Marker for the objective that sits on the release plate of a bucket. */
export const plateOf = (b, P) => (o) => { if (b.node?.getWorldPosition) b.node.getWorldPosition(o); else o.copy(b.pos).setY(b.pos.y - 0.3); return P.toLocal(o, o); };
/** Objective: put a load on something that walks. While a full bucket hangs over it the marker points at the plate, otherwise there is only the text. at(out) gives where it stands (world), or null when there is nobody to drop on. */
export function* dropGuide(m, platform, text, at, r = 2.2) {
  const P = m.ctx.convoy.get(platform), q = new Vector3(); m.aim(text); for (;;) { const t = at(q), b = t && bucketOver(m, q, r); if (b) { m.aim(text, [platform, [0, 0, 0]], { kind: 'mark', label: 'Release plate', track: plateOf(b, P) }); m.hints.offer('drop', { seconds: 4 }); const end = m.now + 1; yield () => !b.full || b.state !== 'riding' || (m.now > end && !(at(q) && bucketOver(m, q, r) === b)); m.aim(text); } yield 0.1; }
}
/** Which of these closed doors a bailiff should come through: the nearest one that is still whole and not right beside the player. */
export const breachFor = (m, platform, names, min = 4) => {
  const P = m.ctx.convoy.get(platform), l = m.local(platform).clone(); let best = names[0], bd = 1e9; for (const n of names) { const mk = P.marker(n), whole = m.ctx.convoyArt.panels?.list?.find((p) => p.name === mk.panel && p.platform === P)?.broken !== true, d = mk.pos.distanceTo(l) + (whole ? 0 : 200) + (mk.pos.distanceTo(l) < min ? 100 : 0); if (d < bd) { bd = d; best = n; } } return best;
};
/** In front of the steps, wherever the wreck has not come down. */
export function atSteps(m) { const B = m.ctx.paymaster, P = m.ctx.convoy.get('square'), c = B?.center ? P.toLocal(B.center, new Vector3()) : null; let best = null, bd = -1; for (const p of [[0, TD, -28.6], [-8, TD, -28.8], [8, TD, -28.8]]) { const d = c ? Math.hypot(c.x - p[0], c.z - p[2]) : 99; if (d > 7) return p; if (d > bd) { bd = d; best = p; } } return best; }
