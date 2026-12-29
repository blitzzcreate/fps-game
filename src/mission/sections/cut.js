// Shared bits for the scripts of part eight, the Receiver: a fresh start in any section of the Cut, whatever is done with a paddle and the water behind it, a barge to ride, and the way from one section into the next.
// Two rules hold everywhere. The marker sits on a plate only while the player is not where that water would go. And a pound that somebody has emptied (or filled) to get through is held as it is until they are through.
import { Vector3 } from 'three';
import { CD, ST } from '../../world/layout.js';
import { keep, lost } from './ship.js';
export { keep, lost };
/** The four sections, in the order one goes down them. */ export const CUTS = ['wharf', 'flight', 'dock', 'harbour'];
/** How high the water stands in the shaft of Number One by now, 0..1. */ export const SHAFT = { wharf: 0.16, flight: 0.28, dock: 0.42, basin: 0.56, receiver: 0.64, receiver_2: 0.74, receiver_3: 0.84 };
/** Height of bed n and of its quay, in the frame of a section. */ export const bed = (n) => CD + ST * n, quay = (n) => bed(n) + 5.2;

/** Fresh start somewhere on the Cut: every pound at its rest, every paddle shut, the three doors shut. */
export const onCut = (m, id, { weather = 'midnight' } = {}) => {
  const A = m.ctx.convoyArt; m.ctx.convoy.setTrain(8); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.weather(weather, 0); m.tide(/^receiver/.test(id) ? 0 : 1, 0); /* Basin One runs out into the ebb, so the sea stands low before anybody opens its gate */ m._try(() => { A.gates?.clear?.(); A.pounds?.clear?.(); }, 'water'); for (const s of ['wharf', 'flight', 'dock']) m.door(s, 'gate', false, 0); m.shaft(SHAFT[id], 0); m.backPumps(false); m.ctx.convoy.skiff?.hide?.();
};

// ── where somebody is
const _q = new Vector3();
/** The player stands (or swims) in a section, and is not being fished out. */ export const here = (m, hall) => !lost(m) && m.ctx.player.alive && Math.abs(m.local(hall).z) < m.ctx.convoy.get(hall).size[2] / 2;
/** Condition: the player stands somewhere in a section and test(local position) holds. */ export const at = (m, hall, test) => () => here(m, hall) && m.ctx.player.body.grounded && test(m.local(hall));
const inBox = ([x0, z0, x1, z1], l, pad = 0) => l.x > x0 - pad && l.x < x1 + pad && l.z > z0 - pad && l.z < z1 + pad;
/** Is a point in the frame of a section in the lane of this gate? */ export const inLane = (g, l, pad = 0) => inBox(g.lane.rect, l, pad) && l.y > g.lane.y0 - 0.2 && l.y < g.lane.y1;
const defOf = (m, hall, id) => m.ctx.convoy.get(hall).def.gates.find((g) => g.id === id), poundOf = (m, hall, id) => m.ctx.convoy.get(hall).def.pounds.find((p) => p.id === id);
/** Is a point down in a pound, between its walls? */ const within = (p, l) => !!p && inBox(p.box, l) && l.y < p.bed + 4.6;

