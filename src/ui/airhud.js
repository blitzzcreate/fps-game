// The display on the airship (train 7): the wind gauge beside the objective, the torn edge and the line while the player is overboard, and the hints that belong to the place.
import { Vector3 } from 'three'; import { clamp01, damp } from '../core/math.js'; import { el, setStyle, setText, svg, toggle } from './dom.js'; import { arcPath, bearing } from './geometry.js'; import { needle } from './gauge.js';
const _l = new Vector3(), _d = new Vector3(), DEG = 180 / Math.PI, NEAR = 14;

/** The section whose wind the player is in: by how far along the ship they are, on the skiff beside it too, but not under the hull. */
export function windySection(ctx) {
  if (ctx.convoy.train !== 7) return null; const G = ctx.convoyArt.gusts, p = ctx.player.body?.pos; if (!G?.gauge || !p) return null;
  for (const P of ctx.convoy.trainCars(7)) { if (Math.abs(p.z - P.position.z) > P.size[2] / 2 || Math.abs(p.y - P.position.y) > NEAR) continue; if (!P.def.gusts?.length) return null; return G.active?.(P.id) === false && !G.danger?.(P.id)?.length ? null : P; } return null;
}
/** The gust that matters: one whose lane the player stands in before any other, one that blows before one that is on its way. */
export function gustAt(ctx, P) { let best = null, bs = 0; const l = P.toLocal(ctx.player.body.pos, _l); for (const g of ctx.convoyArt.gusts.list ?? []) { if (g.platform !== P.id || (g.state !== 'warn' && g.state !== 'blow')) continue; const s = (inGust(g, l) ? 2 : 0) + (g.state === 'blow' ? 1.5 : 1); if (s > bs) { bs = s; best = g; } } return best; }
const inGust = (g, l) => { const [x0, z0, x1, z1] = g.def.rect; return l.x > x0 && l.x < x1 && l.z > z0 && l.z < z1 && l.y > g.def.y0 && l.y < g.def.y1; };
/** Where it comes from, seen from the player: clockwise from straight ahead. */
export function windFrom(P, g, yaw) { P.dirToWorld(_d.set(g.def.dir[0], 0, g.def.dir[1]), _d); return bearing(-_d.x, -_d.z, yaw); }
export const sideWord = (a) => (Math.abs(a) < Math.PI / 4 ? 'From ahead' : Math.abs(a) > (Math.PI * 3) / 4 ? 'From behind' : a < 0 ? 'From the left' : 'From the right');
/** From here on the dial is amber: that is a gust on its way. */ const RISE = 0.35, BLOWS = 0.8;

