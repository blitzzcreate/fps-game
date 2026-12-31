// The display on the Lodestar (train 12): the word beside the health (on the plating, in the lane, about to be let go), the warning over the crosshair with the way out, and the hints that belong to the place.
import { Vector3 } from 'three'; import { MAGNET } from '../world/layout.js'; import { el, setText, svg, toggle } from './dom.js'; import { turnTo } from './geometry.js'; import { isBrass } from './coilsign.js'; import { shipAt } from './lodestarplan.js';
const _p = new Vector3(), _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _w = new Vector3(), on = (ctx) => ctx.convoy.train === 12;

// ── what comes at the player
const UP = new Vector3(0, 1, 0), middle = (p, out) => p.target?.aimPoint?.(out) ?? out.copy(p.body.pos).addScaledVector(p.up ?? UP, 0.9);
/** The section the player is in, or stands on. */ const deck = (ctx) => { const P = ctx.player.plate?.platform; return P?.def?.coils ? P : ctx.convoy.get(shipAt(ctx) ?? '') ?? null; };
/** Steel that is on its way to where the player stands or about to come down there: {what: 'lane' | 'heap', t (seconds, 0: now), away: the shortest way out of it, a direction in the world}, the soonest, or null. From convoyArt.danger(). */
export function steelAhead(ctx, out = { away: new Vector3() }) {
  const P = on(ctx) ? deck(ctx) : null; if (!P) return null; const p = ctx.player, l = P.toLocal(middle(p, _p), _p); out.what = null; out.t = Infinity;
  for (const d of ctx.convoyArt.danger?.(P.id) ?? []) {
    if (d.kind !== 'lane' && d.kind !== 'heap') continue; const t = Math.max(0, d.t ?? 0); if (t >= out.t) continue;
    if (d.kind === 'lane') { if (d.line) { _a.set(d.line[0], d.line[1], d.line[2]); _b.set(d.line[3], d.line[4], d.line[5]).sub(_a); const k = Math.max(0, Math.min(1, _c.subVectors(l, _a).dot(_b) / (_b.lengthSq() || 1))); _c.copy(_a).addScaledVector(_b, k); if (_c.distanceTo(l) > (d.r ?? 1) + 0.25) continue; _w.subVectors(l, _c); _w.addScaledVector(_b, -_w.dot(_b) / (_b.lengthSq() || 1)); } else { const [x0, z0, x1, z1] = d.rect; if (l.x < x0 || l.x > x1 || l.z < z0 || l.z > z1) continue; const m = [[x0 - l.x, 0], [x1 - l.x, 0], [0, z0 - l.z], [0, z1 - l.z]].sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0]; _w.set(m[0], 0, m[1]); _b.set(m[1], 0, m[0]); } }
    else { const [x, z, r] = d.ring, c = ctx.physics.magnet.coil(P.id, d.coil ?? d.id), f = c?.def.foot[1]; if ((l.x - x) ** 2 + (l.z - z) ** 2 > (r + 0.25) ** 2 || (f !== undefined && (l.y < f - 0.5 || l.y > c.def.at[1] + 1))) continue; _w.set(l.x - x, 0, l.z - z); _b.set(0, 0, 0); }
    /* along what they stand on: up a wall is as good as left */ out.what = d.kind; out.t = t; const a = P.dirToWorld(_w, out.away), up = p.up ?? UP; a.addScaledVector(up, -a.dot(up)); if (a.lengthSq() < 0.01) { P.dirToWorld(_b, _b); a.crossVectors(_b, up); if (a.lengthSq() < 0.01) a.copy(p.forward).negate().addScaledVector(up, p.forward.dot(up)); } a.normalize();
  } return out.what ? out : null;
}
/** Seconds until the plate the player stands on lets go: Infinity if they are on none, or it has time yet. */
export function lettingGo(ctx) { const q = on(ctx) ? ctx.player.plate : null; if (!q) return Infinity; for (const d of ctx.convoyArt.danger?.(q.platform.id) ?? []) if (d.kind === 'plating' && d.id === q.plating) return Math.max(0, d.t ?? 0); return Infinity; }

