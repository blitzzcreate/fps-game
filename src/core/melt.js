// Salt and water (part eleven, section 23 of docs/ARCHITECTURE.md): which stones still stand and in what stage, where it is wet, and what a spout would take. ctx.physics.melt.
//   - `Melt` holds every stone, spout and awning of the sections on stage (from `stones`, `spouts`, `awnings` in layout.js) and what state they are in. It works nothing: whoever runs the rain (src/convoy/rain/, src/stubs/melt.js) writes with set(), stream(), out() and sky() from convoy.onTick(), before the player moves; everybody else reads.
//   - A stage is a box: stageBox(). Setting one moves the collider of that stone (or switches it off) and nothing else, so it costs next to nothing, but the art, the sound and the robots have more to do: at most PER_TICK stones change in a tick, the rest wait their turn.
//   - reach() says what a spout would take as things stand now, so the frame, the marker beside the reticle, the robots and the water itself all go by one answer.
//   - addMelt() is what the player does with it. Shared by the real player and its stand-in.
import { Vector3 } from 'three'; import { KD, MELT } from '../world/layout.js';
const _l = new Vector3(), _c = new Vector3();
export const STAGES = ['whole', 'worn', 'thin', 'gone'];
/** How many stones may change stage in one tick. */ export const PER_TICK = 6;
/** Of a ring, so much at the edge does nothing to a stone: a stone has to stand in the water, not beside it. */ const EDGE = 0.25;

/** The box [x0, y0, z0, x1, y1, z1] of a stone (as in layout.js) in a stage. It gets thinner, not lower, by a share of its smaller half width; one that shuts something keeps its length, and a slab its whole top, so that nobody slips past or through before it is gone. */
export function stageBox({ box: [x0, y0, z0, x1, y1, z1], kind }, stage) {
  if (kind === 'slab' || !MELT.inset[stage]) return [x0, y0, z0, x1, y1, z1]; const hx = (x1 - x0) / 2, hz = (z1 - z0) / 2, d = Math.min(hx, hz) * MELT.inset[stage], long = kind === 'wall' || kind === 'screen', dx = long && hx > hz ? 0 : d, dz = long && hz >= hx ? 0 : d; return [x0 + dx, y0, z0 + dz, x1 - dx, y1, z1 - dz];
}
/** Does the water of a ring [x, z, r] fall on a box as in `stones`? */
export function touches([x, z, r], [x0, , z0, x1, , z1]) { const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1), k = r - EDGE; return dx * dx + dz * dz < k * k; }
const inside = (b, x, z) => x > b[0] && x < b[2] && z > b[1] && z < b[3];

export class Melt {
  constructor(physics) { this.physics = physics; /** [{P, stones, slabs, spouts, awnings, roofless}]. */ this.sections = []; /** Whatever moves and keeps the wet off: {x, y, z, r} in the world, y its underside, `on`. Whoever carries it adds it, moves it and takes it out again. */ this.covers = new Set(); this._queue = []; this._left = PER_TICK; this._on = new Set(); }
  /** Called by addPlatform for every platform whose def has `stones`. Its records: stone {stone (id), platform, def, kind, stage, by, collider, next}, spout {spout (id), platform, def, on, by, runs}, awning {awning (id), platform, def, out, by, collider}. */
  section(P) {
    const stones = P.def.stones.map((d) => ({ stone: d.id, platform: P, def: d, kind: d.kind, stage: 'whole', by: null, collider: P.collider(`stone_${d.id}`) ?? null, next: null, nextBy: null })), S = { P, stones, slabs: stones.filter((s) => s.kind === 'slab'), spouts: P.def.spouts.map((d) => ({ spout: d.id, platform: P, def: d, on: false, by: null, /** Counted up each time it starts: what it does once a run asks this. */ runs: 0 })), awnings: P.def.awnings.map((d) => ({ awning: d.id, platform: P, def: d, out: false, by: null, collider: P.collider(`awning_${d.id}`) ?? null })), roofless: false }; this.sections.push(S); this._still(S); return S;
  }
  /** Is there any salt on stage? On trains 1 to 10 nothing below this line ever runs. */
  get any() { for (let i = 0; i < this.sections.length; i++) if (this.sections[i].P.enabled) return true; return false; }
  _sec(id) { for (const S of this.sections) if (S.P.id === id) return S; return null; }
  _here(p) { for (let i = 0; i < this.sections.length; i++) { const S = this.sections[i], P = S.P; if (!P.enabled) continue; P.toLocal(p, _l); if (Math.abs(_l.x) <= P.size[0] / 2 && Math.abs(_l.z) <= P.size[2] / 2) return S; } return null; }
  stone(platformId, id) { return this._sec(platformId)?.stones.find((s) => s.stone === id) ?? null; }
  spout(platformId, id) { return this._sec(platformId)?.spouts.find((s) => s.spout === id) ?? null; }
  awning(platformId, id) { return this._sec(platformId)?.awnings.find((a) => a.awning === id) ?? null; }

