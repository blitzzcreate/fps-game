// Shared bits for the scripts of part eleven, the Crown: a fresh start in any section of the minster, both kinds of plate and what the water would do now, a wall to open, a floor that is gone, and the way from one section into the next.
// Three rules hold everywhere. The marker sits on a plate only while the water would not come to the player. What a spout would take is asked of the core (ctx.physics.melt.reach), so it says the same as the frame beside the reticle. And nothing here waits for a stone: every one of them may be gone at any moment, and then the way is simply open, or there are the stairs of the crypt.
import { Vector3 } from 'three';
import { KD, MELT } from '../../world/layout.js';
import { at, crewIn, goThrough, here, keep, lost, supplies } from './cut.js'; import { shutUp, spread } from './icework.js';
export { at, crewIn, goThrough, here, keep, KD, lost, shutUp, spread, supplies };
/** The four sections, in the order one goes through them. */ export const MINSTERS = ['close', 'nave', 'chapter', 'crossing'];
/** How much salt is left under the town by now, 1..0. It is a dial and no countdown. */
export const LEFT = { close: 0.9, close_mid: 0.84, nave: 0.76, nave_mid: 0.7, nave_big: 0.64, chapter: 0.56, chapter_mid: 0.5, chapter_big: 0.45, stairfoot: 0.38, crown: 0.3, crown_2: 0.2, crown_3: 0.1, disclaim: 0.06 };

/** Fresh start somewhere in the minster: every stone laid, every spout shut, every awning in, the bells up, the three gates shut. It rains. */
export const onMinster = (m, id) => {
  const A = m.ctx.convoyArt; m.ctx.convoy.setTrain(11); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.weather('steady', 0); m._try(() => { A.spouts?.clear?.(); A.awnings?.clear?.(); A.stones?.clear?.(); A.loads?.clear?.(); }, 'stones'); for (const s of MINSTERS.slice(0, 3)) m.door(s, 'gate', false, 0); m.gutters(true); m.saltLeft(LEFT[id], 0); m.ctx.convoy.skiff?.hide?.();
};
/** A beat has been reached on foot: a little less of the town is standing. (The light of the rooms is the renderer's business.) */ export const further = (m, id, seconds = 20) => { m.saltLeft(LEFT[id], seconds); /* Cover that melts leaves the player in the open against people on two sides, so not quite as many of them fire at the same moment as elsewhere. Story has small waves as it is, and the Crown looks after its own. */ if (m.ctx.enemies) m.ctx.enemies.ease = /^crown|disclaim/.test(id) ? 0 : [0, 0.5, 0.3][m.spawns.level]; };

/** A kit within reach of whoever starts a fight again, and of everybody on normal and hard: there it is mostly the robots that do the killing. */ export const aid = (m, how, hall, ...at) => { if (how.respawn || m.spawns.level > 0) supplies(m, hall, [['health', ...at]]); };

