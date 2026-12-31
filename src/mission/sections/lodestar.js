// Shared bits for the scripts of part twelve, the Lodestar: a fresh start in any section of the ship, both kinds of plate and what each would do now, a fight with the ship's own coils, a way up (or along) plating with the rungs beside it, and the way from one section into the next.
// Three rules hold everywhere. The marker sits on a plate only while the steel would not come through the player. Nothing here waits for a piece of scrap or for a coil that is spent: while one will not answer the marker is on the rungs. And no way needs a coil at all.
import { Vector3 } from 'three';
import { LD, MAGNET } from '../../world/layout.js';
import { at, crewIn, goThrough, here, keep, lost, supplies } from './cut.js'; import { shutUp, spread } from './icework.js';
export { at, crewIn, goThrough, here, keep, LD, lost, shutUp, spread, supplies };
/** The four sections, in the order one goes through them. */ export const SHIP12 = ['afterdeck', 'wreckhold', 'cabletier', 'magnethouse'];
/** Floor of the hold and of the cable tank, and the gantry deck. */ export const HOLD = LD - 7, TOP = LD + 15;
/** How far the compass lies by now, 1..0. It is a dial and no countdown: it is seen from the gantry on. */
export const DEV = { afterdeck: 1, afterdeck_mid: 0.96, wreckhold: 0.92, wreckhold_mid: 0.88, wreckhold_big: 0.84, cabletier: 0.78, cabletier_mid: 0.74, cabletier_big: 0.7, gantry: 0.66, lift: 0.6, lift_2: 0.45, lift_3: 0.3, letgo: 0.12 };

/** Fresh start somewhere on the ship: every coil off, everything loose where it lay, the three gates shut. */
export const onShip = (m, id) => {
  const A = m.ctx.convoyArt; m.ctx.convoy.setTrain(12); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.weather('seamorning', 0); m.grade('lodestar', 0); m._try(() => { A.coils?.clear?.(); A.scrap?.clear?.(); }, 'coils'); for (const s of SHIP12.slice(0, 3)) m.door(s, 'gate', false, 0); m.shipOn(true); m.deviation(DEV[id], 0); m.ctx.convoy.skiff?.hide?.(); m._try(() => A.harbourBuoy?.(id !== 'letgo'), 'buoy');
};
/** A beat has been reached on foot. On normal and hard not quite as many of them fire at the same moment as elsewhere, as in the minster: a player who watches for lanes and looks for plates has less of an eye on the guns. The Lift looks after its own. */
export const further = (m, id, seconds = 20) => { m.deviation(DEV[id], seconds); if (m.ctx.enemies) m.ctx.enemies.ease = /^lift|letgo/.test(id) ? 0 : [0, 0.5, 0.3][m.spawns.level]; };
/** A line that tells somebody what to do is not said any more once they have done it. */ export const hush = (h) => { if (h && !h.started) h.done = true; };
/** A kit within reach of whoever starts a fight again, and of everybody on normal and hard. */ export const aid = (m, how, hall, ...at_) => { if (how.respawn || m.spawns.level > 0) supplies(m, hall, [['health', ...at_]]); };

