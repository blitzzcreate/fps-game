// Beside the crosshair while the player looks at a plate of the electric works (train 10). Round, on a post beside its bar: a breaker, which makes the bar live. Square, on a standpipe: brine for the pan under it.
// A tick when a robot would be caught, a cross when the player would, a bar when there is nothing to be had from it. Under the words of a breaker the run it would make, a small square a pan: filled where there is brine to carry it, hollow where it stops. The pans it would reach are framed in the picture.
import { Vector3 } from 'three'; import { SD, VOLT } from '../world/layout.js'; import { damp } from '../core/math.js'; import { setText, svg, toggle } from './dom.js'; import { aim } from './dropsign.js'; import { clip } from './pitsign.js'; import { partOf } from './draught.js'; import { plateAt } from './platesign.js';
const _q = new Vector3(), _e = new Vector3(), _c = new Vector3(), _at = {}, _r = [];
/** Longer runs than this are drawn with a plus behind them. */ export const ROW = 9;

/** {kind: 'breaker' | 'pipe', o} whose plate is in the crosshair, whether or not it would answer, or null. Not one that has been hit already and is about to act. out.panel: which of its plates; out.dist: how far off. */
export function voltPlateInSight(ctx, eye, dir, out = {}) {
  out.panel = null; out.dist = Infinity; if (ctx.convoy.train !== 10) return null; const A = ctx.convoyArt; let kind = null, best = null, bs = 1;
  const look = (k, o) => { if (!ctx.convoy.get(o.platform)?.enabled) return; const l = o.def?.panels ?? []; for (let i = 0; i < l.length; i++) { const p = plateAt(ctx, o, i, _q); if (!p) continue; const s = aim(ctx, eye, dir, p, bs); if (s < bs) { bs = s; best = o; kind = k; out.panel = l[i]; out.dist = eye.distanceTo(p); } } };
  for (const b of A.bars?.list ?? []) if (b.state !== 'warn') look('breaker', b); for (const w of A.pipes?.list ?? []) if (w.state !== 'warn' && w.state !== 'running') look('pipe', w); return best ? { kind, o: best } : null;
}
const defOf = (ctx, b) => ctx.convoy.get(b.platform)?.def, feet = (e, out) => (e.platform ? e.platform.toWorld(e.pos, out) : out.copy(e.pos)), inBox = (b, x, z) => x > b[0] && x < b[2] && z > b[1] && z < b[3];
/** Where a shot at this breaker would run as things stand now: {bars: [id], pans: [{id, wet, t}]}, the pans in the order the current comes to them; one that is not wet is where it stops. */
export function runOf(ctx, b, out = { bars: [], pans: [] }) {
  const D = defOf(ctx, b); out.bars.length = out.pans.length = 0; if (!D) return out; const way = ctx.physics.current.reach(b.platform, b.id, _r); for (const q of way) if (q.kind === 'bar') out.bars.push(q.id); else if (D.pans.some((p) => p.id === q.id)) /* a jumper's lead is no pan of the works */ out.pans.push({ id: q.id, wet: true, t: q.t });
  for (const id of out.bars) for (const p of D.bars.find((x) => x.id === id)?.pans ?? []) if (!out.pans.some((x) => x.id === p)) out.pans.push({ id: p, wet: false, t: 0 }); return out;
}
/** Would a run take a body with its feet at p (world)? 'pan', 'bar' or ''. insulated bodies stand in nobody's circuit, but a live bar strikes all the same. */
export function caught(ctx, b, run, p) {
  const C = ctx.physics.current, a = C.at(p, _at); if (a && a.platform === b.platform && !a.insulated && (a.lead ? run.bars.includes(a.rec.bars[0]?.bar) : run.pans.some((x) => x.wet && x.id === a.pan))) return 'pan';
  const P = ctx.convoy.get(b.platform), l = P.toLocal(p, _c); for (const id of run.bars) { const q = C.bar(b.platform, id); if (q && nearBar(q, l)) return 'bar'; } return '';
}
/** Within reach of a bar (a record of core/current.js), were it live? l: on the platform. */
export function nearBar(q, l, pad = 0) { const R = VOLT.reach + pad, dy = Math.max(0, l.y - q.y, q.y - 0.9 - (l.y + 1.8)); if (dy >= R) return false; for (const s of q.segs) { const t = s.l2 > 0 ? Math.max(0, Math.min(1, ((l.x - s.x) * s.dx + (l.z - s.z) * s.dz) / s.l2)) : 0; if (Math.hypot(l.x - s.x - s.dx * t, l.z - s.z - s.dz * t, dy) < R) return true; } return false; }
/** What a run would do to the Charge: in phase one 'chains' (it hangs over a pan that goes live), in phase two 'tier' (a tier under crust stands over one), or ''. vel: how fast it goes, in the world, or null. */
export function chargeOver(ctx, b, run, vel = null) {
  const B = ctx.charge, D = defOf(ctx, b); if (!B?.active || B.dying || b.platform !== 'beds' || !D) return ''; const wet = run.pans.filter((p) => p.wet);
  if (B.phase === 2) { for (const m of D.markers) { if (!/^tier_\d$/.test(m.name) || !wet.some((p) => p.id === m.pan)) continue; const q = partOf(B, m.name); if (q?.alive !== false && !q?.open) return 'tier'; } return ''; }
  if (B.phase !== 1 || !B.center) return ''; const c = ctx.convoy.get('beds').toLocal(B.center, _c); return wet.some((p) => { const t = VOLT.warn + p.t; return inBox(D.pans.find((x) => x.id === p.id).box, c.x + (vel?.x ?? 0) * t, c.z + (vel?.z ?? 0) * t); }) ? 'chains' : '';
}
/** {state, why, n} of a breaker's plate. state: 'locked' or 'spent' (a bar), 'under' (the player would be struck), 'hit' (a robot or the Charge would), or ''. run: from runOf(). n: how many pans it runs through. */
export function breakerState(ctx, b, panel, run = runOf(ctx, b), vel = null) {
  const n = run.pans.reduce((k, p) => k + +p.wet, 0), say = (state, why) => ({ state, why, n }); if (b.locked || b.dead?.has?.(panel)) return say('locked', 'locked'); if (b.state !== 'ready') return say('spent', b.state === 'live' ? 'live' : 'cooling'); const A = ctx.convoyArt; if (A.bars?.lit && !A.bars.lit(b, panel)) return say('locked', 'dead');
  const me = caught(ctx, b, run, ctx.player.body.pos); if (me) return say('under', me === 'bar' ? 'bar' : 'brine'); const big = chargeOver(ctx, b, run, vel); if (big) return say('hit', big);
  /* a condenser that is not earthed drinks its pan before anybody else in it feels anything */ const list = (ctx.enemies.list ?? []).filter((e) => e.alive !== false && e.pos), dry = new Set(); for (const e of list) if (e.type === 'condenser' && !e.earthed) { const a = ctx.physics.current.at(feet(e, _e), _at); if (a && !a.insulated && a.platform === b.platform) dry.add(a.pan); } let drunk = false;
  for (const e of list) { const how = caught(ctx, b, run, feet(e, _e)); if (!how) continue; if (e.type === 'condenser' && !e.earthed) { drunk = true; continue; } if (how === 'pan' && dry.has(_at.pan)) continue; return say('hit', 'them'); } if (drunk) return say('', 'drinks');
  for (const id of run.bars) for (const m of defOf(ctx, b).motors ?? []) if (m.bar === id) { const q = A.motors?.get?.(b.platform, m.id); if (!q || q.state !== 'open') return say('', m.kind); } return say('', n ? 'runs' : run.pans.length ? 'stops' : 'bar');
}
/** {state, why} of a standpipe's plate. Being in its pan costs nobody anything until somebody makes it live. */
export function pipeState(ctx, w) {
  if (w.locked) return { state: 'locked', why: 'locked' }; if (w.state !== 'ready') return { state: 'spent', why: 'wet' }; const A = ctx.convoyArt; if (A.pipes?.lit && !A.pipes.lit(w)) return { state: 'locked', why: 'dead' }; const a = ctx.physics.current.at(ctx.player.body.pos, _at); if (a && a.pan === w.pan && a.platform === w.platform && !a.insulated) return { state: '', why: 'mine' };
  const joins = (defOf(ctx, w)?.bars ?? []).filter((b) => b.pans.includes(w.pan)).length; return { state: '', why: joins > 1 ? 'joins' : 'fills' };
}
const NOTE = { locked: 'Not now', dead: 'Nothing behind it', live: 'It is live', cooling: 'Give it a moment', brine: 'You are standing in it', bar: 'You are too near the bar', them: 'Takes whoever is in it', chains: 'Goes up its chains', tier: 'Cracks the crust off a tier', drinks: 'The condenser drinks it', shutter: 'Runs the shutter', walkway: 'Runs the walkway out', stops: 'Stops at a dry pan', wet: 'Full already', mine: 'You are standing in it', joins: 'Joins two bars', fills: 'Brine will carry' };
/** Title and small print. */
export function voltWords(kind, { state, why, n = 0 }) { const t = state === 'locked' ? 'LOCKED' : state === 'spent' ? (kind === 'pipe' ? 'WET' : 'SPENT') : kind === 'pipe' ? 'WET THE PAN' : 'THROW THE BREAKER'; return [t, why === 'runs' ? `Runs through ${n === 1 ? 'one pan' : `${n} pans`}` : why === 'bar' && state === '' ? 'Only the bar' : NOTE[why] ?? '']; }