export class WindGauge {
  /** root: the .hud element. It stands where the boilers of the town had theirs. */
  constructor(ctx, root) {
    this.ctx = ctx; this.root = root; const ticks = Array.from({ length: 11 }, (_, i) => { const a = needle(i / 10), s = Math.sin(a), c = -Math.cos(a), k = i % 5 ? 32 : 28; return `M${(s * 36).toFixed(1)} ${(c * 36).toFixed(1)}L${(s * k).toFixed(1)} ${(c * k).toFixed(1)}`; }).join('');
    this.hand = svg('g', svg('path.hand', { d: 'M-2.600 9L-1.100 -32H1.100L2.600 9Z' })); this.from = svg('g.from', svg('path', { d: 'M0 -46L-17 -73H17Z' })); this.word = el('span.tag');
    this.el = el('div.windg.off', svg('svg', { viewBox: '-76 -76 152 152', 'aria-hidden': 'true' }, svg('circle.rim', { r: 44 }), svg('path.red', { d: arcPath(38, needle(BLOWS), needle(1)) }), svg('path.ticks', { d: ticks }), this.hand, svg('circle.hub', { r: 5 }), this.from), this.word); root.append(this.el); this.clear();
  }
  clear() { this.p = 0; this.shown = false; this.gust = null; toggle(this.el, 'off', true); for (const c of ['warn', 'blow', 'mine']) toggle(this.el, c, false); toggle(this.root, 'gauged', false); setText(this.word, 'Wind'); }
  update(dt) {
    const { ctx } = this, P = windySection(ctx); if (!P) { if (this.shown) this.clear(); return; } if (!this.shown) { this.shown = true; toggle(this.el, 'off', false); toggle(this.root, 'gauged', true); }
    const v = clamp01(ctx.convoyArt.gusts.gauge(P.id)), g = (this.gust = gustAt(ctx, P)), mine = !!g && inGust(g, P.toLocal(ctx.player.body.pos, _l)); this.p = damp(this.p, v, v > this.p ? 9 : 4, dt); const t = ctx.time.real, shake = 0.05 * this.p * (Math.sin(t * 31) + 0.6 * Math.sin(t * 53 + 1)); setStyle(this.hand, 'transform', `rotate(${(needle(this.p) + shake).toFixed(3)}rad)`);
    toggle(this.el, 'warn', g ? g.state === 'warn' : v >= RISE && v < BLOWS); toggle(this.el, 'blow', g ? g.state === 'blow' : v >= BLOWS); toggle(this.el, 'mine', mine); if (!g) { setText(this.word, 'Wind'); return; }
    const a = windFrom(P, g, ctx.player.viewYaw ?? ctx.player.yaw); setText(this.word, sideWord(a)); setStyle(this.from, 'transform', `rotate(${(a * DEG).toFixed(0)}deg)`);
  }
}

