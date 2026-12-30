// The display in the electric works (train 10): what the player stands on, the warning while that is about to strike, the current at the edge of the screen, the motors that are running, the charge dial beside the objective, and the hints that belong to the place.
import { Vector3 } from 'three'; import { VOLT } from '../world/layout.js'; import { clamp01, damp } from '../core/math.js'; import { el, setStyle, setText, svg, toggle } from './dom.js'; import { arcPath, bearing } from './geometry.js'; import { nearBar } from './voltsign.js'; import { stationAt } from './stationplan.js';
const _a = {}, _l = new Vector3(), _c = new Vector3(), WOOD = /^(board|rubber)$/;

// ── what the player stands on
/** 'wet', 'dry' or 'live' (in a pan of that kind), 'lead' (on boards with a jumper's lead across them), 'safe' (insulated: over a pan, or on boards or a mat), or '' (ordinary ground, or another train). */
export function footing(ctx) {
  if (ctx.convoy.train !== 10) return ''; const b = ctx.player.body, a = ctx.physics.current?.at(b.pos, _a); if (a && !a.insulated) return a.state === 'live' ? 'live' : a.lead ? 'lead' : a.state; return a || (b.grounded && WOOD.test(b.groundCollider?.surface ?? '')) ? 'safe' : '';
}
/** What is about to strike the player where they stand: {what: 'pan' | 'bar', t (seconds, 0: now), id}, the soonest, or null. */
export function strikeAhead(ctx, out = {}) {
  if (ctx.convoy.train !== 10) return null; const C = ctx.physics.current, pos = ctx.player.body.pos, a = C?.at(pos, _a), id = a?.platform ?? stationAt(ctx), P = id && ctx.convoy.get(id); if (!P) return null; const bare = a && !a.insulated, lead = bare && a.lead ? a.rec.bars[0]?.bar : null, pan = bare && !a.lead ? a.pan : null; out.what = null; out.t = Infinity; const l = P.toLocal(pos, _l);
  for (const d of ctx.convoyArt.danger?.(id) ?? []) { if (d.t >= out.t) continue; let what = null; if (d.kind === 'live') { if (d.id === pan) what = 'pan'; } else if (d.id === lead) what = 'pan'; else { const q = C.bar(id, d.id); if (q && nearBar(q, l)) what = 'bar'; } if (what) { out.what = what; out.t = Math.max(0, d.t); out.id = d.id; } }
  return out.what ? out : null;
}
/** The shortest way out of it, as a direction in the world {dx, dz}: to the nearest boards or mat in the pan or to its edge; away from a bar. */
export function wayOff(ctx, S, out = {}) {
  const C = ctx.physics.current, a = C.at(ctx.player.body.pos, _a), P = ctx.convoy.get(a?.platform ?? stationAt(ctx)), l = P.toLocal(ctx.player.body.pos, _l); let best = Infinity, x = 0, z = 0; const take = (dx, dz, k = 1) => { const d = dx * dx + dz * dz; if (d < best) { best = d; x = dx * k; z = dz * k; } };
  if (S.what === 'bar') { for (const s of C.bar(P.id, S.id)?.segs ?? []) { const t = s.l2 > 0 ? clamp01(((l.x - s.x) * s.dx + (l.z - s.z) * s.dz) / s.l2) : 0; take(l.x - s.x - s.dx * t, l.z - s.z - s.dz * t); } }
  else if (a) { const [x0, z0, x1, z1] = a.rec.box; take(x0 - l.x, 0); take(x1 - l.x, 0); take(0, z0 - l.z); take(0, z1 - l.z); for (const c of a.lead ? [] : a.rec.tops) { if (!c.enabled || !WOOD.test(c.surface)) continue; const b = c.aabb; take(Math.max(b.min.x - l.x, Math.min(0, b.max.x - l.x)), Math.max(b.min.z - l.z, Math.min(0, b.max.z - l.z))); } }
  const w = P.dirToWorld(_c.set(x, 0, z), _c); out.dx = w.x; out.dz = w.z; return out;
}
const WORD = { wet: 'In brine', dry: 'Dry pan', live: 'Live', lead: 'On a lead', safe: 'Insulated', '': '' }, KINDS = Object.keys(WORD).filter(Boolean);
export class FootSign {
  /** root: the block with the health in it. A sole, and what is under it. */
  constructor(ctx, root) {
    this.ctx = ctx; this.word = el('b'); this.el = el('div.footg.none', svg('svg', { viewBox: '0 0 32 28', 'aria-hidden': 'true' }, svg('path.sole', { d: 'M5 4H13L16 8L26 10V14H5Z' }), svg('path.plank', { d: 'M2 18H30V23H2ZM12 18V23M21 18V23' }), svg('path.brine', { d: 'M1 18C5 14 8 22 12 18S20 14 23 18S28 21 31 18M4 25C8 21 11 28 15 25S23 22 28 25' }), svg('path.clay', { d: 'M1 18H31M8 18L11 26M20 18L17 22L21 27' })), this.word); root.append(this.el); this.clear();
  }
  clear() { this.state = ''; this.soon = false; this._paint(); }
  _paint() { toggle(this.el, 'none', !this.state); for (const s of KINDS) toggle(this.el, s, this.state === s); toggle(this.el, 'soon', this.soon); setText(this.word, WORD[this.state]); }
  update(soon) { const s = this.ctx.player.alive ? footing(this.ctx) : ''; if (s === this.state && soon === this.soon) return; this.state = s; this.soon = soon; this._paint(); }
}

