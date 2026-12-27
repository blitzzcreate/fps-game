// The in-game display: health, ammunition, objective, prompts, boss bar, world markers, toasts, subtitles.
import { Vector3 } from 'three';
import { clamp01, damp, invLerp } from '../core/math.js';
import { caps, el, names, replay, setStyle, setText, svg, toggle } from './dom.js'; import { project } from './geometry.js'; import { Reticle } from './reticle.js'; import { RunHud } from './run.js'; import { MasteryHud } from './mastery.js'; import { carried, shortName } from './guns.js';

const _p = new Vector3(), _s = {};
const SPEAKER = { LARK: 'LARK', FOREMAN: 'FOREMAN', AUDITOR: 'AUDITOR', DISPATCH: 'DISPATCH', PA: 'MERIDIAN PA' };
const PART = { pod_l: 'Pod L', pod_r: 'Pod R', cannon: 'Cannon', arm: 'Wheel arm', wheel: 'Wheel', joint: 'Arm joint', furnace: 'Furnace', core: 'Core', head: 'Head', truck_fl: 'Truck FL', truck_fr: 'Truck FR', truck_bl: 'Truck BL', truck_br: 'Truck BR', ram_l: 'Ram L', ram_r: 'Ram R', relay_1: 'Relay 1', relay_2: 'Relay 2', relay_3: 'Relay 3', feeder_l2: 'Feeder L2', feeder_r2: 'Feeder R2', feeder_l4: 'Feeder L4', feeder_r4: 'Feeder R4' };
const PICK = { ammo: (p) => [`+${p.amount ?? ''}`, 'rounds'], health: (p) => [`+${Math.round(p.amount ?? 0)}`, 'health'], grenade: (p) => [`+${p.amount ?? 1}`, (p.amount ?? 1) > 1 ? 'grenades' : 'grenade'], weapon: (p) => ['', p.label ?? 'New weapon'] };
const GRENADE = 'M2.2 4.6h6.6v9.2a2 2 0 0 1-2 2H4.2a2 2 0 0 1-2-2zM3.6 1.2h5.2v2H7.2v1H3.8z';
const flag = 'M0 34L-9 20H-4V4H4V20H9Z', huntIcon = 'M-11 12L0 26L11 12L11 19L0 33L-11 19Z', leapIcon = 'M-19 30H-7V26H-13C-12 14-6 8 0 8S9 12 11.500 19L6 19 14.500 30 21 17.500 16 18C13.500 9 7.500 3 0 3S-17 11-18 26H-19Z', useIcon = 'M0 2A14 14 0 1 0 0 30 14 14 0 1 0 0 2ZM0 6.500A9.500 9.500 0 1 1 0 25.500 9.500 9.500 0 1 1 0 6.500ZM0 11A5 5 0 1 0 0 21 5 5 0 1 0 0 11Z';

/** Parts that are already off when a fight is taken up in the middle, where no event announces them. */
const partGone = (B, n) => (n === 'pod_l' ? B.pods?.l.alive === false : n === 'pod_r' ? B.pods?.r.alive === false : n === 'arm' ? !!B.armOff : n === 'furnace' ? B.coreLeft === 0 : B.targets?.[n]?.alive === false);