// ── who stands where, and what a coil would do about it
const _w = new Vector3(), _q = new Vector3(), _a = new Vector3(), HEAVY = /bulwark|keeper|mason|coupler/;
const defOf = (m, hall, id) => m.ctx.convoy.get(hall).def.coils.find((c) => c.id === id);
/** Metres from a point to the line between two others. */ const offLine = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], k = Math.max(0, Math.min(1, ((p.x - a[0]) * x + (p.y - a[1]) * y + (p.z - a[2]) * z) / (x * x + y * y + z * z || 1))); return Math.hypot(p.x - a[0] - x * k, p.y - a[1] - y * k, p.z - a[2] - z * k); };
/** The lanes that the steel of a coil would come down if it were switched on now: [{a, b, r}], local. What it dropped before comes from the heap at its foot. */
const lanes = (m, hall, id) => { const c = defOf(m, hall, id); return m.ctx.convoy.get(hall).def.scrap.filter((s) => s.coil === id).map((s) => ({ a: m.piece(hall, s.id)?.state === 'heap' ? [c.foot[0], c.foot[1] + 0.5, c.foot[2]] : s.at, b: c.at, r: Math.max(...s.size) / 2 + 0.45 })); };
/** The middle of the player, on whatever they stand, in the frame of a section. */ const middle = (m, hall, out) => { const p = m.ctx.player; return m.ctx.convoy.get(hall).toLocal(p.target?.aimPoint?.(_a) ?? _a.copy(p.eyePos), out); };
/** Would its steel come through the player where they are? */ export const strikesMe = (m, hall, id) => { const l = middle(m, hall, _q); return lanes(m, hall, id).some((k) => offLine(l, k.a, k.b) < k.r + 0.35); };
/** Is somebody down one of its lanes? Used by whoever must not come in there as well. */ export const inLane = (m, hall, l) => m.ctx.convoy.get(hall).def.coils.some((c) => ['warn', 'on'].includes(m.coil(hall, c.id)?.state) && lanes(m, hall, c.id).some((k) => offLine(l, k.a, k.b) < k.r + 0.5));
/** The middle of a robot in the world. */ const body = (e, out) => { if (e.target?.aimPoint) return e.target.aimPoint(out); return e.root.getWorldPosition(out); };
/** The robots of these waves in this section: [[robot, its middle, local], ...]. */ const mineOf = (m, hall, tags) => { const P = m.ctx.convoy.get(hall); return (m.ctx.enemies.alive ?? []).filter((e) => tags.includes(e.tag) && e.platform === P && e.root && !/wasp|mender/.test(e.type)).map((e) => [e, P.toLocal(body(e, _w), new Vector3())]); };
/** Worth of switching a coil on against these robots, and by what most of it: 'lane', 'pin' or 'turn'. */
const worth = (m, hall, id, mine) => {
  const P = m.ctx.convoy.get(hall), c = defOf(m, hall, id), way = lanes(m, hall, id), me = m.local(hall, _q).clone(), at_ = _w.fromArray(c.at).clone(), face = P.toWorld(at_.clone().addScaledVector(_w.fromArray(c.face), 0.5), new Vector3()), by = { lane: 0, pin: 0, turn: 0 };
  for (const [e, l] of mine) { if (way.some((k) => offLine(l, k.a, k.b) < k.r)) { by.lane += 3; continue; } if (e.type === 'brasshand' || l.distanceTo(at_) > c.reach || !m.ctx.physics.clearLine(P.toWorld(l.clone(), _a), face)) continue; if (HEAVY.test(e.type)) { /* a heavy one is turned to the coil: from the other side of it one sees its back */ if ((at_.x - l.x) * (me.x - l.x) + (at_.z - l.z) * (me.z - l.z) < 0) by.turn += 2.5; } else by.pin++; }
  let k = 0, what = 'pin', top = 0; for (const [n, v] of Object.entries(by)) { k += v; if (v > top) { top = v; what = n; } } return { k, what };
};
/** Does a coil hold something that would come down on one of them? */ const loaded = (m, hall, id, mine) => { const c = defOf(m, hall, id), e = m.coil(hall, id); if (e?.state !== 'on' || e.locked || !m.ctx.convoy.get(hall).def.scrap.some((s) => s.coil === id && m.piece(hall, s.id)?.state === 'held')) return false; const me = m.local(hall, _q), under = (l) => Math.hypot(l.x - c.foot[0], l.z - c.foot[2]) < 1.9 && l.y < c.at[1] + 1.6 && l.y > c.foot[1] - 0.5; return !under(me) && mine.some(([, l]) => under(l)); };

// ── plates. kind: 'coil' (round: it goes on) or 'cut' (square: it is dead at once)
/** The plate of a coil to shoot at from here: in sight first, then the nearest: {name, pos, ry, seen}. */
export const plateOf = (m, hall, kind, id) => { const P = m.ctx.convoy.get(hall), d = defOf(m, hall, id), l = m.local(hall).clone(), eye = m.ctx.player.eyePos; let best = null, bs = Infinity; for (const name of kind === 'cut' ? d.cuts : d.panels) { const k = P.marker(name), x = -Math.sin(k.ry), z = -Math.cos(k.ry), far = k.pos.distanceTo(l), seen = (l.x - k.pos.x) * x + (l.z - k.pos.z) * z > 0.3 && far < 36 && m.ctx.physics.clearLine(eye, P.toWorld(_w.set(k.pos.x + x * 0.1, k.pos.y, k.pos.z + z * 0.1), _w)), s = far + (seen ? 0 : 40); if (s < bs) { bs = s; best = { name, pos: k.pos, ry: k.ry, seen }; } } return best; };
export const inSight = (m, hall, kind, id) => plateOf(m, hall, kind, id).seen;
/** Would its round plate answer now? */ export const ripe = (m, hall, id) => { const c = m.coil(hall, id); return !!c && c.state === 'off' && !c.locked; };
/** Objective: a plate. `goal.coil` or `goal.cut` says which. */ export const aimPlate = (m, hall, kind, id, text) => { m.aim(text, [hall, plateOf(m, hall, kind, id).pos.toArray()], { kind: 'mark', label: kind === 'cut' ? 'Cut-out' : 'Coil', [kind]: id }); if (!/keeper|brasshand/.test(m.hints.current?.id ?? '') /* what is new is read first */) m.hints.offer(kind, { seconds: 9 }); };
export const noPlate = (m) => { m.hints.drop('coil'); m.hints.drop('cut'); };