/** Outlines over the picture: the pans a shot would run through, and thinner the dry ones it stops at. */
export class RunFrame {
  constructor(root, kind = 'voltframe') { this.el = svg(`svg.bayframe.${kind}`, { 'aria-hidden': 'true', style: 'display:none' }); root.append(this.el); this.pool = []; this.on = false; }
  hide() { if (this.on) { this.on = false; this.el.style.display = 'none'; } }
  /** list: [{box or pts: [[x, z], ...], y, cls}] on the platform P. Points of three numbers are places of their own, for what does not lie flat. */
  show(ctx, P, list, w, h) {
    if (!P || !(w > 0) || !list.length) return this.hide(); const cam = ctx.camera, f = h / 2 / Math.tan((cam.fov * Math.PI) / 360);
    for (let i = 0; i < Math.max(list.length, this.pool.length); i++) { const n = (this.pool[i] ??= this.el.appendChild(svg('path'))), q = list[i]; let d = ''; if (q) { const pts = q.pts ?? [[q.box[0], q.box[1]], [q.box[2], q.box[1]], [q.box[2], q.box[3]], [q.box[0], q.box[3]]], c = clip(pts.map((v) => P.toWorld(v.length > 2 ? new Vector3(...v) : new Vector3(v[0], q.y, v[1])).applyMatrix4(cam.matrixWorldInverse))); if (c.length > 2) d = `M${c.map((v) => `${(w / 2 + (v.x * f) / -v.z).toFixed(1)} ${(h / 2 - (v.y * f) / -v.z).toFixed(1)}`).join('L')}Z`; } if (n._d !== d) { n._d = d; n.setAttribute('d', d); } const k = q ? q.cls : ''; if (n._k !== k) { n._k = k; n.setAttribute('class', k); } }
    if (!this.on) { this.on = true; this.el.style.display = ''; }
  }
}

