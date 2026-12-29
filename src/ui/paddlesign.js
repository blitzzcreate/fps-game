// Beside the crosshair while the player looks at a paddle plate (train 8): which way the race will run, seen from where they stand, and who stands in it. A tick for a robot, a cross for the player, a bar when the paddle would give nothing or answers to nobody.
// The arrow lies on the ground as the lane does: left, right, up for away, down for this way. The small print says what the water will do.
import { Vector3 } from 'three'; import { damp } from '../core/math.js'; import { bearing } from './geometry.js'; import { setText, svg, toggle } from './dom.js'; import { aim } from './dropsign.js'; import { wayOf } from './valvesign.js';
const _q = new Vector3(), _e = new Vector3(), _d = new Vector3(), STILL = new Set(['shut', 'spent']);
const plat = (ctx, g) => g.P ?? ctx.convoy.get(g.platform), defOf = (ctx, g) => g.def ?? plat(ctx, g)?.def?.gates?.find((d) => d.id === g.id), laneOf = (ctx, g) => g.lane ?? defOf(ctx, g).lane;

/** The gate whose plate is in the crosshair, whether or not it would answer, or null. Not one that is running. out.panel: which of its plates. */
export function paddleInSight(ctx, eye, dir, out = {}) {
  if (ctx.convoy.train !== 8) return null; let best = null, bs = 1; out.panel = null;
  for (const g of ctx.convoyArt.gates?.list ?? []) { if (!STILL.has(g.state)) continue; const P = plat(ctx, g); if (!P?.enabled) continue; for (const n of defOf(ctx, g)?.panels ?? []) { const m = P.marker(n); if (!m) continue; const s = aim(ctx, eye, dir, P.toWorld(m.pos, _q), bs); if (s < bs) { bs = s; best = g; out.panel = n; } } } return best;
}
/** Clockwise angle of the race to where the player looks: 0 away from them, positive to the right. */
export function raceAngle(ctx, g, yaw) { const [x, z] = laneOf(ctx, g).dir; plat(ctx, g).dirToWorld(_d.set(x, 0, z), _d); return bearing(_d.x, _d.z, yaw); }
const inLane = (L, l) => { const [x0, z0, x1, z1] = L.rect; return l.x > x0 && l.x < x1 && l.z > z0 && l.z < z1 && l.y > L.y0 - 0.4 && l.y < L.y1; };
const inBox = (p, l) => l.x > p.box[0] && l.x < p.box[2] && l.z > p.box[1] && l.z < p.box[3] && l.y > p.bed - 0.6 && l.y < p.high + 0.4;
/** Which pound the player is in, on its bed, in its water or on a barge in it. */
const has = (ctx, g, id, l) => { const p = plat(ctx, g).def.pounds.find((q) => q.id === id), B = ctx.player.body.platform?.def; return !!p && (B?.barge ? B.home?.pound === id && B.home.platform === g.platform : inBox(p, l)); };
/** One plate of a gate can be dead by itself: the Receiver learns. */
export const deadPlate = (g, panel) => !!g.locked || !!g.dead?.has?.(panel);
/**
 * {state, why}. state: 'locked' or 'spent' (a bar), 'under' (the player stands in the lane), 'hit' (a robot does), or ''. why: a word for the small print.
 * A heavy one gets its tick too: the race does not take it along, but it staggers it.
 */
export function paddleState(ctx, g, panel) {
  if (deadPlate(g, panel)) return { state: 'locked', why: 'locked' }; if (g.state === 'spent') return { state: 'spent', why: 'spent' }; const P = plat(ctx, g), L = laneOf(ctx, g), d = defOf(ctx, g), me = P.toLocal(ctx.player.body.pos, _e); if (inLane(L, me)) return { state: 'under', why: 'under' };
  const B = ctx.player.body.platform?.def?.barge, down = has(ctx, g, d.from, me), up = !down && has(ctx, g, d.to, me);
  for (const e of ctx.enemies.list ?? []) { if (e.alive === false || !e.pos) continue; e.platform ? e.platform.toWorld(e.pos, _e) : _e.copy(e.pos); if (inLane(L, P.toLocal(_e, _e))) return { state: 'hit', why: 'robot' }; }
  if (down) return { state: '', why: B ? 'bargedown' : 'drain' }; if (up) return { state: '', why: B ? 'bargeup' : 'float' }; const R = ctx.receiver; if (d.id === 'h_sea') return { state: '', why: R?.active && R.phase === 1 ? 'cocks' : 'basin' };
  return { state: '', why: d.from === 'reach' ? (d.to === 'weir' ? 'clear' : 'fill') : d.to === 'weir' ? 'empty' : 'pass' };
}
const TITLE = { away: 'RUNS AWAY', near: 'RUNS THIS WAY', left: 'RUNS LEFT', right: 'RUNS RIGHT' };
const WHY = { locked: 'Not now', spent: 'No water behind it', under: 'You are in its way', robot: 'On target', drain: 'Lets the water out under you', float: 'Lifts you with the water', bargedown: 'Takes your barge down', bargeup: 'Takes your barge up', cocks: 'Bares the sea-cocks', basin: 'Empties the basin', fill: 'Fills it to the brim', empty: 'Empties the lock', pass: 'Fills the lock below', clear: 'Nobody in the way' };
/** Title and small print. */
export const paddleWords = (way, { state, why }) => [state === 'locked' ? 'LOCKED' : state === 'spent' ? 'SPENT' : TITLE[way], WHY[why] ?? WHY.clear];
const frames = new WeakMap();
/** The lane as something BayFrame (pitsign.js) can draw. */
export function raceFrame(ctx, g) { let f = frames.get(g); if (!f) { const L = laneOf(ctx, g); frames.set(g, (f = { platform: g.platform, id: `race_${g.id}`, rect: L.rect, floor: L.y0 + 0.35, roof: Math.min(L.y1, L.y0 + 2.4) })); } return f; }

