// Beside the crosshair while the player looks at a rip panel (train 7): which way the jet will go, seen from where they stand, and who stands in it. A tick for a machine, a cross for the player, a lock when the panel is dead.
// The arrow lies on the deck as the lane does: left, right, up for away, down for this way. A riser is the one that stands upright, on its grating.
import { Vector3 } from 'three'; import { damp } from '../core/math.js'; import { bearing } from './geometry.js'; import { setText, svg, toggle } from './dom.js'; import { aim } from './dropsign.js';
const _q = new Vector3(), _e = new Vector3(), _d = new Vector3(), TURN = Math.PI / 4;

/** The cell whose panel is in the crosshair and could be shot now, locked or not, or null. A wall cell has one on both sides; whichever can be seen counts. */
export function cellInSight(ctx, eye, dir) {
  if (ctx.convoy.train !== 7) return null; let best = null, bs = 1;
  for (const c of ctx.convoyArt.cells?.list ?? []) { if (c.state !== 'full') continue; const P = plat(ctx, c); if (!P?.enabled) continue; for (const n of defOf(ctx, c)?.panels ?? []) { const m = P.marker(n); if (!m) continue; const s = aim(ctx, eye, dir, P.toWorld(m.pos, _q), bs); if (s < bs) { bs = s; best = c; } } } return best;
}
const plat = (ctx, c) => c.P ?? ctx.convoy.get(c.platform), defOf = (ctx, c) => c.def ?? plat(ctx, c)?.def?.cells?.find((x) => x.id === c.id);
/** Is a point of the section in the lane? `up`: metres it may be above or below. */
const within = (c, l) => { const [x0, z0, x1, z1] = c.lane.rect; return l.x > x0 && l.x < x1 && l.z > z0 && l.z < z1 && l.y > c.lane.y0 - 0.4 && l.y < c.lane.y1; };
/** Clockwise angle of the jet to where the player looks (0 away from them, positive to the right), or null for one that goes upwards. */
export function jetAngle(ctx, c, yaw) { const [x, y, z] = c.lane.dir; if (y > 0.5) return null; plat(ctx, c).dirToWorld(_d.set(x, y, z), _d); return bearing(_d.x, _d.z, yaw); }
/** 'up', 'away', 'near', 'left' or 'right'. */
export const wayOf = (a) => (a === null ? 'up' : Math.abs(a) <= TURN ? 'away' : Math.abs(a) >= Math.PI - TURN ? 'near' : a < 0 ? 'left' : 'right');
/** What the jet does to the boss: a side goes down, the lantern is thrown off balance, a belly door loses its leaves. */
function boss(ctx, c) {
  const B = ctx.underwriter; if (!B?.active || B.dying || c.platform !== 'bow') return ''; const side = defOf(ctx, c)?.side; if (B.phase === 1 && side) return `tip_${side}`; if (B.phase === 3 && /^c[34]$/.test(c.id) && !B.staggered) return 'stagger';
  if (B.phase === 2 && c.kind === 'flank') { const n = plat(ctx, c)?.def?.markers?.find((m) => m.cell === c.id && /^door_/.test(m.name))?.name; if (n && (B.doors?.[n] ?? B.targets?.[n])?.alive !== false) return 'door'; } return '';
}
/**
 * {state, why}. state: 'locked', 'under' (the player stands in it), 'ride' (the same on a riser, where one wants to), 'hit' (something hostile does, or the jet tears something off), or ''. why: a word for the small print.
 * A machine that is held (a rigger on its line, an adjuster with a block) stays where it is, so it gets no tick.
 */
export function valveState(ctx, c) {
  if (c.locked) return { state: 'locked', why: 'locked' }; const P = plat(ctx, c), up = c.kind === 'riser'; if (within(c, P.toLocal(ctx.player.body.pos, _e))) return up ? { state: 'ride', why: 'ride' } : { state: 'under', why: 'under' };
  let held = false; for (const e of ctx.enemies.list ?? []) { if (e.alive === false || !e.pos) continue; e.platform ? e.platform.toWorld(e.pos, _e) : _e.copy(e.pos); if (!within(c, P.toLocal(_e, _e))) continue; if (e.held) held = true; else return { state: 'hit', why: 'robot' }; }
  if (c.kind === 'flank' && (ctx.convoyArt.blisters?.list ?? []).some((b) => b.cell === c.id && b.platform === c.platform && b.alive)) return { state: 'hit', why: 'blister' }; const b = boss(ctx, c); if (b) return { state: 'hit', why: b }; return { state: '', why: held ? 'held' : up ? 'riser' : c.kind };
}
const TITLE = { up: 'BLOWS UP', away: 'BLOWS AWAY', near: 'BLOWS THIS WAY', left: 'BLOWS LEFT', right: 'BLOWS RIGHT' };
const WHY = { locked: 'Not now', under: 'You are in its way', ride: 'Takes you with it', robot: 'On target', blister: 'Tears the gun off', door: 'Tears the door off', stagger: 'Throws it off balance', tip_l: 'Brings the left side down', tip_r: 'Brings the right side down', held: 'They are holding on', riser: 'Ride it from the grating', wall: 'Opens the way', net: 'Frees the netting' };
/** Title and small print. */
export const valveWords = (way, { state, why }) => [state === 'locked' ? 'LOCKED' : TITLE[way], WHY[why] ?? 'Nobody in the way'];
const frames = new WeakMap();
/** The lane as something BayFrame (pitsign.js) can draw, or null for one outside under the flanks, where there is no deck to draw it on. */
export function laneFrame(c) { if (c.kind === 'flank') return null; let f = frames.get(c); if (!f) frames.set(c, (f = { platform: c.platform, id: `lane_${c.id}`, rect: c.lane.rect, floor: c.lane.y0 + 0.6, roof: c.lane.y1 })); return f; }