export class Hud {
  constructor(ctx, root) {
    this.ctx = ctx; this.root = root; this.objT = 0; this.goal = null; this.boss = null; this.low = 0; this.dmg = 0; this.lastMag = null; this.toastT = [];
    this.lowEl = el('div.layer.edge'); this.fireEl = el('div.layer.edgefire'); this.fire = 0; this.shockEl = el('div.layer.edgeshock'); this.shock = 0; this.dmgEl = el('div.layer.flashdmg'); this.hud = el('div.hud'); this.marks = el('div.marks'); this.ret = new Reticle(ctx);
    // Objective
    this.objText = el('b'); this.obj = el('div.obj.rest', el('span.tag', 'Objective'), this.objText);
    // Health and dash
    this.num = el('span.num'); this.segs = Array.from({ length: 4 }, () => { const u = el('u'), i = el('i'); return { box: el('div.seg', u, i), i, u }; }); this.dash = [el('i'), el('i')]; this.vit = el('div.vit', el('div.row', this.num, el('div.segs', this.segs.map((s) => s.box))), el('div.dash', this.dash));
    // Ammunition
    this.wname = el('span'); this.wtag = el('span.tag'); this.nameRow = el('div.name', this.wtag, this.wname); this.mag = el('span.mag'); this.res = el('span.res'); this.ticks = el('div.ticks'); this.gren = el('div.gren'); this.slots = el('div.slots.off'); this.ammo = el('div.ammo', this.slots, this.nameRow, el('div.count', this.mag, this.res), this.ticks, this.gren);
    // Prompt and hint
    this.ringP = svg('circle.p', { cx: 20, cy: 20, r: 17.500, pathLength: 100, 'stroke-dasharray': '0 100' }); this.promptKey = el('span'); this.promptText = el('span'); this.prompt = el('div.prompt.off', el('div.ring', svg('svg', { viewBox: '0 0 40 40' }, svg('circle', { cx: 20, cy: 20, r: 17.500 }), this.ringP), this.promptKey), this.promptText); this.hintEl = el('div.hint.off');
    // Boss
    this.bossName = el('span.nm'); this.bossFill = el('i'); this.bossLag = el('u'); this.bossParts = el('div.parts'); this.bossEl = el('div.boss.off', el('div.top', this.bossName, this.bossParts), el('div.bar', this.bossLag, this.bossFill, el('s', { style: 'left:33.33%' }), el('s', { style: 'left:66.66%' })));
    // Turret rail
    this.railPos = el('i'); this.rail = el('div.rail.off', el('div.line', this.railPos), el('div.ends', el('span.tag', 'Rear'), el('span.tag', 'Front')));
    this.toasts = el('div.toasts'); this.picks = el('div.picks'); this.mk = this._mark('mk'); this.marks.append(this.mk.el);
    this.hud.append(this.obj, this.vit, this.ammo, this.prompt, this.hintEl, this.bossEl, this.rail, this.toasts, this.picks); this.run = new RunHud(ctx, this.hud); this.mastery = new MasteryHud(ctx, this.hud, this.nameRow); this.speaker = el('b'); this.line = el('i', { style: 'font-style:normal' }); this.subSpan = el('span', this.speaker, this.line); this.subs = el('div.subs.off', this.subSpan);
    this.scrims = [el('div.scrim.l'), el('div.scrim.r')]; root.append(this.lowEl, this.fireEl, this.shockEl, this.dmgEl, ...this.scrims, this.marks, this.ret.el, this.hud, this.subs); this._listen(); this.reset();
  }
  _mark(cls) { const icon = svg('path'), d = el('span.d'), arrow = svg('svg.arrow', { viewBox: '-50 -50 100 100' }, svg('path', { d: 'M0 -46L9 -33H-9Z' })); const pic = svg('svg', { viewBox: '-17 0 34 36' }, icon); return { el: el(`div.mk${cls === 'mk' ? '' : '.' + cls}.off`, pic, arrow, d), icon, d, arrow, pic }; }
  _listen() {
    const e = this.ctx.events; e.on('interact', (p) => this._prompt(p.on ? p : null)); e.on('interact:progress', ({ t }) => this.ringP.setAttribute('stroke-dasharray', `${(t * 100).toFixed(1)} 100`));
    e.on('weapon:switch', ({ to }) => { this.magKey = null; replay(this.nameRow, 'pop'); this._slots(to); }); e.on('player:damage', ({ amount, info }) => { if (info?.type === 'fire') { this.fire = Math.min(1, this.fire + 0.45 + amount / 40); return; } if (info?.type === 'shock') { this.shock = Math.min(1, this.shock + 0.5 + amount / 40); return; } this.dmg = Math.min(1, this.dmg + 0.35 + amount / 60); });
    e.on('checkpoint', () => this.toast('Checkpoint', 'Progress saved')); e.on('pickup', (p) => this._pick(p)); e.on('reset', () => this.reset()); e.on('boss:part', (p) => this._part(p.name, 'gone')); e.on('boss:start', () => { this.parts?.clear(); }); e.on('auditor:part', (p) => this._part(p.name, 'gone')); e.on('dispatch:part', (p) => this._part(p.name, 'gone'));
  }
  reset() { this.prompt.classList.add('off'); this.hintEl.classList.add('off'); this._bossOff(); this.goal = null; this.toasts.replaceChildren(); this.picks.replaceChildren(); this.low = this.dmg = this.fire = this.shock = 0; this.objT = 0; this.obj.classList.add('rest'); this.subtitle(null); this.lag = 1; }

