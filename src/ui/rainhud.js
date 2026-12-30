// The display in the minster (train 11): what falls on the player or is about to, the word beside the health, the way to the stairs in the crypt, the water at the edge of the screen, the rain dial beside the objective, and the hints that belong to the place.
import { Vector3 } from 'three'; import { KD } from '../world/layout.js'; import { clamp01, damp } from '../core/math.js'; import { el, setStyle, setText, svg, toggle } from './dom.js'; import { bearing } from './geometry.js'; import { minsterAt } from './minsterplan.js';
const _l = new Vector3(), _w = new Vector3(), on = (ctx) => ctx.convoy.train === 11;

// ── what is over the player
/** 'stream' (two tonnes a second on them), 'crypt', 'shelter' (under an awning that is out), or ''. */
export function standing(ctx) { if (!on(ctx)) return ''; const p = ctx.player; if (p.wet === 'stream') return 'stream'; if (p.inCrypt) return 'crypt'; const id = minsterAt(ctx), P = id && ctx.convoy.get(id); if (!P) return ''; const l = P.toLocal(p.body.pos, _l); for (const a of ctx.convoyArt.awnings?.list ?? []) if (a.platform === id && a.state === 'out' && l.y < a.def.y && l.x > a.def.box[0] && l.x < a.def.box[2] && l.z > a.def.box[1] && l.z < a.def.box[3]) return 'shelter'; return ''; }
/** What is about to get the player where they stand: {what: 'stream' | 'floor' | 'load', t (seconds, 0: now), ring or rect}, the soonest, or null. Down in the crypt nothing but a stream through a hole counts. */
export function fallAhead(ctx, out = {}) {
  if (!on(ctx)) return null; const id = minsterAt(ctx), P = id && ctx.convoy.get(id); if (!P) return null; const l = P.toLocal(ctx.player.body.pos, _l), low = l.y < KD - 0.8; out.what = null; out.t = Infinity;
  for (const d of ctx.convoyArt.danger?.(id) ?? []) { if (d.t >= out.t || (low && (d.kind !== 'stream' || ctx.physics.melt.holds(id, l.x, l.z)))) continue; const r = d.ring, b = d.rect; if (r ? (l.x - r[0]) ** 2 + (l.z - r[1]) ** 2 > (r[2] + 0.3) ** 2 : !(b && l.x > b[0] - 0.2 && l.x < b[2] + 0.2 && l.z > b[1] - 0.2 && l.z < b[3] + 0.2)) continue; if (d.kind === 'floor' && Math.abs(l.y - KD) > 0.6) continue; out.what = d.kind; out.t = Math.max(0, d.t ?? 0); out.ring = r ?? null; out.rect = b ?? null; } return out.what ? out : null;
}
/** The shortest way out of it, as a direction in the world {dx, dz}. */
export function wayClear(ctx, S, out = {}) {
  const P = ctx.convoy.get(minsterAt(ctx)), l = P.toLocal(ctx.player.body.pos, _l); let x, z; if (S.ring) { x = l.x - S.ring[0]; z = l.z - S.ring[1]; if (Math.hypot(x, z) < 0.05) z = 1; } else { const [x0, z0, x1, z1] = S.rect, c = [[x0 - l.x, 0], [x1 - l.x, 0], [0, z0 - l.z], [0, z1 - l.z]].sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0]; [x, z] = c; } const w = P.dirToWorld(_w.set(x, 0, z), _w); out.dx = w.x; out.dz = w.z; return out;
}
/** The foot of the nearest stairs out of the crypt the player is in: {dx, dz (world), dist}, or null. */
export function stairsOut(ctx, out = {}) {
  const P = ctx.convoy.get(minsterAt(ctx)); if (!P?.def.crypt) return null; const l = P.toLocal(ctx.player.body.pos, _l), y = P.def.crypt.y; let best = Infinity; for (const c of (P._cryptStairs ??= P.def.colliders.filter((k) => k.kind === 'stairs' && k.run && Math.min(k.run[1], k.run[3]) < y + 0.5))) { const z = c.run[1] < c.run[3] ? c.run[0] : c.run[2], dx = c.c[0] - l.x, dz = z - l.z, d = Math.hypot(dx, dz); if (d < best) { best = d; out.x = dx; out.z = dz; } } if (best === Infinity) return null; const w = P.dirToWorld(_w.set(out.x, 0, out.z), _w); out.dx = w.x; out.dz = w.z; out.dist = best; return out;
}
const WORD = { stream: 'Under a stream', crypt: 'In the crypt', shelter: 'Under cover', '': '' }, KINDS = ['stream', 'crypt', 'shelter'];
export class RainWord {
  /** root: the block with the health in it. A roof with rain on it, or steps that go up. */
  constructor(ctx, root) { this.ctx = ctx; this.word = el('b'); this.el = el('div.raing.none', svg('svg', { viewBox: '0 0 32 28', 'aria-hidden': 'true' }, svg('path.falls', { d: 'M8 2V15M16 1V17M24 2V15M4 24C8 20 11 27 16 23S24 20 28 24' }), svg('path.steps', { d: 'M3 25H10V18H17V11H24V4H30' }), svg('path.cloth', { d: 'M2 14L7 6H25L30 14M7 1V3M16 1V3M25 1V3M7 17V25M25 17V25' })), this.word); root.append(this.el); this.clear(); }
  clear() { this.state = ''; this._paint(); }
  _paint() { toggle(this.el, 'none', !this.state); for (const s of KINDS) toggle(this.el, s, this.state === s); setText(this.word, WORD[this.state]); }
  update() { const s = this.ctx.player.alive ? standing(this.ctx) : ''; if (s !== this.state) { this.state = s; this._paint(); } }
}

