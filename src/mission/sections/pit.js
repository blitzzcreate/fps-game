// Shared bits for the scripts of part six, Number One Pit: belts and mains per district, the cage, whatever is done with a prop, and the way from one district down into the next.
import { Vector3 } from 'three';
import { CAGE, PD, ST } from '../../world/layout.js';
/** The four districts, in the order one goes down through them. */
export const PIT = ['landing', 'beltroad', 'rooms', 'face'];
/** The way out of a district: the name of its door. */ const DOOR = { landing: 'gate', beltroad: 'gate', rooms: 'face_door' };
/** Height of a level in the frame of a district: 0 is its lowest floor. */
export const lv = (n) => PD + ST * n;
/** Let the belts run in one district, or in none. */
export const runBelts = (m, id = null) => { for (const t of PIT) if (t !== id) m.belts(t, false); if (id) m.belts(id, true); };
/** Fresh start somewhere in the pit. Every roof is up, every belt runs the way it was laid and every main is as the layout has it (a reset does that); the doors are shut, the cage is down and the lamp is on the player's head. main: the lighting of this district, if it is not as at first. */
export const inPit = (m, id, { lamp = true, main = null } = {}) => {
  m.ctx.convoy.setTrain(6); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.biome('pit', 0); m.weather('underground', 0); for (const [p, d] of Object.entries(DOOR)) m.door(p, d, false, 0);
  if (id === 'landing') m._try(() => m.ctx.convoyArt.cage?.put?.('bottom'), 'cage'); runBelts(m, id); m.lamp(lamp); if (main !== null) m.main(id, main, 0);
};

// ── the cage
const cage = (m) => m.ctx.convoyArt.cage;
/** Put the cage at one end of the shaft with the player on it. */
export const onCage = (m, where) => { m._try(() => cage(m)?.put?.(where), 'cage'); if (cage(m)?.vehicle) m.put(CAGE.id, [0, 0.03, 0]); else m.put('landing', 'cp_landing'); };
/** Ride it to the other end. The player may do as they like meanwhile. ride() resolves false when something else has interrupted it: then it is sent off again, twice at most; and if it is not there in time after all, it is put there with the player on it. */
export function* rideCage(m, dir, seconds) {
  const C = cage(m), end = dir < 0 ? 'bottom' : 'top'; if (!C?.ride) return; let broken = false; const go = () => m._try(() => { broken = false; C.ride(dir, seconds)?.then?.((ok) => { if (ok === false) broken = true; }); }, 'cage'); go();
  for (let tries = 0; ; tries++) { yield* m.until(() => C.state === end || broken, seconds + 4); if (C.state === end || !broken || tries >= 2) break; go(); }
  if (C.state !== end) onCage(m, end); if (dir < 0 && m.local('landing').y > lv(CAGE.level) + 2) m.put('landing', 'cp_landing');
}