  // ── the owner's
  /** What a stone is from now on: 'whole' | 'worn' | 'thin' | 'gone'. True if it is so already when this returns, false if it has to wait for the next tick because too many have changed in this one (it is not forgotten; a later word replaces it). */
  set(rec, stage, by = null) {
    if (stage === rec.stage) { rec.next = null; return true; } if (this._left <= 0) { if (rec.next === null) this._queue.push(rec); rec.next = stage; rec.nextBy = by; return false; } this._left--; this._put(rec, stage, by); return true;
  }
  _put(rec, stage, by) {
    const from = rec.stage; rec.stage = stage; rec.by = by; rec.next = null; const c = rec.collider; if (c) { const [x0, y0, z0, x1, y1, z1] = stageBox(rec.def, stage); c.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); c.half.set((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2); c.enabled = stage !== 'gone'; c.refresh(); } for (const fn of this._on) fn(rec, from);
  }
  /** A new tick: called by the convoy before its onTick functions. */
  tick() { this._left = PER_TICK; const Q = this._queue; while (Q.length && this._left > 0) { const r = Q.shift(); if (r.next === null) continue; if (r.next !== r.stage) { this._left--; this._put(r, r.next, r.nextBy); } r.next = null; } }
  /** Is it wetted right now? Then it sounds and splashes like slush. */
  soak(rec, on) { if (rec.collider) rec.collider.surface = on ? 'saltwet' : 'saltstone'; }
  stream(rec, on, by = null) { if (on && !rec.on) rec.runs++; rec.on = !!on; rec.by = by; }
  out(rec, on, by = null) { rec.out = !!on; rec.by = by; if (rec.collider) rec.collider.enabled = rec.out; }
  /** The roof of a section is off: it rains everywhere. */
  sky(platformId, off = true) { const S = this._sec(platformId); if (S) S.roofless = !!off; }
  /** Everything as the layout has it, at once and whatever the tick has left (a reset, a change of train). onChange() hears of every stone that was not. */
  still(platformId = null) { for (const S of this.sections) if (!platformId || S.P.id === platformId) this._still(S); }
  _still(S) { for (const s of S.stones) { this._lay(s); } for (const s of S.spouts) this.stream(s, false); for (const a of S.awnings) this.out(a, false); S.roofless = false; }
  _lay(s) { const rest = s.def.rest ?? 'whole'; s.next = null; this.soak(s, false); if (s.stage !== rest) this._put(s, rest, null); }
  /** Lay the stones of one section (or all) again, and leave the water as it is. */
  relay(platformId = null) { for (const S of this.sections) if (!platformId || S.P.id === platformId) for (const s of S.stones) this._lay(s); }
  /** fn(record, stage before) after every change of stage. Returns a function that ends it. */
  onChange(fn) { this._on.add(fn); return () => this._on.delete(fn); }