/** Is a robot in the way of a shot at a plate (a keeper would only eat it), or another plate that one stands beside, or the lip of a landing? */ const inTheWay = (m, hall, pos) => { const eye = m.ctx.player.eyePos, d = m.ctx.convoy.get(hall).toWorld(_q.copy(pos), _q).sub(eye), far = d.length(); d.divideScalar(far); return !!m.ctx.combat.raycastTargets?.(eye, d, far - 0.4, { team: 'player', straight: true }) || !!m.ctx.physics.raycast(eye, d, far - 0.4, { visual: true }); };
const TEXT = { lane: 'Send the steel through them', pin: 'Pin them to the coil', turn: 'Turn its back to you', cut: 'Drop it on them' };
/** The plate that would do most for the player now, and that can be shot from here: {kind, id, what}, or null. One robot stuck to a coil is worth less than a look at another plate, so for that it takes two. */
const chance = (m, hall, tags, skip = []) => {
  const mine = mineOf(m, hall, tags); if (!mine.length) return null; const l = m.local(hall).clone(); let best = null, bs = 0;
  for (const c of m.ctx.convoy.get(hall).def.coils) { if (skip.includes(c.id)) continue; if (loaded(m, hall, c.id, mine) && inSight(m, hall, 'cut', c.id)) return { kind: 'cut', id: c.id, what: 'cut' }; if (!ripe(m, hall, c.id) || strikesMe(m, hall, c.id)) continue; const { k, what } = worth(m, hall, c.id, mine); if (k < 1.9) continue; const p = plateOf(m, hall, 'coil', c.id); if (p.seen && inTheWay(m, hall, p.pos)) continue; const s = k * 10 - p.pos.distanceTo(l) * 0.1; if (p.seen && s > bs) { bs = s; best = { kind: 'coil', id: c.id, what }; } } return best;
};
/** Objective: a fight. While a coil would do something for the player the marker sits on its plate, otherwise there is only the text (or `to`, where the fight is to be had). Runs until it is cancelled. */
export function* magnetGuide(m, hall, text, tags, { skip = [], say = {}, to = null } = {}) { const plain = () => { noPlate(m); m.aim(text, to && [hall, to]); }; plain(); for (;;) { const c = chance(m, hall, tags, skip); if (c) { aimPlate(m, hall, c.kind, c.id, say[c.what] ?? TEXT[c.what]); if (c.what === 'lane') m.hints.offer('lane', { seconds: 6 }); const end = m.now + 1.4, st = m.coil(hall, c.id)?.state; yield () => m.coil(hall, c.id)?.state !== st || strikesMe(m, hall, c.id) || (m.now > end && chance(m, hall, tags, skip)?.id !== c.id); plain(); yield c.kind === 'cut' ? 0.4 : 0.8; } yield 0.25; } }

