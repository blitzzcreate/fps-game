// Shared bits for the campaign scripts.
import { Vector3 } from 'three';
import { D, HD, OD, ST, TD, YD } from '../../world/layout.js';
export { D, HD, OD, TD, YD };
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

// ── Part five ──
/** The four halls of Head Office, in the order they are climbed. */
export const TOWER = ['lobby', 'records', 'counting', 'boardroom'];
/** Height of a floor in the frame of its hall: 0 is the floor, 1 to 4 the galleries. */
export const lv = (n) => HD + ST * n;
/** Let the hoists run in one hall, or in none. The cars are shared, so all the others are switched off first. */
export const runHoists = (m, id = null) => { for (const t of TOWER) if (t !== id) m.hoists(t, false); if (id) m.hoists(id, true); };
/** Fresh start somewhere in the tower: early afternoon, blinds up, the hoists of this hall running, the stacks still. */
export const inOffice = (m, id, { weather = 'afternoon', blinds = 0, stacks = false } = {}) => { m.ctx.convoy.setTrain(5); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.biome('office', 0); m.weather(weather, 0); m.blinds(blinds, 0); runHoists(m, id); m.stacks(stacks); };
/** The gallery the player is on or above (0: the floor). A jump does not count as going up. */
export const storey = (m, hall) => Math.max(0, Math.floor((m.local(hall).y - HD + 0.7) / ST));
/** The player stands on a car or a weight. */
export const onLift = (m) => !!m.ctx.player.body.platform?.def.lift;
/** Condition: the player stands on gallery n of a hall or higher, and not on a hoist. */
export const upAt = (m, hall, n) => () => m.on(hall)() && m.ctx.player.body.grounded && storey(m, hall) >= n;
const hoistOf = (c) => c.hoist?.id ?? c.hoist;
/** Is the player on a car (or the weight) of this hoist? */
export const aboard = (m, hall, id, side = 'car') => { const at = m.ctx.player.body.platform, H = m.ctx.convoyArt.hoists; return !!at?.def.lift && (H?.[side === 'weight' ? 'weights' : 'cars'] ?? []).some((c) => c.platform === hall && hoistOf(c) === id && c.vehicle === at); };
/** Marker for the objective that sits on the brake plate of a car. */
export const brakeOf = (car, P) => (o) => { if (car.node?.getWorldPosition) car.node.getWorldPosition(o); else o.copy(car.pos).setY(car.pos.y - 0.55); return P.toLocal(o, o); };
/** Can this car be dropped so that it is worth it? It hangs at least a storey above its pit and is in service. */
export const poised = (h, high = ST - 0.1) => !!h?.car && (h.state === 'running' || h.state === 'held') && (h.car.state === 'riding' || h.car.state === 'dwell') && h.car.y > h.def.y0 + high;
/**
 * Once the player is close to where one gets on, the car (or the weight) waits for them, for at most `seconds` each time. Belongs to the script that starts it.
 * A weight goes on waiting while they stand on it: nobody should have to hit a plate from something that is on its way down again.
 */
function* wait(m, hall, { hoist, side = 'car', at }, seconds = 24) {
  const P = m.ctx.convoy.get(hall), w = side === 'weight', mark = (n) => P.marker(`stop_${hoist}_${w ? 'w' : ''}on${n}`).pos; let left = seconds;
  for (;;) { const h = m.hoist(hall, hoist), q = w ? h?.weight : h?.car, l = m.local(hall), on = aboard(m, hall, hoist, side), here = on || at.some((n) => mark(n).distanceTo(l) < 3.4 && q && Math.abs(q.y - lv(n)) < 0.06), still = h && (h.state === 'running' || h.state === 'held') && h.car?.state === 'dwell'; if (here && still && (w || !on) && left > 0) { left -= 0.3; m.holdHoist(hall, hoist, 0.7); } else if (!here) left = seconds; yield 0.3; }
}
/**
 * Objective: up to gallery `to` by a hoist. leg: {hoist, side: 'car' | 'weight', at: [galleries where one can get on], to}. The marker sits where one gets on, on the plate of the car while the player stands on
 * its weight, and where one gets off while they ride. `over()` ends it (default: the player stands up there). goal.ride tells the test bots which hoist it is.
 */
