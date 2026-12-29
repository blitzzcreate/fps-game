// The display in the ice works (train 9): how far up the Cut the cold stands, beside the objective; frost growing in from the corners while the player is held; and the hints that belong to the place.
import { clamp01, damp } from '../core/math.js'; import { el, setStyle, svg, toggle } from './dom.js'; import { arcPath } from './geometry.js';
import { Vector3 } from 'three'; const _c = new Vector3();

/** From the beat `plant` on, as the mission orders its checkpoints; without a mission, by where the player stands. Not in the Night Shift. */
export function coldWanted(ctx) {
  if (ctx.convoy.train !== 9 || ctx.game.mode === 'run' || !Number.isFinite(ctx.convoyArt.plant?.cold)) return false; const l = ctx.mission.checkpoints, at = (id) => l?.findIndex((c) => c.id === id) ?? -1, from = at('plant'), here = at(ctx.mission.checkpoint);
  return from >= 0 && here >= 0 ? here >= from : ctx.player.body?.platform?.id === 'pond';
}
/** Angle of the hand: a fan, warm on the left, cold on the right. */ const fan = (v) => -1.12 + 2.24 * clamp01(v), /** From here on the ticks are white. */ HARD = 0.8;
/** A crystal of six arms round the origin. */ const flake = (R) => Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 3, p = (r, b) => `${(Math.sin(b) * r).toFixed(1)} ${(-Math.cos(b) * r).toFixed(1)}`; return `M0 0L${p(R, a)}M${p(R * 0.95, a - 0.42)}L${p(R * 0.58, a)}L${p(R * 0.95, a + 0.42)}`; }).join('');
export class ColdDial {
  /** root: the .hud element. The dial from the wall of the engine house, where the boilers of the town had theirs. No numbers, no clock. */
  constructor(ctx, root) {
    this.ctx = ctx; this.root = root; const Y = 26, at = (k, v) => `${(Math.sin(fan(v)) * k).toFixed(1)} ${(-Math.cos(fan(v)) * k).toFixed(1)}`, ticks = Array.from({ length: 11 }, (_, i) => `M${at(56, i / 10)}L${at(i % 5 ? 50 : 45, i / 10)}`).join('');
    this.arc = svg('path.rime'); this.hand = svg('g', svg('path.hand', { d: 'M-3 6L-1.200 -47H1.200L3 6Z' })); this.fan = svg('g', { transform: `translate(0 ${Y})` }, svg('path.back', { d: `M0 14L${at(66, -0.12)}A66 66 0 0 1 ${at(66, 1.12)}Z` }), svg('path.hard', { d: arcPath(60, fan(HARD), fan(1)) }), this.arc, svg('path.ticks', { d: ticks }), svg('path.flake', { d: flake(8), transform: 'translate(0 -25)' }), this.hand, svg('circle.hub', { r: 5 }));
    this.el = el('div.coldg.off', svg('svg', { viewBox: '-66 -44 132 88', 'aria-hidden': 'true' }, this.fan), el('span.tag', 'The cold')); root.append(this.el); this.clear(); const e = ctx.events; /* a cold snap: it climbs while the walls ring, and is spent when it has gone out */ e.on('trustee:snap', ({ stage, time }) => { this.snap = stage === 'warn' ? { t: 0, T: Math.max(0.1, time || 1.6) } : null; if (stage === 'blow') this.blown = 0.5; });
    for (const n of ['trustee:phase', 'trustee:dying', 'trustee:stagger']) e.on(n, () => (this.snap = null));
  }
  clear() { this.p = 0; this.shown = false; this.snap = null; this.blown = 0; toggle(this.el, 'off', true); toggle(this.el, 'hard', false); toggle(this.el, 'blow', false); toggle(this.root, 'gauged', false); }
  update(dt) {
    if (!coldWanted(this.ctx)) { if (this.shown) this.clear(); return; } let v = clamp01(this.ctx.convoyArt.plant.cold); if (!this.shown) { this.shown = true; this.p = v; toggle(this.el, 'off', false); toggle(this.root, 'gauged', true); }
    const S = this.snap; if (S) { S.t += dt; v = Math.max(v, v + (1 - v) * clamp01(S.t / S.T)); if (S.t > S.T + 0.6) this.snap = null; /* the blow never came */ } this.blown = Math.max(0, this.blown - dt); this.p = damp(this.p, v, S ? 9 : 3, dt); const t = this.ctx.time.real, a = fan(this.p) + (S ? 0.035 : 0.006) * (Math.sin(t * 43) + 0.6 * Math.sin(t * 67 + 1));
    setStyle(this.hand, 'transform', `rotate(${a.toFixed(3)}rad)`); const d = this.p > 0.01 ? arcPath(60, fan(0), fan(this.p)) : ''; if (this._d !== d) { this._d = d; this.arc.setAttribute('d', d); } toggle(this.el, 'hard', this.p >= HARD); toggle(this.el, 'blow', !!S || this.blown > 0);
  }
}