const WORD = { lane: 'In the lane', going: 'Letting go', plate: 'On the plating', '': '' }, KINDS = ['lane', 'going', 'plate'];
export class MagWord {
  /** root: the block with the health in it. A crate on its way, or boots on a wall. */
  constructor(ctx, root) { this.ctx = ctx; this.word = el('b'); this.el = el('div.magg.none', svg('svg', { viewBox: '0 0 32 28', 'aria-hidden': 'true' }, svg('path.fly', { d: 'M15 6H29V20H15ZM15 6L29 20M29 6L15 20M2 8H11M5 13H11M2 18H11' }), svg('path.boots', { d: 'M4 1V27M4 7H12V4H19V11H4M4 21H12V18H19V25H4M23 8H30M23 22H30' })), this.word); root.append(this.el); /** The Lift says which plate it is about to switch off (its own word, before the coil's). */ this.cut = null; ctx.events.on('lift:plating', ({ stage, plating, time }) => { this.cut = /warn|telegraph/.test(`${stage}`) ? { id: plating, until: ctx.time.now + (time ?? 1) + 0.2 } : null; }); ctx.events.on('reset', () => this.clear()); this.clear(); }
  clear() { this.state = ''; this.cut = null; this._paint(); }
  _paint() { toggle(this.el, 'none', !this.state); for (const s of KINDS) toggle(this.el, s, this.state === s); setText(this.word, WORD[this.state]); }
  /** S: from steelAhead(). */
  update(S) { const { ctx } = this, p = ctx.player, q = on(ctx) && p.alive ? p.plate : null, s = !on(ctx) || !p.alive ? '' : S?.what === 'lane' ? 'lane' : !q ? '' : lettingGo(ctx) < Infinity || (this.cut?.id === q.plating && ctx.time.now < this.cut.until) ? 'going' : 'plate'; if (s !== this.state) { this.state = s; this._paint(); } }
}
const SAY = { lane: 'OUT OF THE LANE', heap: 'IT IS COMING DOWN' };
/** Over the crosshair: steel is about to come through where the player stands or down on it, with an arrow to where it does not. */
export class MagWarning {
  constructor(ctx, ret) { this.ctx = ctx; this.arrow = svg('path.w', { d: 'M0 -176L30 -138H12V-116H-12V-138H-30Z' }); this.text = svg('text', { y: -196 }); this.el = svg('g.roofwarn.magwarn', { style: 'display:none' }, svg('rect.plate', { x: -124, y: -222, width: 248, height: 36 }), this.arrow, this.text); ret.append(this.el); this.found = { away: new Vector3() }; this.clear(); }
  clear() { this.what = ''; /** From steelAhead(), or null. */ this.at = null; this.el.style.display = 'none'; }
  update() {
    const { ctx } = this, p = ctx.player, live = on(ctx) && p.alive && !p.mounted && ctx.game.state === 'playing' && !ctx.game.cinematic; if (!live && !this.what) return; const S = (this.at = live ? steelAhead(ctx, this.found) : null), what = S?.what ?? ''; if (what !== this.what) { this.what = what; this.el.style.display = what ? '' : 'none'; if (what) setText(this.text, SAY[what]); } if (S) this.arrow.setAttribute('transform', `rotate(${((turnTo(p, S.away) * 180) / Math.PI).toFixed(1)})`);
  }
}