// ── about to strike, and striking
const SAY = { pan: 'OFF THE BRINE', bar: 'AWAY FROM THE BAR' };
/** Over the crosshair, with an arrow to the nearest dry footing. All of it comes from `danger()`, a sweep pan by pan as well; only the Charge's surge, which goes through every wet pan, is believed from its own event too. */
export class StrikeWarning {
  /** ret: the svg of the reticle. `edge` is a layer of its own for whoever makes this to put in its place. */
  constructor(ctx, ret) {
    this.ctx = ctx; this.arrow = svg('path.w', { d: 'M0 -176L30 -138H12V-116H-12V-138H-30Z' }); this.text = svg('text', { y: -196 }); this.el = svg('g.roofwarn.voltwarn', { style: 'display:none' }, svg('rect.plate', { x: -110, y: -222, width: 220, height: 36 }), this.arrow, this.text); ret.append(this.el); this.edge = el('div.layer.edgevolt', { style: 'opacity:0;display:none' }); this.found = {}; this.way = {}; const e = ctx.events; this.clear();
    e.on('charge:surge', ({ stage, time, pans }) => { this.surge = stage === 'warn' ? time || VOLT.warnBy : 0; this.pans = pans ?? null; }); for (const n of ['charge:stagger', 'charge:phase', 'charge:dying', 'earthswitch:throw']) e.on(n, () => (this.surge = 0));
    e.on('player:shock', ({ on }) => { this.struck = !!on; if (on) this.k = 1; }); e.on('player:death', () => (this.struck = false)); e.on('reset', () => this.clear());
  }
  clear() { this.surge = this.a = this.k = this.t = 0; this.pans = null; this.struck = false; this.what = ''; this.at = null; this.el.style.display = 'none'; setStyle(this.edge, 'opacity', '0'); setStyle(this.edge, 'display', 'none'); }
  /** One of the Charge's blows, or the current. */ hit(amount) { this.k = Math.min(1, this.k + 0.45 + amount / 50); }
  _ahead() {
    const S = strikeAhead(this.ctx, this.found); if (S) return S; if (!(this.surge > 0)) return null; const a = this.ctx.physics.current.at(this.ctx.player.body.pos, _a); if (!a || a.insulated || a.lead || a.state !== 'wet') return null; if (this.pans && !this.pans.some((p) => (p?.id ?? p) === a.pan)) return null; const f = this.found; f.what = 'pan'; f.t = this.surge; f.id = a.pan; return f;
  }
  update(dt) {
    const { ctx } = this, p = ctx.player, live = ctx.convoy.train === 10 && p.alive && !p.mounted && ctx.game.state === 'playing' && !ctx.game.cinematic; if (!live && !this.a && !this.k && !this.what) return; this.surge = Math.max(0, this.surge - dt); const S = (this.at = live ? this._ahead() : null), what = S?.what ?? '';
    if (what !== this.what) { this.what = what; this.t = 0; this.el.style.display = what ? '' : 'none'; if (what) setText(this.text, SAY[what]); }
    if (S && (this.t -= dt) <= 0) { this.t = 0.08; wayOff(ctx, S, this.way); } if (S) this.arrow.setAttribute('transform', `rotate(${((bearing(this.way.dx, this.way.dz, p.viewYaw ?? p.yaw) * 180) / Math.PI).toFixed(1)})`);
    /* a flicker while it is framed, all of it while it strikes */ const on = live && this.struck; this.k = on ? 1 : damp(this.k, 0, 4, dt); if (this.k < 0.01) this.k = 0; this.a = damp(this.a, S ? 0.5 : 0, S ? 22 : 9, dt); if (this.a < 0.01) this.a = 0; const t = ctx.time.real, o = Math.max(this.k * (0.86 + 0.14 * Math.sin(t * 37)), this.a * (0.8 + 0.2 * Math.sign(Math.sin(t * 27) + Math.sin(t * 11)))); setStyle(this.edge, 'display', o > 0 ? '' : 'none'); setStyle(this.edge, 'opacity', o.toFixed(2));
  }
}