// ── who stands where, and what the water would do about it
const _q = new Vector3(), _w = new Vector3(), HEAVY = /bulwark|mason/;
const defs = (m, hall) => m.ctx.convoy.get(hall).def, M = (m) => m.ctx.physics.melt, slabAt = (m, hall, ids, l) => Math.abs(l.y - KD) < 0.5 && ids.some((id) => { const s = M(m).stone(hall, id); if (s?.kind !== 'slab' || s.stage === 'gone') return false; const b = s.def.box; return l.x > b[0] && l.x < b[3] && l.z > b[2] && l.z < b[5]; });
/** Is this stone gone? One that is not in the plan never stood in the way. */ export const melted = (m, hall, id) => { const s = M(m).stone(hall, id); return !s || s.stage === 'gone'; };
/** Would this spout come to the player where they stand: the stream itself, the floor under them, or what hangs over them? */
export const strikesMe = (m, hall, id) => { const l = m.local(hall, _q), D = defs(m, hall), g = D.spouts.find((s) => s.id === id), R = M(m).reach(hall, id, { stones: [], loads: [] }), in_ = ([x, z, r], pad) => Math.hypot(l.x - x, l.z - z) < r + pad; return l.y > KD - 1 && (in_(g.ring, 0.5) || slabAt(m, hall, R.stones, l) || R.loads.some((n) => in_(D.loads.find((q) => q.id === n).ring, 0.7))); };
/** The feet of a robot in the world. The stand-ins have their middle there. */ const feet = (e, out) => { if (e.pos) return e.platform.toWorld(e.pos, out); e.root.getWorldPosition(out); out.y -= 0.9; return out; };
/** What a run of this spout is worth against these robots (local feet), and by what most of it: 'floor', 'load', 'wet' or 'cover'. */
const worth = (m, hall, id, mine) => {
  const D = defs(m, hall), g = D.spouts.find((s) => s.id === id), R = M(m).reach(hall, id, { stones: [], loads: [] }), rings = R.loads.map((n) => D.loads.find((q) => q.id === n).ring), cover = R.stones.map((n) => D.stones.find((s) => s.id === n)).filter((s) => s && (s.kind === 'tomb' || s.kind === 'pier')), by = { floor: 0, load: 0, wet: 0, cover: 0 };
  for (const [e, l] of mine) { if (slabAt(m, hall, R.stones, l)) by.floor += 2; else if (rings.some(([x, z, r]) => Math.hypot(l.x - x, l.z - z) < r)) by.load += 3; else if (Math.hypot(l.x - g.ring[0], l.z - g.ring[1]) < g.ring[2] - 0.2) by.wet += e.type === 'mason' ? 2.5 : e.type === 'verger' ? 1.5 : HEAVY.test(e.type) ? 0.5 : 1; else if (cover.some(({ box: b }) => l.x > b[0] - 1.6 && l.x < b[3] + 1.6 && l.z > b[2] - 1.6 && l.z < b[5] + 1.6)) by.cover += 0.7; }
  let k = 0, what = 'wet', top = 0; for (const [n, v] of Object.entries(by)) { k += v; if (v > top) { top = v; what = n; } } return { k, what };
};

// ── plates. kind: 'spout' (round, for a gutter) or 'awning' (square, on a roller)
const NAME = { spout: 'Spout', awning: 'Awning' };
const entry = (m, hall, kind, id) => (kind === 'spout' ? m.spout(hall, id) : m.awning(hall, id)), plateDef = (m, hall, kind, id) => (kind === 'spout' ? defs(m, hall).spouts : defs(m, hall).awnings).find((d) => d.id === id);
/** Can the player trip this plate now without paying for it? */ export const ripe = (m, hall, kind, id) => { const e = entry(m, hall, kind, id); return kind === 'spout' ? e?.state === 'ready' && !e.locked && !strikesMe(m, hall, id) : e?.state === 'in'; };
/** The one to shoot at from here: in sight, near enough and facing the player, else the nearest: {name, pos, ry, seen}. */
export const plateOf = (m, hall, kind, id) => {
  const P = m.ctx.convoy.get(hall), l = m.local(hall).clone(), eye = m.ctx.player.eyePos; let best = null, bs = Infinity;
  for (const name of plateDef(m, hall, kind, id).panels) { const k = P.marker(name), x = -Math.sin(k.ry), z = -Math.cos(k.ry), d = k.pos.distanceTo(l), front = (l.x - k.pos.x) * x + (l.z - k.pos.z) * z > Math.max(0.3, d * 0.15) /* not from the side, where one sees only its edge */, seen = front && d < 36 && m.ctx.physics.clearLine(eye, P.toWorld(_w.set(k.pos.x + x * 0.12, k.pos.y, k.pos.z + z * 0.12), _w)), s = d + (seen ? 0 : 40); if (s < bs) { bs = s; best = { name, pos: k.pos, ry: k.ry, seen }; } } return best;
};
export const inSight = (m, hall, kind, id) => plateOf(m, hall, kind, id).seen;
/** Objective: a plate. `goal.spout` or `goal.awning` says which. */
export const aimPlate = (m, hall, kind, id, text) => { m.aim(text, [hall, plateOf(m, hall, kind, id).pos.toArray()], { kind: 'mark', label: NAME[kind], [kind]: id }); m.hints.offer(kind, { seconds: 9 }); };
export const noPlate = (m) => { m.hints.drop('spout'); m.hints.drop('awning'); };