const SAY = { stream: 'OUT OF THE RING', floor: 'THE FLOOR IS GOING', load: 'IT IS COMING DOWN' };
/** Over the crosshair: what is about to come down on the player or go from under them, with an arrow to the nearest place that is clear of it; in the crypt the arrow is to the stairs. And the water at the edge of the screen while they are in it. */
export class RainWarning {
  /** ret: the svg of the reticle. `edge` is a layer of its own for whoever makes this to put in its place. */
  constructor(ctx, ret) {
    this.ctx = ctx; this.arrow = svg('path.w', { d: 'M0 -176L30 -138H12V-116H-12V-138H-30Z' }); this.text = svg('text', { y: -196 }); this.el = svg('g.roofwarn.rainwarn', { style: 'display:none' }, svg('rect.plate', { x: -124, y: -222, width: 248, height: 36 }), this.arrow, this.text); this.way = svg('path.w', { d: 'M0 -172L20 -146H-20Z' }); this.far = svg('text', { y: -196 }); this.out = svg('g.stairway', { style: 'display:none' }, this.way, this.far); ret.append(this.el, this.out); this.edge = el('div.layer.edgerain', { style: 'opacity:0;display:none' }, el('i'), el('i'), el('i')); this.found = {}; this.dir = {}; this.st = {}; this.clear(); ctx.events.on('reset', () => this.clear());
  }
  clear() { this.a = this.k = this.t = this.st_ = 0; this.what = ''; this.at = null; this.up = false; for (const n of [this.el, this.out]) n.style.display = 'none'; setStyle(this.edge, 'opacity', '0'); setStyle(this.edge, 'display', 'none'); }
  /** The weight of it lands on them. */ hit(amount) { this.k = Math.min(1, this.k + 0.6 + amount / 50); }
  update(dt) {
    const { ctx } = this, p = ctx.player, live = on(ctx) && p.alive && !p.mounted && ctx.game.state === 'playing' && !ctx.game.cinematic; if (!live && !this.a && !this.k && !this.what && !this.up) return; const yaw = p.viewYaw ?? p.yaw, turn = (d) => `rotate(${((bearing(d.dx, d.dz, yaw) * 180) / Math.PI).toFixed(1)})`, S = (this.at = live ? fallAhead(ctx, this.found) : null), what = S?.what ?? '';
    if (what !== this.what) { this.what = what; this.t = 0; this.el.style.display = what ? '' : 'none'; if (what) setText(this.text, SAY[what]); } if (S && (this.t -= dt) <= 0) { this.t = 0.08; wayClear(ctx, S, this.dir); } if (S) this.arrow.setAttribute('transform', turn(this.dir));
    const Q = live && !S && p.inCrypt ? stairsOut(ctx, this.st) : null, up = !!Q; if (up !== this.up) { this.up = up; this.out.style.display = up ? '' : 'none'; } if (Q) { this.way.setAttribute('transform', turn(Q)); setText(this.far, `Stairs ${Math.max(1, Math.round(Q.dist))} m`); }
    const wet = live && p.wet === 'stream'; this.k = wet ? 1 : damp(this.k, 0, 1.8, dt); if (this.k < 0.01) this.k = 0; this.a = damp(this.a, what === 'stream' ? 0.3 : 0, 14, dt); if (this.a < 0.01) this.a = 0; const o = Math.max(this.k, this.a); setStyle(this.edge, 'display', o > 0 ? '' : 'none'); setStyle(this.edge, 'opacity', o.toFixed(2)); toggle(this.edge, 'run', wet);
  }
}