const pic = (d, w, cls = '') => svg(`g.way.on${cls}`, svg('path.o', { d, 'stroke-width': w + 3.4 }), svg('path.l', { d, 'stroke-width': w }));
export class VoltSign {
  constructor(ctx, root) {
    this.ctx = ctx; this.title = svg('text', { y: -3 }); this.sub = svg('text.sub', { y: 17 }); this.words = svg('g', this.title, this.sub); this.found = {}; this.run = { bars: [], pans: [] }; this.vel = new Vector3(); this.was = new Vector3(); this.wasT = -1;
    /* the knife switch across a round plate, half thrown */ this.brk = svg('g.breaker', svg('circle.rim', { r: 27 }), svg('path.line', { d: 'M-19 7H-9M9 7H19' }), svg('path.head', { d: 'M-11 4L10 -14L14 -9L-7 10ZM6 3H12V11H6Z' }));
    /* a square plate, and the brine standing in it */ this.pipe = svg('g.pipe', svg('rect.rim', { x: -26, y: -26, width: 52, height: 52 }), svg('path.head', { d: 'M-9 -19H9V-13H3V-5H-3V-13H-9ZM-6 -2H6L0 5Z' }), svg('path.line', { d: 'M-18 13C-12 9 -6 17 0 13S12 9 18 13' }));
    this.tick = pic('M-11 1L-3 10L12 -10', 5.4, '.tick'); this.cross = pic('M-10 -10L10 10M10 -10L-10 10', 5.4, '.cross'); this.bar = pic('M-13 0H13', 7, '.bar'); this.mark = svg('g', { transform: 'translate(55 0)' }, this.tick, this.cross, this.bar);
    this.cells = Array.from({ length: ROW }, (_, i) => svg('rect', { x: i * 20, y: 0, width: 13, height: 13 })); this.more = svg('path.more', { d: `M${ROW * 20 + 1} 6.500h9m-4.500 -4.500v9` }); this.row = svg('g.row', ...this.cells, this.more);
    this.el = svg('g.road.voltp', { transform: 'translate(86 54) scale(1.18)', opacity: '0' }, (this.plate = svg('rect.plate', { x: -37, y: -35, width: 270, height: 70 })), this.brk, this.pipe, this.mark, this.words, this.row); root.append(this.el); this.clear(); for (const n of ['charge:lock', 'bar:warn', 'bar:live', 'pan:live', 'pan:state', 'pipe:run', 'enemy:earthed']) ctx.events.on(n, () => (this.t = 0));
  }
  clear() { this.t = 0; this.a = 0; /** {kind, o} whose plate is in the crosshair, and which plate. */ this.at = null; this.panel = null; this.state = ''; this.why = ''; this.n = 0; this.wasT = -1; this.vel.set(0, 0, 0); this._o = '0'; this._key = null; this.el.setAttribute('opacity', '0'); }
  /** How fast the Charge goes, from where it was at the last look. */
  _track() { const B = this.ctx.charge, t = this.ctx.time.now; if (!B?.active || !B.center) { this.wasT = -1; this.vel.set(0, 0, 0); return; } const dt = t - this.wasT; if (this.wasT >= 0 && dt < 1e-4) return; if (this.wasT >= 0 && dt < 0.5) this.vel.copy(B.center).sub(this.was).divideScalar(dt); else this.vel.set(0, 0, 0); this.was.copy(B.center); this.wasT = t; }
  _look(p) { const { ctx } = this; this.at = voltPlateInSight(ctx, p.eyePos, p.forward, this.found); if (!this.at) return; const { kind, o } = this.at; this.panel = this.found.panel; this.dist = this.found.dist; if (kind === 'breaker') runOf(ctx, o, this.run); const s = kind === 'breaker' ? breakerState(ctx, o, this.panel, this.run, this.vel) : pipeState(ctx, o); this.state = s.state; this.why = s.why; this.n = s.n ?? 0; }
  update(dt) {
    const { ctx } = this, p = ctx.player, live = ctx.convoy.train === 10 && p.alive && !p.mounted && ctx.game.state === 'playing' && !ctx.game.cinematic; if (!live) this.at = null; else if ((this.t -= dt) <= 0) { this.t = 0.08; this._track(); this._look(p); }
    this.a = damp(this.a, this.at ? 1 : 0, this.at ? 26 : 12, dt); const o = this.a < 0.02 ? '0' : this.a.toFixed(2); if (o !== this._o) { this._o = o; this.el.setAttribute('opacity', o); } if (this.at) this._draw();
  }
  _draw() {
    const { state, why, n } = this, { kind } = this.at, brk = kind === 'breaker', cells = brk && state !== 'locked' && state !== 'spent' ? this.run.pans : [], key = `${kind}|${state}|${why}|${n}|${cells.map((c) => +c.wet).join('')}`; if (key === this._key) return; this._key = key;
    toggle(this.el, 'pipep', !brk); for (const k of ['hit', 'under', 'locked', 'spent']) toggle(this.el, k, state === k); const [t, s] = voltWords(kind, this), x = state ? 80 : 40; setText(this.title, t); setText(this.sub, s); this.words.setAttribute('transform', `translate(${x} 0)`); this.row.setAttribute('transform', `translate(${x} 29)`);
    this.plate.setAttribute('width', String(x + 37 + 192)); this.plate.setAttribute('height', cells.length ? '86' : '70'); this.cells.forEach((c, i) => { c.setAttribute('class', cells[i] ? (cells[i].wet ? 'wet' : 'dry') : 'no'); }); this.more.setAttribute('class', cells.length > ROW ? 'more' : 'no');
  }
  /** Draw where it would go. Returns whether there was anything. */
  frame(F, w, h) {
    if (!this.at || this.state === 'locked' || this.state === 'spent') { F.hide(); return false; } const { ctx } = this, { kind, o } = this.at, P = ctx.convoy.get(o.platform), D = P.def, me = this.state === 'under' ? ctx.physics.current.at(ctx.player.body.pos, _at)?.pan : null, list = (kind === 'breaker' ? this.run.pans : [{ id: o.pan, wet: true }]).map((q) => { const d = D.pans.find((k) => k.id === q.id); return { box: d.box, y: (d.trench ? SD : d.y) + 0.04, cls: !q.wet ? 'dry' : q.id === me ? 'on red' : 'on' }; });
    F.show(ctx, P, list, w, h); return list.length > 0;
  }
}