  // ── everybody's
  /** The slab a body with its feet at p (world) stands on, or null: {stone (id), stage, platform (id), rec}. Without `out` the answer is overwritten by the next one. */
  at(p, out = _at) { const S = this._here(p); if (!S || !S.slabs.length) return null; for (let i = 0; i < S.slabs.length; i++) { const s = S.slabs[i], b = s.def.box; if (s.stage === 'gone' || Math.abs(_l.y - b[4]) > 0.15 || _l.x < b[0] || _l.x > b[3] || _l.z < b[2] || _l.z > b[5]) continue; out.stone = s.stone; out.stage = s.stage; out.platform = S.P.id; out.rec = s; return out; } return null; }
  /** Is there a floor (the main one) at this point of a section now? Ribs and granite always, slabs until they are gone, never over a stair or an open drain. */
  holds(platformId, x, z) { const S = this._sec(platformId); return S ? this._holds(S, x, z) : false; }
  _holds(S, x, z) { for (let i = 0; i < S.slabs.length; i++) { const s = S.slabs[i], b = s.def.box; if (x >= b[0] && x <= b[3] && z >= b[2] && z <= b[5]) return s.stage !== 'gone'; } const R = S.P.def.pits; for (let i = 0; i < R.length; i++) if (inside(R[i], x, z)) return ribbed(S.P, x, z); return Math.abs(x) <= S.P.size[0] / 2 && Math.abs(z) <= S.P.size[2] / 2; }
  /** Is there cloth over a point of the section, and under `top`? Awnings that are out, and whatever is carried about. */
  _cloth(S, x, y, z, top) { for (let i = 0; i < S.awnings.length; i++) { const a = S.awnings[i]; if (a.out && a.def.y > y && a.def.y < top && inside(a.def.box, x, z)) return true; } if (this.covers.size) { S.P.toWorld(_c.set(x, y, z), _c); for (const c of this.covers) if (c.on !== false && c.y > _c.y && c.y < top + S.P.position.y && (c.x - _c.x) ** 2 + (c.z - _c.z) ** 2 < c.r * c.r) return true; } return false; }
  _under(S, y) { return y < KD - 0.8 && S.P.def.pits.length > 0; }
  /** How wet is it at a point (world)? 0 | 'rain' | 'stream'. Under a floor that still holds, under cloth and, for rain, under a roof it is dry. */
  wet(p) {
    const S = this._here(p); if (!S) return 0; const { x, y, z } = _l; if (this._under(S, y) && this._holds(S, x, z)) return 0; const s = this._falls(S, x, y, z); if (s) return 'stream'; return this._rains(S, x, y, z) ? 'rain' : 0;
  }
  _rains(S, x, y, z) { if (!S.roofless) { const R = S.P.def.roofs; for (let i = 0; i < R.length; i++) { const r = R[i]; if (y >= r.y || !inside(r.box, x, z)) continue; let open = false; for (const h of r.holes) if (inside(h, x, z)) { open = true; break; } if (!open) return false; } } return !this._cloth(S, x, y, z, 1e3); }
  _falls(S, x, y, z) { for (let i = 0; i < S.spouts.length; i++) { const s = S.spouts[i]; if (!s.on) continue; const [a, b, r] = s.def.ring; if ((x - a) ** 2 + (z - b) ** 2 >= r * r || y > s.def.at[1] || this._cloth(S, x, y, z, s.def.at[1])) continue; return s; } return null; }
  /** The spout whose stream a point (world) stands in, as its record, or null. */
  streamAt(p) { const S = this._here(p); if (!S) return null; const { x, y, z } = _l; return this._under(S, y) && this._holds(S, x, z) ? null : this._falls(S, x, y, z); }
  /** Does rain fall on this stone now: in the open, no cloth over the middle of it? */
  rained(rec) { const S = this._sec(rec.platform.id), b = rec.def.box; return (rec.def.open || S.roofless) && this._rains(S, (b[0] + b[3]) / 2, b[4], (b[2] + b[5]) / 2); }
  /** Would this spout wet that stone now? In its ring, and no cloth over the part of it that is nearest to the middle of the water. */
  hits(spout, rec) { const { ring, at } = spout.def, b = rec.def.box; if (rec.stage === 'gone' || b[1] > at[1] || !touches(ring, b)) return false; const x = Math.max(b[0] + 0.05, Math.min(b[3] - 0.05, ring[0])), z = Math.max(b[2] + 0.05, Math.min(b[5] - 0.05, ring[1])); return !this._cloth(this._sec(rec.platform.id), x, b[4], z, at[1]); }
  /** What this spout would take in a full run, as things stand now: {stones: [ids], loads: [ids]}. Fills and returns `out`. */
  reach(platformId, spoutId, out = { stones: [], loads: [] }) { out.stones.length = out.loads.length = 0; const S = this._sec(platformId), s = S?.spouts.find((q) => q.spout === spoutId); if (!s) return out; for (let i = 0; i < S.stones.length; i++) { const r = S.stones[i]; if (!this.hits(s, r)) continue; out.stones.push(r.stone); if (r.def.hold) out.loads.push(r.def.hold); } return out; }
}
const ribbed = (P, x, z) => { const R = (P._ribs ??= P.colliders.filter((c) => c.kind === 'rib').map((c) => c.aabb)); for (let i = 0; i < R.length; i++) if (x >= R[i].min.x && x <= R[i].max.x && z >= R[i].min.z && z <= R[i].max.z) return true; return false; };
const _at = { stone: null, stage: null, platform: null, rec: null };

