// Beside the crosshair while the player looks at a plate of the minster (train 11). Round, under a gargoyle: a spout, and what stands in its ring goes. Square, on a roller: an awning, and what lies under it stays dry.
// A tick when a robot would be caught, a cross when the player would, a bar when there is nothing to be had from it. Under the words of a spout what it would take, one small picture a kind: a wall, a floor, a bell; under those of an awning a roof with the rain on it. The ring or the strip is drawn into the picture. The answer comes from physics.melt.reach(), the same the robots and the water go by.
import { Vector3 } from 'three'; import { KD, MELT } from '../world/layout.js'; import { damp } from '../core/math.js'; import { setText, svg, toggle } from './dom.js'; import { aim } from './dropsign.js'; import { plateAt } from './platesign.js';
const _q = new Vector3(), _e = new Vector3(), _c = new Vector3(), _at = {};

/** {kind: 'spout' | 'awning' | 'dais', o} whose plate is in the crosshair, whether or not it would answer, or null. Not one that has been hit already and is about to act. out.panel: which of its plates; out.dist: how far off. */
export function rainPlateInSight(ctx, eye, dir, out = {}) {
  out.panel = null; out.dist = Infinity; if (ctx.convoy.train !== 11) return null; const A = ctx.convoyArt; let kind = null, best = null, bs = 1;
  const look = (k, o) => { if (!ctx.convoy.get(o.platform)?.enabled) return; const l = o.def?.panels ?? []; for (let i = 0; i < l.length; i++) { const p = plateAt(ctx, o, i, _q); if (!p) continue; const s = aim(ctx, eye, dir, p, bs); if (s < bs) { bs = s; best = o; kind = k; out.panel = l[i]; out.dist = eye.distanceTo(p); } } };
  for (const g of A.spouts?.list ?? []) if (g.state !== 'warn') look('spout', g); for (const a of A.awnings?.list ?? []) if (a.state !== 'warn') look('awning', a); /* the two by the altar that drop the last of the lead cloth on the Crown */ const B = ctx.crown; if (B?.active && !B.dying && B.phase === 3) for (const [i, t] of (B.plates ?? []).entries()) { if (!t?.root) continue; t.root.updateWorldMatrix?.(true, false); const p = _q.setFromMatrixPosition(t.root.matrixWorld), s = aim(ctx, eye, dir, p, bs); if (s < bs) { bs = s; best = { platform: 'crossing', id: `dais_${i + 1}` }; kind = 'dais'; out.panel = best.id; out.dist = eye.distanceTo(p); } } return best ? { kind, o: best } : null;
}
const defOf = (ctx, o) => ctx.convoy.get(o.platform)?.def, feet = (e, out) => (e.platform ? e.platform.toWorld(e.pos, out) : out.copy(e.pos)), inRing = ([x, z, R], l, pad = 0) => (l.x - x) ** 2 + (l.z - z) ** 2 < (R + pad) ** 2, inBox = (b, l) => l.x > b[0] && l.x < b[2] && l.z > b[1] && l.z < b[3];
/** What a shot at this spout would take as things stand now: {walls, floors, loads (how many), slabs: [def], hung: [def]}. Of stones that carry something, the load is what counts. */
export function takesOf(ctx, g, out = { stones: [], loads: [] }) {
  const D = defOf(ctx, g), r = ctx.physics.melt.reach(g.platform, g.id, out), slabs = [], hung = r.loads.map((id) => D.loads.find((l) => l.id === id)).filter(Boolean); let walls = 0; for (const id of r.stones) { const d = D.stones.find((s) => s.id === id); if (d?.kind === 'slab') slabs.push(d); else if (d && !d.hold) walls++; } return { walls, floors: slabs.length, loads: hung.length, slabs, hung };
}
/** Would a run of it get a body with its feet at p (world)? 'load' (what comes down lands on it), 'floor' (it stands on a slab that goes), 'ring' (in the water), or ''. In the crypt only the water counts, and only through a hole. */
export function drowned(ctx, g, T, p) {
  const P = ctx.convoy.get(g.platform), l = P.toLocal(p, _c), up = l.y > KD - 0.8 && l.y < KD + 1.6; if (up) for (const d of T.hung) if (inRing(d.ring, l, 0.2)) return 'load'; if (up) { const a = ctx.physics.melt.at(p, _at); if (a && a.platform === g.platform && T.slabs.some((d) => d.id === a.stone)) return 'floor'; }
  return inRing(g.def.ring, l) && l.y < g.def.at[1] && (up || (l.y < KD - 0.8 && !ctx.physics.melt.holds(g.platform, l.x, l.z))) ? 'ring' : '';
}
/** What a run would do to the Crown: 'canopy' while it hangs over the ring, 'gilt' while it walks in it, or ''. vel: how fast it goes, in the world, or null. */
export function crownUnder(ctx, g, vel = null) {
  const B = ctx.crown; if (!B?.active || B.dying || g.platform !== 'crossing' || !B.center || B.phase > 2) return ''; const l = ctx.convoy.get('crossing').toLocal(B.center, _c), t = MELT.warn + 0.5; l.x += (vel?.x ?? 0) * t; l.z += (vel?.z ?? 0) * t; return inRing(g.def.ring, l, B.phase === 1 ? 2.5 : 4) ? (B.phase === 1 ? 'canopy' : 'gilt') : '';
}
/** {state, why} of a spout's plate. state: 'locked' or 'spent' (a bar), 'under' (the player would be in it), 'hit' (a robot or the Crown would), or ''. T: from takesOf(). */
export function spoutState(ctx, g, T = takesOf(ctx, g), vel = null) {
  const say = (state, why) => ({ state, why }), A = ctx.convoyArt; if (g.locked) return say('locked', 'locked'); if (g.state !== 'ready') return say('spent', g.state === 'running' ? 'running' : 'cooling'); if (A.spouts?.lit && !A.spouts.lit(g)) return say('locked', 'dead'); const me = drowned(ctx, g, T, ctx.player.body.pos); if (me) return say('under', me === 'load' ? 'overyou' : me === 'floor' ? 'yourfloor' : 'yourring');
  const big = crownUnder(ctx, g, vel); if (big) return say('hit', big); let wet = false; for (const e of ctx.enemies.list ?? []) { if (e.alive === false || !e.pos) continue; const how = drowned(ctx, g, T, feet(e, _e)); if (how === 'load' || how === 'floor') return say('hit', how === 'load' ? 'loadthem' : 'floorthem'); if (how) wet = true; } if (wet) return say('hit', 'them');
  return say('', T.loads ? 'load' : T.floors ? 'floor' : T.walls ? 'wall' : 'nothing');
}
/** {state, why} of the plate of an awning. Nobody is ever hurt by one; what it says is what it would keep dry, or that the Crown is out for one. */
export function awningState(ctx, a) {
  const A = ctx.convoyArt; if (a.state === 'out') return { state: 'spent', why: 'out' }; if (a.state !== 'in') return { state: 'spent', why: 'winding' }; if (a.locked || (A.awnings?.lit && !A.awnings.lit(a))) return { state: 'locked', why: 'dead' }; const P = ctx.convoy.get(a.platform), B = ctx.crown; if (B?.active && !B.dying && B.phase === 2 && a.platform === 'crossing') return { state: '', why: 'bait' };
  if (inBox(a.def.box, P.toLocal(ctx.player.body.pos, _c))) return { state: '', why: 'you' }; return { state: '', why: P.def.stones.some((s) => s.kind === 'slab' && ctx.physics.melt.stone(a.platform, s.id)?.stage !== 'gone' && inBox(a.def.box, { x: (s.box[0] + s.box[3]) / 2, z: (s.box[2] + s.box[5]) / 2 })) ? 'keepfloor' : 'keep' };
}
/** The plates by the altar: ready, or winding up again. */ export const daisState = (ctx) => (ctx.crown?.plate === 'dead' ? { state: 'spent', why: 'winding' } : { state: 'hit', why: 'cloth' });
const NOTE = { locked: 'Not now', dead: 'Nothing behind it', running: 'It is running', cooling: 'The gutter is filling', overyou: 'It comes down on you', yourfloor: 'You are standing on it', yourring: 'You are standing under it', canopy: 'Fills its canopy', gilt: 'Washes the gilt off', loadthem: 'Lands on whoever is under it', floorthem: 'Drops the floor under them', them: 'Drenches whoever is there', load: 'Brings down what hangs there', floor: 'Opens the floor', wall: 'Opens the wall', nothing: 'Only water', cloth: 'Stops it where it is', out: 'It is out', winding: 'Winding back', bait: 'It likes to keep dry', you: 'Keeps you dry', keepfloor: 'Keeps the floor', keep: 'Keeps the salt under it' };
/** Title and small print. */
export const rainWords = (kind, { state, why }) => [state === 'locked' ? 'LOCKED' : state === 'spent' ? (kind === 'awning' ? (why === 'out' ? 'OUT' : 'SPENT') : 'SPENT') : kind === 'dais' ? 'DROP THE LEAD CLOTH' : kind === 'awning' ? 'RUN OUT THE AWNING' : 'OPEN THE SPOUT', NOTE[why] ?? ''];

