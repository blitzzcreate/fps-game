// Shared bits for the scripts of part nine, the Trustee: a fresh start in any section of the ice works, both kinds of plate and what they would do, a sheet to freeze and cross, and the way from one section into the next.
// Two rules hold everywhere. The marker sits on a plate only while the player is not where it would hurt or hold them. And a sheet that somebody has frozen to get over is held as it is until they are over.
import { Vector3 } from 'three';
import { HOPPER, WD, WORKS } from '../../world/layout.js';
import { at, crewIn, goThrough, here, keep, lost, supplies } from './cut.js';
export { at, crewIn, goThrough, here, keep, lost, supplies, WD };
/** More air between the arrivals of a wave: all of it on hard, half on normal, none on story. */
export const spread = (m, k, list) => { const f = m.spawns.level < 1 ? 1 : m.spawns.level < 2 ? 1 + (k - 1) / 2 : k; return list.map(([type, marker, o]) => [type, marker, { ...o, delay: (o.delay ?? 0) * f }]); };
/** The four sections, in the order one goes through them. */ export const ICEWORKS = ['mole', 'tankroom', 'coldstore', 'pond'];
/** Everything that opens and shuts. */ const DOORS = [['mole', 'gate'], ['tankroom', 'gate'], ['coldstore', 'door_tunnel'], ['coldstore', 'door_plant'], ['coldstore', 'gate']];
/** How far up the Cut the frost stands by now, 0..1. It is a dial and no countdown. */ export const COLD = { mole: 0.5, tankroom: 0.6, coldstore: 0.7, plant: 0.78, trustee: 0.84, trustee_2: 0.92, trustee_3: 1 };
/** Height of a pan (the sheets of the works) and of the frozen sea, in the frame of a section. */ export const PAN = WD - 0.4, SEA = WORKS.sea - WORKS.y;

/** Fresh start somewhere on the mole: every sheet at its rest, every hopper full, every door shut. indoors: the light of the cold store. */
export const onWorks = (m, id, { weather = 'frost', indoors = false } = {}) => {
  const A = m.ctx.convoyArt; m.ctx.convoy.setTrain(9); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.weather(weather, 0); if (indoors) m.grade('coldroom', 0); m._try(() => { A.sheets?.clear?.(); A.colds?.clear?.(); A.hoppers?.clear?.(); }, 'ice'); for (const [p, d] of DOORS) m.door(p, d, false, 0); m.chill(COLD[id], 0); m.frostline(1, 0); m.compressors(true); m.ctx.convoy.skiff?.hide?.();
};

// ── where somebody is
const _q = new Vector3(), _w = new Vector3();
const inBox = ([x0, z0, x1, z1], l, pad = 0) => l.x > x0 - pad && l.x < x1 + pad && l.z > z0 - pad && l.z < z1 + pad;
const defs = (m, hall) => m.ctx.convoy.get(hall).def, coldDef = (m, hall, id) => defs(m, hall).colds.find((c) => c.id === id), sheetDef = (m, hall, id) => defs(m, hall).sheets.find((s) => s.id === id);
/** The feet of a robot in the frame of its platform. The stand-ins have their middle there. */ const feet = (e, out) => (e.pos ? out.copy(e.pos) : (out.copy(e.root.position), (out.y -= 0.9), out));
/** The player is down in the water of a sheet. */ export const inWater = (m, hall, id) => { const s = sheetDef(m, hall, id), l = m.local(hall); return here(m, hall) && inBox(s.box, l) && l.y < s.level - 0.12; };

