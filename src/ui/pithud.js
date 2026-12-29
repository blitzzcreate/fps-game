// The display in the pit: the cap lamp beside the health, the hints that belong to the place, the bell signals, and a count of what went under the roof or through a breaker.
import { damp } from '../core/math.js'; import { el, names, setText, svg, toggle } from './dom.js'; import { bayDef } from './pitsign.js';
import { Vector3 } from 'three';
const _v = new Vector3();
/** Seconds in the dark after which robots lose the player, and how close one has to be to see them all the same. */ export const LOSE = 1.2, NEAR = 9;

/** 'none' (no lamp to show), 'on', 'off', or 'lost': out, long enough in the dark, nobody near enough to see the player, and out of the light of Number One. */
export function lampState(ctx, darkFor = 0) {
  const p = ctx.player, L = p.lamp; if (!L?.has || ctx.convoy.train !== 6) return 'none'; if (L.on) return 'on'; if (!p.dark || darkFor < LOSE) return 'off';
  const B = ctx.numberone; if (B?.active && !B.dying && B.lamps?.lost === false) return 'off'; /* its lamps are on them, or were a moment ago */
  for (const e of ctx.enemies.list ?? []) { if (e.alive === false || !e.pos) continue; if (e.lights?.()) return 'off'; /* a hewer has its floodlight on them */ e.platform ? e.platform.toWorld(e.pos, _v) : _v.copy(e.pos); if (_v.distanceTo(p.body.pos) <= NEAR) return 'off'; } return 'lost';
}
const WORD = { on: 'Lamp on', off: 'Lamp off', lost: 'Unseen', none: '' };
export class LampGlyph {
  /** root: the block with the health in it. */
  constructor(ctx, root) {
    this.ctx = ctx; this.key = el('kbd', 'T'); this.word = el('b'); this.el = el('div.lampg.none', svg('svg', { viewBox: '0 0 28 28', 'aria-hidden': 'true' }, svg('path.rays', { d: 'M14 1V5M23.200 4.800L20.400 7.600M27 14H23M23.200 23.200L20.400 20.400M14 27V23M4.800 23.200L7.600 20.400M1 14H5M4.800 4.800L7.600 7.600' }), svg('circle.bulb', { cx: 14, cy: 14, r: 6 }), svg('path.shut', { d: 'M3 12C8 20 20 20 25 12M7 17L4.500 20.500M14 18.500V23M21 17L23.500 20.500' })), this.word, this.key); root.append(this.el); this.clear();
  }
  clear() { this.dark = 0; this.state = 'none'; this._paint(); }
  _paint() { for (const s of ['none', 'on', 'off', 'lost']) toggle(this.el, s, this.state === s); setText(this.word, WORD[this.state]); }
  update(dt) { this.dark = this.ctx.player.dark ? this.dark + dt : 0; const s = lampState(this.ctx, this.dark); if (s !== this.state) { this.state = s; this._paint(); } const pad = !!this.ctx.input.usingPad; if (pad !== this._pad) { this._pad = pad; this.key.textContent = names(['T'], pad)[0].replace('D-pad ', ''); } }
}