// ── paddles
/** Can the player open this paddle now without the water going where they are? */
export const ripe = (m, hall, id) => { const g = m.paddle(hall, id), d = defOf(m, hall, id), l = m.local(hall), to = poundOf(m, hall, d.to); return g?.state === 'shut' && !g.locked && !inLane(d, l, 0.4) && (!within(to, l) || !!m.ctx.player.body.platform?.def.barge /* the barge goes up with them */); };
/** The plate of a gate to shoot at from here: one that is in sight, near enough and faces the player, else the nearest: [cost, its marker, can it be shot from here]. */
export const plateOf = (m, hall, id) => {
  const P = m.ctx.convoy.get(hall), l = m.local(hall).clone(), dead = m.paddle(hall, id)?.dead, eye = m.ctx.player.eyePos, out = (k) => _q.set(-Math.sin(k.ry), 0, -Math.cos(k.ry));
  const cost = (k) => { const o = out(k), front = (l.x - k.pos.x) * o.x + (l.z - k.pos.z) * o.z > 0.1, w = P.toWorld(new Vector3(k.pos.x + o.x * 0.3, k.pos.y, k.pos.z + o.z * 0.3)); const d = k.pos.distanceTo(l), seen = front && d < 36 && m.ctx.physics.clearLine(eye, w), off = !!dead?.has?.(k.name); return [d + (seen ? 0 : 40) + (off ? 500 : 0), k, seen && !off]; };
  return defOf(m, hall, id).panels.map((n) => P.marker(n)).map(cost).sort((a, b) => a[0] - b[0])[0];
};
/** Is one of its plates in sight from here, and near enough to hit? */ export const inSight = (m, hall, id) => plateOf(m, hall, id)[2];
/** Objective: the paddle plate of one gate. */
export const aimPlate = (m, hall, id, text) => { m.aim(text, [hall, plateOf(m, hall, id)[1].pos.toArray()], { kind: 'mark', label: 'Paddle', gate: id }); m.hints.offer('paddle', { seconds: 9 }); };
/** The gate whose water would get one of these robots, and whose plate can be shot from here: somebody in its lane, or on (or under) the pound that would run out. Its id, or null. */
const drainOver = (m, hall, tags, skip = []) => {
  const P = m.ctx.convoy.get(hall); let best = null, bs = 36; for (const g of P.def.gates) {
    if (skip.includes(g.id) || !ripe(m, hall, g.id)) continue; const from = poundOf(m, hall, g.from), full = from && m.pound(hall, g.from)?.state === 'high'; let hit = false;
    for (const e of m.ctx.enemies.alive ?? []) { if (!tags.includes(e.tag) || e.platform !== P || !e.root || e.held) continue; P.toLocal(_q.setFromMatrixPosition(e.root.matrixWorld), _q); if (inLane(g, _q) || (full && inBox(from.box, _q) && _q.y < from.high + 2 && (e.type === 'legger' || e.type === 'diver'))) { hit = true; break; } }
    if (!hit) continue; const [s, , seen] = plateOf(m, hall, g.id); if (seen && s < bs) { bs = s; best = g.id; }
  } return best;
};
/** Objective: a fight. While the water would do something for the player the marker sits on that plate, otherwise there is only the text. Runs until it is cancelled. */
export function* waterGuide(m, hall, text, tags, { drop = 'Let the water take them', skip = [] } = {}) { m.aim(text); for (;;) { const id = drainOver(m, hall, tags, skip); if (id) { aimPlate(m, hall, id, drop); const end = m.now + 1.2; yield () => !ripe(m, hall, id) || (m.now > end && drainOver(m, hall, tags, skip) !== id); m.aim(text); } yield 0.2; } }
/** Somebody has gone back into the section they came from: its door is open for them for as long as that lasts, and the marker is on the other side of it. */
const strayed = (m, hall) => {
  const out = () => !lost(m) && m.ctx.player.alive && m.ctx.player.body.grounded && !here(m, hall); return { is: out, back: function* () { const from = CUTS.find((id) => here(m, id)); if (from) m.door(from, 'gate', true, 0.8); m.aim('Go back to the fight', [hall, `cp_${hall}`]); yield () => here(m, hall) && m.local(hall).z < m.ctx.convoy.get(hall).size[2] / 2 - 2.6; if (from) m.door(from, 'gate', false, 1.2); } };
};
/** A fight with that marker, until `done()`. away: see keep(). */
export function* fight(m, hall, text, tags, done, { drop, skip, away = null } = {}) { const S = strayed(m, hall), both = { is: () => S.is() || !!away?.is(), back: () => (S.is() ? S.back() : away.back()) }; yield* keep(m, both, done, () => waterGuide(m, hall, text, tags, { drop, skip })); m.hints.drop('paddle'); m.aim(''); }
/** The same wave with more air between them on hard: on quays three metres wide a crossfire is worse than numbers. */
export const spread = (m, k, list) => (m.spawns.level < 2 ? list : list.map(([type, marker, o]) => [type, marker, { ...o, delay: (o.delay ?? 0) * k }]));
/** A crew that stands where a race will run and has noticed nothing. */
export const crewIn = (m, tag, hall, prefix, { n = 4, ry = 0, unseen = 0 } = {}) => m.wave(tag, hall, Array.from({ length: n }, (_, i) => ['drudge', `${prefix}_${i + 1}`, { ry, doze: 'deep', unseen, min: i === 3 ? 1 : 0 }]));
/** The first shot at a crew like that: until the water has run, they are gone, or it has taken too long. Then whoever is left wakes up. */
export function* gift(m, hall, id, tag, text, { wait = 60, over = () => false, from = null } = {}) {
  const gone = m.cleared(tag); let ran = false; const off = m.ctx.events.on('gate:race', (p) => { if (p.on && p.platform === hall && p.gate === id) ran = true; });
  try { yield* m.race({ gone, over, ran: () => ran, guide: (function* () { for (;;) { if (ripe(m, hall, id)) { if (inSight(m, hall, id) || !from) aimPlate(m, hall, id, text); else m.aim(text, [hall, from]); } else m.aim(inLane(defOf(m, hall, id), m.local(hall), 0.4) ? 'Get out of its way' : text); yield 0.4; } })(), wait }); if (ran) yield 2.4; } finally { off(); }
  m.hints.drop('paddle'); if (!gone()) { m.spawns.rouse(tag); m._try(() => m.ctx.enemies.alert?.(), 'alert'); }
}

