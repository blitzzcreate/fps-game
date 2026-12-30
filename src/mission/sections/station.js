// Shared bits for the scripts of part ten, the Charge: a fresh start in any section of the electric works, both kinds of plate and where a shot at them would run, a shutter or a walkway to open by a run of current, and the way from one section into the next.
// Two rules hold everywhere. The marker sits on a breaker only while the current would not come to the player. And what is worked out here about a run goes by the pans as they are now (ctx.physics.current), so it says the same as the frames on the floor.
import { Vector3 } from 'three';
import { SD, VOLT } from '../../world/layout.js';
import { at, crewIn, goThrough, here, keep, lost, supplies } from './cut.js'; import { shutUp, spread } from './icework.js';
export { at, crewIn, goThrough, here, keep, lost, SD, shutUp, spread, supplies };
/** The four sections, in the order one goes through them. */ export const WORKS10 = ['panfield', 'cellhouse', 'switchyard', 'beds'];
/** What the storm has put into the works by now, 0..1 (a dial and no countdown), and how far over the cloud has come. */
export const STORED = { panfield: 0.1, panfield_mid: 0.18, cellhouse: 0.28, cellhouse_mid: 0.36, cellhouse_big: 0.44, switchyard: 0.52, switchyard_mid: 0.58, switchyard_big: 0.66, bustunnel: 0.76, charge: 0.84, charge_2: 0.92, charge_3: 1, earth: 1 }, CLOUD = { panfield: 0.2, panfield_mid: 0.3, cellhouse: 0.4, cellhouse_mid: 0.45, cellhouse_big: 0.5, switchyard: 0.6, switchyard_mid: 0.65, switchyard_big: 0.72, bustunnel: 0.78, charge: 0.85, charge_2: 0.92, charge_3: 1, earth: 1 };
/** The sun is on the flats at first; then the cloud is over them; and in the end it rains. */ export const SKY = (id) => (/^panfield/.test(id) ? 'sultry' : /charge_3|earth/.test(id) ? 'downpour' : 'thunderhead');

/** Fresh start somewhere in the works: every pan at its rest, no bar live, every shutter down, the three gates shut. */
export const onStation = (m, id) => {
  const A = m.ctx.convoyArt; m.ctx.convoy.setTrain(10); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.weather(SKY(id), 0); m._try(() => { A.pans?.clear?.(); A.bars?.clear?.(); A.pipes?.clear?.(); A.motors?.clear?.(); }, 'current'); for (const s of WORKS10.slice(0, 3)) m.door(s, 'gate', false, 0); m.mains(true); m.stored(STORED[id], 0); m.thunder(CLOUD[id], 0); m.ctx.convoy.skiff?.hide?.();
};
/** A beat has been reached on foot: the dial and the cloud go on, slowly. */ export const further = (m, id, seconds = 20) => { m.stored(STORED[id], seconds); m.thunder(CLOUD[id], seconds); };

