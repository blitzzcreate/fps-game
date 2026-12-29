// The display on the Cut (train 8): the water in the shaft of Number One beside the objective, being in the water (a wet edge, one line, drops on the view afterwards), and the hints that belong to the place.
import { Vector3 } from 'three'; import { clamp01, damp } from '../core/math.js'; import { el, setStyle, svg, toggle } from './dom.js';
const _l = new Vector3();

/** From the beat `basin` on, as the mission orders its checkpoints; without a mission, by where the player stands. Not in the Night Shift. */
export function levelWanted(ctx) {
  if (ctx.convoy.train !== 8 || ctx.game.mode === 'run' || !Number.isFinite(ctx.convoyArt.pumps?.level)) return false; const l = ctx.mission.checkpoints, at = (id) => l?.findIndex((c) => c.id === id) ?? -1, from = at('basin'), here = at(ctx.mission.checkpoint);
  return from >= 0 && here >= 0 ? here >= from : ctx.player.body?.platform?.id === 'harbour';
}
/** The tube inside the gauge, top and bottom. */ const HI = -23, LO = 41;
export class ShaftGauge {
  /** root: the .hud element. It stands where the boilers of the town had their dial, and like that one has neither numbers nor a clock. */
  constructor(ctx, root) {
    this.ctx = ctx; this.root = root; const y = (k) => LO - (LO - HI) * k, ticks = Array.from({ length: 9 }, (_, i) => `M18 ${y(i / 8).toFixed(1)}h${i % 4 ? 5 : 9}`).join('');
    this.water = svg('g.water', svg('path', { d: `M-15 0C-10 -2.400 -5 2.400 0 0S10 -2.400 15 0V${LO - HI + 6}H-15Z` })); this.way = svg('path.way', { d: 'M-7 4L0 -4L7 4' });
    this.el = el('div.shaftg.off', svg('svg', { viewBox: '-38 -50 76 98', 'aria-hidden': 'true' }, svg('rect.back', { x: -36, y: -49, width: 72, height: 96, rx: 3 }), svg('clipPath', { id: 'hp-shaft' }, svg('rect', { x: -13, y: HI, width: 26, height: LO - HI })), svg('g', { 'clip-path': 'url(#hp-shaft)' }, this.water), svg('path.red', { d: `M18 ${HI}V${y(0.8)}` }), svg('path.ticks', { d: ticks }), /* the headframe over it */ svg('path.frame', { d: `M-13 ${HI}V${LO}H13V${HI}M-19 ${HI}H19M-9 ${HI}L-4 -42H4L9 ${HI}M-7 -33H7` }), svg('circle.wheel', { cy: -42, r: 5 }), svg('g', { transform: 'translate(-25 9)' }, this.way)), el('span.tag', 'The pit')); root.append(this.el); this.clear();
  }
  clear() { this.p = 0; this.shown = false; this.move = 0; toggle(this.el, 'off', true); for (const c of ['hot', 'up', 'down']) toggle(this.el, c, false); toggle(this.root, 'gauged', false); }
  update(dt) {
    if (!levelWanted(this.ctx)) { if (this.shown) this.clear(); return; } const p = clamp01(this.ctx.convoyArt.pumps.level); if (!this.shown) { this.shown = true; this.p = this.last = p; toggle(this.el, 'off', false); toggle(this.root, 'gauged', true); }
    /* the arrow stays for a moment after the last change */ const d = p - this.last; this.last = p; if (Math.abs(d) > 1e-6) { this.dir = Math.sign(d); this.move = 0.6; } else this.move = Math.max(0, this.move - dt); toggle(this.el, 'up', this.move > 0 && this.dir > 0); toggle(this.el, 'down', this.move > 0 && this.dir < 0);
    this.p = damp(this.p, p, 3, dt); const t = this.ctx.time.real; setStyle(this.water, 'transform', `translate(${(Math.sin(t * 0.9) * 2).toFixed(1)}px, ${(LO - (LO - HI) * this.p + Math.sin(t * 1.7) * 0.7).toFixed(1)}px)`); toggle(this.el, 'hot', this.p >= 0.8);
  }
}