  // ── API used by index.js ──
  subtitle(who, text, seconds = 3) { if (!who || !this.ctx.settings.subtitles) { this.subT = 0; this.subs.classList.add('off'); return; } this.speaker.textContent = who === 'PA' && this.ctx.convoy.train > 1 ? (this.ctx.convoy.train === 3 ? 'STATION PA' : 'VESPER PA') : SPEAKER[who] ?? who; this.line.textContent = text; this.subSpan.className = who; this.subT = seconds; this.subs.classList.remove('off'); }
  objective(text) { clearTimeout(this._objSwap); if (!text) { this.obj.classList.add('rest'); this.objT = 0; return; } this.obj.classList.add('swap'); this.obj.classList.remove('rest'); this._objSwap = setTimeout(() => { this.objText.textContent = text; this.obj.classList.remove('swap'); }, 140); this.objT = 9; }
  /** Show the objective line again for a moment (Tab). */
  recall() { if (this.objText.textContent) { this.obj.classList.remove('rest'); this.objT = 4; } }
  marker(g) { this.goal = g; if (g) { this.mk.icon.setAttribute('d', { leap: leapIcon, go: flag, hunt: huntIcon }[g.kind] ?? useIcon); this.mk.t = 0; } this.mk.el.classList.toggle('hunt', g?.kind === 'hunt'); this.mk.el.classList.toggle('leap', g?.kind === 'leap'); this.mk.el.classList.toggle('off', !g); this.mk.a = 0; setStyle(this.mk.el, 'opacity', '0'); }
  hint(h, { done = false, delay = 0 } = {}) { clearTimeout(this._hintT); if (h) { this.hintEl.replaceChildren(caps(h.keys), el('span', h.text)); this.hintEl.classList.remove('off', 'done'); return; } if (done) this.hintEl.classList.add('done'); this._hintT = setTimeout(() => this.hintEl.classList.add('off'), delay * 1000); }
  toast(title, small) { const t = el('div.toast.off', el('span.tag', small ?? ''), title); this.toasts.append(t); requestAnimationFrame(() => t.classList.remove('off')); setTimeout(() => t.classList.add('off'), 2600); setTimeout(() => t.remove(), 3100); }
  /** boss: which module the bar follows: ctx.boss, ctx.auditor or ctx.dispatch. */
  bossBar({ name, show = true, boss = 'boss' } = {}) { if (!show || this.ctx.game.mode === 'run') return this._bossOff(); this.boss = this.ctx[boss] ?? this.ctx.boss; this.bossName.textContent = name ?? 'FOREMAN'; this.parts = new Map(); this.bossParts.replaceChildren(); this.lag = this.boss.health ?? 1; this.bossEl.classList.remove('off'); this._partList(); }
  _bossOff() { this.boss = null; this.bossEl.classList.add('off'); }
  _partList() { const list = this.boss.parts; const names = Array.isArray(list) ? list.map((p) => p.name ?? p.id ?? p) : list instanceof Map ? [...list.keys()] : list && typeof list === 'object' ? Object.keys(list) : []; for (const n of names) this._part(n, null); }
  _part(name, state) { if (!this.parts) return; let p = this.parts.get(name); if (!p) { if (!PART[name]) return; p = el('span.part', PART[name]); this.parts.set(name, p); this.bossParts.append(p); } if (state === 'gone') { p.classList.remove('now'); p.classList.add('gone'); } }
  _prompt(p) { this.prompt.classList.toggle('off', !p); if (!p) return; this.prompt.classList.toggle('tap', !(p.hold > 0)); this.promptKey.replaceChildren(caps(p.key ?? 'E')); this.promptText.textContent = p.hold > 0 ? `Hold: ${p.label}` : p.label; this.ringP.setAttribute('stroke-dasharray', '0 100'); }
  _pick(p) { const [n, t] = (PICK[p.kind] ?? (() => ['', p.kind]))(p); const d = el('div', n ? el('em', n) : null, t); this.picks.append(d); setTimeout(() => d.classList.add('off'), 1700); setTimeout(() => d.remove(), 2100); while (this.picks.childElementCount > 4) this.picks.firstChild.remove(); if (p.kind === 'weapon') this.toast(p.label ?? 'New weapon', 'Picked up'); }

