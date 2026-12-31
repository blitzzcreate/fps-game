// Beside the crosshair while the player looks at a plate of the Lodestar (train 12). Round: the coil comes on, and what it would take is shown as small pictures: a crate for loose steel, a wall for plating that becomes a floor, a robot for whoever is steel. Square: the coil is cut, and the same pictures say what would let go. The two square plates on the gantry legs cut the Lift itself.
// A tick when somebody stands in the way of it, a cross when the player does, a bar when there is nothing to be had. The lanes, the plating and the place where a load comes down are drawn into the picture. What a coil takes comes from physics.magnet.reachOf(), the same the coils and the robots go by.
import { Vector3 } from 'three'; import { damp } from '../core/math.js'; import { setText, svg, toggle } from './dom.js'; import { aim } from './dropsign.js';
const _q = new Vector3(), _e = new Vector3(), _c = new Vector3(), _a = new Vector3(), _b = new Vector3(), HOME = 'magnethouse', /** What passes this near to the middle of somebody, besides half its own size, hits them. */ NEAR = 0.5, /** How far round its foot what a coil drops hits. */ FALL = 1.8;
const stateOf = (ctx, o) => ctx.convoyArt.coils?.get?.(o.platform, o.id) ?? o;
/** One of the plates of a coil in the world: its own node if it has one, else its marker. */
function plateAt(ctx, o, kind, i, out) { const n = (kind === 'cut' ? o.cuts : o.panels)?.[i]?.root; if (n) { n.updateWorldMatrix?.(true, false); return out.setFromMatrixPosition(n.matrixWorld); } const P = ctx.convoy.get(o.platform), m = P?.marker?.((kind === 'cut' ? o.def.cuts : o.def.panels)[i]); return m ? P.toWorld(m.pos, out) : null; }
/** {kind: 'coil' | 'cut' | 'leg', o} whose plate is in the crosshair, whether or not it would answer, or null. Not the round plate of a coil that is about to come on. out.panel: which plate; out.dist: how far off. */
export function coilPlateInSight(ctx, eye, dir, out = {}) {
  out.panel = null; out.dist = Infinity; if (ctx.convoy.train !== 12) return null; let kind = null, best = null, bs = 1; const take = (k, o, name, p) => { const s = p ? aim(ctx, eye, dir, p, bs) : Infinity; if (s < bs) { bs = s; best = o; kind = k; out.panel = name; out.dist = eye.distanceTo(p); } };
  for (const c of ctx.convoyArt.coils?.list ?? []) { if (!ctx.convoy.get(c.platform)?.enabled) continue; if (c.state !== 'warn') c.def.panels.forEach((n, i) => take('coil', c, n, plateAt(ctx, c, 'coil', i, _q))); c.def.cuts.forEach((n, i) => take('cut', c, n, plateAt(ctx, c, 'cut', i, _q))); }
  const B = ctx.lift; if (B?.active && !B.dying && B.phase === 3) for (const [i, n] of ['leg_1', 'leg_2'].entries()) { const root = B.plates?.[i]?.root; root?.updateWorldMatrix?.(true, false); take('leg', { platform: HOME, id: n }, n, root ? _q.setFromMatrixPosition(root.matrixWorld) : ctx.convoy.get(HOME).markerWorld(n, _q)); } return best ? { kind, o: best } : null;
}
/** Is somebody made of brass? No coil moves them. */ export const isBrass = (e) => !!(e.brass || e.target?.brass || e.type === 'brasshand');
/** The middle of a robot, in the world, or null. */ function middle(e, out) { const t = e.target?.aimPoint?.(out); if (t) return t; if (e.pos) { (e.platform ? e.platform.toWorld(e.pos, out) : out.copy(e.pos)).y += 0.9; return out; } return e.root?.getWorldPosition?.(out) ?? null; }
/** Metres from a point to a line between two others. */ const offLine = (p, a, b) => { const d = _b.subVectors(b, a), k = Math.max(0, Math.min(1, _c.subVectors(p, a).dot(d) / (d.lengthSq() || 1))); return _c.copy(a).addScaledVector(d, k).distanceTo(p); };
/**
 * What a coil would take as things stand now: {scrap: [{id, from, to, r}] in the frame of its section, plating: [def], pulled: robots of steel within its reach and sight}. From reachOf(); a piece that lies in a heap or is on its way back flies from there.
 */