/** Shown when they matter, at most `times` times, never again once the player has done it. */
export const HINTS = {
  lamp: { keys: ['T'], text: 'Switch the lamp off and they lose you', times: 3 }, roof: { keys: ['LMB'], text: 'Shoot the amber plate and that bay of roof comes down', times: 3 }, climb: { keys: ['Space'], text: 'Climb the fall, then jump for the bench', times: 3 },
  ride: { keys: [], text: 'Step onto the belt. It goes through the air doors', times: 2 }, reverse: { keys: ['LMB'], text: 'Shoot the amber switch to turn the belt round', times: 3 }, main: { keys: ['E'], text: 'Hold at the box: it switches the lights of the whole district', times: 2 },
};
const SHOW = 7, /** What the mission calls them, where it differs. */ SAME = { ride: 'belt' };
export class PitHints {
  /** show(hint or null, opts): draws it. busy(): the mission has a hint of its own up; those go first. */
  constructor(ctx, { show, busy }) {
    this.ctx = ctx; this.show = show; this.busy = busy; this.learned = new Set(); this.told = {}; this.current = null; this.t = 0; this.rest = 0; this.rode = 0; const e = ctx.events, by = (id) => (p) => { if (p.by === 'player') this.learn(id); };
    /* giving the lamp switches it on: only what comes after that is the player's doing */ e.on('player:lamp', ({ has }) => { if (has && this.had) this.learn('lamp'); this.had = has; }); e.on('reset', () => { this.had = false; this.clear(); }); e.on('roof:warn', by('roof')); e.on('belt:set', by('reverse')); e.on('lights:set', by('main'));
  }
  learn(id) { if (this.learned.has(id)) return; this.learned.add(id); if (this.current?.id === id) this._end(true); }
  /** The mission wants the place for one of its own. */
  yield() { if (this.current) { this.told[this.current.id]--; this.current = null; this.rest = 1; } }
  clear() { if (this.current) this._end(false); this.t = this.rest = this.rode = 0; }
  _end(done) { this.current = null; this.rest = 2.5; this.show(null, { done, delay: done ? 0.35 : 0 }); }
  /** What the player could do here and now, the rarest chance first. */
  *_chances() {
    const { ctx } = this, p = ctx.player, A = ctx.convoyArt, b = p.body, at = ctx.ui?.hud?.ret?.drop?.at, P = b.platform, l = P?.def?.train === 6 ? P.toLocal(b.pos, _v) : null;
    if (l) for (const q of A.props?.bays ?? []) { if (q.platform !== P.id || !q.fall || q.state !== 'down') continue; const d = bayDef(ctx, q), x = (q.rect[0] + q.rect[2]) / 2, z = (q.rect[1] + q.rect[3]) / 2; if (d.bench && Math.hypot(l.x - x, l.z - z) < 6 && l.y < d.floor + 2.5) { yield 'climb'; break; } }
    if (at?.belt && !at.belt.locked) yield 'reverse'; if (at?.bay && !at.prop.locked && at.dist < 25) yield 'roof';
    if (l) { const m = P.def.main; if (m?.box && !A.lights?.mains?.find((x) => x.platform === P.id)?.on) { const c = P.collider('main_box')?.center; if (c && c.distanceTo(l) < 5) yield 'main'; } if (P.id === 'beltroad' && !b.belt) for (const r of P.def.markers ?? []) if (r.type === 'ride' && r.ride === 'on' && r.belt === 'a' && Math.hypot(r.p[0] - l.x, r.p[2] - l.z) < 4 && Math.abs(r.p[1] - l.y) < 1.5) { yield 'ride'; break; } }
    if (p.lamp?.has && p.lamp.on && this._watched() && !A.lights?.lit?.(b.pos)) yield 'lamp';
  }
  /** Is there anybody left to hide from? */
  _watched() { const B = this.ctx.numberone; return (this.ctx.enemies.list ?? []).some((e) => e.alive !== false) || (!!B?.active && !B.dying); }
  /** The mission teaches the same things at set places (mission/hints.js). What it has shown counts, and what was learned there is learned. */
  _known(id) { const M = this.ctx.mission.hints, k = SAME[id] ?? id; return this.learned.has(id) || !!M?.learned?.has?.(k) || (this.told[id] ?? 0) + (M?.told?.[k] ?? 0) >= HINTS[id].times; }
  _pick() { for (const id of this._chances()) if (!this._known(id)) return id; return null; }
  update(dt) {
    if (this.ctx.convoy.train !== 6) { if (this.current) this._end(false); return; } const b = this.ctx.player.body; if (!this.learned.has('ride')) { this.rode = b.belt ? this.rode + dt : 0; if (this.rode > 1.2) this.learn('ride'); }
    /* up on the bench a heap was meant for */ if (!this.learned.has('climb') && b.grounded && b.groundCollider?.kind === 'bench') this.learn('climb');
    if (this.busy()) return; if (this.ctx.ui?.hud?.ret?.roof?.bay) { if (this.current) this._end(false); return; } /* no reading while the roof comes down */ if (this.current) { if ((this.current.left -= dt) <= 0 || (this.current.id === 'lamp' && !this._watched())) this._end(false); return; } if ((this.rest -= dt) > 0 || (this.t -= dt) > 0) return; this.t = 0.2; const id = this.ctx.player.alive ? this._pick() : null; if (!id) return; this.told[id] = (this.told[id] ?? 0) + 1; this.current = { id, left: SHOW }; this.show(HINTS[id]);
  }
}

/** "● ●   ● ●" as strokes per group, or null if it is not a bell signal. */
export const strokes = (text) => (/^[●\s]+$/.test(text ?? '') && /●/.test(text) ? text.trim().split(/\s{2,}/).map((g) => g.replace(/\s/g, '').length) : null);
const CARD = { 1: 'stop', 2: 'lower', 3: 'raise' };
/** What a signal means on the card by the cage. One that has no place on it says so. */
export function meaning(groups) { const w = groups.map((n) => CARD[n]); if (w.some((x) => !x) || new Set(w).size > 1 || (groups[0] === 1 && groups.length > 1)) return 'Not on the card'; const t = w.join(', '); return t[0].toUpperCase() + t.slice(1); }
/** The lines in which Lark reads the card, or says what a signal means. */ const READS = /^(lark_pit_cage|lark_numberone(_2|_3)?)$/;
export class Bells {
  constructor(ctx, say) {
    this.ctx = ctx; this.read = false; ctx.events.on('dialogue', ({ id }) => { if (READS.test(id)) this.read = true; });
    /* rung in the fight without a line in the script: shown only if nobody is speaking */ ctx.events.on('numberone:bells', ({ pattern, count }) => { const l = Array.isArray(pattern) ? pattern : Number.isFinite(count) && count > 0 ? [count] : null; if (l?.length) say(l.map((n) => Array(Math.max(1, Math.min(12, n))).fill('●').join(' ')).join('   ')); });
  }
  /** Lark has read the card: heard in this sitting, or the run was taken up at a place that comes after it. */
  get known() { if (this.read) return true; const l = this.ctx.mission.checkpoints ?? [], i = l.findIndex((c) => c.id === 'landing'); return i >= 0 && l.findIndex((c) => c.id === this.ctx.mission.checkpoint) > i; }
  /** The line as nodes: a disc for each stroke, a gap between groups, and under it what it means. */
  draw(groups) { return [el('i.bells', { 'aria-label': groups.join(', ') }, groups.map((n) => el('span.grp', Array.from({ length: n }, () => el('u', '●'))))), this.known ? el('em.mean', meaning(groups)) : null]; }
}

/** Machines that went under the roof or into a breaker, and roofs the player brought down, since the game was started or taken up. */
export class Tally {
  constructor(ctx) { const e = ctx.events; this.clear(); e.on('roof:fall', ({ by }) => { if (by === 'player') this.roofs++; }); e.on('enemy:death', ({ info }) => { if (info?.weapon === 'roof') this.buried++; else if (info?.weapon === 'breaker') this.fed++; }); }
  clear() { this.roofs = this.buried = this.fed = 0; }
}