const TEXT = { floor: 'Take the floor from under them', load: 'Bring it down on them', wet: 'Let them have the water', cover: 'Wash their cover away' };
/** The spout that would do most for the player now, and that can be shot from here: {id, what}, or null. */
const chance = (m, hall, tags, skip = []) => {
  const P = m.ctx.convoy.get(hall), mine = (m.ctx.enemies.alive ?? []).filter((e) => tags.includes(e.tag) && e.platform === P && e.root && !/wasp|mender/.test(e.type)).map((e) => [e, P.toLocal(feet(e, _w), new Vector3())]); if (!mine.length) return null; const l = m.local(hall).clone(); let best = null, bs = 0;
  for (const g of P.def.spouts) { if (skip.includes(g.id) || g.way || m.spout(hall, g.id)?.state !== 'ready') continue; const { k, what } = worth(m, hall, g.id, mine); if (k < 0.7 || !ripe(m, hall, 'spout', g.id)) continue; const p = plateOf(m, hall, 'spout', g.id), s = k * 10 - p.pos.distanceTo(l) * 0.1; if (p.seen && s > bs) { bs = s; best = { id: g.id, what }; } } return best;
};
/** Objective: a fight. While a spout would do something for the player the marker sits on its plate, otherwise there is only the text (or `to`, where the fight is to be had). Runs until it is cancelled. */
export function* rainGuide(m, hall, text, tags, { skip = [], say = {}, to = null } = {}) { const plain = () => m.aim(text, to && [hall, to]); plain(); for (;;) { const c = chance(m, hall, tags, skip); if (c) { aimPlate(m, hall, 'spout', c.id, say[c.what] ?? TEXT[c.what]); if (c.what === 'load') m.hints.offer('load', { seconds: 6 }); const end = m.now + 1.2; yield () => !ripe(m, hall, 'spout', c.id) || (m.now > end && chance(m, hall, tags, skip)?.id !== c.id); plain(); yield 1; } yield 0.25; } }

// ── down there, and back there
/** The granite stairs out of the crypt (or the drain) whose head is nearest: [x, y, z]. */
export const stairs = (m, hall, of = () => true) => { const D = defs(m, hall), l = m.local(hall), list = ((D.crypt ?? D.drain)?.stairs ?? []).filter(of); const b = list.slice().sort((p, q) => Math.hypot(p[0] - l.x, p[1] - l.z) - Math.hypot(q[0] - l.x, q[1] - l.z))[0]; return b && [b[0], KD, b[1]]; };
/** For keep(): whoever has fallen through the floor is shown the stairs. of([x, z]): which of them will do; those on the wrong side of the drain would only lead back into it. */
export const below = (m, hall, of) => { const down = () => here(m, hall) && m.local(hall).y < KD - 1.2 && !!stairs(m, hall, of); return { is: () => down() && m.ctx.player.body.grounded, back: function* () { let last = ''; while (down() || (here(m, hall) && !m.ctx.player.body.grounded)) { const s = stairs(m, hall, of), k = `${s}`; if (k !== last) { last = k; noPlate(m); m.aim('Take the stairs back up', [hall, s]); } yield 0.4; } } }; };
/** Somebody has gone back into the section they came from: its gate is open for them for as long as that lasts, and the marker is on the other side of it. */
const strayed = (m, hall) => { const out = () => !lost(m) && m.ctx.player.alive && m.ctx.player.body.grounded && !here(m, hall); return { is: out, back: function* () { const from = MINSTERS.find((id) => here(m, id)); if (from) m.door(from, 'gate', true, 0.8); m.aim('Go back to the fight', [hall, `cp_${hall}`]); yield () => here(m, hall) && m.local(hall).z < defs(m, hall).size[2] / 2 - 2.6; if (from) m.door(from, 'gate', false, 1.2); } }; };
/** Both of these, whichever it is. */ const either = (...l) => { const on = l.filter(Boolean); return { is: () => on.some((a) => a.is()), back: () => (on.find((a) => a.is()) ?? on[0]).back() }; };
/** For the ways and the gates: down in the crypt, or gone back. */ export const astray = (m, hall, of) => either(below(m, hall, of), strayed(m, hall));
/** A fight with that marker, until `done()`. */
export function* fight(m, hall, text, tags, done, o = {}) { /* o.of: see below() */ yield* keep(m, astray(m, hall, o.of), done, () => rainGuide(m, hall, text, tags, o)); noPlate(m); m.aim(''); }
/** On foot to a place, until `over()`. */ export function* walk(m, hall, text, to, over) { yield* keep(m, astray(m, hall), over, function* () { m.aim(text, [hall, to]); yield () => false; }); }