// ── back there, and down there
/** Somebody has gone back into the section they came from: its gate is open for them for as long as that lasts, and the marker is on the other side of it. */
const strayed = (m, hall) => { const out = () => !lost(m) && m.ctx.player.alive && m.ctx.player.body.grounded && !here(m, hall); return { is: out, back: function* () { const from = SHIP12.find((id) => here(m, id)); if (from) m.door(from, 'gate', true, 0.8); m.aim('Go back to the fight', [hall, `cp_${hall}`]); yield () => here(m, hall) && m.local(hall).z < m.ctx.convoy.get(hall).size[2] / 2 - 2.6; if (from) m.door(from, 'gate', false, 1.2); } }; };
/** For keep(): gone back, or (away: another of these) somewhere below where they are wanted. */ export const astray = (m, hall, away = null) => { const S = strayed(m, hall); return { is: () => S.is() || !!away?.is(), back: () => (S.is() || !away ? S.back() : away.back()) }; };
/** A fight with that marker, until `done()`. */ export function* fight(m, hall, text, tags, done, o = {}) { yield* keep(m, astray(m, hall, o.away), done, () => magnetGuide(m, hall, text, tags, o)); noPlate(m); m.aim(''); }
/** On foot to a place, until `over()`. */ export function* onFoot(m, hall, text, to, over, away = null) { yield* keep(m, astray(m, hall, away), over, function* () { m.aim(text, [hall, to]); yield () => false; }); }

/** The next thing to do about a coil: 'aside' (its steel would come through the player), 'wait' (it is on, or spent), 'near' (no plate of it is to be seen from here) or 'shoot'. */
const next = (m, hall, id, from) => { if (!ripe(m, hall, id)) return 'wait'; if (strikesMe(m, hall, id)) return 'aside'; return !from || inSight(m, hall, 'coil', id) ? 'shoot' : 'near'; };
/** The first shot at a crew that has noticed nothing: until the steel has run, they are gone, or it has taken too long. Then whoever is left wakes up. */
export function* gift(m, hall, id, tag, text, { wait = 60, over = () => false, from = null, settle = MAGNET.warn + 2 } = {}) {
  const gone = m.cleared(tag); let ran = false; const off = m.ctx.events.on('coil:on', (p) => { if (p.on && p.platform === hall && p.coil === id) ran = true; });
  try { yield* m.race({ gone, over, ran: () => ran, guide: (function* () { for (;;) { const w = next(m, hall, id, from); if (w === 'shoot') aimPlate(m, hall, 'coil', id, text); else { noPlate(m); m.aim(w === 'aside' ? 'Get out of the lane' : text, from && [hall, from]); } yield w === 'aside' ? 0.8 : 0.35; } })(), wait }); if (ran) yield* m.until(gone, settle); } finally { off(); }
  noPlate(m); if (!gone()) { m.spawns.rouse(tag); m._try(() => m.ctx.enemies.alert?.(), 'alert'); }
}
/** The rungs beside a coil's plating, by section: whoever will not wait goes there. */ export const RUNGS = { a_walk: 'rung_afterdeck_1', w_c3: 'rung_wreckhold_1', c_1: 'rung_cabletier_1', c_2: 'rung_cabletier_2', c_3: 'rung_cabletier_3', c_4: 'rung_cabletier_4' };
/**
 * Objective: up or along plating (`to` may be a function). While its coil is off the marker sits on the round plate, while it is on at `foot`, once the player is on it at `to`, and while it will not answer on the rungs. `over()` ends it, however they got there. from: where the plate is seen. away: see keep().
 */
export function* walk(m, hall, id, { shoot, go, foot, to, over, from = null, slow = 'Wait for the coil, or take the ladder', away = null }) {
  const plate = () => m.ctx.player.plate, what = () => (plate() ? 'up' : m.coil(hall, id)?.state === 'warn' || (m.coil(hall, id)?.state === 'on' && m.coil(hall, id).t > 2) /* what is left would not carry anybody */ ? 'foot' : next(m, hall, id, from));
  yield* keep(m, astray(m, hall, away), over, function* () {
    for (;;) {
      const w = what(); if (w === 'shoot') aimPlate(m, hall, 'coil', id, shoot); else { noPlate(m); if (w === 'aside') m.aim('Get out of the lane', [hall, from ?? foot]); else if (w === 'near') m.aim(shoot, [hall, from]); else if (w === 'wait') m.aim(slow, [hall, RUNGS[id]]); else { m.aim(go, [hall, w !== 'up' ? foot : typeof to === 'function' ? to() : to]); m.hints.offer('plating', { seconds: 6 }); } }
      if (m.goal) m.goal.walk = { coil: id, foot, to: typeof to === 'function' ? to() : to, rungs: RUNGS[id] }; /* for the test bots */ const end = m.now + 2.5; yield 0.15; yield () => what() !== w || m.now > end;
    }
  }); noPlate(m); m.hints.drop('plating');
}