// ── the motors
const MOTOR = { shutter: 'Shutter', walkway: 'Walkway' };
/** What the bars of this section are driving: [{bar, name, k (0..1 of VOLT.run left), live}], one a bar. */
export function running(ctx, platform = stationAt(ctx)) {
  const A = ctx.convoyArt, out = []; for (const m of A.motors?.list ?? []) { if (m.platform !== platform || !(m.t > 0)) continue; const name = MOTOR[m.kind] ?? 'Motor', o = out.find((q) => q.bar === m.bar); if (o) { if (!o.name.toLowerCase().includes(name.toLowerCase())) o.name += ` and ${name.toLowerCase()}`; o.k = Math.max(o.k, clamp01(m.t / VOLT.run)); continue; } out.push({ bar: m.bar, name, k: clamp01(m.t / VOLT.run), live: A.bars?.get?.(platform, m.bar)?.state === 'live' }); } return out;
}
export class Motors {
  /** root: the .hud element. Under the objective: what is running and how long it has left. */
  constructor(ctx, root) { this.ctx = ctx; this.rows = [0, 1].map(() => { const b = el('b'), i = el('i'); return { b, i, el: el('div.mot.off', b, el('div.run', i)) }; }); this.el = el('div.motors', el('span.tag', 'Running'), this.rows.map((r) => r.el)); root.append(this.el); this.clear(); }
  clear() { this.on = false; toggle(this.el, 'off', true); }
  update() { const l = this.ctx.convoy.train === 10 ? running(this.ctx) : [], on = l.length > 0; if (!on && !this.on) return; this.on = on; toggle(this.el, 'off', !on); if (!on) return; this.rows.forEach((r, i) => { const q = l[i]; toggle(r.el, 'off', !q); if (!q) return; setText(r.b, q.name); setStyle(r.i, 'transform', `scaleX(${q.k.toFixed(3)})`); toggle(r.el, 'live', q.live); toggle(r.el, 'last', q.k < 0.25); }); }
}