/** Torn strips along the edges of a sheet of 100 by 100, all streaming upwards: that is what falling looks like from inside. rand: 0..1. */
export function tornEdge(rand, n = 26) { let d = ''; const f = (v) => v.toFixed(1); for (const side of [0, 1]) for (let i = 0; i < n; i++) { const y = (i / n) * 116 - 4 + rand() * 4, deep = 2 + rand() ** 2 * 11, long = 22 + rand() * 40, w = 0.5 + rand() * 2.6, x = (v) => (side ? 100 - v : v); d += `M${f(x(-1))} ${f(y + w)}L${f(x(deep))} ${f(y - long)}L${f(x(-1))} ${f(y - w * 2)}Z`; } return d; }
export class Overboard {
  /** The line goes into the .hud element; `edge` is a layer of its own for whoever makes this to put in its place. */
  constructor(ctx, hud) {
    this.ctx = ctx; this.a = 0; this.on = false; const sheet = () => svg('path', { d: tornEdge(Math.random) }); this.edge = svg('svg.tornedge', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true', style: 'opacity:0;display:none' }, sheet(), sheet(), sheet()); this.line = el('div.overb.off', el('b', 'Lark has you')); hud.append(this.line);
    ctx.events.on('player:overboard', () => { this.on = true; toggle(this.line, 'off', false); }); ctx.events.on('player:aboard', () => this._out()); ctx.events.on('reset', () => this.clear());
  }
  _out() { this.on = false; toggle(this.line, 'off', true); }
  clear() { this._out(); this.a = 0; this._paint(); }
  _paint() { const v = this.a < 0.02 ? 0 : this.a; setStyle(this.edge, 'opacity', v.toFixed(2)); setStyle(this.edge, 'display', v ? '' : 'none'); /* nothing moves while nobody falls */ }
  /** Strongest while falling, less once she has them. A teleport or a respawn ends it without an event. */
  update(dt) { const o = this.ctx.player.overboard; if (this.on && !o) this._out(); const to = !this.on || this.ctx.convoy.train === 8 /* that is water (cuthud.js) */ ? 0 : o.phase === 'deck' ? 0.35 : 1; if (this.a === 0 && to === 0) return; this.a = damp(this.a, to, to > this.a ? 14 : 5, dt); this._paint(); }
}

/** Shown when they matter, at most `times` times, never again once the player has done it. */
export const AIR_HINTS = {
  panel: { keys: ['LMB'], text: 'Shoot the amber panel to vent the cell. The arrow is where it blows', times: 3 }, riser: { keys: ['LMB'], text: 'Stand on the grating, shoot the panel and ride the gas up', times: 3 },
  board: { keys: [], text: 'Step onto the skiff. She takes you across', times: 3 }, brace: { keys: ['C'], text: 'Crouch behind something solid until the gust is over', times: 3 },
};
const SHOW = 6, /** What the mission may call them. */ SAME = { panel: ['panel', 'cell', 'vent'], riser: ['riser'], board: ['skiff', 'board', 'cross'], brace: ['gust', 'brace', 'wind'] };
export class AirHints {
  /** show(hint or null, opts): draws it. busy(): the mission has a hint of its own up; those go first. */
  constructor(ctx, { show, busy }) {
    this.ctx = ctx; this.show = show; this.busy = busy; this.learned = new Set(); this.told = {}; this.current = null; this.t = this.rest = this.braced = 0; const e = ctx.events; e.on('cell:ping', ({ by, platform, cell }) => { if (by === 'player' && ctx.convoyArt.cells?.get?.(platform, cell)?.kind !== 'riser') this.learn('panel'); }); e.on('player:blown', ({ on, kind }) => { if (on && kind === 'riser') this.learn('riser'); }); e.on('skiff:leave', ({ aboard }) => { if (aboard) this.learn('board'); }); e.on('reset', () => this.clear());
  }
  learn(id) { if (this.learned.has(id)) return; this.learned.add(id); if (this.current?.id === id) this._end(true); }
  /** The mission wants the place for one of its own. */
  yield() { if (this.current) { this.told[this.current.id]--; this.current = null; this.rest = 1; } }
  clear() { if (this.current) this._end(false); this.t = this.rest = this.braced = 0; }
  _end(done) { this.current = null; this.rest = 2.5; this.show(null, { done, delay: done ? 0.35 : 0 }); }
  /** A gust is on its way down the lane the player stands in, or blows there. */
  _gust() { const P = windySection(this.ctx), g = P && gustAt(this.ctx, P); return !!g && inGust(g, P.toLocal(this.ctx.player.body.pos, _l)); }
  /** What the player could do here and now, the most urgent first. */
  *_chances() {
    const { ctx } = this, p = ctx.player, K = ctx.convoy.skiff, v = ctx.ui?.hud?.ret?.valve; if (this._gust() && !p.crouched) yield 'brace'; if (v?.at && !v.at.locked && v.dist < 30) yield v.at.kind === 'riser' ? 'riser' : 'panel';
    if (K?.duty && K.state === 'docked' && !K.aboard && K.pos.distanceTo(p.body.pos) < 9) yield 'board';
  }
  _known(id) { const M = this.ctx.mission.hints; return this.learned.has(id) || SAME[id].some((k) => M?.learned?.has?.(k)) || SAME[id].reduce((n, k) => n + (M?.told?.[k] ?? 0), this.told[id] ?? 0) >= AIR_HINTS[id].times; }
  _pick() { for (const id of this._chances()) if (!this._known(id)) return id; return null; }
  update(dt) {
    if (this.ctx.convoy.train !== 7 || this.ctx.player.overboard) { if (this.current) this._end(false); return; } if (!this.learned.has('brace')) { this.braced = this.ctx.player.crouched && this._gust() ? this.braced + dt : 0; if (this.braced > 0.8) this.learn('brace'); }
    if (this.busy()) return; if (this.current) { const v = this.ctx.ui?.hud?.ret?.valve?.at, other = v && (this.current.id === 'panel' ? v.kind === 'riser' : this.current.id === 'riser' && v.kind !== 'riser'); /* the panel in the crosshair is of the other sort now */ if ((this.current.left -= dt) <= 0 || other) this._end(false); if (other) this.rest = 0.3; return; } if ((this.rest -= dt) > 0 || (this.t -= dt) > 0) return; this.t = 0.15; const id = this.ctx.player.alive ? this._pick() : null; if (!id) return; this.told[id] = (this.told[id] ?? 0) + 1; this.current = { id, left: SHOW }; this.show(AIR_HINTS[id]);
  }
}