// ── the roof
const def = (m, hall, id) => m.ctx.convoy.get(hall).def.bays.find((b) => b.id === id), _q = new Vector3();
/** Is a point in the frame of a district under this bay? */
export const isUnder = (b, l, pad = 0) => l.x > b.rect[0] - pad && l.x < b.rect[2] + pad && l.z > b.rect[1] - pad && l.z < b.rect[3] + pad && l.y > b.floor - 0.6 && l.y < b.roof;
/** The yield plate of a bay that is nearest to the player (platform-local). */
export const plateOf = (m, hall, id) => { const P = m.ctx.convoy.get(hall), l = m.local(hall); return def(m, hall, id).props.map((n) => P.marker(`plate_${n}`).pos).sort((a, b) => a.distanceTo(l) - b.distanceTo(l))[0]; };
/** Can this bay be brought down by the player now, without standing in it? */
export const ripe = (m, hall, id) => { const b = m.bay(hall, id); return b?.state === 'up' && !b.locked && !isUnder(def(m, hall, id), m.local(hall), 0.2); };
/** Objective: the plate of one bay. */
export const aimPlate = (m, hall, id, text) => m.aim(text, [hall, plateOf(m, hall, id).toArray()], { kind: 'mark', label: 'Yield plate', roof: id });
/** The nearest bay with one of these robots under it and the player not, or null. */
const bayOver = (m, hall, tags) => {
  const P = m.ctx.convoy.get(hall), l = m.local(hall).clone(); let best = null, bd = 30; for (const b of P.def.bays) { if (!ripe(m, hall, b.id)) continue; const d = Math.hypot((b.rect[0] + b.rect[2]) / 2 - l.x, (b.rect[1] + b.rect[3]) / 2 - l.z); if (d > bd) continue;
    for (const e of m.ctx.enemies.alive ?? []) if (tags.includes(e.tag) && e.platform === P && e.root && isUnder(b, P.toLocal(_q.setFromMatrixPosition(e.root.matrixWorld), _q))) { best = b.id; bd = d; break; } } return best;
};
/** Objective: a fight. While somebody of these waves stands under a bay of roof the marker sits on its plate, otherwise there is only the text. drop: the words for that moment. Runs until it is cancelled. */
export function* roofGuide(m, hall, text, tags, drop = text, back = null) {
  // Whoever still stands on the ledge they came up by is shown where to go down on the far side.
  const ledge = back && def(m, hall, back.id).bench, t = ledge && m.ctx.convoy.get(hall).collider(ledge).aabb, up = ledge ? onBench(m, hall, ledge) : () => false; let high = null; const rest = () => { high = up(); m.aim(text, high ? [hall, [(t.min.x + t.max.x) / 2, lv(0), t.min.z - 3]] : null); };
  rest(); for (;;) { if (up() !== high && m.ctx.player.body.grounded) rest(); const id = bayOver(m, hall, tags); if (id) { aimPlate(m, hall, id, drop); m.hints.offer('roof', { seconds: 6 }); const end = m.now + 1; yield () => !ripe(m, hall, id) || (m.now > end && bayOver(m, hall, tags) !== id); rest(); } yield 0.15; }
}
/** A fight with that marker, until `done()`. back: see beyond(). */
export function* fight(m, hall, text, tags, done, drop, back = null) { yield* beyond(m, hall, back, done, () => roofGuide(m, hall, text, tags, drop, back)); m.hints.drop('roof'); m.aim(''); }
/** Run a guide until `done()`. back: {id, drop, up}, the bay whose heap leads up to the ledge the player has come over: whoever drops off it on the wrong side is shown the way up again meanwhile. */
export function* beyond(m, hall, back, done, guide) {
  const t = back && m.ctx.convoy.get(hall).collider(def(m, hall, back.id).bench).aabb, lost = () => { if (!t || !m.on(hall)() || !m.ctx.player.body.grounded) return false; const l = m.local(hall); return l.z > t.max.z && l.y < t.max.y - 1; };
  while (!done()) { const g = m.go(guide(), 'guide'); yield () => done() || lost(); g.cancel(); if (!done()) yield* climb(m, hall, back.id, { ...back, over: () => done() || onBench(m, hall, def(m, hall, back.id).bench)() }); }
}
/** Crew that stands under a bay and has noticed nothing. */
export const crewUnder = (m, tag, hall, prefix, { n = 4, ry = 0, unseen = 0 } = {}) => m.wave(tag, hall, Array.from({ length: n }, (_, i) => ['drudge', `${prefix}_${i + 1}`, { ry, doze: 'deep', unseen, min: i === 3 ? 1 : 0 }]));
/** The player stands on a bench, or has gone on from it. */
export const onBench = (m, hall, name) => () => { const t = m.ctx.convoy.get(hall).collider(name).aabb, l = m.local(hall); return m.on(hall)() && m.ctx.player.body.grounded && l.y > t.max.y - 0.3 && l.x > t.min.x - 0.4 && l.x < t.max.x + 0.4 && l.z > t.min.z - 0.4 && l.z < t.max.z + 0.4; };
/**
 * Objective: up onto a bench by the fall of a bay. First the marker sits on the plate, then on the bench over the heap. The heaps on the way stay for good; if one is missing all the same (it is not
 * let down where there is no room for the player beside it) the roof is put back, so that nobody is ever stuck below. goal.ride tells the test bots which bay it is.
 */