export function takesOf(ctx, o, out = undefined) {
  const M = ctx.physics.magnet, P = ctx.convoy.get(o.platform), D = P.def, r = M.reachOf(o.platform, o.id, out), rec = M.coil(o.platform, o.id), S = ctx.convoyArt.scrap; const scrap = r.scrap.map((id, i) => { const d = D.scrap.find((q) => q.id === id), l = r.lane[i], q = S?.get?.(o.platform, id), away = q && q.state !== 'lying' && q.at?.isVector3; return { id, from: away ? q.at.toArray() : l.slice(0, 3), to: l.slice(3), r: Math.max(...(d?.size ?? [1])) / 2 }; });
  let pulled = 0; for (const e of ctx.enemies.list ?? []) { if (e.alive === false || isBrass(e) || (e.platform && e.platform !== P)) continue; const p = middle(e, _e); if (p && p.distanceTo(rec.pos) < rec.reach && ctx.physics.clearLine(p, rec.pos)) pulled++; } return { scrap, plating: r.plating.map((id) => D.plating.find((q) => q.id === id)), pulled };
}
/** What cutting it now would let go: {scrap: how many pieces it holds or has in the air, plating: how many plates, pinned: robots}. pins: Map(robot -> 'section/coil') of those that are pinned. */
export function dropsOf(ctx, o, pins = null) { const S = ctx.convoyArt.scrap?.list ?? []; let scrap = 0, pinned = 0; if (o.state !== 'on') return { scrap, plating: 0, pinned }; for (const s of S) if (s.platform === o.platform && s.coil === o.id && (s.state === 'held' || s.state === 'flying')) scrap++; for (const [e, k] of pins ?? []) if (e.alive !== false && k === `${o.platform}/${o.id}`) pinned++; return { scrap, plating: ctx.physics.magnet.reachOf(o.platform, o.id).plating.length, pinned }; }
/** Does a point (world) lie in the way of one of these pieces? */
export function inLane(P, scrap, p) { P.toLocal(p, _q); return scrap.some((s) => offLine(_q, _a.fromArray(s.from), _v.fromArray(s.to)) < s.r + NEAR); }
const _v = new Vector3(), me = (ctx) => ctx.player.target?.aimPoint?.(_e) ?? _e.copy(ctx.player.body.pos).addScaledVector(ctx.player.up ?? UP, 0.9), UP = new Vector3(0, 1, 0);
/** Would this coil do something to the Lift? 'strip' (a plate of its coat comes off), 'foot' (one of its feet stands on it), or ''. */
export function liftUnder(ctx, o) {
  const B = ctx.lift; if (!B?.active || B.dying || o.platform !== HOME || B.phase > 2) return ''; const rec = ctx.physics.magnet.coil(o.platform, o.id); if (B.phase === 1) { if (B.standin) return 'strip'; /* its underside, as it reckons itself */ const q = B.rig?.at?.('lift_home', _q) ?? (B.center ? _q.copy(B.center) : null); if (!q) return ''; q.y += 1; return q.distanceTo(rec.pos) < rec.reach ? 'strip' : ''; }
  for (let i = 1; i <= 4; i++) { const n = `foot_${i}`, q = B.rig?.at?.(n, _q), p = [].concat(B.parts ?? []).find((k) => k?.name === n); if (q && p?.alive !== false && Math.hypot(q.x - rec.pos.x, q.z - rec.pos.z) < 2.2 && Math.abs(q.y - rec.pos.y) < 2) return 'foot'; } return '';
}
/** {state, why} of a round plate. state: 'locked' or 'spent' (a bar), 'under' (the player is in the way), 'hit' (somebody else is, or the Lift would lose something), or ''. T: from takesOf(). */
export function coilState(ctx, o, T = takesOf(ctx, o)) {
  const say = (state, why) => ({ state, why }), P = ctx.convoy.get(o.platform); if (o.locked) return say('locked', 'locked'); if (o.state !== 'off') return say('spent', o.state === 'spent' ? 'cooling' : 'running'); if (inLane(P, T.scrap, me(ctx))) return say('under', 'youlane'); const big = liftUnder(ctx, o); if (big) return say('hit', big);
  for (const e of ctx.enemies.list ?? []) { if (e.alive === false || (e.platform && e.platform !== P)) continue; const p = middle(e, _e); if (p && inLane(P, T.scrap, p)) return say('hit', 'lane'); } return say('', T.pulled ? 'pins' : T.plating.length ? 'walk' : T.scrap.length ? 'steel' : 'bend');
}
/** {state, why} of a square plate. T: from dropsOf(). */
export function cutState(ctx, o, T = dropsOf(ctx, o)) {
  const say = (state, why) => ({ state, why }), P = ctx.convoy.get(o.platform); if (o.locked) return say('locked', 'locked'); if (o.state === 'spent') return say('spent', 'cooling'); if (o.state === 'off') return say('spent', 'idle'); if (o.state === 'warn') return say('', 'early'); const on = ctx.player.plate; if (on && on.platform?.id === o.platform && on.def?.coil === o.id) return say('under', 'yourplate');
  const f = o.def.foot, under = (p) => { P.toLocal(p, _q); return Math.hypot(_q.x - f[0], _q.z - f[2]) < FALL && _q.y > f[1] - 0.5 && _q.y < o.def.at[1] + 1; }; if (T.scrap) { if (under(me(ctx))) return say('under', 'onyou'); for (const e of ctx.enemies.list ?? []) { if (e.alive === false || (e.platform && e.platform !== P)) continue; const p = middle(e, _e); if (p && under(p)) return say('hit', 'onthem'); } }
  return T.pinned ? say('hit', 'unpin') : say('', T.scrap ? 'drop' : 'loose');
}
/** The plates on the gantry legs: they cut the Lift's own magnet, and what it holds lands on it. */ export const legState = (ctx) => (ctx.lift?.plate === 'dead' ? { state: 'spent', why: 'cooling' } : { state: 'hit', why: 'leg' });
const NOTE = { locked: 'Not now', cooling: 'Not again yet', running: 'It is on', idle: 'It is off already', youlane: 'You are standing in the lane', lane: 'Straight through whoever is there', strip: 'Pulls a plate off its coat', foot: 'Holds the foot that stands on it', pins: 'Drags them to its face', walk: 'Its plating is a floor', steel: 'Draws the loose steel', bend: 'Shots bend towards it', early: 'Stops it before it starts', yourplate: 'You are standing on its plating', onyou: 'It comes down on you', onthem: 'Drops it on whoever is there', unpin: 'They fall, and lie there a moment', drop: 'Drops what it holds', loose: 'It lets go', leg: 'Everything lands on it' };
/** Every reason there is, for the tests. */ export const WHYS = Object.keys(NOTE);
/** Title and small print. */
export const coilWords = (kind, { state, why }) => [state === 'locked' ? 'LOCKED' : state === 'spent' ? (why === 'running' ? 'ON' : why === 'idle' ? 'OFF' : 'SPENT') : kind === 'leg' ? 'CUT ITS MAGNET' : kind === 'cut' ? 'CUT THE COIL' : 'SWITCH THE COIL ON', NOTE[why] ?? ''];