/** Drops on a sheet of 100 by 100: [x, y, size, how far it runs]. More of them towards the edges, none over the crosshair. rand: 0..1. */
export function drops(rand, n = 30) { const l = []; for (let i = 0; l.length < n && i < n * 6; i++) { const x = rand() * 100, y = rand() * 96, d = Math.hypot((x - 50) * 1.3, y - 50); if (d < 20 || rand() * 60 > d) continue; l.push([x, y, 0.5 + rand() ** 2 * 2.1, rand() < 0.45 ? 5 + rand() * 16 : 0]); } return l; }
export class Wet {
  /** The line goes into the .hud element; `edge` and `glass` are layers of their own for whoever makes this to put in their place. */
  constructor(ctx, hud) {
    this.ctx = ctx; this.a = 0; this.t = 0; this.was = false; this.edge = el('div.layer.edgewet', { style: 'opacity:0' }); this.glass = el('div.layer.glass', { style: 'display:none' }); this.line = el('div.swim.off', el('b', 'Swimming'), el('span', 'No hands for a gun')); hud.append(this.line); const e = ctx.events;
    /* off her boathook one is as wet as out of a lock */ e.on('player:aboard', () => { if (ctx.convoy.train === 8) this.out(); }); e.on('reset', () => this.clear());
  }
  clear() { this.a = 0; this.t = 0; this.was = false; toggle(this.line, 'off', true); this.glass.style.display = 'none'; setStyle(this.edge, 'opacity', '0'); }
  /** Out of the water: drops for a second. */
  out() { this.t = 1.3; this.glass.replaceChildren(...drops(Math.random).map(([x, y, s, run]) => el(`i${run ? '.run' : ''}`, { style: `left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:${s.toFixed(2)}em;height:${(s * (run ? 1.5 : 1.12)).toFixed(2)}em;--run:${run.toFixed(0)}vh` }))); this.glass.style.display = ''; }
  update(dt) {
    const p = this.ctx.player, on = this.ctx.convoy.train === 8 && p.alive, swim = on && !!p.swimming, lost = on && !!p.overboard; toggle(this.line, 'off', !swim || lost); if (this.was && !swim && on && !lost) this.out(); this.was = swim;
    const to = lost || (swim && p.under) || (on && p.washed) ? 1 : swim ? 0.8 : 0; if (this.a || to) { this.a = damp(this.a, to, to > this.a ? 9 : 3, dt); if (!to && this.a < 0.01) this.a = 0; setStyle(this.edge, 'opacity', (this.a * (0.93 + 0.07 * Math.sin(this.ctx.time.real * 2.1))).toFixed(2)); toggle(this.edge, 'deep', to === 1); }
    if (this.t > 0 && ((this.t -= dt) <= 0 || swim)) { this.t = 0; this.glass.style.display = 'none'; }
  }
}