const pic = (d, w, cls = '') => svg(`g.way.on${cls}`, svg('path.o', { d, 'stroke-width': w + 3.4 }), svg('path.l', { d, 'stroke-width': w })), RING = Array.from({ length: 28 }, (_, i) => [Math.cos((i * Math.PI) / 14), Math.sin((i * Math.PI) / 14)]);
/** A wall with a gap, a floor with a hole, a bell: 20 wide, 16 high. */ const ICON = { wall: 'M0 0H20V16H0ZM0 5.300H20M0 10.700H20M7 0V5.300M13 5.300V10.700M7 10.700V16', floor: 'M0 9L5 1H20L15 9ZM6 9V16M10 9V13M14 9V15', load: 'M10 0V2M4 13C6 10 5 3 10 2C15 3 14 10 16 13ZM8.500 15H11.500' };
export class RainSign {
  constructor(ctx, root) {
    this.ctx = ctx; this.title = svg('text', { y: -3 }); this.sub = svg('text.sub', { y: 17 }); this.words = svg('g', this.title, this.sub); this.found = {}; this.vel = new Vector3(); this.was = new Vector3(); this.wasT = -1;
    /* a round plate, and water that falls on a line */ this.spout = svg('g.spoutg', svg('circle.rim', { r: 27 }), svg('path.head', { d: 'M-15 -15H2C9 -15 11 -10 11 -5H4C4 -8 2 -9 -1 -9H-15Z' }), svg('path.line', { d: 'M4.500 -1V11M10.500 -1V11M-13 15H17' }));
    /* a square one, a roof of cloth and rain over it */ this.awn = svg('g.awng', svg('rect.rim', { x: -26, y: -26, width: 52, height: 52 }), svg('path.head', { d: 'M-18 6L-13 -3H13L18 6L13.500 3L9 6L4.500 3L0 6L-4.500 3L-9 6L-13.500 3Z' }), svg('path.line', { d: 'M-10 -19V-9M0 -19V-9M10 -19V-9M-7 17H7' }));
    this.tick = pic('M-11 1L-3 10L12 -10', 5.4, '.tick'); this.cross = pic('M-10 -10L10 10M10 -10L-10 10', 5.4, '.cross'); this.bar = pic('M-13 0H13', 7, '.bar'); this.mark = svg('g', { transform: 'translate(55 0)' }, this.tick, this.cross, this.bar);
    this.takes = ['wall', 'floor', 'load'].map((k) => { const n = svg('text.num', { x: 26, y: 13 }); return { k, n, el: svg(`g.take.${k}`, svg('path', { d: ICON[k] }), n) }; }); this.row = svg('g.row', this.takes.map((t) => t.el));
    this.el = svg('g.road.rainp', { transform: 'translate(86 54) scale(1.18)', opacity: '0' }, (this.plate = svg('rect.plate', { x: -37, y: -35, width: 290, height: 70 })), this.spout, this.awn, this.mark, this.words, this.row); root.append(this.el); this.clear(); for (const n of ['spout:warn', 'spout:run', 'awning:out', 'awning:tear', 'stone:gone', 'stone:laid']) ctx.events.on(n, () => (this.t = 0));
  }
  clear() { this.t = 0; this.a = 0; /** {kind, o} whose plate is in the crosshair, and which plate. */ this.at = null; this.panel = null; this.state = ''; this.why = ''; this.T = null; this.wasT = -1; this.vel.set(0, 0, 0); this._o = '0'; this._key = null; this.el.setAttribute('opacity', '0'); }
  /** How fast the Crown goes, from where it was at the last look. */
  _track() { const B = this.ctx.crown, t = this.ctx.time.now; if (!B?.active || !B.center) { this.wasT = -1; this.vel.set(0, 0, 0); return; } const dt = t - this.wasT; if (this.wasT >= 0 && dt < 1e-4) return; if (this.wasT >= 0 && dt < 0.5) this.vel.copy(B.center).sub(this.was).divideScalar(dt); else this.vel.set(0, 0, 0); this.was.copy(B.center); this.wasT = t; }
  _look(p) { const { ctx } = this; this.at = rainPlateInSight(ctx, p.eyePos, p.forward, this.found); if (!this.at) return; const { kind, o } = this.at; this.panel = this.found.panel; this.dist = this.found.dist; this.T = kind === 'spout' ? takesOf(ctx, o) : null; const s = kind === 'spout' ? spoutState(ctx, o, this.T, this.vel) : kind === 'dais' ? daisState(ctx) : awningState(ctx, o); this.state = s.state; this.why = s.why; }
  update(dt) {
    const { ctx } = this, p = ctx.player, live = ctx.convoy.train === 11 && p.alive && !p.mounted && ctx.game.state === 'playing' && !ctx.game.cinematic; if (!live) this.at = null; else if ((this.t -= dt) <= 0) { this.t = 0.08; this._track(); this._look(p); }
    this.a = damp(this.a, this.at ? 1 : 0, this.at ? 26 : 12, dt); const o = this.a < 0.02 ? '0' : this.a.toFixed(2); if (o !== this._o) { this._o = o; this.el.setAttribute('opacity', o); } if (this.at) this._draw();
  }
  _draw() {
    const { state, why, T } = this, { kind } = this.at, on = T && state !== 'locked' && state !== 'spent', n = on ? [T.walls, T.floors, T.loads] : [0, 0, 0], key = `${kind}|${state}|${why}|${n}`; if (key === this._key) return; this._key = key;
    toggle(this.el, 'awnp', kind !== 'spout'); for (const k of ['hit', 'under', 'locked', 'spent']) toggle(this.el, k, state === k); const [t, s] = rainWords(kind, this), x = state ? 80 : 40; setText(this.title, t); setText(this.sub, s); this.words.setAttribute('transform', `translate(${x} 0)`); this.row.setAttribute('transform', `translate(${x} 27)`); let w = 0; this.takes.forEach((q, i) => { q.el.style.display = n[i] ? '' : 'none'; if (!n[i]) return; q.el.setAttribute('transform', `translate(${w} 0)`); setText(q.n, n[i] > 1 ? String(n[i]) : ''); w += n[i] > 1 ? 46 : 32; });
    this.plate.setAttribute('width', String(x + 37 + 206)); this.plate.setAttribute('height', w ? '86' : '70');
  }
  /** Draw where it would come down, or what would be under the cloth. Returns whether there was anything. */
  frame(F, w, h) {
    if (!this.at || this.at.kind === 'dais' || this.state === 'locked' || this.state === 'spent') { F.hide(); return false; } const { kind, o } = this.at, P = this.ctx.convoy.get(o.platform), y = KD + 0.04, red = this.state === 'under' ? ' red' : ''; let list;
    if (kind === 'spout') { const [x, z, R] = o.def.ring; list = [{ pts: RING.map(([c, s]) => [x + c * R, z + s * R]), y, cls: `on${red}` }, ...(this.T?.slabs ?? []).map((d) => ({ box: [d.box[0], d.box[2], d.box[3], d.box[5]], y, cls: 'dry' })), ...(this.T?.hung ?? []).map((d) => ({ pts: RING.map(([c, s]) => [d.ring[0] + c * d.ring[2], d.ring[1] + s * d.ring[2]]), y, cls: `on${red}` }))]; } else list = [{ box: o.def.box, y, cls: 'cloth' }];
    F.show(this.ctx, P, list, w, h); return true;
  }
}