/** The next thing to do about a plate: 'aside' (the water would come to the player), 'wait' (it runs, or fills), 'near' (it cannot be seen from here) or 'shoot'. */
const next = (m, hall, kind, id, from) => { const e = entry(m, hall, kind, id); if (kind === 'spout' ? e?.state !== 'ready' || e.locked : e?.state !== 'in') return 'wait'; if (kind === 'spout' && strikesMe(m, hall, id)) return 'aside'; return !from || inSight(m, hall, kind, id) ? 'shoot' : 'near'; };
const show = (m, hall, kind, id, w, { shoot, idle = entry(m, hall, kind, id)?.state === 'spent' ? 'Wait for the gutter to fill' : 'Let it run', up = shoot }, from) => { if (w === 'shoot') return aimPlate(m, hall, kind, id, shoot); noPlate(m); m.aim(w === 'aside' ? 'Get out from under the spout' : w === 'wait' ? idle : up, from && [hall, from]); };
/** The first shot at a crew that has noticed nothing: until the water has run, they are gone, or it has taken too long. Then whoever is left wakes up. settle: seconds from the water to the end of what it does. */
export function* gift(m, hall, id, tag, text, { wait = 60, over = () => false, from = null, settle = MELT.warn + 2.4 } = {}) {
  const gone = m.cleared(tag); let ran = false; const off = m.ctx.events.on('spout:run', (p) => { if (p.on && p.platform === hall && p.spout === id) ran = true; });
  try { yield* m.race({ gone, over, ran: () => ran, guide: (function* () { for (;;) { const w = next(m, hall, 'spout', id, from); show(m, hall, 'spout', id, w, { shoot: text }, from); yield w === 'aside' ? 0.8 : 0.35; } })(), wait }); if (ran) yield* m.until(gone, settle); } finally { off(); }
  noPlate(m); if (!gone()) { m.spawns.rouse(tag); m._try(() => m.ctx.enemies.alert?.(), 'alert'); }
}
/**
 * Objective: through a wall of salt that has a spout over it. The marker sits on the plate, on the place where one sees it, or, once the wall is gone (whoever has washed it away, and whenever), on the far side. texts: {shoot, up, go}; from: where the plate is seen; to: where one is then; over(): one is through.
 */
export function* open(m, hall, { spout, stone, from, to, texts, over }) { yield* keep(m, astray(m, hall), over, function* () { for (;;) { const what = () => (melted(m, hall, stone) ? 'go' : next(m, hall, 'spout', spout, from)), w = what(); if (w === 'go') { noPlate(m); m.aim(texts.go, [hall, to]); } else show(m, hall, 'spout', spout, w, texts, from); const run = m.spout(hall, spout)?.state; yield 0.3; yield () => what() !== w || (w === 'wait' && m.spout(hall, spout)?.state !== run); } }); noPlate(m); }
/** Keep a stone as it is until a script has need of it: the rain does not wait for lessons. A stream still takes it. Ends with the script that starts it, or with the returned handle. */
export const spare = (m, hall, ids, stage = 'whole') => m.go(function* () { for (const id of ids) m.stoneTo(hall, id, stage); for (;;) { yield 3; for (const id of ids) { const s = M(m).stone(hall, id); if (s?.stage === stage && m.stone(hall, id)?.wet !== 'stream') m.stoneTo(hall, id, stage); } } }, 'spared stones');