/** Shown when they matter, at most `times` times, never again once the player has done it. */
export const CUT_HINTS = {
  paddle: { keys: ['LMB'], text: 'Shoot the amber plate to let the water run. The arrow is where it goes', times: 3 }, barge: { keys: [], text: 'Step onto the barge. It goes up and down with the water', times: 3 }, swim: { keys: ['Space'], text: 'No guns while you swim. Jump pulls you out at a low edge', times: 3 },
  rung: { keys: [], text: 'Walk or swim into the rungs to climb them', times: 3 }, chain: { keys: ['Q'], text: 'Dash to snap the chain', times: 4 },
};
const SHOW = 6, /** What the mission may call them. */ SAME = { paddle: ['paddle', 'plate', 'gate', 'race'], /* its `float` is the diver's */ barge: ['barge'], swim: ['swim', 'water'], rung: ['rung', 'rungs', 'ladder'], chain: ['chain', 'hooked', 'hook', 'diver'] };
export class CutHints {
  /** show(hint or null, opts): draws it. busy(): the mission has a hint of its own up; those go first. */
  constructor(ctx, { show, busy }) {
    this.ctx = ctx; this.show = show; this.busy = busy; this.learned = new Set(); this.rungs = new Map(); this.told = {}; this.current = null; this.t = this.rest = this.rode = 0; const e = ctx.events; e.on('paddle:ping', ({ by }) => { if (by === 'player') this.learn('paddle'); }); e.on('player:tether', ({ on, reason }) => { if (!on && reason === 'dash') this.learn('chain'); });
    /* pulled out by themselves; over two metres it was the rungs */ e.on('player:mantle', ({ height }) => { if (ctx.convoy.train !== 8) return; if (height > 2.05) this.learn('rung'); if (ctx.player.swimming) this.learn('swim'); }); e.on('reset', () => this.clear());
  }
  learn(id) { if (this.learned.has(id)) return; this.learned.add(id); if (this.current?.id === id) this._end(true); }
  /** The mission wants the place for one of its own. */
  yield() { if (this.current) { this.told[this.current.id]--; this.current = null; this.rest = 1; } }
  clear() { if (this.current) this._end(false); this.t = this.rest = this.rode = 0; }
  _end(done) { this.current = null; this.rest = 2.5; this.show(null, { done, delay: done ? 0.35 : 0 }); }
  _rungsOf(P) { let l = this.rungs.get(P); if (!l) this.rungs.set(P, (l = P.markersOf('rung'))); return l; }
  /** Rungs within reach that lead up from here. */
  _rung() { const b = this.ctx.player.body; for (const P of this.ctx.convoy.trainCars(8)) { if (Math.abs(b.pos.z - P.position.z) > P.size[2] / 2 + 1) continue; const l = P.toLocal(b.pos, _l); for (const m of this._rungsOf(P)) if ((m.top ?? m.pos.y + 5) > l.y + 1.4 && l.y > m.pos.y - 0.6 && Math.hypot(m.pos.x - l.x, m.pos.z - l.z) < 2.6) return true; } return false; }
  /** A barge one could step onto: its deck about level or as low as a crate, its side a stride away. */
  _barge() { const b = this.ctx.player.body; for (const v of this.ctx.convoy.barges ?? []) { const B = v.platform; if (!B?.enabled || B === b.platform || b.platform?.def?.barge) continue; const l = B.toLocal(b.pos, _l), dy = l.y; if (dy > -1.5 && dy < 1.6 && Math.abs(l.x) < B.size[0] / 2 + 3 && Math.abs(l.z) < B.size[2] / 2 + 3) return true; } return false; }
  /** What the player could do here and now, the most urgent first. */
  *_chances() { const { ctx } = this, p = ctx.player, v = ctx.ui?.hud?.ret?.paddle; if (p.tethered) yield 'chain'; if (p.swimming) { yield 'swim'; if (this._rung()) yield 'rung'; return; } if (v?.at && v.state !== 'locked' && v.state !== 'spent' && v.dist < 30) yield 'paddle'; if (this._barge()) yield 'barge'; if (this._rung()) yield 'rung'; }
  _known(id) { const M = this.ctx.mission.hints; return this.learned.has(id) || SAME[id].some((k) => M?.learned?.has?.(k)) || SAME[id].reduce((n, k) => n + (M?.told?.[k] ?? 0), this.told[id] ?? 0) >= CUT_HINTS[id].times; }
  _pick() { for (const id of this._chances()) if (!this._known(id)) return id; return null; }
  /** Is there still a reason for the one that is up? */
  _stale(id) { const p = this.ctx.player, v = this.ctx.ui?.hud?.ret?.paddle; return id === 'paddle' && v?.at && (v.state === 'locked' || v.state === 'spent') ? true : id === 'chain' ? !p.tethered : id === 'swim' ? !p.swimming : p.swimming ? id !== 'rung' : false; }
  update(dt) {
    const p = this.ctx.player; if (this.ctx.convoy.train !== 8 || p.overboard) { if (this.current) this._end(false); return; } if (!this.learned.has('barge')) { this.rode = p.body.platform?.def?.barge ? this.rode + dt : 0; if (this.rode > 1.5) this.learn('barge'); }
    if (this.busy()) return; if (this.current) { const old = this._stale(this.current.id); if ((this.current.left -= dt) <= 0 || old) this._end(false); if (old) this.rest = 0.3; return; } if (p.tethered) this.rest = 0; if ((this.rest -= dt) > 0 || (this.t -= dt) > 0) return; this.t = 0.15; const id = p.alive ? this._pick() : null; if (!id) return; this.told[id] = (this.told[id] ?? 0) + 1; this.current = { id, left: SHOW }; this.show(CUT_HINTS[id]);
  }
}