/**
 * Ferns of frost out of the corner 0,0 of a sheet of 100 by 100: {stem, twig, leaf}, each a list of strokes of one length, so that they can be drawn on from where they start. rand: 0..1.
 */
export const FERN = { stem: 46, twig: 13, leaf: 4.6 };
export function ferns(rand, n = 7) {
  const out = { stem: '', twig: '', leaf: '' }, f = (v) => v.toFixed(1), line = (k, x, y, a, l) => { const p = [x + Math.cos(a) * l, y + Math.sin(a) * l]; out[k] += `M${f(x)} ${f(y)}L${f(p[0])} ${f(p[1])}`; return p; };
  for (let i = 0; i < n; i++) { /* the ones along the edges start further out */ const u = n > 1 ? i / (n - 1) : 0.5, a = 0.08 + u * (Math.PI / 2 - 0.16) + (rand() - 0.5) * 0.12, side = u - 0.5, x = side < 0 ? -side * 44 * rand() : 0, y = side > 0 ? side * 44 * rand() : 0, l = FERN.stem * (0.62 + rand() * 0.38); line('stem', x, y, a, l);
    for (let d = 7 + rand() * 3; d < l - 1; d += 3.6 + rand() * 1.8) for (const s of [-1, 1]) { const b = a + s * (0.98 + rand() * 0.16), L = FERN.twig * (1 - (d / l) * 0.72) * (0.7 + rand() * 0.3), bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d; line('twig', bx, by, b, L); for (let e = 2.4; e < L - 1; e += 2.3) for (const q of [-1, 1]) line('leaf', bx + Math.cos(b) * e, by + Math.sin(b) * e, b + q * 1.02, FERN.leaf * (1 - (e / L) * 0.7) * (0.7 + rand() * 0.3)); } } return out;
}
/** Always the same ferns. */ const dice = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) >>> 0) / 4294967296;
/** How much of it there is at once, before it goes on growing. */ const START = 0.42;
export class FrostEdge {
  /** `edge` is a layer of its own for whoever makes this to put in its place. */
  constructor(ctx) {
    this.ctx = ctx; this.a = 0; this.g = 0; this.edge = el('div.layer.edgefrost', { style: 'opacity:0;display:none' }, ['tl', 'tr', 'br', 'bl'].map((c, i) => { const F = ferns(dice(11 + i * 7)); return svg(`svg.fern.${c}`, { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, Object.entries(F).map(([k, d]) => svg(`path.${k}`, { d }))); })); ctx.events.on('reset', () => this.clear());
    ctx.events.on('player:held', ({ on, reason }) => { if (!on) this.quick = reason === 'dash'; });
  }
  clear() { this.a = this.g = 0; this.quick = false; setStyle(this.edge, 'opacity', '0'); setStyle(this.edge, 'display', 'none'); }
  update(dt) {
    const p = this.ctx.player, H = p.alive ? p.held : null; if (!H && !this.a) return; if (H) { if (!this.a) this.g = 0; const k = clamp01(1 - (H.left ?? 0) / Math.max(0.1, H.seconds ?? 2)), to = START + (1 - START) * k; this.g = damp(this.g, to, 9, dt); this.a = damp(this.a, 1, 14, dt); this.quick = false; }
    else { /* a dash breaks it, otherwise it lets go slowly */ this.a = damp(this.a, 0, this.quick ? 13 : 4, dt); if (this.a < 0.015) return this.clear(); }
    setStyle(this.edge, 'display', ''); setStyle(this.edge, 'opacity', this.a.toFixed(2)); const g = this.g.toFixed(3); if (this._g !== g) { this._g = g; this.edge.style.setProperty('--g', g); }
  }
}

/** Shown when they matter, at most `times` times, never again once the player has done it. */
export const ICE_HINTS = {
  cold: { keys: ['LMB'], text: 'Shoot the round plate and the water freezes over', times: 3 }, salt: { keys: ['LMB'], text: 'Shoot the square plate and the salt comes down. It goes through ice', times: 3 }, ice: { keys: ['C'], text: 'Slide on the ice. It carries you for as long as you hold it', times: 3 },
  held: { keys: ['Q'], text: 'Dash to break out of the ice', times: 4 }, coat: { keys: [], text: 'Its coat of rime stops bullets. Salt takes it off', times: 3 },
};
const SHOW = 6, /** What the mission may call them. */ SAME = { cold: ['cold', 'freeze'], salt: ['salt', 'hopper'], ice: ['ice', 'slide_ice', 'skid'], held: ['held', 'hold'], coat: ['coat', 'rime', 'sealer'] }, /** How close one with a coat has to be, m. */ MEET = 26;
export class IceHints {
  /** show(hint or null, opts): draws it. busy(): the mission has a hint of its own up; those go first. */
  constructor(ctx, { show, busy }) {
    this.ctx = ctx; this.show = show; this.busy = busy; this.learned = new Set(); this.told = {}; this.current = null; this.t = this.rest = this.stood = 0; const e = ctx.events, mine = (id) => ({ by }) => { if (by === 'player') this.learn(id); }; e.on('cold:ping', mine('cold')); e.on('hopper:ping', mine('salt'));
    e.on('player:held', ({ on, reason }) => { if (!on && reason === 'dash') this.learn('held'); }); e.on('enemy:rime', ({ on }) => { if (!on) this.learn('coat'); }); e.on('reset', () => this.clear());
  }
  learn(id) { if (this.learned.has(id)) return; this.learned.add(id); if (this.current?.id === id) this._end(true); }
  /** The mission wants the place for one of its own. */
  yield() { if (this.current) { this.told[this.current.id]--; this.current = null; this.rest = 1; } }
  clear() { if (this.current) this._end(false); this.t = this.rest = this.stood = 0; }
  _end(done) { this.current = null; this.rest = 2.5; this.show(null, { done, delay: done ? 0.35 : 0 }); }
  /** One in its coat, near enough and in front of the player. */
  _coat() { const p = this.ctx.player; for (const e of this.ctx.enemies.list ?? []) { if (!e.rimed || e.alive === false || !e.pos) continue; const c = e.platform ? e.platform.toWorld(e.pos, _c) : _c.copy(e.pos), d = c.sub(p.eyePos).length(); if (d < MEET && c.dot(p.forward) > d * 0.6) return true; } return false; }
  _plate(kind) { const v = this.ctx.ui?.hud?.ret?.plate; return !!v?.at && v.at.kind === kind && v.state !== 'locked' && v.state !== 'spent' && v.dist < 30; }
  /** What the player could do here and now, the most urgent first. */
  *_chances() { const p = this.ctx.player; if (p.held) yield 'held'; if (this._coat()) yield 'coat'; if (this._plate('cold')) yield 'cold'; if (this._plate('salt')) yield 'salt'; if (this.stood > 0.6 && !p.held) yield 'ice'; }
  _known(id) { const M = this.ctx.mission.hints; return this.learned.has(id) || SAME[id].some((k) => M?.learned?.has?.(k)) || SAME[id].reduce((n, k) => n + (M?.told?.[k] ?? 0), this.told[id] ?? 0) >= ICE_HINTS[id].times; }
  _pick() { for (const id of this._chances()) if (!this._known(id)) return id; return null; }
  /** Is there still a reason for the one that is up? */
  _stale(id) { const p = this.ctx.player; if (id === 'held') return !p.held; if (p.held && !this._known('held')) return true; const v = this.ctx.ui?.hud?.ret?.plate; return (id === 'cold' || id === 'salt') && v?.at?.kind === id && (v.state === 'locked' || v.state === 'spent'); }
  update(dt) {
    const p = this.ctx.player; if (this.ctx.convoy.train !== 9) { if (this.current) this._end(false); return; } this.stood = p.onIce ? this.stood + dt : 0; if (p.onIce && p.sliding && !this.learned.has('ice')) { this.slid = (this.slid ?? 0) + dt; if (this.slid > 0.8) this.learn('ice'); } else this.slid = 0;
    if (this.busy()) return; if (this.current) { const old = this._stale(this.current.id); if ((this.current.left -= dt) <= 0 || old) this._end(false); if (old) this.rest = 0.3; return; } if (p.held) this.rest = 0; if ((this.rest -= dt) > 0 || (this.t -= dt) > 0) return; this.t = 0.15; const id = p.alive ? this._pick() : null; if (!id) return; this.told[id] = (this.told[id] ?? 0) + 1; this.current = { id, left: SHOW }; this.show(ICE_HINTS[id]);
  }
}