// ── who stands where, and where it would run
const _q = new Vector3(), _w = new Vector3(), _at = {}, _mine = {};
const defs = (m, hall) => m.ctx.convoy.get(hall).def, I = (m) => m.ctx.physics.current, inBox = ([x0, z0, x1, z1], l, pad = 0) => l.x > x0 - pad && l.x < x1 + pad && l.z > z0 - pad && l.z < z1 + pad;
/** Is there brine in this pan that carries now? */ export const soaked = (m, hall, id) => I(m).pan(hall, id)?.state === 'wet';
/** Where a shot at this breaker would run if the pans in `wet` had brine in them as well: {bars, pans} by id. */
export const runOf = (m, hall, bar, wet = []) => { const all = defs(m, hall).bars, bars = [bar], pans = []; for (let i = 0; i < bars.length; i++) for (const p of all.find((b) => b.id === bars[i]).pans) { if (pans.includes(p) || !(wet.includes(p) || soaked(m, hall, p))) continue; pans.push(p); for (const b of all) if (b.pans.includes(p) && !bars.includes(b.id)) bars.push(b.id); } return { bars, pans }; };
/** Distance in plan from a point to the low pieces of a bar. */ const offBar = (rec, l) => { let d = Infinity; for (const s of rec?.segs ?? []) { const t = s.l2 > 0 ? Math.max(0, Math.min(1, ((l.x - s.x) * s.dx + (l.z - s.z) * s.dz) / s.l2)) : 0; d = Math.min(d, Math.hypot(l.x - s.x - s.dx * t, l.z - s.z - s.dz * t)); } return d; };
/** Would this run come to the player where they stand? */
export const strikesMe = (m, hall, run) => { const q = I(m).at(m.ctx.player.body.pos, _mine); if (q && q.platform === hall && run.pans.includes(q.pan) && !q.insulated) return true; const l = m.local(hall, _q); return run.bars.some((id) => { const r = I(m).bar(hall, id); return r && l.y < r.y + VOLT.reach && l.y > r.y - 2.8 && offBar(r, l) < VOLT.reach + 0.4; }); };
/** The feet of a robot in the world. The stand-ins have their middle there. */ const feet = (e, out) => { if (e.pos) return e.platform.toWorld(e.pos, out); e.root.getWorldPosition(out); out.y -= 0.9; return out; };
/** How many of these robots would take it, by pan. A condenser with its feet whole drinks the pan dry, and then nobody in it takes anything. */
const standing = (m, hall, tags) => { const P = m.ctx.convoy.get(hall), n = new Map(); for (const e of m.ctx.enemies.alive ?? []) { if (!tags.includes(e.tag) || e.platform !== P || !e.root || /wasp|mender/.test(e.type)) continue; const q = I(m).at(feet(e, _w), _at); if (!q || q.insulated || q.lead || q.platform !== hall) continue; n.set(q.pan, (n.get(q.pan) ?? 0) + (e.type === 'condenser' ? (e.earthed ? 3 : -9) : 1)); } return n; };
const catches = (run, n) => run.pans.reduce((k, p) => k + Math.max(0, n.get(p) ?? 0), 0);

// ── plates. kind: 'breaker' (round, on a post by its bar) or 'pipe' (square, on a standpipe)
const NAME = { breaker: 'Breaker', pipe: 'Standpipe' };
const entry = (m, hall, kind, id) => (kind === 'breaker' ? m.bar(hall, id) : m.pipe(hall, id)), plateDef = (m, hall, kind, id) => (kind === 'breaker' ? defs(m, hall).bars : defs(m, hall).pipes).find((d) => d.id === id);
/** Can the player trip this plate now without paying for it? */ export const ripe = (m, hall, kind, id) => { const e = entry(m, hall, kind, id); return e?.state === 'ready' && !e.locked && (kind === 'pipe' ? !e.p?.held : !strikesMe(m, hall, runOf(m, hall, id))); };
/** The one to shoot at from here: in sight, near enough and facing the player, else the nearest: {name, pos, ry, seen}. */
export const plateOf = (m, hall, kind, id) => {
  const P = m.ctx.convoy.get(hall), l = m.local(hall).clone(), eye = m.ctx.player.eyePos, dead = entry(m, hall, kind, id)?.dead; let best = null, bs = Infinity;
  for (const name of plateDef(m, hall, kind, id).panels) { const k = P.marker(name), x = -Math.sin(k.ry), z = -Math.cos(k.ry), d = k.pos.distanceTo(l), front = (l.x - k.pos.x) * x + (l.z - k.pos.z) * z > Math.max(0.3, d * 0.15) /* not from the side, where one sees only its edge */, off = !!dead?.has?.(name), seen = !off && front && d < 36 && m.ctx.physics.clearLine(eye, P.toWorld(_w.set(k.pos.x + x * 0.1, k.pos.y, k.pos.z + z * 0.1), _w)), s = d + (seen ? 0 : 40) + (off ? 500 : 0); if (s < bs) { bs = s; best = { name, pos: k.pos, ry: k.ry, seen }; } } return best;
};
export const inSight = (m, hall, kind, id) => plateOf(m, hall, kind, id).seen;
/** Objective: a plate. `goal.breaker` or `goal.pipe` says which. */
export const aimPlate = (m, hall, kind, id, text) => { m.aim(text, [hall, plateOf(m, hall, kind, id).pos.toArray()], { kind: 'mark', label: NAME[kind], [kind]: id }); m.hints.offer(kind === 'pipe' ? 'standpipe' : 'breaker', { seconds: 9 }); };
const drop = (m) => { m.hints.drop('breaker'); m.hints.drop('standpipe'); };