const pic = (d, w, cls = '') => svg(`g.way.on${cls}`, svg('path.o', { d, 'stroke-width': w + 3.4 }), svg('path.l', { d, 'stroke-width': w }));
/** 20 wide, 16 high: a crate, a wall with somebody's boots on it, a robot. */
const ICON = { crate: 'M1 1H19V15H1ZM1 1L19 15M19 1L1 15', wall: 'M3 0V16M3 3H8M3 8H8M8 5H15V11H8ZM15 8H20', robot: 'M4 5H16V15H4ZM10 5V1M7 9H9M11 9H13M4 8H1V13M16 8H19V13' }, ring = (f, r = FALL) => Array.from({ length: 24 }, (_, i) => [f[0] + Math.cos((i * Math.PI) / 12) * r, f[1] + 0.05, f[2] + Math.sin((i * Math.PI) / 12) * r]);
/** The four corners of the side of a plate one walks on. */
const faceOf = ({ box: [x0, y0, z0, x1, y1, z1], normal: n }) => { const o = 0.03; if (n[0]) { const x = n[0] > 0 ? x1 + o : x0 - o; return [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]]; } if (n[1]) { const y = n[1] > 0 ? y1 + o : y0 - o; return [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]; } const z = n[2] > 0 ? z1 + o : z0 - o; return [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]; };
/** The way of a piece as a strip that lies as flat as it can. */
const strip = ({ from: a, to: b, r }) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, x = (-dz / l) * r, z = (dx / l) * r; return [[a[0] + x, a[1], a[2] + z], [b[0] + x, b[1], b[2] + z], [b[0] - x, b[1], b[2] - z], [a[0] - x, a[1], a[2] - z]]; };
export class CoilSign {
  constructor(ctx, root) {
    this.ctx = ctx; this.title = svg('text', { y: -3 }); this.sub = svg('text.sub', { y: 17 }); this.words = svg('g', this.title, this.sub); this.found = {}; this.reach = { scrap: [], lane: [], plating: [] }; /** Robot -> 'section/coil' that has it flat against its face. */ this.pins = new Map();
    /* a round plate with a horseshoe that pulls */ this.on = svg('g.coilg', svg('circle.rim', { r: 27 }), svg('path.head', { d: 'M-13 -15H-5V-2A5 5 0 0 0 5 -2V-15H13V-2A13 13 0 0 1 -13 -2Z' }), svg('path.line', { d: 'M-13 -10H-5M5 -10H13M-9 17V20M0 15V21M9 17V20' }));
    /* a square one: the same magnet, struck through, and what it held on its way down */ this.off = svg('g.cutg', svg('rect.rim', { x: -26, y: -26, width: 52, height: 52 }), svg('path.head', { d: 'M-12 3H-5V-6A5 5 0 0 1 5 -6V3H12V-6A12 12 0 0 0 -12 -6Z' }), svg('path.line', { d: 'M-17 7H17M0 11V20M-5 15L0 20L5 15' }));
    this.tick = pic('M-11 1L-3 10L12 -10', 5.4, '.tick'); this.cross = pic('M-10 -10L10 10M10 -10L-10 10', 5.4, '.cross'); this.bar = pic('M-13 0H13', 7, '.bar'); this.mark = svg('g', { transform: 'translate(55 0)' }, this.tick, this.cross, this.bar);
    this.takes = ['crate', 'wall', 'robot'].map((k) => { const n = svg('text.num', { x: 26, y: 13 }); return { k, n, el: svg(`g.take.${k}`, svg('path', { d: ICON[k] }), n) }; }); this.row = svg('g.row', this.takes.map((t) => t.el));
    this.el = svg('g.road.rainp.coilp', { transform: 'translate(86 54) scale(1.18)', opacity: '0' }, (this.plate = svg('rect.plate', { x: -37, y: -35, width: 290, height: 70 })), this.on, this.off, this.mark, this.words, this.row); root.append(this.el); this.clear();
    const e = ctx.events; for (const n of ['coil:warn', 'coil:on', 'coil:cut', 'scrap:held', 'scrap:land', 'player:plate']) e.on(n, () => (this.t = 0)); e.on('enemy:pinned', ({ enemy, on, coil, platform }) => { const id = coil?.id ?? coil; if (on) this.pins.set(enemy, `${platform?.id ?? platform ?? coil?.platform?.id ?? coil?.platform ?? enemy.platform?.id}/${id}`); else this.pins.delete(enemy); this.t = 0; }); e.on('enemy:death', ({ enemy }) => this.pins.delete(enemy)); e.on('reset', () => this.pins.clear());
  }
  clear() { this.t = 0; this.a = 0; /** {kind, o} whose plate is in the crosshair, and which plate. */ this.at = null; this.panel = null; this.state = ''; this.why = ''; /** From takesOf() or dropsOf(). */ this.T = null; this._o = '0'; this._key = null; this.el.setAttribute('opacity', '0'); for (const q of this.takes) q.el.style.display = 'none'; }
  _look(p) { const { ctx } = this; this.at = coilPlateInSight(ctx, p.eyePos, p.forward, this.found); if (!this.at) return; const { kind } = this.at, o = kind === 'leg' ? this.at.o : stateOf(ctx, this.at.o); this.at.o = o; this.panel = this.found.panel; this.dist = this.found.dist; this.T = kind === 'coil' ? takesOf(ctx, o, this.reach) : kind === 'cut' ? dropsOf(ctx, o, this.pins) : null; const s = kind === 'coil' ? coilState(ctx, o, this.T) : kind === 'cut' ? cutState(ctx, o, this.T) : legState(ctx); this.state = s.state; this.why = s.why; }
  update(dt) {
    const { ctx } = this, p = ctx.player, live = ctx.convoy.train === 12 && p.alive && !p.mounted && ctx.game.state === 'playing' && !ctx.game.cinematic; if (!live) this.at = null; else if ((this.t -= dt) <= 0) { this.t = 0.08; this._look(p); }
    this.a = damp(this.a, this.at ? 1 : 0, this.at ? 26 : 12, dt); const o = this.a < 0.02 ? '0' : this.a.toFixed(2); if (o !== this._o) { this._o = o; this.el.setAttribute('opacity', o); } if (this.at) this._draw();
  }
  _draw() {
    const { state, why, T } = this, { kind } = this.at, on = T && state !== 'locked' && state !== 'spent', n = !on ? [0, 0, 0] : kind === 'coil' ? [T.scrap.length, T.plating.length, T.pulled] : [T.scrap, T.plating, T.pinned], key = `${kind}|${state}|${why}|${n}`; if (key === this._key) return; this._key = key;
    toggle(this.el, 'cutp', kind !== 'coil'); for (const k of ['hit', 'under', 'locked', 'spent']) toggle(this.el, k, state === k); const [t, s] = coilWords(kind, this), x = state ? 80 : 40; setText(this.title, t); setText(this.sub, s); this.words.setAttribute('transform', `translate(${x} 0)`); this.row.setAttribute('transform', `translate(${x} 27)`); let w = 0; this.takes.forEach((q, i) => { q.el.style.display = n[i] ? '' : 'none'; if (!n[i]) return; q.el.setAttribute('transform', `translate(${w} 0)`); setText(q.n, n[i] > 1 ? String(n[i]) : ''); w += n[i] > 1 ? 48 : 34; });
    this.plate.setAttribute('width', String(x + 37 + 222)); this.plate.setAttribute('height', w ? '86' : '70');
  }
  /** Draw the lanes and the plating of a coil, or where its load would come down. Returns whether there was anything. */
  frame(F, w, h) {
    if (!this.at || this.at.kind === 'leg' || this.state === 'locked' || this.state === 'spent') { F.hide(); return false; } const { kind, o } = this.at, red = this.state === 'under' ? ' red' : '', T = this.T, P = this.ctx.convoy.get(o.platform); const list = kind === 'coil' ? [...T.plating.map((d) => ({ pts: faceOf(d), cls: 'steel' })), ...T.scrap.map((s) => ({ pts: strip(s), cls: `lane${red}` }))] : [...(this.why === 'yourplate' ? P.def.plating.filter((d) => d.coil === o.id).map((d) => ({ pts: faceOf(d), cls: 'red' })) : []), ...(T.scrap ? [{ pts: ring(o.def.foot), cls: `on${this.why === 'onyou' ? ' red' : ''}` }] : [])];
    if (!list.length) { F.hide(); return false; } F.show(this.ctx, P, list, w, h); return true;
  }
}