// ── the rain dial
/** From the beat `stairfoot` on, as the mission orders its checkpoints; without a mission, by where the player stands. Not in the Night Shift. */
export function dialWanted(ctx) {
  if (!on(ctx) || ctx.game.mode === 'run' || !Number.isFinite(ctx.convoyArt.minster?.left)) return false; const l = ctx.mission.checkpoints, at = (id) => l?.findIndex((c) => c.id === id) ?? -1, from = at('stairfoot'), here = at(ctx.mission.checkpoint); return from >= 0 && here >= 0 ? here >= from : ctx.player.body?.platform?.id === 'crossing';
}
/** The roofs of Basin Nine, 100 wide, standing on 0. */ const TOWN = 'M-50 0V-13H-41V-20L-35 -26L-29 -20V-15H-22V-31H-14V-15H-8V-22L-1 -29L6 -22V-15H11V-38L15 -46L19 -38V-15H27V-23H37V-12H43V-17H50V0Z', TALL = 46;
export class RainDial {
  /** root: the .hud element. The town in a round window: white as far as it still stands, an outline where it has gone. It does not run by itself and has no numbers: the mission moves it when something is lost or saved. */
  constructor(ctx, root) { this.ctx = ctx; this.root = root; this.fill = svg('rect', { x: -54, y: -TALL, width: 108, height: TALL + 2 }); this.line = svg('path.tide', { d: 'M-54 0C-45 -3 -40 3 -31 0S-17 -3 -8 0S6 3 15 0S29 -3 38 0S48 2 54 0' }); this.el = el('div.dialg.off', svg('svg', { viewBox: '-66 -88 132 88', 'aria-hidden': 'true' }, svg('clipPath', { id: 'hp-town' }, this.fill), svg('path.back', { d: 'M-63 -3V-40A63 45 0 0 1 63 -40V-3Z' }), svg('path.rain', { d: 'M-30 -72L-33 -64M-10 -78L-13 -70M12 -76L9 -68M33 -70L30 -62M-20 -62L-23 -54M22 -62L19 -54M1 -66L-2 -58' }), svg('g', { transform: 'translate(0 -10)' }, svg('path.lost', { d: TOWN }), svg('path.left', { d: TOWN, 'clip-path': 'url(#hp-town)' }), this.line)), el('span.tag', 'The town')); root.append(this.el); this.clear(); }
  clear() { this.v = 1; this.shown = false; this._k = null; toggle(this.el, 'off', true); toggle(this.el, 'going', false); toggle(this.root, 'gauged', false); }
  update(dt) {
    if (!dialWanted(this.ctx)) { if (this.shown) this.clear(); return; } const to = clamp01(this.ctx.convoyArt.minster.left); if (!this.shown) { this.shown = true; this.v = to; toggle(this.el, 'off', false); toggle(this.root, 'gauged', true); } toggle(this.el, 'going', this.v - to > 0.004); this.v = Math.abs(to - this.v) < 0.001 ? to : damp(this.v, to, 3, dt); const k = this.v.toFixed(3); if (k === this._k) return; this._k = k; const y = -TALL * this.v; /* it melts from the top down */ this.fill.setAttribute('y', y.toFixed(1)); this.line.setAttribute('transform', `translate(0 ${y.toFixed(1)})`); this.line.style.display = this.v > 0.985 || this.v < 0.02 ? 'none' : '';
  }
}