// ── the charge dial
/** From the beat `bustunnel` on, as the mission orders its checkpoints; without a mission, by where the player stands. Not in the Night Shift. */
export function chargeWanted(ctx) {
  if (ctx.convoy.train !== 10 || ctx.game.mode === 'run' || !Number.isFinite(ctx.convoyArt.station?.charge)) return false; const l = ctx.mission.checkpoints, at = (id) => l?.findIndex((c) => c.id === id) ?? -1, from = at('bustunnel'), here = at(ctx.mission.checkpoint);
  return from >= 0 && here >= 0 ? here >= from : ctx.player.body?.platform?.id === 'beds';
}
/** Angle of the needle: a flat scale, so not far to either side. */ const lean = (v) => -0.86 + 1.72 * clamp01(v);
export class ChargeDial {
  /** root: the .hud element. The meter from the bus tunnel: a square case, one scale, one needle. No numbers, no clock. */
  constructor(ctx, root) {
    this.ctx = ctx; this.root = root; const at = (k, v) => `${(Math.sin(lean(v)) * k).toFixed(1)} ${(-Math.cos(lean(v)) * k).toFixed(1)}`, ticks = Array.from({ length: 11 }, (_, i) => `M${at(70, i / 10)}L${at(i % 5 ? 63 : 57, i / 10)}`).join('');
    this.arc = svg('path.arc'); this.hand = svg('path.hand', { d: 'M-2.200 0L-.9 -66H.9L2.200 0Z' }); this.el = el('div.voltg.off', svg('svg', { viewBox: '-66 -88 132 88', 'aria-hidden': 'true' }, svg('rect.back', { x: -64, y: -86, width: 128, height: 84, rx: 6 }), svg('path.scale', { d: arcPath(74, lean(0), lean(1)) }), this.arc, svg('path.ticks', { d: ticks }), svg('path.bolt', { d: 'M3 -46L-8 -31H-1L-4 -20L8 -35H1Z' }), this.hand, svg('path.cap', { d: 'M-22 -2A22 16 0 0 1 22 -2Z' })), el('span.tag', 'The charge')); root.append(this.el); this.clear(); const e = ctx.events;
    /* a surge: the needle goes to the end while the pans are framed, and falls back when it has gone out */ e.on('charge:surge', ({ stage, time }) => { this.surge = stage === 'warn' ? { t: 0, T: Math.max(0.1, time || VOLT.warnBy) } : null; if (stage === 'blow') this.blown = 0.5; }); for (const n of ['charge:phase', 'charge:dying', 'charge:stagger']) e.on(n, () => (this.surge = null));
  }
  clear() { this.v = 0; this.shown = false; this.surge = null; this.blown = 0; toggle(this.el, 'off', true); toggle(this.el, 'blow', false); toggle(this.root, 'gauged', false); }
  update(dt) {
    if (!chargeWanted(this.ctx)) { if (this.shown) this.clear(); return; } let v = clamp01(this.ctx.convoyArt.station.charge); if (!this.shown) { this.shown = true; this.v = v; toggle(this.el, 'off', false); toggle(this.root, 'gauged', true); }
    const S = this.surge; if (S) { S.t += dt; v += (1 - v) * clamp01((S.t / S.T) * 1.6); if (S.t > S.T + 0.6) this.surge = null; /* the blow never came */ } this.blown = Math.max(0, this.blown - dt); this.v = damp(this.v, v, S ? 10 : 3, dt); const t = this.ctx.time.real, a = lean(this.v) + (S ? 0.03 : 0.004) * (Math.sin(t * 47) + 0.6 * Math.sin(t * 71 + 1));
    setStyle(this.hand, 'transform', `rotate(${a.toFixed(3)}rad)`); const d = this.v > 0.01 ? arcPath(74, lean(0), lean(this.v)) : ''; if (this._d !== d) { this._d = d; this.arc.setAttribute('d', d); } toggle(this.el, 'blow', !!S || this.blown > 0);
  }
}