/**
 * Gives a player p: `wet` (0 | 'rain' | 'stream'), `inCrypt` (under the floor of a section that has a crypt), meltTick(dt) (once a tick, before they move) and meltDrop() (a teleport, a mount, a reset).
 * A stream throws whoever is in it out of its ring, away from the middle, and costs MELT.dunk once a run. shove(v): the player module's own way of being pushed. hurt(amount, info): its own damage(); if it says 0 (a dash) the dunk is still to come. info: {type: 'spout', weapon: 'spout', by, on: spout id}.
 * Emits `player:wet {state, pos}` and `player:crypt {on, pos}` when they change.
 */
export function addMelt(ctx, p, { hurt = (a, i) => p.damage(a, i), shove = (v) => p.knockback(v) } = {}) {
  const M = ctx.physics.melt, emit = (n, e) => ctx.events.emit(n, e), v = new Vector3(); let dunked = null, run = -1, again = 0; p.wet = 0; p.inCrypt = false;
  const say = (state) => { if (state === p.wet) return; p.wet = state; emit('player:wet', { state, pos: p.body.pos.clone() }); }, crypt = (on) => { if (on === p.inCrypt) return; p.inCrypt = on; emit('player:crypt', { on, pos: p.body.pos.clone() }); };
  p.meltDrop = () => { again = 0; say(0); crypt(false); };
  p.meltTick = (dt) => {
    if (!M.any) { if (p.wet !== 0 || p.inCrypt) p.meltDrop(); return; } const pos = p.body.pos, S = M._here(pos); crypt(!!S && !!S.P.def.crypt && _l.y < KD - 1.2); const s = M.streamAt(pos); say(s ? 'stream' : M.wet(pos)); again -= dt;
    if (!s || !p.alive || p.mounted || ctx.game.cinematic || ctx.game.state !== 'playing') return; const [x, z] = s.def.ring; S.P.toLocal(pos, _l); v.set(_l.x - x, 0, _l.z - z); if (v.lengthSq() < 0.01) v.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); v.normalize(); S.P.dirToWorld(v, v); const out = p.body.vel.x * v.x + p.body.vel.z * v.z;
    if (again <= 0 && out < MELT.shove) { again = 0.15; const d = v.clone().multiplyScalar(MELT.shove - out); shove(d); }
    if (dunked === s && run === s.runs) return; const got = hurt(MELT.dunk, { amount: MELT.dunk, type: 'spout', weapon: 'spout', by: s.by, on: s.spout, platform: S.P.id, team: 'neutral', source: 'spout', point: pos.clone(), dir: v.clone(), zone: 'body' }); if (got !== 0) { dunked = s; run = s.runs; }
  };
  return p;
}