// ── hints
/** Shown when they matter, at most `times` times, never again once the player has done it. */
export const RAIN_HINTS = {
  spout: { keys: ['LMB'], text: 'Shoot the round plate and the gutter runs. Salt that stands in the ring melts', times: 3 }, awning: { keys: ['LMB'], text: 'Shoot the square plate and the awning runs out. What is under it stays dry', times: 3 }, floor: { keys: [], text: 'White floor is salt, dark floor is granite. Under a stream the white goes', times: 2 },
  crypt: { keys: [], text: 'A fall does not hurt. The arrow shows the nearest stairs up', times: 2 }, verger: { keys: [], text: 'Its umbrella keeps the rain off and your shots out. Fill it from a spout, or shoot from behind', times: 3 }, mason: { keys: [], text: 'Its coat is salt. Get it under a stream and shoot what is left', times: 3 }, tribute: { keys: ['Q'], text: 'Dash to break its hold', times: 4 },
};
const SHOW = 6, /** What the mission may call them. */ SAME = { spout: ['spout', 'gutter'], awning: ['awning'], floor: ['floor', 'slab'], crypt: ['crypt', 'stairs11'], verger: ['verger', 'umbrella'], mason: ['mason', 'coat'], tribute: ['tribute'] };
export class RainHints {
  /** show(hint or null, opts): draws it. busy(): the mission has a hint of its own up; those go first. */
  constructor(ctx, { show, busy }) {
    this.ctx = ctx; this.show = show; this.busy = busy; this.learned = new Set(); this.told = {}; this.current = null; this.t = this.rest = this.pull = 0; const e = ctx.events, mine = (id) => ({ by }) => { if (by === 'player') this.learn(id); }; e.on('spout:ping', mine('spout')); e.on('awning:ping', mine('awning')); e.on('enemy:umbrella', ({ state }) => { if (state === 'full' || state === 'broken') this.learn('verger'); }); e.on('enemy:coat', ({ on: v }) => { if (v === false) this.learn('mason'); }); e.on('enemy:death', ({ type }) => { if (type === 'verger' || type === 'mason') this.learn(type); });
    e.on('floor:gone', ({ by }) => { if (by === 'player') this.learn('floor'); }); e.on('player:crypt', ({ on: v }) => { if (!v && this.was) this.learn('crypt'); this.was = !!v; }); e.on('crown:tribute', ({ stage, time }) => { this.pull = /warn|telegraph|start|pull/.test(`${stage}`) ? (time ?? 1) + 0.5 : 0; }); e.on('player:dash', () => { if (this.pull > 0) this.learn('tribute'); }); e.on('reset', () => this.clear());
  }
  learn(id) { if (this.learned.has(id)) return; this.learned.add(id); if (this.current?.id === id) this._end(true); }
  /** The mission wants the place for one of its own. */
  yield() { if (this.current) { this.told[this.current.id]--; this.current = null; this.rest = 1; } }
  clear() { if (this.current) this._end(false); this.t = this.rest = this.pull = 0; this.was = false; }
  _end(done) { this.current = null; this.rest = 2.5; this.show(null, { done, delay: done ? 0.35 : 0 }); }
  _plate(kind) { const v = this.ctx.ui?.hud?.ret?.rain; return !!v?.at && v.at.kind === kind && v.state !== 'locked' && v.state !== 'spent' && v.dist < 34; }
  _near(type, d = 24) { const p = this.ctx.player.body.pos; for (const e of this.ctx.enemies.list ?? []) if (e.type === type && e.alive !== false && e.pos && (e.platform ? e.platform.toWorld(e.pos, _w) : _w.copy(e.pos)).distanceToSquared(p) < d * d) return true; return false; }
  /** What the player could do here and now, the most urgent first. */
  *_chances() { if (this.pull > 0) yield 'tribute'; if (this.ctx.player.inCrypt) { yield 'crypt'; return; } if (this._plate('spout')) yield 'spout'; if (this._plate('awning')) yield 'awning'; if (this._near('mason')) yield 'mason'; if (this._near('verger')) yield 'verger'; if (this.ctx.physics.melt?.at?.(this.ctx.player.body.pos)) yield 'floor'; }
  _known(id) { const M = this.ctx.mission.hints; return this.learned.has(id) || SAME[id].some((k) => M?.learned?.has?.(k)) || SAME[id].reduce((n, k) => n + (M?.told?.[k] ?? 0), this.told[id] ?? 0) >= RAIN_HINTS[id].times; }
  _pick() { for (const id of this._chances()) if (!this._known(id)) return id; return null; }
  /** Is there still a reason for the one that is up? */
  _stale(id) { if (id === 'tribute') return this.pull <= 0; if (this.pull > 0 && !this._known('tribute')) return true; if (id === 'crypt') return !this.ctx.player.inCrypt; const v = this.ctx.ui?.hud?.ret?.rain; return (id === 'spout' || id === 'awning') && v?.at?.kind === id && (v.state === 'locked' || v.state === 'spent'); }
  update(dt) {
    if (!on(this.ctx)) { if (this.current) this._end(false); return; } this.pull = Math.max(0, this.pull - dt); if (this.busy()) return; if (this.current) { const old = this._stale(this.current.id); if ((this.current.left -= dt) <= 0 || old) this._end(false); if (old) this.rest = 0.3; return; } if (this.pull > 0) this.rest = 0; if ((this.rest -= dt) > 0 || (this.t -= dt) > 0) return; this.t = 0.15; const id = this.ctx.player.alive ? this._pick() : null; if (!id) return; this.told[id] = (this.told[id] ?? 0) + 1; this.current = { id, left: SHOW }; this.show(RAIN_HINTS[id]);
  }
}