export function* climb(m, hall, id, { drop, up, over = null }) {
  const P = m.ctx.convoy.get(hall), b = def(m, hall, id), t = P.collider(b.bench).aabb, c = [(b.rect[0] + b.rect[2]) / 2, (b.rect[1] + b.rect[3]) / 2], in1 = (v, a, z) => Math.min(z - 1, Math.max(a + 1, v)), to = [in1(c[0], t.min.x, t.max.x), t.max.y, in1(c[1], t.min.z, t.max.z)], foot = P.marker(`heap_${id}`).pos, out = Math.hypot(foot.x - c[0], foot.z - c[1]), clear = [c[0] + ((foot.x - c[0]) / out) * 4.1, b.floor, c[1] + ((foot.z - c[1]) / out) * 4.1], done = over ?? onBench(m, hall, b.bench); if (done()) return;
  const guide = m.go(function* () {
    for (let bare = 0; ; ) {
      const s = m.bay(hall, id); if (!s) { m.aim(up, [hall, to]); return; } /* no roof here that could come down: nothing more to be done */
      if (s.state === 'up') { bare = 0; if (ripe(m, hall, id)) { aimPlate(m, hall, id, drop); m.hints.offer('roof', { seconds: 20 }); } else m.aim(drop, [hall, clear]); /* the marker leads out from under it */ yield () => m.bay(hall, id).state !== 'up' || (ripe(m, hall, id) !== (m.goal?.kind === 'mark')); continue; }
      if (s.fall && s.state === 'down') { m.hints.drop('roof'); m.aim(up, [hall, to], { ride: { heap: id, on: `heap_${id}`, at: [c[0], b.floor, c[1]], to } }); m.hints.offer('climb', { seconds: 30, when: () => m.local(hall).y < t.max.y - 1 }); yield () => !m.bay(hall, id).fall; continue; }
      m.aim(drop); if (s.state === 'down' && (bare += 0.2) > 0.9) m._try(() => m.ctx.convoyArt.props.set(hall, id), 'set the roof'); yield 0.2;
    }
  }, 'climb guide');
  yield done; guide.cancel(); m.hints.drop('roof'); m.hints.drop('climb'); m.hints.learn('climb');
}

// ── the belts
/** The player is being carried by a belt. */
export const carried = (m, id = null) => { const b = m.ctx.player.body.belt; return !!b && (!id || b.def.belt === id); };
/** Objective: along a belt from ride_<id>_on<n> to ride_<id>_off<n>. */
export function* rideBelt(m, hall, id, n, { up, ride: go, over }) {
  const on = `ride_${id}_on${n}`, off = `ride_${id}_off${n}`, ride = { belt: id, on, off }; if (over()) return; m.beltTo(hall, id, 1); const guide = m.go(function* () { for (;;) { m.aim(up, [hall, on], { ride }); m.hints.offer('belt', { seconds: 30, when: () => !carried(m) }); yield () => carried(m, id); m.aim(go, [hall, off], { ride }); yield () => !carried(m) && m.ctx.player.body.grounded; } }, 'belt guide');
  yield over; guide.cancel(); m.hints.drop('belt');
}
/** Objective: turn a belt round that brings robots in. The marker sits on its switch for as long as it does. Until the first of them is on it the switch does nothing: otherwise whoever happens to stand beside it would never see what it is for. Runs until it is cancelled. */
export function* turnGuide(m, hall, id, text, tags, { turn = 'Reverse the belt' } = {}) {
  m.aim(text); m.lockBelt(hall, id, true); try { yield* m.until(() => (m.ctx.enemies.alive ?? []).some((e) => e.sentOn === id), 5); yield 0.5; } finally { m.lockBelt(hall, id, false); }
  for (;;) {
    m.aim(turn, [hall, `switch_${id}`], { kind: 'use', label: 'Belt switch', use: () => m._try(() => m.ctx.convoyArt.belts?.toggle?.(hall, id, 'player'), 'belt') }); m.hints.offer('reverse', { seconds: 20 }); yield () => m.belt(hall, id)?.want !== -1;
    const g = m.go(roofGuide(m, hall, text, tags), 'roof guide'); yield () => m.belt(hall, id)?.want === -1; g.cancel();
  }
}

// ── the way down
/** From one district into the next. The door opens when the player stands before it and looks at it; at that moment the belts change over, and whoever waits on the other side (`ahead`) takes their places. */
export function* goDown(m, from, to, text, ahead = null, back = null) {
  const gate = `gate_${from}`, G = m.ctx.convoy.get(from).marker(gate).pos, near = () => m.on(from)() && m.local(from).distanceTo(G) < 4.6, facing = () => m.ctx.player.forward.z < -0.25;
  yield* beyond(m, from, back, near, function* () { m.aim(text, [from, gate]); yield () => false; }); yield* m.until(facing, 3); ahead?.(); runBelts(m, to); m.door(from, DOOR[from], true, 1.6); m.aim(text, [to, `cp_${to}`]); yield m.on(to);
}
/** Shut the door behind the player once they are well inside. */
export const shutUp = (m, from, to) => m.go(function* () { yield () => m.on(to)() && m.local(to).z < m.ctx.convoy.get(to).size[2] / 2 - 3.6; m.door(from, DOOR[from], false, 1.4); }, 'door behind');
/** Something to go on with between two waves: [kind, x, z] on level n. */
export const supplies = (m, hall, n, list) => { for (const [kind, x, z] of list) m._try(() => m.ctx.weapons.pickups?.spawn?.({ kind, platform: hall, pos: m.ctx.convoy.get(hall).toWorld(new Vector3(x, lv(n) + 0.5, z)) }), 'pickup'); };