export function* ascend(m, hall, leg, { up, ride: go = 'Ride it to the top', over = upAt(m, hall, leg.to) }) {
  const { hoist, side = 'car', at, to } = leg, w = side === 'weight', P = m.ctx.convoy.get(hall), chain = P.def.hoists.find((h) => h.id === hoist).kind === 'paternoster', name = (what, n) => `stop_${hoist}_${w ? 'w' : ''}${what}${n}`, hint = w ? 'launch' : 'hoist', on = () => aboard(m, hall, hoist, side); if (over()) return;
  const guide = m.go(function* () {
    if (!chain) m.go(wait(m, hall, leg), 'the hoist waits');
    for (;;) {
      const n = storey(m, hall), from = at.filter((k) => k <= n).at(-1) ?? at[0], ride = { hoist, side, on: name('on', from), off: name('off', to) }, y = lv(from); m.aim(up, [hall, ride.on], { ride }); m.hints.offer(hint, { seconds: 40, when: () => !on() && Math.abs(m.local(hall).y - y) < 1 && m.local(hall).distanceTo(P.marker(ride.on).pos) < 9 }); yield () => on() || storey(m, hall) !== n; if (!on()) { yield 0.25; continue; }
      const h = m.hoist(hall, hoist); if (w && h?.car && h.weight?.state !== 'launch' && h.weight?.state !== 'top') { m.aim('Shoot the plate on its car', [hall, [0, 0, 0]], { kind: 'mark', label: 'Brake plate', track: brakeOf(h.car, P), ride }); m.hints.drop(hint); /* the one that asked them to get on */ m.hints.offer(hint, { seconds: 20 }); yield () => !on() || h.weight.state === 'launch' || h.weight.state === 'top'; }
      if (on()) { m.aim(go, [hall, ride.off], { ride }); yield () => !on() && m.ctx.player.body.grounded; }
    }
  }, 'hoist guide');
  yield over; guide.cancel(); m.hints.drop(hint);
}
/** A fight on gallery n. Whoever falls off it (or never got there) is shown the way back up meanwhile. */
export function* clearUp(m, hall, leg, done, text, up) {
  while (!done()) { m.aim(text); yield () => done() || (storey(m, hall) < leg.to && !onLift(m) && m.ctx.player.body.grounded); if (!done()) yield* ascend(m, hall, leg, { up, over: () => done() || upAt(m, hall, leg.to)() }); }
}
/** The hoist whose car would land within r metres of a world point if it fell now, or null. */
export function carOver(m, hall, at, r = 1.8) { const P = m.ctx.convoy.get(hall), l = P.toLocal(at, new Vector3()); return P.def.hoists.map((d) => m.hoist(hall, d.id)).find((h) => h?.def && h.kind !== 'paternoster' && poised(h) && h.car.y > l.y + 2.2 && l.y < h.def.y0 + 2 && Math.hypot(h.def.x - l.x, h.def.z - l.z) < r) ?? null; }
/** Objective: drop a car on somebody who walks. While one hangs over them the marker points at its plate, otherwise there is only the text. at(out) gives where they stand (world), or null. */
export function* carGuide(m, hall, text, at, r = 1.8) {
  const P = m.ctx.convoy.get(hall), q = new Vector3(), under = () => { const t = at(q); return t && !onLift(m) ? carOver(m, hall, q, r) : null; }; m.aim(text);
  for (;;) { const h = under(); if (h) { m.aim(text, [hall, [0, 0, 0]], { kind: 'mark', label: 'Brake plate', track: brakeOf(h.car, P) }); m.hints.offer('brake', { seconds: 4 }); const end = m.now + 1; yield () => !poised(h) || (m.now > end && under() !== h); m.aim(text); } yield 0.1; }
}
/**
 * Up through the door on the top gallery of a hall (`leg`: the way up there) into the next one. The door opens when the player stands in front of it and looks at it: at that moment the cars change over, which are
 * one pool, the old hoists out of sight behind and the new ones behind the door. Whoever jumps back down at the last moment gets their hoists back, or they could never come up again.
 */
export function* goOn(m, from, door, leg, to, text, up) {
  const z = -m.ctx.convoy.get(from).size[2] / 2 + 4.6, facing = () => m.ctx.player.forward.z < -0.25, down = () => m.on(from)() && storey(m, from) < leg.to;
  for (;;) {
    m.aim(text, [from, `gate_${from}`]); yield () => (upAt(m, from, leg.to)() && m.local(from).z < z) || down() || onLift(m); if (!(upAt(m, from, leg.to)() && m.local(from).z < z)) { yield* ascend(m, from, leg, { up }); continue; }
    yield* m.until(facing, 3); if (!upAt(m, from, leg.to)()) continue; m.stacks(false); runHoists(m, to); m.door(from, door, true, 1.6); m.aim(text, [to, `cp_${to}`]); yield () => m.on(to)() || down(); if (m.on(to)()) return; m.door(from, door, false, 0.6); runHoists(m, from);
  }
}
/** Shut the door behind the player once they are well inside. Whoever goes back and jumps down in the hall they came from, where nothing runs any more, is put back in front of it. */
export const shutIn = (m, from, door, n, to) => m.go(function* () { const inside = m.past(to, m.ctx.convoy.get(to).size[2] / 2 - 3.3), lost = () => m.on(from)() && m.ctx.player.body.grounded && storey(m, from) < n; for (;;) { yield () => (m.on(to)() && inside()) || lost(); if (!lost()) break; m.put(to, `cp_${to}`); yield 0.2; } m.door(from, door, false, 1.4); }, 'door behind');
/** Something to go on with between two waves: [kind, x, z] on gallery n. */
export const supplies = (m, hall, n, list) => { for (const [kind, x, z] of list) m._try(() => m.ctx.weapons.pickups?.spawn?.({ kind, platform: hall, pos: m.ctx.convoy.get(hall).toWorld(new Vector3(x, lv(n) + 0.5, z)) }), 'pickup'); };
/** How many of a wave may be left when the next one starts: on hard nobody, there the first ones hit hard enough. */
export const few = (m) => (m.spawns.level >= 2 ? 0 : 1);