/** The plate that would do most for the player now, and that can be shot from here: a breaker whose run would take somebody, or the standpipe that has to come before it: {kind, id}, or null. */
const chance = (m, hall, tags, skip = []) => {
  const n = standing(m, hall, tags); if (!n.size) return null; const D = defs(m, hall), l = m.local(hall).clone(); let best = null, bs = 0; const put = (kind, id, k) => { if (k <= 0 || !ripe(m, hall, kind, id)) return; const p = plateOf(m, hall, kind, id), s = k * 10 - p.pos.distanceTo(l) * 0.1 - (kind === 'pipe' ? 5 : 0); if (p.seen && s > bs) { bs = s; best = { kind, id }; } };
  const up = D.bars.filter((b) => !skip.includes(b.id) && m.bar(hall, b.id)?.state === 'ready' && !m.bar(hall, b.id).locked), now = up.map((b) => catches(runOf(m, hall, b.id), n)), most = Math.max(0, ...now); up.forEach((b, i) => put('breaker', b.id, now[i]));
  for (const w of D.pipes) if (!skip.includes(w.id) && !soaked(m, hall, w.pan)) { const k = Math.max(0, ...up.map((b) => catches(runOf(m, hall, b.id, [w.pan]), n))); if (k > most) put('pipe', w.id, k); } return best;
};
/** Objective: a fight. While a plate would do something for the player the marker sits on it, otherwise there is only the text. Runs until it is cancelled. */
export function* voltGuide(m, hall, text, tags, { shock = 'Put the current through them', wet = 'Give them a drink first', skip = [] } = {}) { m.aim(text); for (;;) { const c = chance(m, hall, tags, skip); if (c) { aimPlate(m, hall, c.kind, c.id, c.kind === 'pipe' ? wet : shock); const end = m.now + 1.2; yield () => !ripe(m, hall, c.kind, c.id) || (m.now > end && chance(m, hall, tags, skip)?.id !== c.id); m.aim(text); } yield 0.2; } }
/** Somebody has gone back into the section they came from: its gate is open for them for as long as that lasts, and the marker is on the other side of it. */
const strayed = (m, hall) => { const out = () => !lost(m) && m.ctx.player.alive && m.ctx.player.body.grounded && !here(m, hall); return { is: out, back: function* () { const from = WORKS10.find((id) => here(m, id)); if (from) m.door(from, 'gate', true, 0.8); m.aim('Go back to the fight', [hall, `cp_${hall}`]); yield () => here(m, hall) && m.local(hall).z < defs(m, hall).size[2] / 2 - 2.6; if (from) m.door(from, 'gate', false, 1.2); } }; };
/** A fight with that marker, until `done()`. away: see keep(). */
export function* fight(m, hall, text, tags, done, { away = null, ...o } = {}) { const S = strayed(m, hall), both = { is: () => S.is() || !!away?.is(), back: () => (S.is() ? S.back() : away.back()) }; yield* keep(m, both, done, () => voltGuide(m, hall, text, tags, o)); drop(m); m.aim(''); }