// ── hints
/** Shown when they matter, at most `times` times, never again once the player has done it. */
export const VOLT_HINTS = {
  breaker: { keys: ['LMB'], text: 'Shoot the round plate and the bar goes live, with every wet pan it runs through', times: 3 }, pipe: { keys: ['LMB'], text: 'Shoot the square plate to wet the pan. Brine carries, dry salt does not', times: 3 },
  boards: { keys: [], text: 'You are standing in brine. Boards, mats and a jump are out of the circuit', times: 3 }, lead: { keys: ['Q'], text: 'Dash across the lead to part it', times: 4 }, drink: { keys: [], text: 'It drinks the current. Shoot two of its feet away and it is earthed', times: 3 },
};
const SHOW = 6, /** What the mission may call them. */ SAME = { breaker: ['breaker', 'bar'], pipe: ['pipe', 'standpipe', 'wet'], boards: ['boards', 'brine10', 'insulated', 'pan'], lead: ['lead', 'jumper'], drink: ['drink', 'condenser', 'feet', 'earthed'] };
export class VoltHints {
  /** show(hint or null, opts): draws it. busy(): the mission has a hint of its own up; those go first. */
  constructor(ctx, { show, busy }) {
    this.ctx = ctx; this.show = show; this.busy = busy; this.learned = new Set(); this.told = {}; this.current = null; this.leads = new Map(); this.t = this.rest = this.stood = this.drank = 0; const e = ctx.events, mine = (id) => ({ by }) => { if (by === 'player') this.learn(id); }; e.on('breaker:ping', mine('breaker')); e.on('pipe:ping', mine('pipe'));
    e.on('enemy:lead', ({ enemy, stage }) => { if (stage === 'lay') this.leads.set(enemy, 8); else if (stage === 'part') { this.leads.delete(enemy); this.learn('lead'); } }); e.on('enemy:death', ({ enemy }) => this.leads.delete(enemy)); e.on('enemy:drink', () => (this.drank = 5)); e.on('enemy:earthed', () => this.learn('drink'));
    /* shown to be understood: out of the brine and onto something while it was up */ e.on('player:pan', ({ insulated }) => { if (insulated && this.current?.id === 'boards' && this.current.left < SHOW - 1 && ctx.player.body.grounded) this.learn('boards'); }); e.on('reset', () => this.clear());
  }
  learn(id) { if (this.learned.has(id)) return; this.learned.add(id); if (this.current?.id === id) this._end(true); }
  /** The mission wants the place for one of its own. */
  yield() { if (this.current) { this.told[this.current.id]--; this.current = null; this.rest = 1; } }
  clear() { if (this.current) this._end(false); this.leads.clear(); this.t = this.rest = this.stood = this.drank = 0; }
  _end(done) { this.current = null; this.rest = 2.5; this.show(null, { done, delay: done ? 0.35 : 0 }); }
  _plate(kind) { const v = this.ctx.ui?.hud?.ret?.volt; return !!v?.at && v.at.kind === kind && v.state !== 'locked' && v.state !== 'spent' && v.dist < 30; }
  /** What the player could do here and now, the most urgent first. */
  *_chances() { if (this.leads.size) yield 'lead'; if (this.drank > 0) yield 'drink'; if (this.stood > 0.8) yield 'boards'; if (this._plate('breaker')) yield 'breaker'; if (this._plate('pipe')) yield 'pipe'; }
  _known(id) { const M = this.ctx.mission.hints; return this.learned.has(id) || SAME[id].some((k) => M?.learned?.has?.(k)) || SAME[id].reduce((n, k) => n + (M?.told?.[k] ?? 0), this.told[id] ?? 0) >= VOLT_HINTS[id].times; }
  _pick() { for (const id of this._chances()) if (!this._known(id)) return id; return null; }
  /** Is there still a reason for the one that is up? */
  _stale(id) { if (id === 'lead') return !this.leads.size; if (this.leads.size && !this._known('lead')) return true; const v = this.ctx.ui?.hud?.ret?.volt; return (id === 'breaker' || id === 'pipe') && v?.at?.kind === id && (v.state === 'locked' || v.state === 'spent'); }
  update(dt) {
    if (this.ctx.convoy.train !== 10) { if (this.current) this._end(false); return; } for (const [e, t] of this.leads) if (t - dt <= 0 || e?.alive === false) this.leads.delete(e); else this.leads.set(e, t - dt); this.drank = Math.max(0, this.drank - dt); const p = this.ctx.player; this.stood = p.inPan === 'wet' && !p.insulated ? this.stood + dt : 0;
    if (this.busy()) return; if (this.current) { const old = this._stale(this.current.id); if ((this.current.left -= dt) <= 0 || old) this._end(false); if (old) this.rest = 0.3; return; } if (this.leads.size) this.rest = 0; if ((this.rest -= dt) > 0 || (this.t -= dt) > 0) return; this.t = 0.15; const id = p.alive ? this._pick() : null; if (!id) return; this.told[id] = (this.told[id] ?? 0) + 1; this.current = { id, left: SHOW }; this.show(VOLT_HINTS[id]);
  }
}