// ── through a pound, and over one
/**
 * Objective: through a chamber that is full. The marker sits on the plate, then on the far side for as long as it is empty; what has been emptied stays so until `over()` ends it. to: where one is then (or a function that gives it).
 */
export function* drain(m, hall, { gate, pound, vent, go, to, over, near = null }) {
  const p = () => m.pound(hall, pound)?.state ?? 'low', what = () => (p() === 'low' ? 'go' : p() === 'falling' ? 'wait' : !ripe(m, hall, gate) ? (inLane(defOf(m, hall, gate), m.local(hall), 0.4) ? 'lane' : 'shut') : !near || inSight(m, hall, gate) ? 'shoot' : 'near');
  try {
    const spot = () => (typeof to === 'function' ? to() : to), same = (a, b) => typeof a === 'string' ? a === b : a.every((v, i) => v === b[i]); const g = m.go(function* () {
      for (;;) {
        const w = what(), q = spot(); if (w !== 'shoot') m.hints.drop('paddle'); if (w === 'go') { m.holdPound(hall, pound, true); m.aim(go, [hall, q]); } else if (w === 'shoot') aimPlate(m, hall, gate, vent); else if (w === 'near') m.aim(vent, [hall, near]); else m.aim(w === 'lane' ? 'Get out of its way' : 'Wait for the water');
        yield () => what() !== w || (w === 'go' && !same(q, spot())); yield 0.15;
      }
    }, 'pound guide'); yield () => !lost(m) && over(); g.cancel(); m.hints.drop('paddle');
  } finally { m.holdPound(hall, pound, false); }
}

// ── the way on
/** Through the door of a section into the next. It opens when the player stands before it and looks at it. ahead(): whatever has to change while nobody can see it. */
export function* goThrough(m, from, to, text, { ahead = null, away = null } = {}) {
  const gate = `gate_${from}`, G = m.ctx.convoy.get(from).marker(gate).pos, near = () => here(m, from) && m.on(from)() && m.local(from).distanceTo(G) < 4.6, facing = () => m.ctx.player.forward.z < -0.25;
  yield* keep(m, away, near, function* () { m.aim(text, [from, gate]); yield () => false; }); yield* m.until(facing, 3); ahead?.(); m.door(from, 'gate', true, 1.6); m.aim(text, [to, `cp_${to}`]); yield m.on(to);
}
/** Shut the door behind the player once they are well inside, and leave the water behind it to itself. */
export const shutUp = (m, from, to) => m.go(function* () { yield () => here(m, to) && m.on(to)() && m.local(to).z < m.ctx.convoy.get(to).size[2] / 2 - 3.2; m.door(from, 'gate', false, 1.4); for (const p of m.ctx.convoy.get(from).def.pounds) m.holdPound(from, p.id, false); }, 'door behind');
/** Something to go on with between two waves: [kind, x, y, z] in the frame of the section. */
export const supplies = (m, hall, list) => { for (const [kind, x, y, z] of list) m._try(() => m.ctx.weapons.pickups?.spawn?.({ kind, platform: hall, pos: m.ctx.convoy.get(hall).toWorld(new Vector3(x, y + 0.5, z)) }), 'pickup'); };