// ── hints
/** Shown when they matter, at most `times` times, never again once the player has done it. */
export const MAG_HINTS = {
  coil: { keys: ['LMB'], text: 'Shoot the round plate and the magnet comes on. Loose steel flies to it', times: 3 }, cut: { keys: ['LMB'], text: 'Shoot the square plate and it lets go of everything at once', times: 3 }, bend: { keys: [], text: 'Shots bend towards a magnet that is on. The thin line is where yours goes', times: 3 }, walk: { keys: [], text: 'The steel that glows is a floor for as long as its magnet is on. Walk straight at it', times: 3 },
  brasshand: { keys: [], text: 'Brass. No magnet pulls it and no shot bends round to it. Hit it straight', times: 3 }, keeper: { keys: ['G'], text: 'Its magnet eats what comes from in front. Give it a grenade, or switch on a coil behind it', times: 3 },
};
const SHOW = 6, /** What the mission may call them. */ SAME = { coil: ['coil', 'magnet'], cut: ['cut', 'cutout'], bend: ['bend'], walk: ['walk', 'plating'], brasshand: ['brasshand', 'brass'], keeper: ['keeper'] };
export class MagHints {
  /** show(hint or null, opts): draws it. busy(): the mission has a hint of its own up; those go first. */
  constructor(ctx, { show, busy }) {
    this.ctx = ctx; this.show = show; this.busy = busy; this.learned = new Set(); this.told = {}; this.current = null; this.t = this.rest = 0; const e = ctx.events; e.on('coil:warn', ({ by }) => { if (by === 'player') this.learn('coil'); }); e.on('coil:cut', ({ by }) => { if (by === 'player') this.learn('cut'); }); e.on('hit', (p) => { if (p.bent && p.team === 'player' && p.target?.team !== 'player') this.learn('bend'); }); e.on('player:plate', ({ on: v }) => { if (v) this.learn('walk'); }); e.on('enemy:keeper', ({ state }) => { if (state === 'turned' || state === 'broken') this.learn('keeper'); }); e.on('enemy:death', ({ type, enemy }) => { const t = type ?? enemy?.type; if (t === 'keeper' || t === 'brasshand') this.learn(t); }); e.on('reset', () => this.clear());
  }
  learn(id) { if (this.learned.has(id)) return; this.learned.add(id); if (this.current?.id === id) this._end(true); }
  /** The mission wants the place for one of its own. */
  yield() { if (this.current) { this.told[this.current.id]--; this.current = null; this.rest = 1; } }
  clear() { if (this.current) this._end(false); this.t = this.rest = 0; }
  _end(done) { this.current = null; this.rest = 2.5; this.show(null, { done, delay: done ? 0.35 : 0 }); }
  get _hud() { return this.ctx.ui?.hud; }
  _plate(kind) { const v = this._hud?.ret?.coil; return !!v?.at && v.at.kind === kind && v.state !== 'locked' && v.state !== 'spent' && v.dist < 34; }
  _near(type, d = 24) { const p = this.ctx.player.body.pos; for (const e of this.ctx.enemies.list ?? []) if ((e.type === type || (type === 'brasshand' && isBrass(e))) && e.alive !== false && (e.pos || e.root) && (e.pos ? (e.platform ? e.platform.toWorld(e.pos, _w) : _w.copy(e.pos)) : e.root.getWorldPosition(_w)).distanceToSquared(p) < d * d) return true; return false; }
  /** Is there live plating within a few steps? */ _wall(d = 9) { const M = this.ctx.physics.magnet, p = this.ctx.player; if (p.plate || !M?.any) return false; for (const c of M.lit) for (const q of c.plating) { if (!q.platform.enabled || Math.abs(q.normal.y) > 0.5) continue; const l = q.platform.toLocal(p.body.pos, _w), [x0, y0, z0, x1, , z1] = q.def.box; if (l.y > y0 - 1.5 && l.y < y0 + 3 && Math.hypot(l.x - Math.max(x0, Math.min(x1, l.x)), l.z - Math.max(z0, Math.min(z1, l.z))) < d) return true; } return false; }
  /** What the player could do here and now, the most urgent first. */
  *_chances() { if (this._near('keeper')) yield 'keeper'; if (this._near('brasshand')) yield 'brasshand'; if (this._wall()) yield 'walk'; if (this._plate('coil')) yield 'coil'; if (this._plate('cut')) yield 'cut'; if (this._hud?.bend?.at) yield 'bend'; }
  _known(id) { const M = this.ctx.mission.hints; return this.learned.has(id) || SAME[id].some((k) => M?.learned?.has?.(k)) || SAME[id].reduce((n, k) => n + (M?.told?.[k] ?? 0), this.told[id] ?? 0) >= MAG_HINTS[id].times; }
  _pick() { for (const id of this._chances()) if (!this._known(id)) return id; return null; }
  /** Is there no reason any more for the one that is up? A magnet runs for `MAGNET.on` seconds; what is said about one that is on goes with it. */
  _stale(id) { const M = this.ctx.physics.magnet, v = this._hud?.ret?.coil; if (id === 'walk' || id === 'bend') return !M?.any; return (id === 'coil' || id === 'cut') && v?.at?.kind === id && (v.state === 'locked' || v.state === 'spent'); }
  update(dt) {
    if (!on(this.ctx)) { if (this.current) this._end(false); return; } if (this.busy()) return; if (this.current) { const old = this._stale(this.current.id); if ((this.current.left -= dt) <= 0 || old) this._end(false); if (old) this.rest = 0.3; return; }
    if ((this.rest -= dt) > 0 || (this.t -= dt) > 0) return; this.t = 0.15; const id = this.ctx.player.alive ? this._pick() : null; if (!id) return; this.told[id] = (this.told[id] ?? 0) + 1; this.current = { id, left: Math.min(SHOW, id === 'walk' || id === 'bend' ? MAGNET.on : SHOW) }; this.show(MAG_HINTS[id]);
  }
}