const pic = (d, w, cls = '') => svg(`g.way.on${cls}`, svg('path.o', { d, 'stroke-width': w + 3.4 }), svg('path.l', { d, 'stroke-width': w })), solid = (d) => svg('path.head', { d });
export class ValveSign {
  constructor(ctx, root) {
    this.ctx = ctx; this.title = svg('text', { y: -3 }); this.sub = svg('text.sub', { y: 17 }); this.words = svg('g', this.title, this.sub); this.flat = svg('g.flat', solid('M0 -31L20 -5H8V29H-8V-5H-20Z')); this.rise = svg('g.rise', solid('M0 -29L17 -8H7V13H-7V-8H-17Z'), pic('M-20 21H20M-12 21V27M0 21V27M12 21V27', 2.6));
    this.tick = pic('M-11 1L-3 10L12 -10', 5.4, '.tick'); this.cross = pic('M-10 -10L10 10M10 -10L-10 10', 5.4, '.cross'); this.lock = svg('g.lock', pic('M-7 -2V-9A7 7 0 0 1 7 -9V-2', 3), pic('M-11 -2H11V14H-11ZM0 4V8', 3)); this.mark = svg('g', { transform: 'translate(52 0)' }, this.tick, this.cross, this.lock);
    this.el = svg('g.road.valve', { transform: 'translate(86 54) scale(1.18)', opacity: '0' }, (this.plate = svg('rect.plate', { x: -37, y: -35, width: 270, height: 70 })), this.flat, this.rise, this.mark, this.words); root.append(this.el); this.clear(); const now = () => (this.t = 0); ctx.events.on('underwriter:lock', now); ctx.events.on('cell:warn', now);
  }
  clear() { this.t = 0; this.a = 0; /** The cell whose panel is in the crosshair. */ this.at = null; this.state = ''; this._o = '0'; this.el.setAttribute('opacity', '0'); }
  _look(p) { const { ctx } = this; this.at = cellInSight(ctx, p.eyePos, p.forward); if (!this.at) return; const s = valveState(ctx, this.at); this.state = s.state; this.why = s.why; this.dist = p.eyePos.distanceTo(plat(ctx, this.at).toWorld(_q.copy(plat(ctx, this.at).marker(defOf(ctx, this.at).panels[0]).pos), _q)); }
  update(dt) {
    const { ctx } = this, p = ctx.player, live = ctx.convoy.train === 7 && p.alive && !p.mounted && !p.overboard && ctx.game.state === 'playing' && !ctx.game.cinematic; if (!live) this.at = null; else if ((this.t -= dt) <= 0) { this.t = 0.08; this._look(p); }
    this.a = damp(this.a, this.at ? 1 : 0, this.at ? 26 : 12, dt); const o = this.a < 0.02 ? '0' : this.a.toFixed(2); if (o !== this._o) { this._o = o; this.el.setAttribute('opacity', o); } if (!this.at) return;
    const a = jetAngle(ctx, this.at, p.viewYaw ?? p.yaw), way = wayOf(a), deg = a === null ? null : Math.round((a * 180) / Math.PI); if (deg !== this._deg) { this._deg = deg; toggle(this.el, 'riser', deg === null); if (deg !== null) this.flat.setAttribute('transform', `scale(1 .72) rotate(${deg})`); }
    const { state, why } = this; if (way === this._way && state === this._state && why === this._why) return; this._way = way; this._state = state; this._why = why; for (const k of ['hit', 'under', 'locked', 'ride']) toggle(this.el, k, state === k); const [t, s] = valveWords(way, this), x = state === 'hit' || state === 'under' || state === 'locked' ? 76 : 40; setText(this.title, t); setText(this.sub, s); this.words.setAttribute('transform', `translate(${x} 0)`); this.plate.setAttribute('width', String(x + 37 + (s.length > 21 ? 192 : 150)));
  }
}