  update(dt, realDt) {
    const { ctx } = this, g = ctx.game, playing = (g.state === 'playing' || g.state === 'paused') && !g.cinematic, live = playing && ctx.player.alive && g.state === 'playing'; toggle(this.hud, 'off', !live); const shift = g.mode === 'run'; toggle(this.hud, 'run', shift); for (const x of this.scrims) toggle(x, 'off', !live); if (live && this.ctx.player.mounted) toggle(this.scrims[1], 'off', true); toggle(this.marks, 'off', !live); setStyle(this.ret.el, 'visibility', live ? 'visible' : 'hidden');
    if (g.state !== 'paused') { if (this.subT > 0 && (this.subT -= realDt) <= 0) this.subs.classList.add('off'); } toggle(this.subs, 'hide', g.state === 'paused' || g.state === 'victory' || (g.state === 'menu' && this.ctx.ui?.menus?.screen?.dataset.name !== 'store')); if (!playing) { this._edge(realDt, 0); return; }
    if (g.state === 'paused') return; if (this.objT > 0 && this.goal?.kind !== 'leap' /* stays up until the jump is done */ && (this.objT -= realDt) <= 0) this.obj.classList.add('rest');
    if (this.slotT > 0 && (this.slotT -= realDt) <= 0) this.slots.classList.add('off'); this._vitals(realDt); this._ammo(); this._boss(realDt); this._rail(); this._goal(realDt); if (shift) this.run.update(realDt); this.mastery.update(realDt); this.ret.update(realDt);
  }
  _vitals(dt) {
    const p = this.ctx.player, f = clamp01(p.health / p.maxHealth), n = this.segs.length; setText(this.num, String(Math.max(p.alive ? 1 : 0, Math.ceil(p.health)))); this.segs.forEach((s, i) => { const v = `scaleX(${clamp01(f * n - i).toFixed(3)})`; setStyle(s.i, 'transform', v); setStyle(s.u, 'transform', v); }); toggle(this.vit, 'warn', f <= 0.5 && f > 0.25); toggle(this.vit, 'crit', f <= 0.25);
    const c = p.dashCharges ?? 0, r = p.dashRecharge ?? 1; this.dash.forEach((d, i) => { const v = i < c ? 1 : i === c ? r : 0; const s = v.toFixed(2); if (d._f !== s) { d._f = s; d.style.setProperty('--f', s); } }); this._edge(dt, p.alive ? 1 - invLerp(0.12, 0.42, f) : 0);
  }
  _edge(dt, target) { this.low = damp(this.low, target, 3, dt); this.dmg = damp(this.dmg, 0, 5, dt); const beat = 0.86 + 0.14 * Math.sin(this.ctx.time.real * 5.2); setStyle(this.lowEl, 'opacity', (this.low * beat).toFixed(2)); setStyle(this.dmgEl, 'opacity', Math.min(1, this.dmg).toFixed(2)); this.fire = damp(this.fire, 0, 2.6, dt); setStyle(this.fireEl, 'opacity', (Math.min(1, this.fire) * (0.8 + 0.2 * Math.sin(this.ctx.time.real * 23) * Math.sin(this.ctx.time.real * 7.1))).toFixed(2)); /* flickers, and is gone quickly */ this.shock = damp(this.shock, 0, 4, dt); setStyle(this.shockEl, 'opacity', (Math.min(1, this.shock) * (0.72 + 0.28 * Math.sign(Math.sin(this.ctx.time.real * 61) + Math.sin(this.ctx.time.real * 37)))).toFixed(2)); }
  _ammo() {
    const W = this.ctx.weapons, w = W.current, m = this.ctx.player.mounted; toggle(this.ammo, 'off', !!m || !w); if (!w || m) return; const k = `${w.id}|${w.mag}|${w.magSize}|${w.planted ?? 0}`, hold = carried(this.ctx).join(); if (this._hold !== hold) { const first = this._hold === undefined; this._hold = hold; if (!first) this._slots(w.id); } setText(this.res, String(Math.ceil(w.reserve ?? 0)));
    if (this.magKey !== k) { this.magKey = k; setText(this.wname, w.name ?? w.id); setText(this.wtag, w.planted > 0 ? `${w.planted} in place: ${names(['R'], this.ctx.input.usingPad)[0]} sets off` : { auto: 'automatic', pump: 'pump', charge: 'hold to charge', stream: 'hold to pour', beam: 'hold to arc', revolver: 'hold to fan' }[w.mode] ?? ''); /* a tank or a cell can be part empty */ const left = Math.ceil(w.mag); setText(this.mag, String(left)); const size = w.magSize || 0, per = size > 80 ? Math.ceil(size / 50) : 1, n = Math.ceil(size / per), full = Math.ceil(left / per); if (this.ticks.childElementCount !== n) this.ticks.replaceChildren(...Array.from({ length: n }, () => el('i'))); for (let i = 0; i < n; i++) toggle(this.ticks.children[i], 'x', i < n - full); toggle(this.ammo, 'low', w.mag <= size * 0.25); }
    const gr = W.grenades ?? 0, max = Math.max(gr, W.maxGrenades ?? 3), pad = !!this.ctx.input.usingPad; if (this._gr !== gr || this._grMax !== max || this._grPad !== pad) { this._gr = gr; this._grMax = max; this._grPad = pad; this.gren.replaceChildren(el('span.tag', names(['G'], pad)[0]), ...Array.from({ length: max }, (_, i) => svg('svg', { viewBox: '0 0 11 17', class: i < gr ? '' : 'x' }, svg('path', { d: GRENADE })))); }
  }
  /** What is on the other keys, for a moment after changing weapon. The campaign's guns keep their own keys; in a run the keys follow the order they came in, and free slots show. */
  _slots(to) {
    const l = carried(this.ctx), run = this.ctx.game.mode === 'run', fixed = ['kestrel', 'anvil', 'longbow']; if (!l.length || (l.length < 2 && !run)) { this.slots.classList.add('off'); return; } const list = l.map((id, i) => ({ id, key: !run && fixed.includes(id) ? fixed.indexOf(id) + 1 : i + 1 })); if (run) for (let k = l.length + 1; k <= 3; k++) list.push({ key: k });
    this.slots.replaceChildren(...list.map(({ id, key }) => el(`span${!id ? '.free' : id === to ? '.on' : ''}`, { 'data-gun': id }, el('i', names([String(key)], this.ctx.input.usingPad)[0].replace('D-pad ', '')), id ? shortName(this.ctx, id) : 'Empty'))); this.slots.classList.remove('off'); this.slotT = 2.6;
  }
  _boss(dt) {
    if (!this.boss) return; const B = this.boss, h = clamp01(B.health ?? 1); setStyle(this.bossFill, 'transform', `scaleX(${h.toFixed(4)})`); setStyle(this.bossLag, 'transform', `scaleX(${h.toFixed(4)})`);
    const now = B.targetParts ?? null, mends = B === this.ctx.auditor; if (now) for (const [n, p] of this.parts) { const gone = partGone(B, n); if (gone) this._part(n, 'gone'); else if (mends) p.classList.remove('gone'); /* her menders put trucks back together */ toggle(p, 'now', now.includes(n) && !p.classList.contains('gone')); }
  }
  _rail() {
    const m = this.ctx.player.mounted, on = m?.id === 'battery'; toggle(this.rail, 'off', !on); if (!on) return; const P = this.ctx.convoy.get('gundeck'), c = P.collider('battery_carriage'); const a = P.marker('battery_min').pos.z, b = P.marker('battery_max').pos.z; setStyle(this.railPos, 'left', `${(invLerp(a, b, c.center.z) * 100).toFixed(1)}%`);
  }
  _goal(dt) {
    const g = this.goal, k = this.mk; if (!g) return; k.t = Math.min(1, (k.t ?? 0) + dt * 3); const p = this.ctx.player; if (g.at) { if (!g.at(_p)) { setStyle(k.el, 'opacity', '0'); return; } _p.y -= 0.9; } else g.platform.toWorld(_p.copy(g.pos), _p); const dist = Math.hypot(_p.x - p.body.pos.x, _p.z - p.body.pos.z, (_p.y - p.body.pos.y) * 0.6); _p.y += { leap: 2, go: 1.5, hunt: 2.3 }[g.kind] ?? 1.35; const w = this.root.clientWidth, h = this.root.clientHeight, em = h * 0.0148, out = Math.max(0, (w - h * 2.05) / 2); const s = project(_p, this.ctx.camera, w, h, { l: out + em * (g.kind === 'leap' ? 10 : 5), r: out + em * (g.kind === 'leap' ? 10 : 5), t: em * 8, b: em * 13 }, _s); if (!(w > 0)) return;
    setStyle(k.el, 'transform', `translate(${s.x.toFixed(1)}px, ${(s.y - em * 2).toFixed(1)}px)`); setStyle(k.arrow, 'display', s.off ? '' : 'none'); if (s.off) setStyle(k.arrow, 'transform', `rotate(${((s.angle * 180) / Math.PI).toFixed(0)}deg)`);
    const mid = Math.hypot(s.x - w / 2, s.y - em * 1.2 - h / 2) / em; /* never sits on top of the crosshair */ const near = !s.off && dist < 2.2 ? 0 : s.off ? 1 : Math.max(g.kind === 'leap' ? 0.7 : 0, clamp01(0.12 + (mid - 4) / 9)); k.a = damp(k.a ?? 0, near, 10, dt); setStyle(k.el, 'opacity', (k.a * 0.95).toFixed(2)); const leap = g.gap ? this._gap(g.gap) : 0, gap = g.gap && leap < 7 ? `gap ${leap.toFixed(1)} m` : `${Math.round(dist)} m`; const label = g.kind === 'leap' ? (s.off ? 'Jump this way' : 'Land here') : g.label; setText(k.d, !label ? gap : s.off ? label : `${label}, ${gap}`);
  }
  /** Air between two vehicles, edge to edge. */
  _gap([a, b]) { const A = this.ctx.convoy.vehicle(a).platform, B = this.ctx.convoy.vehicle(b).platform; return Math.hypot(Math.max(0, Math.abs(A.position.x - B.position.x) - (A.size[0] + B.size[0]) / 2), Math.max(0, Math.abs(A.position.z - B.position.z) - (A.size[2] + B.size[2]) / 2)); }
}