const pic = (d, w, cls = '') => svg(`g.way.on${cls}`, svg('path.o', { d, 'stroke-width': w + 3.4 }), svg('path.l', { d, 'stroke-width': w }));
export class PaddleSign {
  constructor(ctx, root) {
    this.ctx = ctx; this.title = svg('text', { y: -3 }); this.sub = svg('text.sub', { y: 17 }); this.words = svg('g', this.title, this.sub); this.found = { panel: null };
    /* an arrow with water behind it */ this.flat = svg('g.flat', svg('path.head', { d: 'M0 -31L20 -7H8V4C3 0 -3 8 -8 4V-7H-20Z' }), svg('path.head', { d: 'M-8 11C-3 15 3 7 8 11V18C3 14 -3 22 -8 18Z' }), svg('path.head.tail', { d: 'M-8 25C-3 29 3 21 8 25V30C3 26 -3 34 -8 30Z' }));
    this.tick = pic('M-11 1L-3 10L12 -10', 5.4, '.tick'); this.cross = pic('M-10 -10L10 10M10 -10L-10 10', 5.4, '.cross'); this.bar = pic('M-13 0H13', 7, '.bar'); this.mark = svg('g', { transform: 'translate(55 0)' }, this.tick, this.cross, this.bar);
    this.el = svg('g.road.paddle', { transform: 'translate(86 54) scale(1.18)', opacity: '0' }, (this.plate = svg('rect.plate', { x: -37, y: -35, width: 270, height: 70 })), this.flat, this.mark, this.words); root.append(this.el); this.clear(); const now = () => (this.t = 0); for (const n of ['receiver:lock', 'gate:warn', 'pound:level']) ctx.events.on(n, now);
  }
  clear() { this.t = 0; this.a = 0; /** The gate whose plate is in the crosshair, and which plate. */ this.at = null; this.panel = null; this.state = ''; this._o = '0'; this.el.setAttribute('opacity', '0'); }
  _look(p) { const { ctx } = this; this.at = paddleInSight(ctx, p.eyePos, p.forward, this.found); if (!this.at) return; this.panel = this.found.panel; const s = paddleState(ctx, this.at, this.panel), P = plat(ctx, this.at); this.state = s.state; this.why = s.why; this.dist = p.eyePos.distanceTo(P.toWorld(_q.copy(P.marker(this.panel).pos), _q)); }
  update(dt) {
    const { ctx } = this, p = ctx.player, live = ctx.convoy.train === 8 && p.alive && !p.mounted && !p.overboard && !p.swimming && ctx.game.state === 'playing' && !ctx.game.cinematic; if (!live) this.at = null; else if ((this.t -= dt) <= 0) { this.t = 0.08; this._look(p); }
    this.a = damp(this.a, this.at ? 1 : 0, this.at ? 26 : 12, dt); const o = this.a < 0.02 ? '0' : this.a.toFixed(2); if (o !== this._o) { this._o = o; this.el.setAttribute('opacity', o); } if (!this.at) return;
    const a = raceAngle(ctx, this.at, p.viewYaw ?? p.yaw), way = wayOf(a), deg = Math.round((a * 180) / Math.PI); if (deg !== this._deg) { this._deg = deg; this.flat.setAttribute('transform', `scale(1 .72) rotate(${deg})`); }
    const { state, why } = this; if (way === this._way && state === this._state && why === this._why) return; this._way = way; this._state = state; this._why = why; for (const k of ['hit', 'under', 'locked', 'spent']) toggle(this.el, k, state === k); const [t, s] = paddleWords(way, this), x = state ? 80 : 40; setText(this.title, t); setText(this.sub, s); this.words.setAttribute('transform', `translate(${x} 0)`); this.plate.setAttribute('width', String(x + 37 + (s.length > 21 ? 192 : 158)));
  }
}