/** The next plate on the way to a run of this breaker through all of these pans: {kind, id}, 'aside' (it would come to the player), or 'wait'. */
const next = (m, hall, bar, pans, pipes) => { const need = pans.filter((p) => !soaked(m, hall, p)); if (need.length) { const w = pipes.find((id) => need.includes(plateDef(m, hall, 'pipe', id).pan) && ripe(m, hall, 'pipe', id)); return w ? { kind: 'pipe', id: w } : 'wait'; } const b = m.bar(hall, bar); if (b?.state !== 'ready' || b.locked) return 'wait'; return strikesMe(m, hall, runOf(m, hall, bar)) ? 'aside' : { kind: 'breaker', id: bar }; };
/** The marker for that: on the plate, or where one sees it from. from: {plate id: [x, y, z]}. */
const show = (m, hall, bar, n, { shock, wet, from = {}, idle }) => { if (n === 'aside') { drop(m); m.aim('Get out of the brine first', from[bar] ? [hall, from[bar]] : null); } else if (n === 'wait') { drop(m); m.aim(idle ?? shock, from[bar] ? [hall, from[bar]] : null); /* not on into the pan that is filling */ } else { const text = n.kind === 'pipe' ? wet : shock; if (!from[n.id] || inSight(m, hall, n.kind, n.id)) aimPlate(m, hall, n.kind, n.id, text); else { drop(m); m.aim(text, [hall, from[n.id]]); } } };
/** The first shot at a crew that has noticed nothing: until the current has run through its pans, they are gone, or it has taken too long. Then whoever is left wakes up. pans: where they stand; pipes: for those of them that are dry. */
export function* gift(m, hall, { bar, pans, pipes = [] }, tag, texts, { wait = 60, over = () => false } = {}) {
  const gone = m.cleared(tag); let ran = 0; const off = m.ctx.events.on('pan:live', (p) => { if (p.on && p.platform === hall && pans.includes(p.pan) && !ran) ran = m.now; });
  try { yield* m.race({ gone, over, ran: () => ran, guide: (function* () { for (;;) { const n = next(m, hall, bar, pans, pipes); show(m, hall, bar, n, texts); yield n === 'aside' ? 0.9 : 0.3; } })(), wait }); if (ran) yield pans.length * VOLT.hop * 2 + 0.5; } finally { off(); }
  drop(m); if (!gone()) { m.spawns.rouse(tag); m._try(() => m.ctx.enemies.alert?.(), 'alert'); }
}

// ── what hangs on a bar
const running = (m, hall, id) => /open/.test(m.motor(hall, id)?.state ?? 'open');
/**
 * Objective: open something that hangs on a bar, and get through while it runs. The marker sits on the plates in turn, then on the far side for as long as it is open. bar: the breaker one can reach; pans: those between it and the motor's bar; pipes: for the dry ones of them;
 * texts: {wet, shock, go, from}; to: where one is then; over(): one is through. ready(): only from where this holds is a plate worth shooting at; before that the marker is on `near`, with the text `up`.
 */
export function* carry(m, hall, { motor, bar, pans = [], pipes = [], texts, to, over, ready = null, near = null, up = '' }) {
  const what = () => (running(m, hall, motor) ? 'go' : ready && !ready() ? 'near' : next(m, hall, bar, pans, pipes)), key = (w) => (w.id ? `${w.id} ${inSight(m, hall, w.kind, w.id)}` : w);
  const g = m.go(function* () { for (;;) { const w = what(), k = key(w); if (w === 'go') { drop(m); m.aim(texts.go, [hall, to]); } else if (w === 'near') { drop(m); m.aim(up, [hall, near]); } else show(m, hall, bar, w, texts); yield () => key(what()) !== k; yield 0.1; } }, 'current guide'); yield () => !lost(m) && over(); g.cancel(); drop(m);
}
/** For keep(): whoever has gone back through it finds it running, and the marker on the other side. line: its local z; to: where one is then, or a function that gives it. */
export const through = (m, hall, motors, line, to, text = 'Go back to the fight') => ({ is: () => here(m, hall) && m.ctx.player.body.grounded && m.local(hall).z > line, back: function* () { while (!(here(m, hall) && m.local(hall).z < line - 0.8)) { for (const id of motors) m.runMotor(hall, id, 1.5); m.aim(text, [hall, typeof to === 'function' ? to() : to]); yield 0.4; } } });