// ── plates. kind: 'cold' (round, on a main) or 'salt' (square, on the door of a hopper)
const NAME = { cold: 'Cold plate', salt: 'Salt plate' };
/** Can the player trip this plate now without paying for it? */
export const ripe = (m, hall, kind, id) => {
  if (kind === 'cold') { const c = m.cold(hall, id); return c?.state === 'ready' && !c.locked && !inWater(m, hall, coldDef(m, hall, id).sheet); }
  const h = m.hopper(hall, id), l = m.local(hall); return h?.state === 'full' && !h.locked && Math.hypot(l.x - h.fall[0], l.z - h.fall[1]) > h.fall[2] + 0.6;
};
/** Its plates where they are now, in the frame of the section: those of a hopper on the chain travel. */
const plates = (m, hall, kind, id) => { const P = m.ctx.convoy.get(hall), d = kind === 'cold' ? coldDef(m, hall, id) : defs(m, hall).hoppers.find((h) => h.id === id), live = kind === 'salt' && d.rail ? m.hopper(hall, id)?.panels : null, dead = kind === 'cold' ? m.cold(hall, id)?.dead : null; return d.panels.map((name, i) => { const k = P.marker(name), root = live?.[i]?.root; return { name, ry: k.ry, off: !!dead?.has?.(name), pos: root?.getWorldPosition ? P.toLocal(root.getWorldPosition(new Vector3()), new Vector3()) : k.pos }; }); };
/** The one to shoot at from here: in sight, near enough and facing the player, else the nearest: {name, pos, ry, seen}. */
export const plateOf = (m, hall, kind, id) => {
  const P = m.ctx.convoy.get(hall), l = m.local(hall).clone(), eye = m.ctx.player.eyePos; let best = null, bs = Infinity;
  for (const k of plates(m, hall, kind, id)) { const x = -Math.sin(k.ry), z = -Math.cos(k.ry), front = (l.x - k.pos.x) * x + (l.z - k.pos.z) * z > 0.1, d = k.pos.distanceTo(l), seen = !k.off && front && d < 36 && m.ctx.physics.clearLine(eye, P.toWorld(new Vector3(k.pos.x + x * 0.3, k.pos.y, k.pos.z + z * 0.3), _w)), s = d + (seen ? 0 : 40) + (k.off ? 500 : 0); if (s < bs) { bs = s; best = { ...k, seen }; } } return best;
};
/** Is one of its plates in sight from here, and near enough to hit? */ export const inSight = (m, hall, kind, id) => plateOf(m, hall, kind, id).seen;
/** Objective: a plate. `goal.cold` or `goal.salt` says which. */
export const aimPlate = (m, hall, kind, id, text) => { const k = plateOf(m, hall, kind, id), rail = kind === 'salt' && defs(m, hall).hoppers.find((h) => h.id === id).rail; m.aim(text, [hall, k.pos.toArray()], { kind: 'mark', label: NAME[kind], [kind]: id, track: rail ? (o) => o.copy(plates(m, hall, kind, id).find((q) => q.name === k.name).pos) : null }); m.hints.offer(kind, { seconds: 9 }); };

/** The plate that would get one of these robots now, and that can be shot from here: {kind, id}, or null. Salt on whoever stands in its circle; cold round whoever stands in the water of its sheet, or lies in a hole of it. */
const chance = (m, hall, tags, skip = []) => {
  const P = m.ctx.convoy.get(hall), D = P.def, mine = (m.ctx.enemies.alive ?? []).filter((e) => tags.includes(e.tag) && e.platform === P && e.root && !e.held && !/wasp|mender/.test(e.type)); let best = null, bs = 1e9;
  const look = (kind, id, hit) => { if (skip.includes(id) || !ripe(m, hall, kind, id) || !mine.some((e) => hit(feet(e, _q)))) return; const k = plateOf(m, hall, kind, id), s = k.pos.distanceTo(m.local(hall)); if (k.seen && s < bs) { bs = s; best = { kind, id }; } };
  for (const h of D.hoppers) { const f = m.hopper(hall, h.id)?.fall ?? h.fall; look('salt', h.id, (l) => l.y < WD + 1.2 && Math.hypot(l.x - f[0], l.z - f[1]) < f[2] - 0.2); }
  for (const c of D.colds) { const s = sheetDef(m, hall, c.sheet); look('cold', c.id, (l) => inBox(s.box, l) && l.y < s.level - 0.2); } return best;
};
/** Objective: a fight. While a plate would do something for the player the marker sits on it, otherwise there is only the text. Runs until it is cancelled. */
export function* iceGuide(m, hall, text, tags, { salt = 'Drop the salt on them', cold = 'Set it round their legs', skip = [] } = {}) { m.aim(text); for (;;) { const c = chance(m, hall, tags, skip); if (c) { aimPlate(m, hall, c.kind, c.id, c.kind === 'salt' ? salt : cold); const end = m.now + 1.2; yield () => { if (!ripe(m, hall, c.kind, c.id)) return true; if (m.now < end) return false; const n = chance(m, hall, tags, skip); return n?.id !== c.id; }; m.aim(text); } yield 0.2; } }
/** Somebody has gone back into the section they came from: its door is open for them for as long as that lasts, and the marker is on the other side of it. */
const strayed = (m, hall) => { const out = () => !lost(m) && m.ctx.player.alive && m.ctx.player.body.grounded && !here(m, hall); return { is: out, back: function* () { const from = ICEWORKS.find((id) => here(m, id)); if (from) m.door(from, 'gate', true, 0.8); m.aim('Go back to the fight', [hall, `cp_${hall}`]); yield () => here(m, hall) && m.local(hall).z < defs(m, hall).size[2] / 2 - 2.6; if (from) m.door(from, 'gate', false, 1.2); } }; };
/** A fight with that marker, until `done()`. away: see keep(). */
export function* fight(m, hall, text, tags, done, { away = null, ...o } = {}) { const S = strayed(m, hall), both = { is: () => S.is() || !!away?.is(), back: () => (S.is() ? S.back() : away.back()) }; yield* keep(m, both, done, () => iceGuide(m, hall, text, tags, o)); m.hints.drop('cold'); m.hints.drop('salt'); m.aim(''); }
/** The first shot at a crew that has noticed nothing: until the plate has done its work, they are gone, or it has taken too long. Then whoever is left wakes up. from: where one sees the plate. */
export function* gift(m, hall, kind, id, tag, text, { wait = 60, over = () => false, from = null } = {}) {
  const gone = m.cleared(tag), sheet = kind === 'cold' ? coldDef(m, hall, id).sheet : null; let ran = false; const off = kind === 'cold' ? m.ctx.events.on('sheet:state', (p) => { if (p.platform === hall && p.sheet === sheet && p.state === 'ice') ran = true; }) : m.ctx.events.on('hopper:drop', (p) => { if (p.platform === hall && p.hopper === id) ran = true; });
  try { yield* m.race({ gone, over, ran: () => ran, guide: (function* () { for (;;) { if (ripe(m, hall, kind, id) && (!from || inSight(m, hall, kind, id))) aimPlate(m, hall, kind, id, text); else { m.hints.drop(kind); const h = kind === 'salt' && m.hopper(hall, id), l = m.local(hall); if (h && Math.hypot(l.x - h.fall[0], l.z - h.fall[1]) < h.fall[2] + 0.6) m.aim('Get out from under it'); else m.aim(text, from && [hall, from]); } yield 0.4; } })(), wait }); if (ran) yield kind === 'salt' ? 1.6 : 0.6; } finally { off(); }
  m.hints.drop(kind); if (!gone()) { m.spawns.rouse(tag); m._try(() => m.ctx.enemies.alert?.(), 'alert'); }
}

// ── over a sheet
/** Objective: over water that can be frozen. The marker sits on the cold plate, then on the far side for as long as the ice lies there, and it lies until `over()` ends it. near: where one sees the plate from. out: where one climbs out (or a function that gives it). Whoever swims it is over as well. */
export function* cross(m, hall, id, { set, go, to, near = null, out = to, over }) {
  const sheet = coldDef(m, hall, id).sheet, st = () => m.sheet(hall, sheet)?.state ?? 'ice', what = () => (st() === 'ice' ? 'go' : inWater(m, hall, sheet) ? 'out' : st() === 'freezing' || m.cold(hall, id)?.state === 'warn' ? 'wait' : !ripe(m, hall, 'cold', id) ? 'shut' : !near || inSight(m, hall, 'cold', id) ? 'shoot' : 'near');
  try {
    const g = m.go(function* () { for (;;) { const w = what(); if (w !== 'shoot') m.hints.drop('cold'); if (w === 'go') { m.holdSheet(hall, sheet, true); m.aim(go, [hall, to]); } else if (w === 'shoot') aimPlate(m, hall, 'cold', id, set); else if (w === 'near') m.aim(set, [hall, near]); else if (w === 'out') m.aim('Climb out', [hall, typeof out === 'function' ? out() : out]); else m.aim('Wait for the ice'); yield () => what() !== w; yield 0.15; } }, 'sheet guide');
    yield () => !lost(m) && over(); g.cancel(); m.hints.drop('cold');
  } finally { m.holdSheet(hall, sheet, false); }
}

// ── the way on
/** Through a cold-store door in the middle of a section: it opens when the player stands before it and looks at it. */
export function* throughDoor(m, hall, door, way, text, on, over) { yield* keep(m, null, () => over() || m.near(hall, way, 4.2)(), function* () { m.aim(text, [hall, way]); yield () => false; }); if (over()) return; yield* m.until(() => m.ctx.player.forward.z < -0.25, 3); m.door(hall, door, true, 1.6); m.aim(text, [hall, on]); yield over; }
/** Shut the door behind the player once they are well inside. */
export const shutUp = (m, from, to) => m.go(function* () { yield () => here(m, to) && m.on(to)() && m.local(to).z < defs(m, to).size[2] / 2 - 3.2; m.door(from, 'gate', false, 1.4); }, 'door behind');
/** Seconds from the shot at a hopper to the salt leaving it: a travelling one goes on that far. */ export const LEAD = HOPPER.warn;
